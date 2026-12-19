import { Router } from 'express';
import { getMe } from '../controllers/userController.js';
import { authenticate } from '../middleware/authenticate.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();

router.get('/me', authenticate, asyncHandler(getMe));

export default router;
