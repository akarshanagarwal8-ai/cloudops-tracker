import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { env } from '../src/config/env.js';
import {
  DemoSeedError,
  getOrCreateDemoUser,
  upsertDemoIncidents,
  validateSeedConfiguration,
} from './seedData.js';

export const runSeed = async (
  environment = process.env,
  { connect = connectDatabase, disconnect = disconnectDatabase, connection = mongoose.connection } = {},
) => {
  const credentials = validateSeedConfiguration({
    authorization: environment.ALLOW_DEMO_SEED,
    nodeEnv: environment.NODE_ENV ?? env.NODE_ENV,
    email: environment.DEMO_USER_EMAIL,
    password: environment.DEMO_USER_PASSWORD,
  });

  try {
    await connect();
    const demoUser = await getOrCreateDemoUser(credentials);
    const result = await upsertDemoIncidents(demoUser._id);
    console.info(
      `Demo seed completed: ${result.upsertedCount ?? 0} inserted and ${result.modifiedCount ?? 0} refreshed; existing demo records were reused.`,
    );
    return result;
  } finally {
    if (connection.readyState !== 0) await disconnect();
  }
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  runSeed().catch((error) => {
    if (error instanceof DemoSeedError) {
      console.error(error.message);
    } else {
      console.error('Demo seed failed; database details and credentials were not logged.');
    }
    process.exitCode = 1;
  });
}
