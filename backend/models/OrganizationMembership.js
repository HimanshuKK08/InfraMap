import mongoose from 'mongoose';

const organizationMembershipSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
    },

    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization reference is required'],
    },

    role: {
      type: String,
      enum: ['organization_head', 'member'],
      required: [true, 'Organization role is required'],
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

// One record per user and organization, whatever its status. Leaving marks
// the record inactive and rejoining reactivates that same record.
organizationMembershipSchema.index(
  { user: 1, organization: 1 },
  { unique: true }
);

// At most one active Organization Head.
organizationMembershipSchema.index(
  { organization: 1 },
  {
    unique: true,
    name: 'one_active_head_per_organization',
    partialFilterExpression: { role: 'organization_head', status: 'active' },
  }
);

// Useful for retrieving active members of an organization.
organizationMembershipSchema.index({ organization: 1, status: 1 });

const OrganizationMembership = mongoose.model(
  'OrganizationMembership',
  organizationMembershipSchema
);

export default OrganizationMembership;
