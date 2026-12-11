const requiredIndexes = [
  { name: 'referenceId_1', key: { referenceId: 1 }, unique: true },
  {
    name: 'createdBy_1_createdAt_-1__id_-1',
    key: { createdBy: 1, createdAt: -1, _id: -1 },
    unique: false,
  },
  {
    name: 'createdBy_1_status_1_createdAt_-1__id_-1',
    key: { createdBy: 1, status: 1, createdAt: -1, _id: -1 },
    unique: false,
  },
];

const obsoleteIndexes = [
  { name: 'createdBy_1_createdAt_-1', key: { createdBy: 1, createdAt: -1 } },
  { name: 'createdBy_1_status_1', key: { createdBy: 1, status: 1 } },
];

const sameKey = (left = {}, right = {}) =>
  JSON.stringify(Object.entries(left)) === JSON.stringify(Object.entries(right));

const matchingIndex = (indexes, expected) => indexes.find((index) => sameKey(index.key, expected.key));

const duplicateReference = async (collection) => collection.aggregate([
  { $group: { _id: '$referenceId', count: { $sum: 1 } } },
  { $match: { count: { $gt: 1 } } },
  { $limit: 1 },
]).toArray();

export const reconcileIncidentIndexes = async (collection) => {
  let indexes = await collection.indexes();

  const referenceIndex = matchingIndex(indexes, requiredIndexes[0]);
  if (referenceIndex && referenceIndex.unique !== true) {
    throw new Error('Reference index exists without uniqueness; manual review is required.');
  }
  if (!referenceIndex) {
    const duplicate = await duplicateReference(collection);
    if (duplicate.length) {
      throw new Error('Duplicate incident references block unique index creation; no index was dropped.');
    }
  }

  for (const required of requiredIndexes) {
    const existing = matchingIndex(indexes, required);
    if (existing) {
      if (Boolean(existing.unique) !== required.unique) {
        throw new Error(`Index options conflict with required index ${required.name}; no obsolete index was dropped.`);
      }
      continue;
    }
    const nameCollision = indexes.find((index) => index.name === required.name);
    if (nameCollision) {
      throw new Error(`Index name ${required.name} has a conflicting definition; no obsolete index was dropped.`);
    }
    await collection.createIndex(required.key, {
      name: required.name,
      ...(required.unique ? { unique: true } : {}),
    });
    indexes = await collection.indexes();
    if (!matchingIndex(indexes, required)) {
      throw new Error(`Required index ${required.name} was not visible after creation.`);
    }
  }

  indexes = await collection.indexes();
  for (const required of requiredIndexes) {
    const actual = matchingIndex(indexes, required);
    if (!actual || Boolean(actual.unique) !== required.unique) {
      throw new Error(`Required index ${required.name} is not verified; obsolete indexes were retained.`);
    }
  }

  for (const obsolete of obsoleteIndexes) {
    const actual = indexes.find((index) => index.name === obsolete.name);
    if (!actual) continue;
    if (!sameKey(actual.key, obsolete.key)) {
      throw new Error(`Obsolete index name ${obsolete.name} has an unexpected definition; it was retained.`);
    }
    await collection.dropIndex(obsolete.name);
    indexes = await collection.indexes();
    if (indexes.some((index) => index.name === obsolete.name)) {
      throw new Error(`Obsolete index ${obsolete.name} remains after removal.`);
    }
  }

  indexes = await collection.indexes();
  for (const required of requiredIndexes) {
    const actual = matchingIndex(indexes, required);
    if (!actual || Boolean(actual.unique) !== required.unique) {
      throw new Error(`Final index catalog is missing required index ${required.name}.`);
    }
  }

  return indexes.map(({ name, key, unique = false }) => ({ name, key, unique }));
};

export const incidentIndexDefinitions = Object.freeze(requiredIndexes.map((index) => ({
  name: index.name,
  key: Object.freeze({ ...index.key }),
  unique: index.unique,
})));
