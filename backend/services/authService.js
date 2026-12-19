import { User } from '../models/index.js';
import AppError from '../utils/AppError.js';
import { signToken } from '../utils/jwt.js';
import { hashPassword, verifyPassword } from '../utils/password.js';

// Compared against when the email is unknown, so that response takes as long
// as a wrong password and does not reveal which emails have accounts.
const placeholderHash = await hashPassword('no-account-uses-this-password');

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+password');
  const passwordMatches = await verifyPassword(
    password,
    user?.password ?? placeholderHash
  );

  if (!user || !passwordMatches) {
    throw new AppError(401, 'Invalid email or password');
  }
  if (!user.isActive) {
    throw new AppError(403, 'This account is inactive');
  }
  return { user, token: signToken(user._id) };
}
