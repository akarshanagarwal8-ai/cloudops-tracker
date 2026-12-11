import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const originalCwd = process.cwd();
const isolatedCwd = fs.mkdtempSync(path.join(os.tmpdir(), 'cloudops-jest-'));

process.env.NODE_ENV = 'test';
process.env.PORT = '5000';
process.env.MONGODB_URI = 'mongodb://127.0.0.1:27017/cloudops_test_unit_only';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.JWT_SECRET = 'jest-only-dummy-secret-value-at-least-32-bytes';
process.chdir(isolatedCwd);

globalThis.__cloudopsTestOriginalCwd = originalCwd;
globalThis.__cloudopsTestIsolatedCwd = isolatedCwd;
