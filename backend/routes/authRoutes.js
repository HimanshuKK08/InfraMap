import { Router } from 'express';
import * as authController from '../controllers/authController.js';
import { authenticate } from '../middleware/authenticate.js';
import { limitFailedLogins } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';
import { loginBody, registerBody } from '../validators/authValidators.js';

const router = Router();

router.post(
  '/register',
  validate({ body: registerBody }),
  asyncHandler(authController.register)
);
router.post(
  '/login',
  limitFailedLogins,
  validate({ body: loginBody }),
  asyncHandler(authController.login)
);
router.get('/me', authenticate, asyncHandler(authController.getCurrentUser));
router.post('/logout', authenticate, authController.logout);

export default router;
