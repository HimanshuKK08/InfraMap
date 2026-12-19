import mongoose from 'mongoose';
import { EMAIL_PATTERN, MAX_EMAIL_LENGTH } from '../utils/email.js';

function removePrivateFields(doc, ret) {
  delete ret.tokenHash;
  delete ret.__v;
  return ret;
}

const invitationSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Email is required'],
      lowercase: true,
      trim: true,
      maxlength: [
        MAX_EMAIL_LENGTH,
        `Email cannot exceed ${MAX_EMAIL_LENGTH} characters`,
      ],
      match: [EMAIL_PATTERN, 'Please provide a valid email address'],
    },

    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization reference is required'],
    },

    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Inviting user is required'],
    },

    // Matches the OrganizationMembership role granted on acceptance.
    invitationType: {
      type: String,
      enum: ['organization_head', 'member'],
      required: [true, 'Invitation type is required'],
    },

    // SHA-256 of the token. The token itself is never stored.
    tokenHash: {
      type: String,
      required: [true, 'Token hash is required'],
      unique: true,
      select: false,
    },

    expiresAt: {
      type: Date,
      required: [true, 'Expiry date is required'],
    },

    status: {
      type: String,
      enum: ['pending', 'accepted', 'expired', 'revoked'],
      default: 'pending',
    },
  },
  {
    timestamps: true,
    toJSON: { transform: removePrivateFields },
    toObject: { transform: removePrivateFields },
  }
);

// One pending invitation per email and organization.
invitationSchema.index(
  { organization: 1, email: 1 },
  {
    unique: true,
    name: 'one_pending_invitation_per_email',
    partialFilterExpression: { status: 'pending' },
  }
);

// One pending Organization Head invitation per organization.
invitationSchema.index(
  { organization: 1 },
  {
    unique: true,
    name: 'one_pending_head_invitation',
    partialFilterExpression: {
      invitationType: 'organization_head',
      status: 'pending',
    },
  }
);

// Status transitions: pending -> accepted | expired | revoked. The last three
// are final, so a used invitation can never become usable again.
invitationSchema.post('init', function rememberStatus() {
  this.$locals.savedStatus = this.status;
});

invitationSchema.pre('validate', function checkStatusTransition() {
  if (!this.isModified('status')) return;

  if (this.isNew && this.status !== 'pending') {
    this.invalidate('status', 'A new invitation must be pending');
  }
  if (!this.isNew && this.$locals.savedStatus !== 'pending') {
    this.invalidate(
      'status',
      `Invitation cannot change from ${this.$locals.savedStatus} to ${this.status}`
    );
  }
});

invitationSchema.post('save', function rememberSavedStatus() {
  this.$locals.savedStatus = this.status;
});

const Invitation = mongoose.model('Invitation', invitationSchema);

export default Invitation;
