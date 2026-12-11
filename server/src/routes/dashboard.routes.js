import { Router } from 'express';
import { z } from 'zod';
import { getDashboardStatsController } from '../controllers/dashboard.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateIncidentRequest } from '../middleware/validateIncidentRequest.js';

const router = Router();
const emptyQuerySchema = z.object({}).strict();

router.get(
  '/stats',
  requireAuth,
  validateIncidentRequest({ query: emptyQuerySchema }),
  getDashboardStatsController,
);

export default router;
