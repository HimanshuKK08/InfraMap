import mongoose from 'mongoose';

const teamMembershipSchema = new mongoose.Schema(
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

    role: {
      type: String,
      enum: ['team_lead', 'developer'],
      default: 'developer',
    },

    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
  },
  {
    timestamps: true,
  }
);

// One record per user and team. Rejoining reactivates it.
teamMembershipSchema.index({ user: 1, team: 1 }, { unique: true });

// At most one active Team Lead.
teamMembershipSchema.index(
  { team: 1 },
  {
    unique: true,
    name: 'one_active_lead_per_team',
    partialFilterExpression: { role: 'team_lead', status: 'active' },
  }
);

teamMembershipSchema.index({ team: 1, status: 1 });

const TeamMembership = mongoose.model(
  'TeamMembership',
  teamMembershipSchema
);

export default TeamMembership;
