import { randomBytes } from 'node:crypto';
import { Types } from 'mongoose';
import {
  INCIDENT_CATEGORIES,
  INCIDENT_PRIORITIES,
  INCIDENT_STATUSES,
} from '../../src/constants/incident.constants.js';

export const makeObjectId = () => new Types.ObjectId();

export const makeIncidentInput = (overrides = {}) => ({
  title: 'API gateway latency',
  description: 'Gateway p95 latency exceeded the service objective during peak traffic.',
  category: 'Application',
  priority: 'High',
  ...overrides,
});

export const makeIncidentDocument = (ownerId, overrides = {}) => {
  const createdAt = new Date('2026-12-01T10:00:00.000Z');
  const referenceId = `INC-20261201-${randomBytes(4).toString('hex').toUpperCase()}`;
  return {
    referenceId,
    createdBy: ownerId,
    ...makeIncidentInput(),
    status: INCIDENT_STATUSES[0],
    resolutionNotes: '',
    startedAt: null,
    resolvedAt: null,
    statusHistory: [
      { fromStatus: null, toStatus: INCIDENT_STATUSES[0], changedBy: ownerId, changedAt: createdAt },
    ],
    createdAt,
    updatedAt: createdAt,
    ...overrides,
  };
};

export const validDomainValues = {
  categories: [...INCIDENT_CATEGORIES],
  priorities: [...INCIDENT_PRIORITIES],
  statuses: [...INCIDENT_STATUSES],
};

export const makeResolvedIncidentDocument = (ownerId, overrides = {}) => {
  const base = makeIncidentDocument(ownerId, { priority: 'Critical', ...overrides });
  const startedAt = new Date(base.createdAt.getTime() + 90 * 60 * 1000);
  const resolvedAt = new Date(base.createdAt.getTime() + 4 * 60 * 60 * 1000);
  base.status = INCIDENT_STATUSES[2];
  base.startedAt = startedAt;
  base.resolvedAt = resolvedAt;
  base.resolutionNotes = 'Connection pool limits were corrected and recovery was verified.';
  base.updatedAt = resolvedAt;
  base.statusHistory = [
    { fromStatus: null, toStatus: INCIDENT_STATUSES[0], changedBy: ownerId, changedAt: base.createdAt },
    { fromStatus: INCIDENT_STATUSES[0], toStatus: INCIDENT_STATUSES[1], changedBy: ownerId, changedAt: startedAt },
    { fromStatus: INCIDENT_STATUSES[1], toStatus: INCIDENT_STATUSES[2], changedBy: ownerId, changedAt: resolvedAt },
  ];
  return base;
};
