import { Router } from 'express';
import { isDatabaseConnected } from '../config/db.js';
import { AppError } from '../middleware/errorHandler.js';

const router = Router();

router.get('/', (_req, res, next) => {
  if (!isDatabaseConnected()) {
    return next(new AppError('Service is unavailable', 503));
  }

  return res.status(200).json({
    success: true,
    message: 'Service is healthy',
    data: {
      status: 'ok',
      database: 'connected',
    },
  });
});

export default router;
