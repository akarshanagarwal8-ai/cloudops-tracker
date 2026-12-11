import { randomUUID } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { jest } from '@jest/globals';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import fs from 'node:fs';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import Incident from '../../src/models/Incident.js';
import User from '../../src/models/User.js';
import { authRateLimiter } from '../../src/middleware/rateLimiter.js';
import { signAccessToken } from '../../src/utils/token.js';
import { generateDemoIncidentRecords, getOrCreateDemoUser, upsertDemoIncidents } from '../../scripts/seedData.js';
import { reconcileIncidentIndexes } from '../../scripts/indexMigration.js';
import {
  clearIsolatedTestDatabase,
  closeIsolatedTestDatabase,
  createTestDatabaseName,
  validateTestDatabaseUri,
} from '../helpers/database.js';
import {
  makeIncidentDocument,
  makeIncidentInput,
  makeObjectId,
  makeResolvedIncidentDocument,
} from '../helpers/fixtures.js';

let memoryServer;
let databaseUri;
let app;
let emailSequence = 0;

const nextEmail = (prefix = 'integration') => `${prefix}-${++emailSequence}@example.com`;
const auth = (token) => ({ Authorization: `Bearer ${token}` });
const getToken = (response) => response.body.data.accessToken;
const getIncident = (response) => response.body.data.incident;

const register = (email = nextEmail(), password = 'CorrectHorseBattery123!') =>
  request(app).post('/api/v1/auth/register').send({ name: '  Integration User  ', email, password });

const createDirectUser = async (email = nextEmail()) => {
  const user = await User.create({
    name: 'Integration User',
    email,
    passwordHash: await bcrypt.hash('DirectTestPassword123!', 4),
  });
  return { user, token: signAccessToken(user._id) };
};

const createThroughApi = async (ownerToken, input = makeIncidentInput()) => {
  const response = await request(app).post('/api/v1/incidents').set(auth(ownerToken)).send(input);
  expect(response.status).toBe(201);
  return response.body.data.incident;
};

const resetLimiterKey = () => {
  for (const key of ['::ffff:127.0.0.1', '127.0.0.1', '::1']) authRateLimiter.resetKey(key);
};

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  const databaseName = createTestDatabaseName();
  memoryServer = await MongoMemoryServer.create({
    binary: {
      version: '7.0.14',
      downloadDir: path.join(os.tmpdir(), 'cloudops-mongodb-binaries'),
    },
    instance: { dbName: databaseName },
  });
  databaseUri = `${memoryServer.getUri(databaseName)}`;
  validateTestDatabaseUri(databaseUri);
  process.env.MONGODB_URI = databaseUri;
  const { createApp } = await import('../../src/app.js');
  app = createApp();
  await mongoose.connect(databaseUri, { serverSelectionTimeoutMS: 10000 });
  await User.createIndexes();
  await Incident.createIndexes();
});

beforeEach(async () => {
  resetLimiterKey();
  await clearIsolatedTestDatabase(databaseUri);
  await User.createIndexes();
  await Incident.createIndexes();
});

afterAll(async () => {
  resetLimiterKey();
  if (memoryServer) await closeIsolatedTestDatabase(databaseUri, memoryServer);
});

describe('backend foundation and HTTP contracts', () => {
  test('early bootstrap selects a fresh dotenv cwd before application configuration is imported', () => {
    expect(process.cwd()).toBe(globalThis.__cloudopsTestIsolatedCwd);
    expect(process.cwd()).not.toBe(globalThis.__cloudopsTestOriginalCwd);
    expect(fs.existsSync(path.join(process.cwd(), '.env'))).toBe(false);
    expect(process.env.MONGODB_URI).toBe(databaseUri);
  });

  test('cleanup refuses mismatched database names, hosts, and ports without dropping or disconnecting', async () => {
    const owner = await createDirectUser();
    const incident = await createThroughApi(owner.token);
    const originalTarget = new URL(databaseUri);
    const wrongNameUri = `mongodb://127.0.0.1:${originalTarget.port}/${createTestDatabaseName()}`;
    const wrongHostUri = `mongodb://localhost:${originalTarget.port}${originalTarget.pathname}`;
    const wrongPortUri = `mongodb://127.0.0.1:${Number(originalTarget.port) + 1}${originalTarget.pathname}`;

    for (const wrongUri of [wrongNameUri, wrongHostUri, wrongPortUri]) {
      await expect(clearIsolatedTestDatabase(wrongUri)).rejects.toThrow(/Refusing cleanup/);
      await expect(closeIsolatedTestDatabase(wrongUri, memoryServer)).rejects.toThrow(/Refusing cleanup/);
      expect(mongoose.connection.readyState).toBe(1);
      expect(await Incident.findById(incident._id).lean()).not.toBeNull();
    }
  });

  test('health reports connected and disconnected states; 404 and centralized 500 are JSON and sanitized', async () => {
    let response = await request(app).get('/api/v1/health');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ success: true, data: { database: 'connected' } });

    response = await request(app).get('/api/v1/no-such-route');
    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ success: false, error: { status: 404 } });
    expect(response.headers['content-type']).toMatch(/application\/json/);

    const secretMarker = 'mongodb://sensitive-user:sensitive-password@example.invalid';
    const originalAggregate = Incident.aggregate;
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    Incident.aggregate = async () => { throw new Error(secretMarker); };
    const direct = await createDirectUser();
    response = await request(app).get('/api/v1/dashboard/stats').set(auth(direct.token));
    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false,
      error: { status: 500, message: 'Internal server error' },
    });
    expect(JSON.stringify(response.body)).not.toContain(secretMarker);
    expect(log).toHaveBeenCalledWith('Request failed with an internal server error');
    Incident.aggregate = originalAggregate;
    log.mockRestore();

    await mongoose.disconnect();
    response = await request(app).get('/api/v1/health');
    expect(response.status).toBe(503);
    expect(response.body).toMatchObject({ success: false, error: { status: 503 } });
    await mongoose.connect(databaseUri, { serverSelectionTimeoutMS: 10000 });
    await User.createIndexes();
    await Incident.createIndexes();
  });

  test('CORS allows configured origin and preflight but omits allow-origin for unknown origin', async () => {
    const allowed = await request(app)
      .options('/api/v1/auth/login')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'content-type,authorization');
    expect(allowed.status).toBe(204);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:5173');
    expect(allowed.headers['access-control-allow-methods']).toContain('POST');

    const denied = await request(app).get('/api/v1/health').set('Origin', 'https://attacker.invalid');
    expect(denied.status).toBe(200);
    expect(denied.headers['access-control-allow-origin']).toBeUndefined();
  });
});

