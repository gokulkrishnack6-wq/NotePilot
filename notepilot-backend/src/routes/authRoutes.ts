import { Router } from 'express';
import { authenticateToken } from '../middlewares/authMiddleware';
import {
  register,
  login,
  getProfile,
  updateProfile,
  getUsageStats
} from '../controllers/authController';

const router = Router();


router.post('/register', register);
router.post('/login', login);

router.get('/profile', authenticateToken, getProfile);
router.put('/profile', authenticateToken, updateProfile);
router.get('/usage', authenticateToken, getUsageStats);

export default router;