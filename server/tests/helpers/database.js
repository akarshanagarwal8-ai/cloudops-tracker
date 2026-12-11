import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);

export const createTestDatabaseName = () =>
  `cloudops_test_${randomUUID().replaceAll('-', '')}`;

export const validateTestDatabaseUri = (uri) => {
  if (process.env.NODE_ENV !== 'test' || typeof uri !== 'string') {
    throw new Error('Isolated MongoDB tests require NODE_ENV=test and an explicit local URI.');
  }

  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error('Invalid isolated test database URI.');
  }

  let databaseName;
  try {
    databaseName = decodeURIComponent(parsed.pathname.slice(1));
  } catch {
    throw new Error('Invalid isolated test database name.');
  }
  const port = Number(parsed.port);
  if (
    parsed.protocol !== 'mongodb:' ||
    !LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase()) ||
    parsed.username || parsed.password ||
    !parsed.port || !Number.isInteger(port) || port < 1 || port > 65535 ||
    !/^cloudops_test_[a-f\d]{32}$/.test(databaseName) ||
    /production|prod|atlas/i.test(databaseName)
  ) {
    throw new Error('Refusing a non-local or non-test MongoDB target.');
  }

  return { databaseName, host: parsed.hostname.toLowerCase(), port };
};

export const assertActiveTestDatabaseMatches = (uri, connection = mongoose.connection) => {
  const target = validateTestDatabaseUri(uri);
  if (
    connection.readyState !== 1 ||
    connection.name !== target.databaseName ||
    String(connection.host).toLowerCase() !== target.host ||
    Number(connection.port) !== target.port
  ) {
    throw new Error('Refusing cleanup outside the validated isolated test database.');
  }
  return target;
};

export const connectToIsolatedTestDatabase = async (uri) => {
  const target = validateTestDatabaseUri(uri);
  if (mongoose.connection.readyState !== 0) {
    throw new Error('Mongoose is already connected; refusing to reuse an unknown database.');
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  try {
    assertActiveTestDatabaseMatches(uri);
  } catch (error) {
    await mongoose.disconnect();
    throw error;
  }
  return target;
};

export const clearIsolatedTestDatabase = async (uri) => {
  assertActiveTestDatabaseMatches(uri);
  await mongoose.connection.dropDatabase();
};

export const closeIsolatedTestDatabase = async (uri, memoryServer) => {
  const target = validateTestDatabaseUri(uri);
  const state = mongoose.connection.readyState;
  if (state !== 0 && state !== 1) {
    throw new Error('Refusing cleanup while the MongoDB connection is changing state.');
  }
  if (state === 1) assertActiveTestDatabaseMatches(uri);

  try {
    if (state === 1) await mongoose.connection.dropDatabase();
  } finally {
    if (state === 1 && mongoose.connection.readyState !== 0) await mongoose.disconnect();
    if (memoryServer) await memoryServer.stop();
  }
  return target;
};

export const testConnectionState = () => mongoose.connection.readyState;