describe('authentication API', () => {
  test('registers normalized user, hashes password, omits hash publicly, logs in and rejects bad credentials', async () => {
    resetLimiterKey();
    const email = nextEmail();
    const response = await register(`  ${email.toUpperCase()}  `);
    expect(response.status).toBe(201);
    expect(response.body.data.user).toMatchObject({ name: 'Integration User', email });
    expect(response.body.data.user).not.toHaveProperty('passwordHash');
    expect(response.body.data).not.toHaveProperty('password');

    const stored = await User.findOne({ email }).select('+passwordHash');
    expect(stored.passwordHash).toBeDefined();
    expect(stored.passwordHash).not.toBe('CorrectHorseBattery123!');
    expect(await bcrypt.getRounds(stored.passwordHash)).toBe(12);
    expect(await bcrypt.compare('CorrectHorseBattery123!', stored.passwordHash)).toBe(true);
    expect(await User.findOne({ email }).then((user) => user.passwordHash)).toBeUndefined();

    const token = getToken(response);
    let profile = await request(app).get('/api/v1/auth/me').set(auth(token));
    expect(profile.status).toBe(200);
    expect(profile.body.data.user).not.toHaveProperty('passwordHash');

    const login = await request(app).post('/api/v1/auth/login').send({
      email: email.toUpperCase(), password: 'CorrectHorseBattery123!',
    });
    expect(login.status).toBe(200);
    expect(login.body.data).toHaveProperty('accessToken');
    expect((await request(app).post('/api/v1/auth/login').send({
      email, password: 'WrongPassword123!',
    })).body.error.message).toBe('Invalid email or password');
    const nonexistent = await request(app).post('/api/v1/auth/login').send({
      email: nextEmail(), password: 'WrongPassword123!',
    });
    expect(nonexistent.status).toBe(401);
    expect(nonexistent.body.error.message).toBe('Invalid email or password');
  });

  test('rejects malformed credentials and enforces password UTF-8 byte boundaries at the API', async () => {
    resetLimiterKey();
    for (const body of [
      { name: '', email: 'valid@example.com', password: 'ValidPassword1' },
      { name: 'Valid', email: 'invalid-email', password: 'ValidPassword1' },
      { name: 'Valid', email: 'valid@example.com', password: '1234567' },
      { name: 'Valid', email: 'valid@example.com', password: 'x'.repeat(73) },
      { name: 'Valid', email: 'valid@example.com', password: String.fromCodePoint(0x1f642).repeat(19) },
      { name: 'Valid', email: 'valid@example.com', password: 'ValidPassword1', role: 'admin' },
    ]) {
      expect((await request(app).post('/api/v1/auth/register').send(body)).status).toBe(400);
    }
    const strictLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'valid@example.com', password: 'ValidPassword1', role: 'admin',
    });
    expect(strictLogin.status).toBe(400);
    const boundary = await request(app).post('/api/v1/auth/register').send({
      name: 'Boundary User', email: nextEmail(), password: String.fromCodePoint(0x1f642).repeat(18),
    });
    expect(boundary.status).toBe(201);
  });

  test('duplicate registration and coordinated concurrent registration preserve the unique account', async () => {
    resetLimiterKey();
    const email = nextEmail();
    expect((await register(email)).status).toBe(201);
    expect((await register(email)).status).toBe(409);
    await expect(User.create({
      name: 'Duplicate Unique Index', email, passwordHash: 'test-only-placeholder-hash',
    })).rejects.toMatchObject({ code: 11000 });

    const concurrentEmail = nextEmail();
    const originalExists = User.exists;
    let arrivals = 0;
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    User.exists = async function existsWithBarrier(filter) {
      const result = await originalExists.call(this, filter);
      if (filter.email === concurrentEmail) {
        arrivals += 1;
        if (arrivals === 2) release();
        await gate;
      }
      return result;
    };
    try {
      const results = await Promise.all([register(concurrentEmail), register(concurrentEmail)]);
      expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
      expect(await User.countDocuments({ email: concurrentEmail })).toBe(1);
    } finally {
      User.exists = originalExists;
    }
  });

  test('protected profile rejects missing, invalid, expired, malformed-subject and deleted-user tokens', async () => {
    const direct = await createDirectUser();
    expect((await request(app).get('/api/v1/auth/me')).status).toBe(401);
    expect((await request(app).get('/api/v1/auth/me').set('Authorization', 'Bearer invalid')).status)
      .toBe(401);
    const expired = jwt.sign({}, process.env.JWT_SECRET, {
      algorithm: 'HS256', subject: String(direct.user._id), expiresIn: -1,
    });
    expect((await request(app).get('/api/v1/auth/me').set(auth(expired))).status).toBe(401);
    const noExpiry = jwt.sign({}, process.env.JWT_SECRET, {
      algorithm: 'HS256', subject: String(direct.user._id),
    });
    expect((await request(app).get('/api/v1/auth/me').set(auth(noExpiry))).status).toBe(401);
    const noSubject = jwt.sign({}, process.env.JWT_SECRET, { algorithm: 'HS256', expiresIn: '24h' });
    expect((await request(app).get('/api/v1/auth/me').set(auth(noSubject))).status).toBe(401);
    const malformedSubject = jwt.sign({}, process.env.JWT_SECRET, {
      algorithm: 'HS256', subject: 'not-an-object-id', expiresIn: '1h',
    });
    expect((await request(app).get('/api/v1/auth/me').set(auth(malformedSubject))).status).toBe(401);
    await User.deleteOne({ _id: direct.user._id });
    expect((await request(app).get('/api/v1/auth/me').set(auth(direct.token))).status).toBe(401);
  });

  test('auth rate limiter enforces its limit and reports 429 without leaking limiter state', async () => {
    resetLimiterKey();
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect((await request(app).post('/api/v1/auth/login').send({})).status).toBe(400);
    }
    const limited = await request(app).post('/api/v1/auth/login').send({});
    expect(limited.status).toBe(429);
    expect(limited.body.error.status).toBe(429);
    resetLimiterKey();
    expect((await request(app).post('/api/v1/auth/login').send({})).status).toBe(400);
  });
});

