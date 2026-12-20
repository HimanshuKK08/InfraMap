import { User } from '../models/index.js';
import AppError from '../utils/AppError.js';
import { signToken } from '../utils/jwt.js';
import { hashPassword, verifyPassword } from '../utils/password.js';

// Compared against when the email is unknown, so that response takes as long
// as a wrong password and does not reveal which emails have accounts.
const placeholderHash = await hashPassword('no-account-uses-this-password');

// A new account has no memberships and no platform role. The unique index on
// User.email decides, so simultaneous registrations cannot both succeed.
export async function register({ name, email, password }) {
  try {
    const user = await User.create({ name, email, password });
    return { user, token: signToken(user._id) };
  } catch (error) {
    if (error.code !== 11000) throw error;
    throw new AppError(
      409,
      'An account with this email already exists. Please log in.'
    );
  }
}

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
