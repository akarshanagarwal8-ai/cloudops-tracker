import { createHash } from 'node:crypto';
import bcrypt from 'bcryptjs';
import Incident from '../src/models/Incident.js';
import User from '../src/models/User.js';
import { registerSchema } from '../src/validators/auth.validator.js';
import {
  INCIDENT_CATEGORIES,
  INCIDENT_PRIORITIES,
  INCIDENT_STATUSES,
} from '../src/constants/incident.constants.js';

export const DEMO_USER_NAME = 'CloudOps Tracker Demo Account';
export const DEMO_TIMELINE_ANCHOR = new Date('2026-12-11T23:59:59.000Z');
export const DEMO_RECORD_COUNT = 36;

export class DemoSeedError extends Error {
  constructor(message) {
    super(message);
    this.name = 'DemoSeedError';
  }
}

const cases = [
  ['db-pool-exhaustion', 'Database connection pool exhausted', 'Checkout latency rose as application workers exhausted database connections. Pool limits and wait queues were reviewed across the affected service.', 'Connections were drained safely, pool sizing corrected, and query wait time returned to baseline.'],
  ['api-gateway-latency', 'API gateway latency above service objective', 'Gateway p95 latency increased after a traffic shift. Upstream timing, retry volume, and regional request distribution were checked.', 'The hot upstream route was balanced across healthy targets and p95 latency returned below the service objective.'],
  ['failed-deployment', 'Canary deployment failed readiness checks', 'The new release failed readiness probes during canary promotion. Image health, dependency checks, and rollout events were reviewed.', 'The release was rolled back and the corrected health probe passed before a later staged rollout.'],
  ['ssl-expiry', 'Public SSL certificate nearing expiry', 'Certificate monitoring detected a short renewal window on a customer-facing endpoint. Chain validity and automated renewal logs were inspected.', 'The certificate was renewed, the full chain was checked from outside the network, and renewal alerting was confirmed.'],
  ['container-memory', 'Container memory pressure caused restarts', 'A worker container approached its memory limit during scheduled batch processing and restarted repeatedly.', 'Batch concurrency was reduced and the memory limit was adjusted after load validation; restarts stopped.'],
  ['node-storage', 'Kubernetes node storage capacity alert', 'Node ephemeral storage usage crossed its warning threshold as image layers and temporary files accumulated.', 'Unused image layers and temporary files were cleaned, and node storage thresholds were restored to normal.'],
  ['dns-resolution', 'Internal DNS resolution failures', 'Several workloads received intermittent NXDOMAIN responses for an internal service name. Resolver health and recent record changes were inspected.', 'The stale DNS record was corrected and resolver queries succeeded consistently from affected workloads.'],
  ['packet-loss', 'Packet loss on primary service route', 'Network telemetry showed packet loss between the application subnet and a regional dependency.', 'The degraded route was removed from service and traffic shifted to the healthy path; packet loss returned to baseline.'],
  ['load-balancer-healthchecks', 'Load balancer health checks flapping', 'Targets alternated between healthy and unhealthy while the probe path timed out under peak traffic.', 'Probe timing and target capacity were corrected, and all production targets remained healthy through a sustained check.'],
  ['firewall-policy-drift', 'Firewall policy drift blocked telemetry', 'A policy update blocked monitoring traffic from a group of compute instances.', 'The approved telemetry rule was restored and monitoring data resumed from every affected subnet.'],
  ['regional-route', 'Regional route advertisement instability', 'A route advertisement changed repeatedly and caused intermittent reachability for a subset of services.', 'The unstable advertisement was withdrawn and reachability was confirmed over the designated backup route.'],
  ['edge-dns-cache', 'Edge DNS cache served stale endpoint', 'Clients in one region continued resolving a retired endpoint after a service migration.', 'The stale record and resolver cache were cleared; regional probes now resolve the active endpoint.'],
  ['backup-failure', 'Nightly database backup did not complete', 'The scheduled backup job stopped before finalizing its snapshot after a storage timeout.', 'The storage path was restored, a fresh snapshot completed, and restore metadata was verified.'],
  ['replication-lag', 'Database replica lag exceeded threshold', 'Replica lag increased while a large maintenance query consumed I/O on the primary.', 'The maintenance workload was throttled and replication caught up; lag alerts returned to normal.'],
  ['db-deadlocks', 'Database deadlocks increased after release', 'Concurrent updates began contending on a shared table following a schema and query change.', 'The conflicting update order was corrected and transaction retry volume returned to its baseline.'],
  ['index-bloat', 'Database index growth reduced free storage', 'Index size grew beyond forecast and reduced available storage on the reporting cluster.', 'Unused index entries were reclaimed during the approved maintenance window and free space was confirmed.'],
  ['restore-test', 'Backup restore validation failed checksum', 'A scheduled restore drill found a checksum mismatch in one archived backup segment.', 'A clean backup was generated and restored successfully; checksum verification now passes end to end.'],
  ['db-connection-churn', 'Database connection churn after failover', 'Clients repeatedly reconnected after a database failover and increased authentication load.', 'Client retry backoff was corrected and connection counts stabilized after failover testing.'],
  ['suspicious-authentication', 'Suspicious authentication activity detected', 'Identity logs showed repeated failed sign-ins from an unfamiliar source against privileged accounts.', 'The source was blocked, affected credentials were rotated, and sign-in monitoring showed no further attempts.'],
  ['certificate-chain', 'Service certificate chain validation errors', 'A certificate rotation left one internal service presenting an incomplete intermediate chain.', 'The full chain was deployed and validation passed from each dependent service environment.'],
  ['iam-key-anomaly', 'Unexpected cloud credential usage pattern', 'Audit events showed a service identity used from an unrecognized execution context.', 'The exposed key was revoked, a replacement was issued through the secret manager, and audit review found no further use.'],
  ['waf-auth-block', 'WAF rule blocked legitimate sign-in requests', 'A managed rule change increased false positives on the authentication callback endpoint.', 'The narrow exception was approved and deployed; synthetic sign-in checks passed without relaxing unrelated protections.'],
  ['secret-rotation', 'Secret rotation left stale application credential', 'One deployment continued using an old service credential after the scheduled secret rotation.', 'The deployment was restarted with the current secret and authentication succeeded across all replicas.'],
  ['audit-ingestion', 'Audit event ingestion gap detected', 'Security event volume dropped while the ingestion worker retried a malformed batch.', 'The malformed batch was quarantined, ingestion resumed, and the missing event window was reconciled from source logs.'],
  ['authentication-errors', 'Authentication service returned elevated errors', 'Token validation errors increased after a key-set refresh in one availability zone.', 'The stale key cache was refreshed and token validation recovered across all zones.'],
  ['queue-backlog', 'Application queue backlog grew rapidly', 'Background jobs accumulated after worker throughput fell below incoming request volume.', 'Worker concurrency was restored after dependency recovery and the queue drained without dropping jobs.'],
  ['deployment-config', 'Deployment configuration omitted feature setting', 'A release used a default configuration value that disabled a required downstream integration.', 'The missing setting was added to the deployment manifest and the integration health check passed.'],
  ['worker-crashloop', 'Background worker entered a crash loop', 'A worker repeatedly restarted while parsing a newly introduced event payload shape.', 'Payload validation was corrected and the worker processed the queued events successfully.'],
  ['autoscaling-limit', 'Autoscaling limit prevented API capacity growth', 'Request demand exceeded the configured replica ceiling during a planned traffic increase.', 'The approved replica ceiling was raised and load tests confirmed the service scaled within its resource budget.'],
  ['notification-outage', 'Incident notification delivery was delayed', 'The notification relay stopped acknowledging messages and delayed operational alerts.', 'The relay was restarted and a queued alert batch was delivered and acknowledged.'],
  ['monitoring-interruption', 'Monitoring collector stopped reporting metrics', 'A collector upgrade interrupted host metric delivery for part of the fleet.', 'The compatible collector build was rolled out and host metrics were checked across the affected fleet.'],
  ['quota-alert', 'Cloud resource quota blocked scheduled workload', 'A scheduled analytics job could not allocate additional compute capacity after reaching a regional quota.', 'The quota request was approved and the workload completed in the intended region.'],
  ['object-storage-access', 'Object storage policy denied backup writes', 'A policy change denied writes from the backup service identity to its designated bucket.', 'The least-privilege bucket grant was restored and a test backup completed with verified access logs.'],
  ['service-mesh-retries', 'Service mesh retries amplified dependency load', 'A timeout policy caused repeated retries and increased traffic to a degraded dependency.', 'Retry limits and timeout budgets were aligned; dependency request volume returned to expected levels.'],
  ['log-volume', 'Operational log volume exceeded retention budget', 'A debug setting increased log ingestion and risked exhausting the workspace retention quota.', 'The debug setting was removed and retention projections returned within the approved budget.'],
  ['region-failover', 'Regional failover drill left stale traffic route', 'A failover exercise completed but a small client group continued using the former regional route.', 'The stale route was removed and synthetic checks confirmed traffic reached the active region.'],
];

