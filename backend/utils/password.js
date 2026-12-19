import bcrypt from 'bcrypt';

export const MIN_PASSWORD_LENGTH = 8;
// bcrypt silently ignores everything after the 72nd byte.
export const MAX_PASSWORD_BYTES = 72;

const SALT_ROUNDS = 12;

// Counts bytes, not characters: one emoji is four bytes.
export function fitsBcryptLimit(password) {
  return Buffer.byteLength(password, 'utf8') <= MAX_PASSWORD_BYTES;
}

export function hashPassword(password) {
  return bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(password, passwordHash) {
  const matches = await bcrypt.compare(password, passwordHash);
  return matches && fitsBcryptLimit(password);
}
