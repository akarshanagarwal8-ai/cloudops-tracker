import { Router } from 'express';
import * as incidentController from '../controllers/incident.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validateIncidentRequest } from '../middleware/validateIncidentRequest.js';
import {
  createIncidentSchema,
  incidentIdParamSchema,
  listIncidentsQuerySchema,
  updateIncidentMetadataSchema,
  updateIncidentStatusSchema,
} from '../validators/incident.validator.js';

const router = Router();

router.post(
  '/',
  requireAuth,
  validateIncidentRequest({ body: createIncidentSchema }),
  incidentController.createIncident,
);
router.get(
  '/',
  requireAuth,
  validateIncidentRequest({ query: listIncidentsQuerySchema }),
  incidentController.listIncidents,
);
router.get(
  '/:id',
  requireAuth,
  validateIncidentRequest({ params: incidentIdParamSchema }),
  incidentController.getIncidentById,
);
router.patch(
  '/:id/status',
  requireAuth,
  validateIncidentRequest({ body: updateIncidentStatusSchema, params: incidentIdParamSchema }),
  incidentController.updateIncidentStatus,
);
router.patch(
  '/:id',
  requireAuth,
  validateIncidentRequest({ body: updateIncidentMetadataSchema, params: incidentIdParamSchema }),
  incidentController.updateIncident,
);
router.delete(
  '/:id',
  requireAuth,
  validateIncidentRequest({ params: incidentIdParamSchema }),
  incidentController.deleteIncident,
);

export default router;