const categoryForIndex = (index) => INCIDENT_CATEGORIES[Math.floor(index / 6)];
const statusForIndex = (index) => {
  if (index < 12) return INCIDENT_STATUSES[0];
  if (index < 22) return INCIDENT_STATUSES[1];
  return INCIDENT_STATUSES[2];
};

const stableReference = (recordKey, createdAt) => {
  const date = createdAt.toISOString().slice(0, 10).replaceAll('-', '');
  const suffix = createHash('sha256')
    .update(`cloudops-demo-data-v1:${recordKey}`)
    .digest('hex')
    .slice(0, 8)
    .toUpperCase();
  return `INC-${date}-${suffix}`;
};

export const validateSeedConfiguration = ({ authorization, nodeEnv, email, password }) => {
  if (authorization !== 'true') {
    throw new DemoSeedError('Set ALLOW_DEMO_SEED=true to authorize demo data seeding.');
  }
  if (nodeEnv === 'production') {
    throw new DemoSeedError('Demo data seeding is disabled in production.');
  }
  if (!email || !password) {
    throw new DemoSeedError('DEMO_USER_EMAIL and DEMO_USER_PASSWORD are required.');
  }

  const parsed = registerSchema.safeParse({ name: DEMO_USER_NAME, email, password });
  if (!parsed.success || !/^cloudops-demo(?:[+._-][a-z0-9-]+)?@/i.test(parsed.data?.email ?? '')) {
    throw new DemoSeedError(
      'Demo credentials are invalid; use a dedicated cloudops-demo email and a valid password.',
    );
  }

  return { email: parsed.data.email, password: parsed.data.password };
};