describe('incident CRUD, validation, ownership and lifecycle', () => {
  test('retries a real reference-index collision then succeeds with a new generated reference', async () => {
    const collisionOwner = await createDirectUser();
    const incidentOwner = await createDirectUser();
    const existing = await createThroughApi(collisionOwner.token);
    const originalSave = Incident.prototype.save;
    const attempts = [];
    Incident.prototype.save = async function saveWithRealReferenceCollision(...args) {
      if (attempts.length === 0) this.referenceId = existing.referenceId;
      attempts.push(this.referenceId);
      return originalSave.apply(this, args);
    };

    let response;
    try {
      response = await request(app).post('/api/v1/incidents').set(auth(incidentOwner.token))
        .send(makeIncidentInput());
    } finally {
      Incident.prototype.save = originalSave;
    }

    expect(attempts).toHaveLength(2);
    expect(attempts[0]).toBe(existing.referenceId);
    expect(attempts[1]).not.toBe(existing.referenceId);
    expect(response.status).toBe(201);
    expect(await Incident.countDocuments({})).toBe(2);
  });

  test('stops after five real reference-index collisions and returns only a sanitized error', async () => {
    const collisionOwner = await createDirectUser();
    const incidentOwner = await createDirectUser();
    const existing = await createThroughApi(collisionOwner.token);
    const originalSave = Incident.prototype.save;
    let attempts = 0;
    Incident.prototype.save = async function saveWithRepeatedRealCollision(...args) {
      this.referenceId = existing.referenceId;
      attempts += 1;
      return originalSave.apply(this, args);
    };

    let response;
    try {
      response = await request(app).post('/api/v1/incidents').set(auth(incidentOwner.token))
        .send(makeIncidentInput());
    } finally {
      Incident.prototype.save = originalSave;
    }

    expect(attempts).toBe(5);
    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      success: false, error: { status: 500, message: 'Internal server error' },
    });
    expect(JSON.stringify(response.body)).not.toContain(existing.referenceId);
    expect(await Incident.countDocuments({})).toBe(1);
  });

  test('creates, lists, retrieves, updates and deletes only for the authenticated owner', async () => {
    const owner = await createDirectUser();
    const other = await createDirectUser();
    const created = await createThroughApi(owner.token);
    expect(created.createdBy).toBe(String(owner.user._id));
    expect(created.status).toBe('Open');
    expect(created.startedAt).toBeNull();
    expect(created.resolvedAt).toBeNull();
    expect(created.resolutionNotes).toBe('');
    expect(created.referenceId).toMatch(/^INC-\d{8}-[A-F0-9]{8}$/);
    expect(created.statusHistory).toHaveLength(1);
    expect(created.statusHistory[0]).toMatchObject({ fromStatus: null, toStatus: 'Open' });
    expect(created.statusHistory[0].changedBy).toBe(String(owner.user._id));
    expect(created.statusHistory[0].changedAt).toBe(created.createdAt);
    expect(created.updatedAt).toBe(created.createdAt);

    const listed = await request(app).get('/api/v1/incidents').set(auth(owner.token));
    expect(listed.status).toBe(200);
    expect(listed.body.data.incidents).toHaveLength(1);
    expect(listed.body.data.pagination.totalItems).toBe(1);
    const otherList = await request(app).get('/api/v1/incidents').set(auth(other.token));
    expect(otherList.body.data.incidents).toHaveLength(0);

    const retrieved = await request(app).get(`/api/v1/incidents/${created._id}`).set(auth(owner.token));
    expect(retrieved.status).toBe(200);
    const updated = await request(app).patch(`/api/v1/incidents/${created._id}`)
      .set(auth(owner.token)).send({ title: 'Updated gateway incident', priority: 'Critical' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.incident).toMatchObject({
      _id: created._id,
      createdBy: created.createdBy,
      referenceId: created.referenceId,
      status: 'Open',
      title: 'Updated gateway incident',
      priority: 'Critical',
    });

    const beforeCrossOwner = await Incident.findById(created._id).lean();
    const foreignGet = await request(app).get(`/api/v1/incidents/${created._id}`).set(auth(other.token));
    const foreignPatch = await request(app).patch(`/api/v1/incidents/${created._id}`)
      .set(auth(other.token)).send({ title: 'Foreign update attempt' });
    const foreignStatus = await request(app).patch(`/api/v1/incidents/${created._id}/status`)
      .set(auth(other.token)).send({ status: 'In Progress' });
    const foreignDelete = await request(app).delete(`/api/v1/incidents/${created._id}`).set(auth(other.token));
    for (const response of [foreignGet, foreignPatch, foreignStatus, foreignDelete]) {
      expect(response.status).toBe(404);
      expect(response.body.error.message).toBe('Incident not found');
    }
    expect(await Incident.findById(created._id).lean()).toMatchObject({
      title: beforeCrossOwner.title,
      createdBy: owner.user._id,
      referenceId: created.referenceId,
      status: 'Open',
      startedAt: beforeCrossOwner.startedAt,
      resolvedAt: beforeCrossOwner.resolvedAt,
    });
    expect((await Incident.findById(created._id).lean()).statusHistory)
      .toEqual(beforeCrossOwner.statusHistory);

    expect((await request(app).delete(`/api/v1/incidents/${created._id}`).set(auth(owner.token))).status)
      .toBe(200);
    expect((await request(app).get(`/api/v1/incidents/${created._id}`).set(auth(owner.token))).status)
      .toBe(404);
  });

  test('rejects malformed IDs, invalid fields, empty updates, operators and server-owned overrides', async () => {
    const owner = await createDirectUser();
    const badId = 'not-an-object-id';
    expect((await request(app).get(`/api/v1/incidents/${badId}`).set(auth(owner.token))).status).toBe(400);
    expect((await request(app).patch(`/api/v1/incidents/${badId}`).set(auth(owner.token)).send({ title: 'Valid title' })).status)
      .toBe(400);
    expect((await request(app).delete(`/api/v1/incidents/${badId}`).set(auth(owner.token))).status).toBe(400);
    expect((await request(app).patch(`/api/v1/incidents/${makeObjectId()}`).set(auth(owner.token)).send({})).status)
      .toBe(400);

    const valid = makeIncidentInput();
    const forbidden = [
      'createdBy', 'referenceId', 'status', 'statusHistory', 'startedAt', 'resolvedAt', 'createdAt',
      'updatedAt', 'resolutionNotes',
    ];
    for (const field of forbidden) {
      expect((await request(app).post('/api/v1/incidents').set(auth(owner.token))
        .send({ ...valid, [field]: 'override' })).status).toBe(400);
      expect((await request(app).patch(`/api/v1/incidents/${makeObjectId()}`).set(auth(owner.token))
        .send({ [field]: 'override' })).status).toBe(400);
    }
    for (const payload of [
      { ...valid, category: 'Unknown' },
      { ...valid, priority: 'Urgent' },
      { ...valid, $set: { status: 'Resolved' } },
      { ...valid, surprise: true },
      { ...valid, title: 'tiny' },
      { ...valid, description: 'too short' },
    ]) {
      expect((await request(app).post('/api/v1/incidents').set(auth(owner.token)).send(payload)).status)
        .toBe(400);
    }
    expect((await request(app).get('/api/v1/incidents?createdBy=64a000000000000000000001')
      .set(auth(owner.token))).status).toBe(400);
    expect((await request(app).get('/api/v1/incidents?status[$ne]=Open').set(auth(owner.token))).status)
      .toBe(400);
  });

  test('Mongoose immutable ownership/reference fields and unique reference index protect persisted records', async () => {
    const owner = await createDirectUser();
    const other = await createDirectUser();
    const created = await createThroughApi(owner.token);
    await Incident.updateOne({ _id: created._id }, {
      $set: { createdBy: other.user._id, referenceId: 'INC-20261211-DEADBEEF' },
    });
    let persisted = await Incident.findById(created._id).lean();
    expect(persisted.createdBy.toString()).toBe(String(owner.user._id));
    expect(persisted.referenceId).toBe(created.referenceId);

    const collision = { ...persisted };
    delete collision._id;
    await expect(Incident.create(collision)).rejects.toMatchObject({ code: 11000 });
    expect(await Incident.countDocuments({ createdBy: owner.user._id })).toBe(1);
  });

  test('runs lifecycle transitions, validates notes and prevents invalid or reopened states', async () => {
    const owner = await createDirectUser();
    const created = await createThroughApi(owner.token);
    const path = `/api/v1/incidents/${created._id}/status`;

    expect((await request(app).patch(path).set(auth(owner.token)).send({ status: 'Resolved', resolutionNotes: 'done' })).status)
      .toBe(409);
    const afterSkippedTransition = await Incident.findById(created._id).lean();
    expect(afterSkippedTransition.status).toBe('Open');
    expect(afterSkippedTransition.statusHistory).toHaveLength(1);
    expect(afterSkippedTransition.statusHistory[0].toStatus).toBe('Open');
    for (const payload of [
      { status: 'Resolved' },
      { status: 'Resolved', resolutionNotes: '   ' },
      { status: 'Resolved', resolutionNotes: 'x'.repeat(2001) },
      { status: 'Open', resolutionNotes: 'not allowed' },
      { status: 'In Progress', createdBy: String(owner.user._id) },
      { status: 'In Progress', extra: true },
    ]) {
      expect((await request(app).patch(path).set(auth(owner.token)).send(payload)).status).toBe(400);
    }

    const startedResponse = await request(app).patch(path).set(auth(owner.token))
      .send({ status: 'In Progress' });
    expect(startedResponse.status).toBe(200);
    const started = startedResponse.body.data.incident;
    expect(started.startedAt).not.toBeNull();
    expect(started.resolvedAt).toBeNull();
    expect(started.statusHistory).toHaveLength(2);
    expect(started.statusHistory[1]).toMatchObject({
      fromStatus: 'Open', toStatus: 'In Progress', changedBy: String(owner.user._id),
    });
    expect(started.startedAt).toBe(started.statusHistory[1].changedAt);

    for (const status of ['In Progress', 'Open']) {
      expect((await request(app).patch(path).set(auth(owner.token)).send({ status })).status).toBe(409);
    }
    const resolvedResponse = await request(app).patch(path).set(auth(owner.token))
      .send({ status: 'Resolved', resolutionNotes: '  Connection pool limits were corrected.  ' });
    expect(resolvedResponse.status).toBe(200);
    const resolved = resolvedResponse.body.data.incident;
    expect(resolved.resolutionNotes).toBe('Connection pool limits were corrected.');
    expect(resolved.startedAt).toBe(started.startedAt);
    expect(resolved.resolvedAt).toBe(resolved.statusHistory[2].changedAt);
    expect(resolved.statusHistory).toHaveLength(3);
    expect(resolved.statusHistory.map(({ fromStatus, toStatus }) => [fromStatus, toStatus]))
      .toEqual([[null, 'Open'], ['Open', 'In Progress'], ['In Progress', 'Resolved']]);
    expect(resolved.statusHistory.every((entry) => entry.changedBy === String(owner.user._id))).toBe(true);
    for (const status of ['Open', 'In Progress', 'Resolved']) {
      expect((await request(app).patch(path).set(auth(owner.token)).send({
        status,
        ...(status === 'Resolved' ? { resolutionNotes: 'Another resolution attempt.' } : {}),
      })).status).toBe(409);
    }
    const afterRejectedTransitions = await Incident.findById(created._id).lean();
    expect(afterRejectedTransitions.status).toBe('Resolved');
    expect(afterRejectedTransitions.resolutionNotes).toBe('Connection pool limits were corrected.');
    expect(afterRejectedTransitions.statusHistory.map((entry) => ({
      ...entry, changedAt: entry.changedAt.toISOString(), changedBy: entry.changedBy.toString(),
    }))).toEqual(resolved.statusHistory);
  });

  test('returns safe 404 when ownership is lost or the incident is deleted after lifecycle read', async () => {
    const owner = await createDirectUser();
    const replacementOwner = await createDirectUser();

    for (const race of ['delete', 'reassign']) {
      const created = await createThroughApi(owner.token);
      const originalFindOneAndUpdate = Incident.findOneAndUpdate;
      let injected = false;
      Incident.findOneAndUpdate = function changeRecordBetweenReadAndWrite(filter, ...rest) {
        const query = originalFindOneAndUpdate.call(this, filter, ...rest);
        return {
          lean: async (...leanArgs) => {
            if (!injected && filter._id?.toString() === created._id && filter.status === 'Open') {
              injected = true;
              if (race === 'delete') {
                await Incident.collection.deleteOne({ _id: new mongoose.Types.ObjectId(created._id) });
              } else {
                await Incident.collection.updateOne(
                  { _id: new mongoose.Types.ObjectId(created._id) }, { $set: { createdBy: replacementOwner.user._id } },
                );
              }
            }
            return query.lean(...leanArgs);
          },
        };
      };
      let response;
      try {
        response = await request(app).patch(`/api/v1/incidents/${created._id}/status`)
          .set(auth(owner.token)).send({ status: 'In Progress' });
      } finally {
        Incident.findOneAndUpdate = originalFindOneAndUpdate;
      }
      expect(injected).toBe(true);
      expect(response.status).toBe(404);
      expect(response.body.error.message).toBe('Incident not found');
      const persisted = await Incident.findById(created._id).lean();
      if (race === 'delete') {
        expect(persisted).toBeNull();
      } else {
        expect(persisted.createdBy.toString()).toBe(String(replacementOwner.user._id));
        expect(persisted.status).toBe('Open');
        expect(persisted.statusHistory).toHaveLength(1);
      }
    }
  });

  test('coordinates concurrent lifecycle readers; one transition wins and four conflict without sleeps', async () => {
    const owner = await createDirectUser();
    const created = await createThroughApi(owner.token);
    const originalFindOne = Incident.findOne;
    const expectedReaders = 5;
    let readers = 0;
    let release;
    const readBarrier = new Promise((resolve) => { release = resolve; });
    Incident.findOne = function coordinatedFindOne(...args) {
      if (readers >= expectedReaders) return originalFindOne.apply(this, args);
      const query = originalFindOne.apply(this, args);
      return {
        lean: async (...leanArgs) => {
          const current = await query.lean(...leanArgs);
          readers += 1;
          if (readers === expectedReaders) release();
          await readBarrier;
          return current;
        },
      };
    };
    try {
      const responses = await Promise.all(Array.from({ length: expectedReaders }, () =>
        request(app).patch(`/api/v1/incidents/${created._id}/status`)
          .set(auth(owner.token)).send({ status: 'In Progress' })));
      expect(readers).toBe(expectedReaders);
      expect(responses.filter((response) => response.status === 200)).toHaveLength(1);
      expect(responses.map((response) => response.status).sort()).toEqual([200, 409, 409, 409, 409]);
      const finalRecord = await Incident.findById(created._id).lean();
      expect(finalRecord.status).toBe('In Progress');
      expect(finalRecord.statusHistory).toHaveLength(2);
      expect(finalRecord.statusHistory[1]).toMatchObject({
        fromStatus: 'Open', toStatus: 'In Progress', changedBy: owner.user._id,
        changedAt: finalRecord.startedAt,
      });
      expect(finalRecord.createdBy.toString()).toBe(String(owner.user._id));
      expect(finalRecord.referenceId).toBe(created.referenceId);
    } finally {
      Incident.findOne = originalFindOne;
    }
  });
});

