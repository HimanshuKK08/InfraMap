import { z } from 'zod';
import { objectId } from './common.js';

export const projectParams = z.object({ projectId: objectId });
