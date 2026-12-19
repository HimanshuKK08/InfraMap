import { z } from 'zod';
import { objectId } from './common.js';

export const teamParams = z.object({ teamId: objectId });

export const joinRequestParams = z.object({
  teamId: objectId,
  requestId: objectId,
});