describe('incident search, filters, sorting and pagination', () => {
  test('searches title, description and reference literally and combines filters with owner scope', async () => {
    const owner = await createDirectUser();
    const other = await createDirectUser();
    const first = makeIncidentDocument(owner.user._id, {
      title: 'Database connection pool exhausted',
      description: 'The Connection Pool exceeded its configured maximum during peak traffic.',
      category: 'Database', priority: 'Critical', status: 'Open',
    });
    const second = makeIncidentDocument(owner.user._id, {
      title: 'DNS route unstable', description: 'A regional resolver failed intermittently.',
      category: 'Network', priority: 'High', status: 'In Progress',
    });
    const escapedLiteral = makeIncidentDocument(owner.user._id, {
      title: 'Literal [west] and \\volume path',
      description: 'A literal bracket and backslash appeared in a resource label.',
    });
    const foreign = makeIncidentDocument(other.user._id, {
      title: 'Database connection pool foreign record', category: 'Database',
    });
    await Incident.create([first, second, escapedLiteral, foreign]);
    const escapedLiteralStored = await Incident.findOne({ referenceId: escapedLiteral.referenceId }).lean();

    let response = await request(app).get('/api/v1/incidents?search=CONNECTION%20POOL')
      .set(auth(owner.token));
    expect(response.status).toBe(200);
    expect(response.body.data.incidents).toHaveLength(1);
    expect(response.body.data.incidents[0].title).toBe(first.title);

    response = await request(app).get(`/api/v1/incidents?search=${first.referenceId.slice(-6)}`)
      .set(auth(owner.token));
    expect(response.body.data.incidents.map((item) => item.referenceId)).toContain(first.referenceId);

    response = await request(app).get('/api/v1/incidents?status=Open&category=Database&priority=Critical')
      .set(auth(owner.token));
    expect(response.body.data.pagination.totalItems).toBe(1);
    expect(response.body.data.incidents[0].createdBy).toBe(String(owner.user._id));

    response = await request(app).get('/api/v1/incidents?search=a.*').set(auth(owner.token));
    expect(response.body.data.pagination.totalItems).toBe(0);
    for (const literal of ['[west]', '\\volume']) {
      response = await request(app).get('/api/v1/incidents').query({ search: literal }).set(auth(owner.token));
      expect(response.status).toBe(200);
      expect(response.body.data.incidents.map((item) => item._id)).toContain(escapedLiteralStored._id.toString());
    }
  });

  test('paginates bounded results, reports empty/out-of-range metadata and sorts timestamps/title deterministically', async () => {
    const owner = await createDirectUser();
    const baseline = new Date('2026-12-01T10:00:00.000Z');
    const records = Array.from({ length: 5 }, (_, index) => makeIncidentDocument(owner.user._id, {
      title: `Gateway incident number ${index}`,
      createdAt: new Date(baseline.getTime() + index * 60_000),
      updatedAt: new Date(baseline.getTime() + index * 60_000),
    }));
    await Incident.create(records);

    const pageOne = await request(app).get('/api/v1/incidents?page=1&limit=2&sortBy=createdAt&sortOrder=asc')
      .set(auth(owner.token));
    const pageTwo = await request(app).get('/api/v1/incidents?page=2&limit=2&sortBy=createdAt&sortOrder=asc')
      .set(auth(owner.token));
    expect(pageOne.body.data.pagination).toMatchObject({
      page: 1, limit: 2, totalItems: 5, totalPages: 3, hasNextPage: true, hasPreviousPage: false,
    });
    expect(pageTwo.body.data.pagination).toMatchObject({ page: 2, hasNextPage: true, hasPreviousPage: true });
    expect(pageOne.body.data.incidents.map((item) => item._id))
      .not.toEqual(expect.arrayContaining(pageTwo.body.data.incidents.map((item) => item._id)));
    const outOfRange = await request(app).get('/api/v1/incidents?page=7&limit=2').set(auth(owner.token));
    expect(outOfRange.body.data.incidents).toEqual([]);
    expect(outOfRange.body.data.pagination).toMatchObject({ totalItems: 5, hasNextPage: false, hasPreviousPage: true });
    const emptyOwner = await createDirectUser();
    const empty = await request(app).get('/api/v1/incidents').set(auth(emptyOwner.token));
    expect(empty.body.data.pagination).toMatchObject({ totalItems: 0, totalPages: 0, hasNextPage: false, hasPreviousPage: false });

    const invalidQueries = [
      'page=0', 'page=-1', 'page=1.2', 'page=10001', 'limit=0', 'limit=101',
      'page=1&page=2', 'filter[status]=Open', 'status[$ne]=Open', 'unknown=x',
      `createdBy=${owner.user._id}`, 'sortBy=createdBy', 'sortOrder=forward',
    ];
    for (const query of invalidQueries) {
      expect((await request(app).get(`/api/v1/incidents?${query}`).set(auth(owner.token))).status)
        .toBe(400);
    }
  });

  test('semantic priority sort asc/desc and deterministic _id tie-break return correct severity order', async () => {
    const owner = await createDirectUser();
    const createdAt = new Date('2026-12-02T10:00:00.000Z');
    await Incident.create([
      makeIncidentDocument(owner.user._id, { title: 'Priority low record', priority: 'Low', createdAt }),
      makeIncidentDocument(owner.user._id, { title: 'Priority high first', priority: 'High', createdAt }),
      makeIncidentDocument(owner.user._id, { title: 'Priority medium record', priority: 'Medium', createdAt }),
      makeIncidentDocument(owner.user._id, { title: 'Priority critical record', priority: 'Critical', createdAt }),
      makeIncidentDocument(owner.user._id, { title: 'Priority high second', priority: 'High', createdAt }),
    ]);
    const desc = await request(app).get('/api/v1/incidents?sortBy=priority&sortOrder=desc')
      .set(auth(owner.token));
    expect(desc.body.data.incidents.map((item) => item.priority))
      .toEqual(['Critical', 'High', 'High', 'Medium', 'Low']);
    const highIds = desc.body.data.incidents.filter((item) => item.priority === 'High').map((item) => item._id);
    expect(highIds).toEqual([...highIds].sort().reverse());
    const asc = await request(app).get('/api/v1/incidents?sortBy=priority&sortOrder=asc')
      .set(auth(owner.token));
    expect(asc.body.data.incidents.map((item) => item.priority))
      .toEqual(['Low', 'Medium', 'High', 'High', 'Critical']);
    const ascendingHighIds = asc.body.data.incidents.filter((item) => item.priority === 'High').map((item) => item._id);
    expect(ascendingHighIds).toEqual([...ascendingHighIds].sort());
  });

  test('equal-timestamp pagination uses the _id tie-break without boundary duplicates', async () => {
    const owner = await createDirectUser();
    const createdAt = new Date('2026-12-03T10:00:00.000Z');
    await Incident.create(Array.from({ length: 4 }, (_, index) => makeIncidentDocument(owner.user._id, {
      title: `Equal timestamp page boundary ${index}`,
      createdAt,
      updatedAt: createdAt,
    })));
    const firstPage = await request(app).get('/api/v1/incidents?page=1&limit=2&sortBy=createdAt&sortOrder=asc')
      .set(auth(owner.token));
    const secondPage = await request(app).get('/api/v1/incidents?page=2&limit=2&sortBy=createdAt&sortOrder=asc')
      .set(auth(owner.token));
    const allIds = [...firstPage.body.data.incidents, ...secondPage.body.data.incidents]
      .map((incident) => incident._id);
    const persistedIds = (await Incident.find({ createdBy: owner.user._id }).distinct('_id'))
      .map(String).sort();
    expect(allIds).toEqual(persistedIds);
    expect(new Set(allIds).size).toBe(4);
  });
});

