import mongoose from 'mongoose';
import { isRepositoryUrl } from '../utils/repositoryUrl.js';

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      minlength: [2, 'Project name must contain at least 2 characters'],
      maxlength: [100, 'Project name cannot exceed 100 characters'],
    },

    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: '',
    },

    repositoryUrl: {
      type: String,
      trim: true,
      maxlength: [500, 'Repository URL cannot exceed 500 characters'],
      validate: {
        validator: isRepositoryUrl,
        message: 'Repository URL must start with http:// or https://',
      },
      default: '',
    },

    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: [true, 'Organization reference is required'],
      immutable: true,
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

projectSchema.index({ organization: 1, status: 1 });

const Project = mongoose.model('Project', projectSchema);

export default Project;
