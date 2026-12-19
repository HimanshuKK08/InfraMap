import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';
import express from 'express';
import request from 'supertest';
import app from '../app.js';
import { validateEnv } from '../config/env.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { Project, User } from '../models/index.js';
import asyncHandler from '../utils/asyncHandler.js';
import { useTestDatabase } from './helpers/database.js';
import { createUser, createWorkspace, send } from './helpers/factories.js';

const LOGIN = '/api/auth/login';

describe('errors', () => {
  useTestDatabase();

  it('keeps the health endpoint working', async () => {
    const { body } = await request(app).get('/api/health').expect(200);
    assert.equal(body.status, 'ok');
  });

  it('returns JSON for unknown routes, bad JSON, large bodies and bad URLs', async () => {
    const post = (body) =>
      request(app).post(LOGIN).set('Content-Type', 'application/json').send(body);
    const large = JSON.stringify({ email: 'x'.repeat(200_000) });

    for (const [response, status, message] of [
      [await request(app).get('/api/nope'), 404, 'Route not found'],
      [await post('{bad'), 400, 'Request body contains invalid JSON'],
      [await post(large), 413, 'Request body is too large'],
    ]) {
      assert.equal(response.status, status);
      assert.deepEqual(response.body, { success: false, message });
    }

    const { developer } = await createWorkspace();
    const badUrl = await send(developer, 'get', '/api/teams/%E0%A4%A/members');
    assert.equal(badUrl.status, 400);
    assert.deepEqual(badUrl.body, {
      success: false,
      message: 'Invalid request',
    });
  });

  it('reports each invalid field', async () => {
    const { body } = await request(app).post(LOGIN).send({}).expect(400);
    assert.deepEqual(
      body.details.map(({ field }) => field),
      ['email', 'password']
    );
  });

  it('rejects invalid IDs in URLs', async () => {
    const user = await createUser();
    const url = '/api/teams/123/join-requests';
    const { body } = await send(user, 'post', url).expect(400);
    assert.equal(body.details[0].field, 'teamId');
  });

  it('maps database errors and never exposes unexpected ones', async () => {
    const { email } = await createUser();
    const failing = express();
    const route = (url, handler) => failing.get(url, asyncHandler(handler));
    route('/duplicate', () => createUser({ email }));
    route('/cast', () => User.findById('nope'));
    route('/validation', () => Project.create({ organization: 'nope' }));
    route('/unexpected', async () => {
      throw new Error('mongodb://secret-host failed');
    });
    failing.use(errorHandler);
    const get = (url) => request(failing).get(url);

    const duplicate = await get('/duplicate').expect(409);
    assert.equal(duplicate.text.includes(email), false);
    await get('/cast').expect(400);
    const validation = await get('/validation').expect(400);
    assert.deepEqual(
      validation.body.details.map(({ field }) => field).sort(),
      ['name', 'organization']
    );

    // Logged for the developer, but not described to the client.
    const log = mock.method(console, 'error', () => {});
    const unexpected = await get('/unexpected').expect(500);
    log.mock.restore();
    assert.equal(log.mock.callCount(), 1);
    assert.deepEqual(unexpected.body, {
      success: false,
      message: 'Internal server error',
    });
  });

  it('refuses missing or unsafe configuration', () => {
    const valid = {
      port: '5000',
      mongodbUri: 'mongodb://127.0.0.1/inframap',
      clientUrl: 'http://localhost:5173',
      jwtSecret: 's'.repeat(32),
      jwtExpiresIn: '1h',
      trustProxy: '0',
      smtpPort: '587',
      smtpSecure: 'false',
    };
    const withEmail = {
      ...valid,
      smtpHost: 'smtp.example.com',
      smtpUser: 'user',
      smtpPassword: 'hidden-value',
      emailFromAddress: 'noreply@example.com',
    };
    assert.doesNotThrow(() => validateEnv(valid));
    assert.doesNotThrow(() => validateEnv(withEmail));
    for (const [key, value, message] of [
      ['port', 'abc', /PORT/],
      ['mongodbUri', undefined, /MONGODB_URI is required/],
      ['clientUrl', undefined, /CLIENT_URL/],
      ['clientUrl', 'http://localhost:5173/', /CLIENT_URL/],
      ['clientUrl', 'localhost:5173', /CLIENT_URL/],
      ['trustProxy', 'true', /TRUST_PROXY/],
      ['jwtSecret', 'short', /JWT_SECRET/],
      ['jwtExpiresIn', '3600', /JWT_EXPIRES_IN/],
    ]) {
      assert.throws(() => validateEnv({ ...valid, [key]: value }), message);
    }
    for (const [key, value, message] of [
      ['smtpHost', '', /SMTP_HOST/],
      ['smtpPort', 'abc', /SMTP_PORT/],
      ['smtpPort', '465', /SMTP_SECURE must be true for port 465/],
      ['smtpSecure', 'true', /SMTP_SECURE must be false for port 587/],
      ['smtpSecure', 'yes', /SMTP_SECURE must be true or false/],
      ['smtpUser', undefined, /set together/],
      ['emailFromAddress', undefined, /EMAIL_FROM_ADDRESS/],
      ['emailFromAddress', 'InfraMap', /EMAIL_FROM_ADDRESS/],
    ]) {
      assert.throws(
        () => validateEnv({ ...withEmail, [key]: value }),
        (error) =>
          message.test(error.message) && !error.message.includes('hidden-value')
      );
    }
  });
});
