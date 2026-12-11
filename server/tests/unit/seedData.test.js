import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { jest } from '@jest/globals';
import { runSeed } from '../../scripts/seed.js';
import {
  DEMO_USER_NAME,
  DEMO_TIMELINE_ANCHOR,
  generateDemoIncidentRecords,
  getOrCreateDemoUser,
  upsertDemoIncidents,
  validateDemoIncidentRecords,
  validateSeedConfiguration,
} from '../../scripts/seedData.js';

const makeMockIncidentModel = () => class MockIncident {
  static existing = [];
  static operations = null;
  static writeOptions = null;
  static writeError = null;

  constructor(record) { this.record = record; }
  validate() { return Promise.resolve(); }
  static find(filter) {
    this.preflightFilter = filter;
    return { select() { return this; }, lean: async () => this.existing };
  }
  static async bulkWrite(operations, options) {
    this.operations = operations;
    this.writeOptions = options;
    if (this.writeError) throw this.writeError;
    return { upsertedCount: operations.length, modifiedCount: 0 };
  }
};

describe('demo seed fixture and safeguards', () => {
  const owner = new mongoose.Types.ObjectId();
  const records = generateDemoIncidentRecords(owner);

  test('builds exactly 36 deterministic records with the approved distributions', () => {
    const count = (key, value) => records.filter((record) => record[key] === value).length;
    expect(records).toHaveLength(36);
    expect([count('status', 'Open'), count('status', 'In Progress'), count('status', 'Resolved')])
      .toEqual([12, 10, 14]);
    expect(['Infrastructure', 'Network', 'Database', 'Security', 'Application', 'Other']
      .map((category) => count('category', category))).toEqual([6, 6, 6, 6, 6, 6]);
    expect(['Low', 'Medium', 'High', 'Critical'].map((priority) => count('priority', priority)))
      .toEqual([9, 9, 9, 9]);
    expect(records.filter((record) => record.priority === 'Critical' && record.status !== 'Resolved'))
      .toHaveLength(5);
    expect(records.filter((record) => record.priority === 'Critical' && record.status === 'Resolved'))
      .toHaveLength(4);
    expect(new Set(records.map((record) => record.title)).size).toBe(36);
    expect(records.map((record) => record.referenceId))
      .toEqual(generateDemoIncidentRecords(owner).map((record) => record.referenceId));
  });

  test('validates lifecycle history, actors, timestamp chronology, references and meaningful notes', async () => {
    await expect(validateDemoIncidentRecords(records)).resolves.toHaveLength(36);
    for (const record of records) {
      expect(record.referenceId).toMatch(/^INC-\d{8}-[A-F0-9]{8}$/);
      expect(record.referenceId.slice(4, 12))
        .toBe(record.createdAt.toISOString().slice(0, 10).replaceAll('-', ''));
      expect(record.createdAt.getTime()).toBeLessThanOrEqual(DEMO_TIMELINE_ANCHOR.getTime());
      expect(record.statusHistory.at(-1).changedAt.getTime()).toBe(record.updatedAt.getTime());
      expect(record.statusHistory.every((event) => String(event.changedBy) === String(owner))).toBe(true);
      if (record.status === 'Open') {
        expect(record.statusHistory).toHaveLength(1);
        expect(record.statusHistory[0]).toMatchObject({ fromStatus: null, toStatus: 'Open' });
        expect(record.startedAt).toBeNull();
        expect(record.resolvedAt).toBeNull();
        expect(record.resolutionNotes).toBe('');
      } else if (record.status === 'In Progress') {
        expect(record.statusHistory).toHaveLength(2);
        expect(record.statusHistory[1]).toMatchObject({ fromStatus: 'Open', toStatus: 'In Progress' });
        expect(record.createdAt <= record.startedAt && record.startedAt <= DEMO_TIMELINE_ANCHOR).toBe(true);
        expect(record.resolvedAt).toBeNull();
        expect(record.resolutionNotes).toBe('');
      } else {
        expect(record.statusHistory).toHaveLength(3);
        expect(record.statusHistory[2]).toMatchObject({ fromStatus: 'In Progress', toStatus: 'Resolved' });
        expect(record.createdAt <= record.startedAt && record.startedAt <= record.resolvedAt).toBe(true);
        expect(record.resolvedAt.getTime()).toBeLessThanOrEqual(DEMO_TIMELINE_ANCHOR.getTime());
        expect(record.resolutionNotes.length).toBeGreaterThan(20);
      }
    }
  });

  test('independently calculates dashboard expectations from the fixture', () => {
    const started = records.filter((record) => record.startedAt);
    const resolved = records.filter((record) => record.resolvedAt);
    const hours = (milliseconds) => Math.round((milliseconds / 3_600_000) * 100) / 100;
    expect(records.length).toBe(36);
    expect(resolved.length).toBe(14);
    expect(records.filter((record) => record.priority === 'Critical' && record.status !== 'Resolved'))
      .toHaveLength(5);
    expect(Math.round((resolved.length / records.length) * 100 * 100) / 100).toBe(38.89);
    expect(hours(started.reduce((sum, record) => sum + (record.startedAt - record.createdAt), 0) / started.length))
      .toBe(2.25);
    expect(hours(resolved.reduce((sum, record) => sum + (record.resolvedAt - record.createdAt), 0) / resolved.length))
      .toBe(11.45);
  });

  test('rejects missing authorization, production, missing credentials and non-demo email', () => {
    const base = { authorization: 'true', nodeEnv: 'development', email: 'cloudops-demo@example.com', password: 'DemoPassword123' };
    expect(() => validateSeedConfiguration({ ...base, authorization: undefined })).toThrow(/ALLOW_DEMO_SEED/);
    expect(() => validateSeedConfiguration({ ...base, nodeEnv: 'production' })).toThrow(/production/);
    expect(() => validateSeedConfiguration({ ...base, password: undefined })).toThrow(/required/);
    expect(() => validateSeedConfiguration({ ...base, email: 'person@example.com' })).toThrow(/dedicated/);
    expect(validateSeedConfiguration({ ...base, email: 'CLOUDOPS-DEMO@example.com' }).email)
      .toBe('cloudops-demo@example.com');
  });

  test('seed runner rejects missing authorization and production before database connect', async () => {
    const connect = jest.fn();
    const disconnect = jest.fn();
    const dependencies = { connect, disconnect, connection: { readyState: 0 } };
    await expect(runSeed({
      ALLOW_DEMO_SEED: undefined,
      NODE_ENV: 'development',
      DEMO_USER_EMAIL: 'cloudops-demo@example.com',
      DEMO_USER_PASSWORD: 'DemoPassword123',
    }, dependencies)).rejects.toThrow(/ALLOW_DEMO_SEED/);
    await expect(runSeed({
      ALLOW_DEMO_SEED: 'true',
      NODE_ENV: 'production',
      DEMO_USER_EMAIL: 'cloudops-demo@example.com',
      DEMO_USER_PASSWORD: 'DemoPassword123',
    }, dependencies)).rejects.toThrow(/production/);
    expect(connect).not.toHaveBeenCalled();
    expect(disconnect).not.toHaveBeenCalled();
  });

  test('creates dedicated user with bcrypt cost 12, reuses matching account, rejects mismatch', async () => {
    const credentials = { email: 'cloudops-demo@example.com', password: 'DemoPassword123' };
    let created;
    const NewUserModel = {
      findOne: () => ({ select: async () => null }),
      create: async (document) => { created = document; return { _id: owner, ...document }; },
    };
    await getOrCreateDemoUser(credentials, { UserModel: NewUserModel });
    expect(await bcrypt.getRounds(created.passwordHash)).toBe(12);
    expect(created).not.toHaveProperty('password');

    const existing = {
      _id: owner,
      name: DEMO_USER_NAME,
      passwordHash: await bcrypt.hash(credentials.password, 12),
    };
    const ExistingUserModel = {
      findOne: () => ({ select: async (field) => { expect(field).toBe('+passwordHash'); return existing; } }),
      create: jest.fn(),
    };
    await expect(getOrCreateDemoUser(credentials, { UserModel: ExistingUserModel })).resolves.toBe(existing);
    expect(ExistingUserModel.create).not.toHaveBeenCalled();
    await expect(getOrCreateDemoUser({ ...credentials, password: 'OtherPassword123' }, {
      UserModel: ExistingUserModel,
    })).rejects.toThrow(/cannot be verified/);
  });

  test('upserts only the dedicated owner and references and safely rejects foreign conflicts', async () => {
    const MockIncident = makeMockIncidentModel();
    const first = await upsertDemoIncidents(owner, { IncidentModel: MockIncident });
    expect(first.upsertedCount).toBe(36);
    expect(MockIncident.operations).toHaveLength(36);
    expect(MockIncident.operations.every(({ updateOne }) => updateOne.upsert)).toBe(true);
    expect(MockIncident.operations.every(({ updateOne }) => String(updateOne.filter.createdBy) === String(owner))).toBe(true);
    expect(MockIncident.operations.every(({ updateOne }) => typeof updateOne.filter.referenceId === 'string')).toBe(true);
    expect(MockIncident.operations.some((operation) => operation.deleteMany || operation.deleteOne)).toBe(false);
    expect(MockIncident.writeOptions).toMatchObject({ ordered: true, runValidators: true, timestamps: false });

    MockIncident.existing = [{
      referenceId: records[0].referenceId,
      createdBy: new mongoose.Types.ObjectId(),
      createdAt: records[0].createdAt,
    }];
    const priorOperations = MockIncident.operations;
    await expect(upsertDemoIncidents(owner, { IncidentModel: MockIncident }))
      .rejects.toThrow(/belongs to another account/);
    expect(MockIncident.operations).toBe(priorOperations);
  });
});
