import mongoose from 'mongoose';

const teamJoinRequestSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
    },

    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Team',
      required: [true, 'Team reference is required'],
    },

    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
    },

    // Empty while pending, or when the request was closed automatically
    // because the user lost project access.
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// One pending request per user and team. Reviewed requests are kept.
teamJoinRequestSchema.index(
  { user: 1, team: 1 },
  {
    unique: true,
    name: 'one_pending_request_per_user_and_team',
    partialFilterExpression: { status: 'pending' },
  }
);

teamJoinRequestSchema.index({ team: 1, status: 1 });

const TeamJoinRequest = mongoose.model(
  'TeamJoinRequest',
  teamJoinRequestSchema
);

export default TeamJoinRequest;
