import { createHash, randomBytes } from 'node:crypto';

export function generateInvitationToken() {
  return randomBytes(32).toString('hex');
}

// A fast hash is enough here: unlike a password, the token is 256 random bits
// and cannot be guessed.
export function hashInvitationToken(token) {
  return createHash('sha256').update(token).digest('hex');
}