export const generateDemoIncidentRecords = (ownerId, anchor = DEMO_TIMELINE_ANCHOR) =>
  cases.map(([recordKey, title, description, resolutionNotes], index) => {
    const offsetDays = 29 - Math.floor((index * 28) / (DEMO_RECORD_COUNT - 1));
    const createdAt = new Date(anchor);
    createdAt.setUTCDate(createdAt.getUTCDate() - offsetDays);
    createdAt.setUTCHours(7 + (index % 7), (index * 13) % 60, 0, 0);

    const status = statusForIndex(index);
    const priority = INCIDENT_PRIORITIES[index % INCIDENT_PRIORITIES.length];
    const category = categoryForIndex(index);
    const responseHours = 0.5 + (index % 8) * 0.5;
    const resolutionHours = responseHours + 4 + (index % 10) * 1.25;
    const startedAt = status === INCIDENT_STATUSES[0]
      ? null
      : new Date(createdAt.getTime() + responseHours * 60 * 60 * 1000);
    const resolvedAt = status === INCIDENT_STATUSES[2]
      ? new Date(createdAt.getTime() + resolutionHours * 60 * 60 * 1000)
      : null;
    const history = [
      { fromStatus: null, toStatus: INCIDENT_STATUSES[0], changedBy: ownerId, changedAt: createdAt },
    ];

    if (startedAt) {
      history.push({
        fromStatus: INCIDENT_STATUSES[0],
        toStatus: INCIDENT_STATUSES[1],
        changedBy: ownerId,
        changedAt: startedAt,
      });
    }
    if (resolvedAt) {
      history.push({
        fromStatus: INCIDENT_STATUSES[1],
        toStatus: INCIDENT_STATUSES[2],
        changedBy: ownerId,
        changedAt: resolvedAt,
      });
    }

    return {
      referenceId: stableReference(recordKey, createdAt),
      createdBy: ownerId,
      title,
      description,
      category,
      priority,
      status,
      resolutionNotes: resolvedAt ? resolutionNotes : '',
      startedAt,
      resolvedAt,
      statusHistory: history,
      createdAt,
      updatedAt: resolvedAt ?? startedAt ?? createdAt,
    };
  });

