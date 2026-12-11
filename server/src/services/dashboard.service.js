import mongoose from 'mongoose';
import Incident from '../models/Incident.js';
import {
  INCIDENT_CATEGORIES,
  INCIDENT_PRIORITIES,
  INCIDENT_STATUSES,
} from '../constants/incident.constants.js';

const EMPTY_SUMMARY = Object.freeze({});
const MILLISECONDS_PER_HOUR = 60 * 60 * 1000;
const [OPEN_STATUS, IN_PROGRESS_STATUS, RESOLVED_STATUS] = INCIDENT_STATUSES;
const CRITICAL_PRIORITY = INCIDENT_PRIORITIES[3];

const durationHours = (milliseconds) =>
  milliseconds == null ? null : Math.round((milliseconds / MILLISECONDS_PER_HOUR) * 100) / 100;

const zeroCounts = (values) => Object.fromEntries(values.map((value) => [value, 0]));

const countsFromGroups = (values, groups = []) => {
  const counts = zeroCounts(values);
  for (const group of groups) {
    if (Object.hasOwn(counts, group._id)) counts[group._id] = group.count;
  }
  return counts;
};

const durationCondition = (endField, requireResolvedStatus = false) => ({
  $and: [
    { $eq: [{ $type: '$createdAt' }, 'date'] },
    { $eq: [{ $type: endField }, 'date'] },
    { $gte: [endField, '$createdAt'] },
    ...(requireResolvedStatus ? [{ $eq: ['$status', RESOLVED_STATUS] }] : []),
  ],
});

export const buildDashboardPipeline = (userId) => {
  const ownerId = new mongoose.Types.ObjectId(String(userId));

  return [
    { $match: { createdBy: ownerId } },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalIncidents: { $sum: 1 },
              openCount: { $sum: { $cond: [{ $eq: ['$status', OPEN_STATUS] }, 1, 0] } },
              inProgressCount: {
                $sum: { $cond: [{ $eq: ['$status', IN_PROGRESS_STATUS] }, 1, 0] },
              },
              resolvedCount: { $sum: { $cond: [{ $eq: ['$status', RESOLVED_STATUS] }, 1, 0] } },
              criticalUnresolved: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $eq: ['$priority', CRITICAL_PRIORITY] },
                        { $ne: ['$status', RESOLVED_STATUS] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
              averageStartMilliseconds: {
                $avg: {
                  $cond: [
                    durationCondition('$startedAt'),
                    { $subtract: ['$startedAt', '$createdAt'] },
                    null,
                  ],
                },
              },
              meanResolutionMilliseconds: {
                $avg: {
                  $cond: [
                    durationCondition('$resolvedAt', true),
                    { $subtract: ['$resolvedAt', '$createdAt'] },
                    null,
                  ],
                },
              },
            },
          },
        ],
        priorityGroups: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
        categoryGroups: [{ $group: { _id: '$category', count: { $sum: 1 } } }],
        recentIncidents: [
          { $sort: { createdAt: -1, _id: -1 } },
          { $limit: 5 },
          {
            $project: {
              _id: 1,
              referenceId: 1,
              title: 1,
              category: 1,
              priority: 1,
              status: 1,
              createdAt: 1,
              updatedAt: 1,
            },
          },
        ],
      },
    },
  ];
};

export const getDashboardStats = async (userId) => {
  const [facets = {}] = await Incident.aggregate(buildDashboardPipeline(userId));
  const summary = facets.summary?.[0] ?? EMPTY_SUMMARY;
  const totalIncidents = summary.totalIncidents ?? 0;
  const resolvedCount = summary.resolvedCount ?? 0;

  return {
    totalIncidents,
    statusCounts: {
      [INCIDENT_STATUSES[0]]: summary.openCount ?? 0,
      [INCIDENT_STATUSES[1]]: summary.inProgressCount ?? 0,
      [INCIDENT_STATUSES[2]]: resolvedCount,
    },
    priorityCounts: countsFromGroups(INCIDENT_PRIORITIES, facets.priorityGroups),
    categoryCounts: countsFromGroups(INCIDENT_CATEGORIES, facets.categoryGroups),
    criticalUnresolved: summary.criticalUnresolved ?? 0,
    resolutionRate:
      totalIncidents === 0
        ? 0
        : Math.round((resolvedCount / totalIncidents) * 100 * 100) / 100,
    averageTimeToStartHours: durationHours(summary.averageStartMilliseconds),
    meanTimeToResolutionHours: durationHours(summary.meanResolutionMilliseconds),
    recentIncidents: (facets.recentIncidents ?? []).map((incident) => ({
      id: String(incident._id),
      referenceId: incident.referenceId,
      title: incident.title,
      category: incident.category,
      priority: incident.priority,
      status: incident.status,
      createdAt: incident.createdAt,
      updatedAt: incident.updatedAt,
    })),
  };
};
