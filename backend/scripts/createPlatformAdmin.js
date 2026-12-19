// Creates the predefined Platform Admin account, which cannot be registered
// through the API. Usage: npm run create-admin
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { env, validateEnv } from '../config/env.js';
import { User } from '../models/index.js';

const {
  PLATFORM_ADMIN_NAME: name,
  PLATFORM_ADMIN_EMAIL: email,
  PLATFORM_ADMIN_PASSWORD: password,
} = process.env;

try {
  validateEnv();
  if (!name || !email || !password) {
    throw new Error(
      'Set PLATFORM_ADMIN_NAME, PLATFORM_ADMIN_EMAIL and PLATFORM_ADMIN_PASSWORD'
    );
  }
  await connectDB(env.mongodbUri);

  // An existing account is never promoted: that must be a deliberate change.
  if (await User.exists({ email })) {
    throw new Error('A user with this email already exists');
  }
  await User.create({ name, email, password, platformRole: 'platform_admin' });
  console.log('Platform Admin created');
} catch (error) {
  console.error(`Could not create Platform Admin: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
