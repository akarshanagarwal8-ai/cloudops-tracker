import Incident from '../models/Incident.js';
import { INCIDENT_STATUS_TRANSITIONS } from '../constants/incident.constants.js';
import { AppError } from '../middleware/errorHandler.js';
import { generateIncidentReference } from '../utils/incidentReference.js';

const MAX_CREATE_ATTEMPTS = 5;
const PRIORITY_RANK = Object.freeze({ Low: 1, Medium: 2, High: 3, Critical: 4 });
const NOT_FOUND_MESSAGE = 'Incident not found';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const buildIncidentFilter = (userId, query) => {
  const filter = { createdBy: userId };

  for (const field of ['status', 'priority', 'category']) {
    if (query[field] !== undefined) filter[field] = query[field];
  }

  if (query.search) {
    const expression = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { title: expression },
      { description: expression },
      { referenceId: expression },
    ];
  }

  return filter;
};

const referenceDuplicate = (error) => {
  if (error?.code !== 11000) return false;

  const keyPattern = error.keyPattern;
  const keyValue = error.keyValue;
  return (
    (keyPattern && Object.hasOwn(keyPattern, 'referenceId')) ||
    (keyValue && Object.hasOwn(keyValue, 'referenceId'))
  );
};

export const createIncident = async (input, userId) => {
  const { title, description, category, priority } = input;

  for (let attempt = 1; attempt <= MAX_CREATE_ATTEMPTS; attempt += 1) {
    const createdAt = new Date();
    const incident = new Incident({
      referenceId: generateIncidentReference(createdAt),
      createdBy: userId,
      title,
      description,
      category,
      priority,
      status: 'Open',
      resolutionNotes: '',
      startedAt: null,
      resolvedAt: null,
      createdAt,
      updatedAt: createdAt,
      statusHistory: [
        {
          fromStatus: null,
          toStatus: 'Open',
          changedBy: userId,
          changedAt: createdAt,
        },
      ],
    });

    try {
      return await incident.save({ timestamps: false });
    } catch (error) {
      if (!referenceDuplicate(error)) throw error;
      if (attempt === MAX_CREATE_ATTEMPTS) {
        throw new AppError('Unable to create incident', 500);
      }
    }
  }

  throw new AppError('Unable to create incident', 500);
};

export const listIncidents = async (userId, query) => {
  const { page = 1, limit = 20, sortBy = 'createdAt', sortOrder = 'desc' } = query;
  const filter = buildIncidentFilter(userId, query);
  const direction = sortOrder === 'asc' ? 1 : -1;
  const skip = (page - 1) * limit;
  const countPromise = Incident.countDocuments(filter).exec();

  let incidentsPromise;
  if (sortBy === 'priority') {
    incidentsPromise = Incident.aggregate([
      { $match: filter },
      {
        $addFields: {
          _priorityRank: {
            $switch: {
              branches: Object.entries(PRIORITY_RANK).map(([priority, rank]) => ({
                case: { $eq: ['$priority', priority] },
                then: rank,
              })),
              default: 0,
            },
          },
        },
      },
      { $sort: { _priorityRank: direction, _id: direction } },
      { $skip: skip },
      { $limit: limit },
      { $project: { _priorityRank: 0 } },
    ]).exec();
  } else {
    incidentsPromise = Incident.find(filter)
      .sort({ [sortBy]: direction, _id: direction })
      .skip(skip)
      .limit(limit)
      .lean()
      .exec();
  }

  const [incidents, totalItems] = await Promise.all([incidentsPromise, countPromise]);
  const totalPages = totalItems === 0 ? 0 : Math.ceil(totalItems / limit);

  return {
    incidents,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: totalPages > 0 && page > 1,
    },
  };
};

export const getIncidentById = async (incidentId, userId) => {
  const incident = await Incident.findOne({ _id: incidentId, createdBy: userId }).lean();
  if (!incident) throw new AppError(NOT_FOUND_MESSAGE, 404);
  return incident;
};

export const updateIncident = async (incidentId, userId, input) => {
  const updates = {};
  for (const field of ['title', 'description', 'category', 'priority']) {
    if (input[field] !== undefined) updates[field] = input[field];
  }

  const incident = await Incident.findOneAndUpdate(
    { _id: incidentId, createdBy: userId },
    { $set: updates },
    { returnDocument: 'after', runValidators: true },
  ).lean();

  if (!incident) throw new AppError(NOT_FOUND_MESSAGE, 404);
  return incident;
};

export const updateIncidentStatus = async (incidentId, userId, input) => {
  const current = await Incident.findOne({ _id: incidentId, createdBy: userId }).lean();
  if (!current) throw new AppError(NOT_FOUND_MESSAGE, 404);

  if (!INCIDENT_STATUS_TRANSITIONS[current.status]?.includes(input.status)) {
    throw new AppError('Invalid incident status transition', 409);
  }

  const changedAt = new Date();
  const updates = {
    status: input.status,
    updatedAt: changedAt,
  };

  if (input.status === 'In Progress') {
    updates.startedAt = changedAt;
    updates.resolvedAt = null;
    updates.resolutionNotes = '';
  } else {
    updates.resolvedAt = changedAt;
    updates.resolutionNotes = input.resolutionNotes;
  }

  const incident = await Incident.findOneAndUpdate(
    {
      _id: incidentId,
      createdBy: userId,
      status: current.status,
      'statusHistory.2': { $exists: false },
    },
    {
      $set: updates,
      $push: {
        statusHistory: {
          fromStatus: current.status,
          toStatus: input.status,
          changedBy: userId,
          changedAt,
        },
      },
    },
    { returnDocument: 'after', runValidators: true, timestamps: false },
  ).lean();

  if (incident) return incident;

  const stillOwned = await Incident.exists({ _id: incidentId, createdBy: userId });
  if (!stillOwned) throw new AppError(NOT_FOUND_MESSAGE, 404);

  throw new AppError('Incident status changed or transition is no longer available', 409);
};

export const deleteIncident = async (incidentId, userId) => {
  const incident = await Incident.findOneAndDelete({ _id: incidentId, createdBy: userId });
  if (!incident) throw new AppError(NOT_FOUND_MESSAGE, 404);
};