describe('owner-scoped dashboard aggregation', () => {
  test('calculates counts/rates/durations from persisted fixtures and excludes another owner', async () => {
    const owner = await createDirectUser();
    const other = await createDirectUser();
    const base = new Date('2026-12-01T00:00:00.000Z');
    const open = makeIncidentDocument(owner.user._id, {
      createdAt: base, updatedAt: base, priority: 'Critical', category: 'Security',
    });
    const inProgress = makeIncidentDocument(owner.user._id, {
      createdAt: base, updatedAt: new Date(base.getTime() + 2 * 3_600_000),
      status: 'In Progress', startedAt: new Date(base.getTime() + 2 * 3_600_000), priority: 'High', category: 'Network',
      statusHistory: [
        { fromStatus: null, toStatus: 'Open', changedBy: owner.user._id, changedAt: base },
        { fromStatus: 'Open', toStatus: 'In Progress', changedBy: owner.user._id, changedAt: new Date(base.getTime() + 2 * 3_600_000) },
      ],
    });
    const resolvedA = makeResolvedIncidentDocument(owner.user._id, {
      createdAt: base, priority: 'Critical', category: 'Database',
    });
    const resolvedB = makeResolvedIncidentDocument(owner.user._id, {
      createdAt: base, priority: 'Low', category: 'Application',
    });
    resolvedA.startedAt = new Date(base.getTime() + 1 * 3_600_000);
    resolvedA.resolvedAt = new Date(base.getTime() + 4 * 3_600_000);
    resolvedA.updatedAt = resolvedA.resolvedAt;
    resolvedA.statusHistory[1].changedAt = resolvedA.startedAt;
    resolvedA.statusHistory[2].changedAt = resolvedA.resolvedAt;
    resolvedB.startedAt = new Date(base.getTime() + 3 * 3_600_000);
    resolvedB.resolvedAt = new Date(base.getTime() + 8 * 3_600_000);
    resolvedB.updatedAt = resolvedB.resolvedAt;
    resolvedB.statusHistory[1].changedAt = resolvedB.startedAt;
    resolvedB.statusHistory[2].changedAt = resolvedB.resolvedAt;
    const foreign = makeResolvedIncidentDocument(other.user._id);
    await Incident.create([open, inProgress, resolvedA, resolvedB, foreign]);

    const response = await request(app).get('/api/v1/dashboard/stats').set(auth(owner.token));
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      totalIncidents: 4,
      statusCounts: { Open: 1, 'In Progress': 1, Resolved: 2 },
      priorityCounts: { Low: 1, Medium: 0, High: 1, Critical: 2 },
      categoryCounts: { Infrastructure: 0, Network: 1, Database: 1, Security: 1, Application: 1, Other: 0 },
      criticalUnresolved: 1,
      resolutionRate: 50,
      averageTimeToStartHours: 2,
      meanTimeToResolutionHours: 6,
    });
    expect(response.body.data.recentIncidents.length).toBeLessThanOrEqual(5);
    expect(response.body.data.recentIncidents.every((item) => !('createdBy' in item))).toBe(true);
  });

  test('returns zero-filled empty dashboard, null duration values and rejects missing/invalid auth or query overrides', async () => {
    const owner = await createDirectUser();
    const empty = await request(app).get('/api/v1/dashboard/stats').set(auth(owner.token));
    expect(empty.body.data).toMatchObject({
      totalIncidents: 0,
      statusCounts: { Open: 0, 'In Progress': 0, Resolved: 0 },
      priorityCounts: { Low: 0, Medium: 0, High: 0, Critical: 0 },
      categoryCounts: { Infrastructure: 0, Network: 0, Database: 0, Security: 0, Application: 0, Other: 0 },
      criticalUnresolved: 0,
      resolutionRate: 0,
      averageTimeToStartHours: null,
      meanTimeToResolutionHours: null,
      recentIncidents: [],
    });
    expect((await request(app).get('/api/v1/dashboard/stats')).status).toBe(401);
    expect((await request(app).get('/api/v1/dashboard/stats').set('Authorization', 'Bearer broken')).status)
      .toBe(401);
    expect((await request(app).get('/api/v1/dashboard/stats?owner=64a000000000000000000001')
      .set(auth(owner.token))).status).toBe(400);
    expect((await request(app).get('/api/v1/dashboard/stats?createdBy=64a000000000000000000001')
      .set(auth(owner.token))).status).toBe(400);
  });

  test('excludes missing, invalid and chronologically impossible duration timestamps; limits recent to five', async () => {
    const owner = await createDirectUser();
    const base = makeIncidentDocument(owner.user._id, { createdAt: new Date('2026-11-30T10:00:00.000Z') });
    const invalidStarted = { ...base, referenceId: 'INC-20261201-FFEEDD01', title: 'Invalid start timestamp' };
    invalidStarted.startedAt = 'not-a-date';
    const invalidResolved = {
      ...makeIncidentDocument(owner.user._id, { status: 'Resolved', priority: 'High', createdAt: new Date('2026-11-30T09:00:00.000Z') }),
      referenceId: 'INC-20261201-FFEEDD02', title: 'Invalid resolution timestamp',
    };
    invalidResolved.startedAt = new Date(invalidResolved.createdAt.getTime() - 1000);
    invalidResolved.resolvedAt = 'not-a-date';
    const validRecent = Array.from({ length: 7 }, (_, index) => makeIncidentDocument(owner.user._id, {
      title: `Recent dashboard incident ${index}`,
      createdAt: new Date(Date.UTC(2026, 11, 1, 0, index)),
      updatedAt: new Date(Date.UTC(2026, 11, 1, 0, index)),
    }));
    await Incident.collection.insertMany([invalidStarted, invalidResolved, ...validRecent]);

    const response = await request(app).get('/api/v1/dashboard/stats').set(auth(owner.token));
    expect(response.status).toBe(200);
    expect(response.body.data.averageTimeToStartHours).toBeNull();
    expect(response.body.data.meanTimeToResolutionHours).toBeNull();
    expect(response.body.data.recentIncidents).toHaveLength(5);
    expect(response.body.data.recentIncidents.map((item) => item.title))
      .toEqual(['Recent dashboard incident 6', 'Recent dashboard incident 5', 'Recent dashboard incident 4', 'Recent dashboard incident 3', 'Recent dashboard incident 2']);
    expect(Object.keys(response.body.data.recentIncidents[0]).sort())
      .toEqual(['id', 'referenceId', 'title', 'category', 'priority', 'status', 'createdAt', 'updatedAt'].sort());
  });
});

