import mongoose from 'mongoose';
import { EMAIL_PATTERN, MAX_EMAIL_LENGTH } from '../utils/email.js';

const organizationSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Organization name is required'],
      trim: true,
      minlength: [2, 'Organization name must contain at least 2 characters'],
      maxlength: [100, 'Organization name cannot exceed 100 characters'],
    },

    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },

    // Onboarding contact only. Access is always decided by
    // OrganizationMembership, never by this field.
    headEmail: {
      type: String,
      required: [true, 'Organization Head email is required'],
      lowercase: true,
      trim: true,
      maxlength: [
        MAX_EMAIL_LENGTH,
        `Email cannot exceed ${MAX_EMAIL_LENGTH} characters`,
      ],
      match: [EMAIL_PATTERN, 'Please provide a valid email address'],
    },

    // Becomes active when the Organization Head accepts their invitation.
    status: {
      type: String,
      enum: ['pending', 'active', 'inactive'],
      default: 'pending',
    },
  },
  {
    timestamps: true,
  }
);

const Organization = mongoose.model('Organization', organizationSchema);

export default Organization;
