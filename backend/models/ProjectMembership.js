import mongoose from 'mongoose';

const projectMembershipSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
    },

    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project reference is required'],
    },

    role: {
      type: String,
      enum: ['project_lead', 'developer'],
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

// One record per user and project. Rejoining reactivates it.
projectMembershipSchema.index({ user: 1, project: 1 }, { unique: true });

// At most one active Project Lead.
projectMembershipSchema.index(
  { project: 1 },
  {
    unique: true,
    name: 'one_active_lead_per_project',
    partialFilterExpression: { role: 'project_lead', status: 'active' },
  }
);

projectMembershipSchema.index({ project: 1, status: 1 });

const ProjectMembership = mongoose.model(
  'ProjectMembership',
  projectMembershipSchema
);

export default ProjectMembership;