describe('safe incident index reconciliation', () => {
  test('builds and verifies replacement indexes before removing only exact obsolete indexes', async () => {
    const owner = await createDirectUser();
    await Incident.collection.dropIndexes();
    await Incident.collection.createIndex({ referenceId: 1 }, { name: 'referenceId_1', unique: true });
    await Incident.collection.createIndex(
      { createdBy: 1, createdAt: -1 }, { name: 'createdBy_1_createdAt_-1' },
    );
    await Incident.collection.createIndex(
      { createdBy: 1, status: 1 }, { name: 'createdBy_1_status_1' },
    );
    await Incident.collection.createIndex({ title: 1 }, { name: 'operator_owned_title_lookup' });
    await Incident.collection.insertMany([
      makeIncidentDocument(owner.user._id, { title: 'Index migration record one' }),
      makeIncidentDocument(owner.user._id, { title: 'Index migration record two' }),
    ]);

    const resultingIndexes = await reconcileIncidentIndexes(Incident.collection);
    const catalog = await Incident.collection.indexes();
    const names = catalog.map(({ name }) => name);
    expect(names).toContain('referenceId_1');
    expect(names).toContain('createdBy_1_createdAt_-1__id_-1');
    expect(names).toContain('createdBy_1_status_1_createdAt_-1__id_-1');
    expect(names).toContain('operator_owned_title_lookup');
    expect(names).not.toContain('createdBy_1_createdAt_-1');
    expect(names).not.toContain('createdBy_1_status_1');
    expect(catalog.find(({ name }) => name === 'referenceId_1').unique).toBe(true);
    expect(resultingIndexes).toHaveLength(names.length);
    expect(await Incident.countDocuments({})).toBe(2);
  });

  test('duplicate reference preflight aborts before index changes or obsolete-index removal', async () => {
    const owner = await createDirectUser();
    await Incident.collection.dropIndexes();
    await Incident.collection.createIndex(
      { createdBy: 1, createdAt: -1 }, { name: 'createdBy_1_createdAt_-1' },
    );
    const duplicate = makeIncidentDocument(owner.user._id, {
      referenceId: 'INC-20261211-DEADC0DE', title: 'Duplicate reference one',
    });
    await Incident.collection.insertMany([
      duplicate,
      { ...duplicate, _id: new mongoose.Types.ObjectId(), title: 'Duplicate reference two' },
    ]);
    await expect(reconcileIncidentIndexes(Incident.collection)).rejects.toThrow(/Duplicate incident references/);
    const names = (await Incident.collection.indexes()).map(({ name }) => name);
    expect(names).toContain('createdBy_1_createdAt_-1');
    expect(names).not.toContain('referenceId_1');
    expect(await Incident.countDocuments({})).toBe(2);
  });

  test('refuses a non-unique reference index and retains all obsolete indexes', async () => {
    await Incident.collection.dropIndexes();
    await Incident.collection.createIndex({ referenceId: 1 }, { name: 'referenceId_1' });
    await Incident.collection.createIndex(
      { createdBy: 1, createdAt: -1 }, { name: 'createdBy_1_createdAt_-1' },
    );
    await expect(reconcileIncidentIndexes(Incident.collection)).rejects.toThrow(/without uniqueness/);
    const names = (await Incident.collection.indexes()).map(({ name }) => name);
    expect(names).toContain('createdBy_1_createdAt_-1');
    expect((await Incident.collection.indexes()).find(({ name }) => name === 'referenceId_1').unique)
      .not.toBe(true);
  });

  test('does not drop obsolete or unrelated indexes when a required index name conflicts', async () => {
    await Incident.collection.dropIndexes();
    await Incident.collection.createIndex({ referenceId: 1 }, { name: 'referenceId_1', unique: true });
    await Incident.collection.createIndex(
      { createdBy: 1, createdAt: -1, _id: -1 },
      { name: 'createdBy_1_createdAt_-1__id_-1' },
    );
    await Incident.collection.createIndex(
      { title: 1 }, { name: 'createdBy_1_status_1_createdAt_-1__id_-1' },
    );
    await Incident.collection.createIndex(
      { createdBy: 1, status: 1 }, { name: 'createdBy_1_status_1' },
    );
    await Incident.collection.createIndex({ description: 1 }, { name: 'operator_owned_description_lookup' });

    await expect(reconcileIncidentIndexes(Incident.collection)).rejects.toThrow(/conflicting definition/);
    const names = (await Incident.collection.indexes()).map(({ name }) => name);
    expect(names).toContain('createdBy_1_status_1');
    expect(names).toContain('operator_owned_description_lookup');
  });

  test('retains an unexpected obsolete-name definition instead of dropping it', async () => {
    await Incident.collection.dropIndexes();
    await Incident.collection.createIndex({ referenceId: 1 }, { name: 'referenceId_1', unique: true });
    await Incident.collection.createIndex(
      { createdBy: 1, createdAt: -1, _id: -1 },
      { name: 'createdBy_1_createdAt_-1__id_-1' },
    );
    await Incident.collection.createIndex(
      { createdBy: 1, status: 1, createdAt: -1, _id: -1 },
      { name: 'createdBy_1_status_1_createdAt_-1__id_-1' },
    );
    await Incident.collection.createIndex({ title: 1 }, { name: 'createdBy_1_status_1' });
    await expect(reconcileIncidentIndexes(Incident.collection)).rejects.toThrow(/unexpected definition/);
    expect((await Incident.collection.indexes()).map(({ name }) => name))
      .toContain('createdBy_1_status_1');
  });
});