export const validateDemoIncidentRecords = async (
  records,
  IncidentModel = Incident,
) => {
  if (records.length !== DEMO_RECORD_COUNT) {
    throw new DemoSeedError('Generated demo dataset must contain exactly 36 incidents.');
  }

  const references = records.map(({ referenceId }) => referenceId);
  if (
    new Set(references).size !== DEMO_RECORD_COUNT ||
    references.some((reference) => !/^INC-\d{8}-[A-F0-9]{8}$/.test(reference))
  ) {
    throw new DemoSeedError('Generated demo references are invalid or duplicated.');
  }

  await Promise.all(records.map((record) => new IncidentModel(record).validate()));
  return records;
};

export const getOrCreateDemoUser = async (
  { email, password },
  { UserModel = User, bcryptImpl = bcrypt } = {},
) => {
  const existingQuery = UserModel.findOne({ email });
  const existing = await existingQuery.select('+passwordHash');

  if (existing) {
    const isDedicatedAccount =
      existing.name === DEMO_USER_NAME &&
      typeof existing.passwordHash === 'string' &&
      (await bcryptImpl.compare(password, existing.passwordHash));

    if (!isDedicatedAccount) {
      throw new DemoSeedError(
        'The demo email already belongs to an account that cannot be verified as the dedicated seed account.',
      );
    }
    return existing;
  }

  const passwordHash = await bcryptImpl.hash(password, 12);
  try {
    return await UserModel.create({ name: DEMO_USER_NAME, email, passwordHash });
  } catch (error) {
    if (error?.code === 11000) {
      throw new DemoSeedError('The demo account was created concurrently; review it and rerun the seed.');
    }
    throw error;
  }
};

export const upsertDemoIncidents = async (
  ownerId,
  { IncidentModel = Incident, anchor = DEMO_TIMELINE_ANCHOR } = {},
) => {
  const records = await validateDemoIncidentRecords(
    generateDemoIncidentRecords(ownerId, anchor),
    IncidentModel,
  );
  const references = records.map(({ referenceId }) => referenceId);
  const existing = await IncidentModel.find({ referenceId: { $in: references } })
    .select('referenceId createdBy createdAt')
    .lean();

  for (const current of existing) {
    const generated = records.find(({ referenceId }) => referenceId === current.referenceId);
    if (String(current.createdBy) !== String(ownerId)) {
      throw new DemoSeedError('A deterministic demo reference belongs to another account; no seed writes were made.');
    }
    if (new Date(current.createdAt).getTime() !== generated.createdAt.getTime()) {
      throw new DemoSeedError('A deterministic demo reference has conflicting record data; no seed writes were made.');
    }
  }

  const immutableFields = new Set(['referenceId', 'createdBy', 'createdAt']);
  const operations = records.map((record) => {
    const mutableFields = Object.fromEntries(
      Object.entries(record).filter(([field]) => !immutableFields.has(field)),
    );
    return {
      updateOne: {
        filter: { createdBy: ownerId, referenceId: record.referenceId },
        update: {
          $set: mutableFields,
          $setOnInsert: {
            createdBy: ownerId,
            referenceId: record.referenceId,
            createdAt: record.createdAt,
          },
        },
        upsert: true,
      },
    };
  });

  try {
    return await IncidentModel.bulkWrite(operations, {
      ordered: true,
      runValidators: true,
      timestamps: false,
    });
  } catch (error) {
    if (error?.code === 11000) {
      throw new DemoSeedError('A demo reference collision stopped seeding; no unrelated records were modified.');
    }
    throw error;
  }
};
