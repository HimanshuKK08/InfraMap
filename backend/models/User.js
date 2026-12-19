import mongoose from 'mongoose';
import { EMAIL_PATTERN, MAX_EMAIL_LENGTH } from '../utils/email.js';
import {
  MIN_PASSWORD_LENGTH,
  fitsBcryptLimit,
  hashPassword,
} from '../utils/password.js';

function removePrivateFields(doc, ret) {
  delete ret.password;
  delete ret.__v;
  return ret;
}

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must contain at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },

    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [
        MAX_EMAIL_LENGTH,
        `Email cannot exceed ${MAX_EMAIL_LENGTH} characters`,
      ],
      match: [EMAIL_PATTERN, 'Please provide a valid email address'],
    },

    // Validated as plaintext, then replaced by a bcrypt hash before saving.
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [
        MIN_PASSWORD_LENGTH,
        `Password must contain at least ${MIN_PASSWORD_LENGTH} characters`,
      ],
      validate: {
        validator: fitsBcryptLimit,
        message: 'Password cannot exceed 72 bytes',
      },
      select: false,
    },

    // Only platform-wide roles belong here.
    // Organization, project and team roles are stored
    // in their respective membership collections.
    platformRole: {
      type: String,
      enum: ['platform_admin', null],
      default: null,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: removePrivateFields },
    toObject: { transform: removePrivateFields },
  }
);

// Mongoose validates before this hook runs, so the length rules above are
// checked against the real password and never against the hash.
userSchema.pre('save', async function hashChangedPassword() {
  if (this.isModified('password')) {
    this.password = await hashPassword(this.password);
  }
});

// These operations skip the save hook and would store plaintext.
userSchema.pre(
  ['updateOne', 'updateMany', 'findOneAndUpdate', 'replaceOne', 'findOneAndReplace'],
  function rejectPasswordUpdate() {
    const update = this.getUpdate() ?? {};
    if ('password' in update || 'password' in (update.$set ?? {})) {
      throw new Error('Change passwords with user.save() so they are hashed');
    }
  }
);

userSchema.pre('insertMany', function rejectInsertMany() {
  throw new Error('Create users with save() or create() so passwords are hashed');
});

const User = mongoose.model('User', userSchema);

export default User;
