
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

// A user can have only one active membership
// in a particular organization.
organizationMembershipSchema.index(
  {
    user: 1,
    organization: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      status: 'active',
    },
  }
);

// Useful for retrieving active members of an organization.
organizationMembershipSchema.index({
  organization: 1,
  status: 1,
});

const OrganizationMembership = mongoose.model(
  'OrganizationMembership',
  organizationMembershipSchema
);

export default OrganizationMembership;
