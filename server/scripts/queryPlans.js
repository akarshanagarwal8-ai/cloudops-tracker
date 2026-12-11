import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import Incident from '../src/models/Incident.js';
import { generateIncidentReference } from '../src/utils/incidentReference.js';
import {
  connectToIsolatedTestDatabase,
  closeIsolatedTestDatabase,
  createTestDatabaseName,
  validateTestDatabaseUri,
} from '../tests/helpers/database.js';
import { summarizeExplain } from './queryPlanSummary.js';

process.env.NODE_ENV = 'test';
const databaseName = createTestDatabaseName();
let memoryServer;
let uri;

const report = (name, explain, options) => {
  console.log(JSON.stringify(summarizeExplain(name, explain, options)));
};

const priorityPipeline = (ownerId) => [
  { $match: { createdBy: ownerId } },
  {
    $addFields: {
      _priorityRank: {
        $switch: {
          branches: [
            { case: { $eq: ['$priority', 'Low'] }, then: 1 },
            { case: { $eq: ['$priority', 'Medium'] }, then: 2 },
            { case: { $eq: ['$priority', 'High'] }, then: 3 },
            { case: { $eq: ['$priority', 'Critical'] }, then: 4 },
          ],
          default: 0,
        },
      },
    },
  },
  { $sort: { _priorityRank: -1, _id: -1 } },
  { $skip: 10 },
  { $limit: 20 },
];

try {
  memoryServer = await MongoMemoryServer.create({
    binary: { version: '7.0.14', downloadDir: path.join(os.tmpdir(), 'cloudops-mongodb-binaries') },
    instance: { dbName: databaseName },
  });
  uri = memoryServer.getUri(databaseName);
  validateTestDatabaseUri(uri);
  await connectToIsolatedTestDatabase(uri);
  await Incident.createIndexes();
  const ownerA = new mongoose.Types.ObjectId();
  const ownerB = new mongoose.Types.ObjectId();
  const now = new Date('2026-12-01T12:00:00.000Z');
  const records = Array.from({ length: 500 }, (_, index) => {
    const owner = index % 2 ? ownerA : ownerB;
    const createdAt = new Date(now.getTime() - index * 60_000);
    const priorities = ['Low', 'Medium', 'High', 'Critical'];
    return {
      referenceId: generateIncidentReference(createdAt),
      createdBy: owner,
      title: `Representative operations incident ${index}`,
      description: `Representative search phrase ${index} with storage capacity telemetry.`,
      category: ['Infrastructure', 'Network', 'Database', 'Security', 'Application', 'Other'][index % 6],
      priority: priorities[index % priorities.length],
      status: ['Open', 'In Progress', 'Resolved'][index % 3],
      resolutionNotes: '',
      startedAt: null,
      resolvedAt: null,
      statusHistory: [{ fromStatus: null, toStatus: 'Open', changedBy: owner, changedAt: createdAt }],
      createdAt,
      updatedAt: createdAt,
    };
  });
  await Incident.insertMany(records, { ordered: true });

  report('owner_createdAt_desc', await Incident.find({ createdBy: ownerA })
    .sort({ createdAt: -1, _id: -1 }).limit(20).explain('executionStats'));
  report('owner_status_createdAt_desc', await Incident.find({ createdBy: ownerA, status: 'Open' })
    .sort({ createdAt: -1, _id: -1 }).limit(20).explain('executionStats'));
  report('owner_literal_substring_regex', await Incident.find({
    createdBy: ownerA,
    $or: [{ title: /storage capacity/i }, { description: /storage capacity/i }, { referenceId: /storage capacity/i }],
  }).limit(20).explain('executionStats'));
  report('reference_lookup', await Incident.find({ referenceId: records[17].referenceId })
    .limit(1).explain('executionStats'));
  report('owner_createdAt_pagination_sort', await Incident.find({ createdBy: ownerA })
    .sort({ createdAt: -1, _id: -1 }).skip(100).limit(20).explain('executionStats'));

  const pipeline = priorityPipeline(ownerA);
  const priorityExplain = await Incident.aggregate(pipeline).explain('executionStats');
  const finalResults = await Incident.aggregate(pipeline).exec();
  report('owner_semantic_priority_aggregation', priorityExplain, { pipelineResultCount: finalResults.length });
} catch (error) {
  console.error(`Isolated query-plan run failed: ${error.name ?? 'Error'}`);
  process.exitCode = 1;
} finally {
  if (uri && memoryServer) await closeIsolatedTestDatabase(uri, memoryServer);
  else if (memoryServer) await memoryServer.stop();
}
