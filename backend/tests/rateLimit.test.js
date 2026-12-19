import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { useTestDatabase } from './helpers/database.js';
import { PASSWORD, createUser, send } from './helpers/factories.js';

describe('login rate limit', () => {
  useTestDatabase();

  it('blocks an address after 20 failed logins, not successful ones', async () => {
    const { email } = await createUser();
    const login = (password) =>
      send(null, 'post', '/api/auth/login', { email, password });

    await login(PASSWORD).expect(200);
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await login('wrong-password').expect(401);
      if (attempt === 10) await login(PASSWORD).expect(200);
    }

    const blocked = await login(PASSWORD).expect(429);
    assert.deepEqual(blocked.body, {
      success: false,
      message: 'Too many failed logins. Please try again later',
    });
    assert.ok(Number(blocked.headers['retry-after']) > 0);
    // Only login is limited.
    await send(null, 'get', '/api/auth/me').expect(401);
  });
});