describe('demo seed integration and data safety', () => {
  test('persists 36 records, preserves unrelated incidents, and reruns with stable IDs/references', async () => {
    const demoEmail = `cloudops-demo+${randomUUID().slice(0, 8)}@example.com`;
    const password = 'SeedIntegrationPassword123!';
    const demoUser = await getOrCreateDemoUser({ email: demoEmail, password });
    const manualOwner = await createDirectUser();
    const unrelatedDemoIncident = await Incident.create(makeIncidentDocument(demoUser._id, {
      title: 'Manually created demo account incident',
    }));
    const unrelatedOwnerIncident = await Incident.create(makeIncidentDocument(manualOwner.user._id, {
      title: 'Another account incident',
    }));
    const generated = generateDemoIncidentRecords(demoUser._id);
    const first = await upsertDemoIncidents(demoUser._id);
    expect(first.upsertedCount).toBe(36);
    const before = await Incident.find({ createdBy: demoUser._id, referenceId: { $in: generated.map((row) => row.referenceId) } })
      .sort({ referenceId: 1 }).lean();
    expect(before).toHaveLength(36);
    const second = await upsertDemoIncidents(demoUser._id);
    expect(second.upsertedCount).toBe(0);
    expect(second.modifiedCount).toBe(0);
    const after = await Incident.find({ createdBy: demoUser._id, referenceId: { $in: generated.map((row) => row.referenceId) } })
      .sort({ referenceId: 1 }).lean();
    expect(after.map((row) => String(row._id))).toEqual(before.map((row) => String(row._id)));
    expect(after.map((row) => row.referenceId)).toEqual(before.map((row) => row.referenceId));
    expect(await Incident.exists({ _id: unrelatedDemoIncident._id })).toBeTruthy();
    expect(await Incident.exists({ _id: unrelatedOwnerIncident._id })).toBeTruthy();
    expect(await Incident.countDocuments({ createdBy: demoUser._id })).toBe(37);
    expect(await Incident.countDocuments({ createdBy: manualOwner.user._id })).toBe(1);
    const reused = await getOrCreateDemoUser({ email: demoEmail, password });
    expect(String(reused._id)).toBe(String(demoUser._id));
    await expect(getOrCreateDemoUser({ email: demoEmail, password: 'DifferentPassword123!' }))
      .rejects.toThrow(/cannot be verified/);
    const stillStored = await User.findById(demoUser._id).select('+passwordHash');
    expect(await bcrypt.compare(password, stillStored.passwordHash)).toBe(true);
  });

  test('rejects account adoption, foreign references and conflicting creation timestamps without writes', async () => {
    const demo = await createDirectUser('cloudops-demo+conflict@example.com');
    await expect(getOrCreateDemoUser({ email: demo.user.email, password: 'WrongPassword123!' }))
      .rejects.toThrow(/cannot be verified/);

    const foreign = await createDirectUser();
    const intended = generateDemoIncidentRecords(demo.user._id);
    const foreignRecord = {
      ...intended[0],
      createdBy: foreign.user._id,
      statusHistory: intended[0].statusHistory.map((entry) => ({ ...entry, changedBy: foreign.user._id })),
    };
    await Incident.create(foreignRecord);
    await expect(upsertDemoIncidents(demo.user._id)).rejects.toThrow(/belongs to another account/);
    expect(await Incident.countDocuments({ createdBy: demo.user._id })).toBe(0);

    await Incident.deleteOne({ createdBy: foreign.user._id, referenceId: intended[0].referenceId });
    const conflictingDate = new Date(intended[1].createdAt.getTime() + 60_000);
    await Incident.create({ ...intended[1], createdAt: conflictingDate });
    await expect(upsertDemoIncidents(demo.user._id)).rejects.toThrow(/conflicting record data/);
    expect(await Incident.countDocuments({ createdBy: demo.user._id })).toBe(1);
  });

  test('handles concurrent dedicated-account creation using the unique email index', async () => {
    const email = `cloudops-demo+race-${randomUUID().slice(0, 8)}@example.com`;
    const credentials = { email, password: 'RaceTestPassword123!' };
    const originalFindOne = User.findOne;
    let arrivals = 0;
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    User.findOne = function findOneWithBarrier(...args) {
      const query = originalFindOne.apply(this, args);
      return {
        select: async (...selectArgs) => {
          const result = await query.select(...selectArgs);
          if (args[0]?.email === email) {
            arrivals += 1;
            if (arrivals === 2) release();
            await gate;
          }
          return result;
        },
      };
    };
    try {
      const results = await Promise.allSettled([
        getOrCreateDemoUser(credentials),
        getOrCreateDemoUser(credentials),
      ]);
      expect(arrivals).toBe(2);
      expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
      expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
      expect(results.find((result) => result.status === 'rejected').reason.name).toBe('DemoSeedError');
      expect(await User.countDocuments({ email })).toBe(1);
    } finally {
      User.findOne = originalFindOne;
    }
  });

  test('recovers a real partial ordered bulk write and safely stops on a preflight/write race', async () => {
    const demo = await getOrCreateDemoUser({
      email: `cloudops-demo+racewrite-${randomUUID().slice(0, 6)}@example.com`,
      password: 'RaceWritePassword123!',
    });
    const foreign = await createDirectUser();
    const records = generateDemoIncidentRecords(demo._id);
    const originalBulkWrite = Incident.bulkWrite;
    let injected = false;
    Incident.bulkWrite = async function bulkWriteWithReferenceRace(operations, options) {
      if (!injected) {
        injected = true;
        await originalBulkWrite.call(this, operations.slice(0, 5), options);
        const conflict = {
          ...records[5],
          createdBy: foreign.user._id,
          statusHistory: records[5].statusHistory.map((entry) => ({ ...entry, changedBy: foreign.user._id })),
        };
        await new Incident(conflict).save({ timestamps: false });
      }
      return originalBulkWrite.call(this, operations, options);
    };
    try {
      await expect(upsertDemoIncidents(demo._id)).rejects.toThrow(/reference collision/);
    } finally {
      Incident.bulkWrite = originalBulkWrite;
    }
    expect(await Incident.countDocuments({ createdBy: demo._id })).toBe(5);
    expect(await Incident.countDocuments({ createdBy: foreign.user._id, referenceId: records[5].referenceId })).toBe(1);
    await expect(upsertDemoIncidents(demo._id)).rejects.toThrow(/belongs to another account/);
    await Incident.deleteOne({ createdBy: foreign.user._id, referenceId: records[5].referenceId });
    const recovered = await upsertDemoIncidents(demo._id);
    expect(recovered.upsertedCount).toBe(31);
    expect(await Incident.countDocuments({ createdBy: demo._id })).toBe(36);
  });
});
