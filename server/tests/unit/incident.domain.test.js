import mongoose from 'mongoose';
import Incident from '../../src/models/Incident.js';
import User from '../../src/models/User.js';
import {
  createIncidentSchema,
  incidentIdParamSchema,
  listIncidentsQuerySchema,
  updateIncidentMetadataSchema,
  updateIncidentStatusSchema,
} from '../../src/validators/incident.validator.js';
import { generateIncidentReference } from '../../src/utils/incidentReference.js';
import { makeIncidentDocument, makeObjectId } from '../helpers/fixtures.js';

describe('incident schema, validators, indexes and references', () => {
  test('enforces Mongoose defaults, timestamps, hidden hash and reference schema indexes', () => {
    const owner = makeObjectId();
    const doc = new Incident(makeIncidentDocument(owner));
    expect(doc.status).toBe('Open');
    expect(doc.startedAt).toBeNull();
    expect(doc.resolvedAt).toBeNull();
    expect(doc.resolutionNotes).toBe('');
    expect(Incident.schema.options.timestamps).toBe(true);
    expect(User.schema.path('passwordHash').options.select).toBe(false);
    expect(Incident.schema.indexes()).toEqual(expect.arrayContaining([
      [{ referenceId: 1 }, { unique: true }],
      [{ createdBy: 1, createdAt: -1, _id: -1 }, {}],
      [{ createdBy: 1, status: 1, createdAt: -1, _id: -1 }, {}],
    ]));
  });

  test('validates an incident and rejects missing fields, invalid enums, and length boundaries', async () => {
    const owner = makeObjectId();
    await expect(new Incident(makeIncidentDocument(owner)).validate()).resolves.toBeUndefined();
    await expect(new Incident({}).validate()).rejects.toThrow();
    for (const override of [
      { category: 'Unknown' },
      { priority: 'Urgent' },
      { status: 'Closed' },
      { title: 'tiny' },
      { title: 'x'.repeat(121) },
      { description: 'short' },
      { description: 'x'.repeat(2001) },
      { referenceId: 'INC-20261201-1234567' },
    ]) {
      await expect(new Incident(makeIncidentDocument(owner, override)).validate()).rejects.toThrow();
    }
  });

  test('caps embedded history at three and requires valid actors and statuses', async () => {
    const owner = makeObjectId();
    const valid = makeIncidentDocument(owner);
    const transitions = [
      ...valid.statusHistory,
      { fromStatus: 'Open', toStatus: 'In Progress', changedBy: owner, changedAt: new Date() },
      { fromStatus: 'In Progress', toStatus: 'Resolved', changedBy: owner, changedAt: new Date() },
      { fromStatus: 'Resolved', toStatus: 'Open', changedBy: owner, changedAt: new Date() },
    ];
    await expect(new Incident({ ...valid, statusHistory: transitions }).validate()).rejects.toThrow();
    await expect(new Incident({ ...valid, statusHistory: [{
      fromStatus: 'Closed', toStatus: 'Open', changedBy: owner, changedAt: new Date(),
    }] }).validate()).rejects.toThrow();
    await expect(new Incident({ ...valid, statusHistory: [{
      fromStatus: null, toStatus: 'Open', changedBy: 'bad-id', changedAt: new Date(),
    }] }).validate()).rejects.toThrow();
  });

  test('incident creation and metadata schemas reject server-owned and operator fields', () => {
    const create = {
      title: 'API latency issue',
      description: 'Gateway latency exceeded the service objective during peak traffic.',
      category: 'Application',
      priority: 'High',
    };
    expect(createIncidentSchema.safeParse(create).success).toBe(true);
    for (const field of [
      'referenceId', 'createdBy', 'status', 'statusHistory', 'startedAt', 'resolvedAt',
      'createdAt', 'updatedAt', 'resolutionNotes',
    ]) {
      expect(createIncidentSchema.safeParse({ ...create, [field]: 'override' }).success).toBe(false);
      expect(updateIncidentMetadataSchema.safeParse({ [field]: 'override' }).success).toBe(false);
    }
    expect(createIncidentSchema.safeParse({ ...create, $set: { status: 'Resolved' } }).success)
      .toBe(false);
    expect(updateIncidentMetadataSchema.safeParse({}).success).toBe(false);
  });

  test('status and query validators reject lifecycle misuse and hostile query shapes', () => {
    expect(updateIncidentStatusSchema.safeParse({ status: 'Resolved' }).success).toBe(false);
    expect(updateIncidentStatusSchema.safeParse({ status: 'Resolved', resolutionNotes: '   ' }).success)
      .toBe(false);
    expect(updateIncidentStatusSchema.safeParse({ status: 'Resolved', resolutionNotes: '  fixed  ' })
      .data.resolutionNotes).toBe('fixed');
    expect(updateIncidentStatusSchema.safeParse({ status: 'Open', resolutionNotes: 'no' }).success)
      .toBe(false);
    expect(updateIncidentStatusSchema.safeParse({ status: 'Resolved', resolutionNotes: 'x'.repeat(2001) })
      .success).toBe(false);
    expect(incidentIdParamSchema.safeParse({ id: '64a000000000000000000001' }).success).toBe(true);
    expect(incidentIdParamSchema.safeParse({ id: 'not-an-id' }).success).toBe(false);
    for (const query of [
      { createdBy: '64a000000000000000000001' },
      { status: { $ne: 'Resolved' } },
      { search: ['a', 'b'] },
      { page: '1.5' },
      { page: '0' },
      { limit: '101' },
      { sortBy: 'createdBy' },
      { unknown: 'x' },
    ]) {
      expect(listIncidentsQuerySchema.safeParse(query).success).toBe(false);
    }
    expect(listIncidentsQuerySchema.parse({})).toMatchObject({
      page: 1, limit: 20, sortBy: 'createdAt', sortOrder: 'desc',
    });
  });

  test('generates UTC reference format and a 1,000-reference sample without duplicates', () => {
    const createdAt = new Date('2026-12-11T23:30:00.000Z');
    expect(generateIncidentReference(createdAt)).toMatch(/^INC-20261211-[A-F0-9]{8}$/);
    const samples = Array.from({ length: 1000 }, () => generateIncidentReference(createdAt));
    expect(new Set(samples).size).toBe(samples.length);
    expect(mongoose.connection.readyState).toBe(0);
  });
});
