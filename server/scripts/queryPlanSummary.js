const stageName = (stage) => Object.keys(stage ?? {}).find((key) => key.startsWith('$')) ?? null;

const collectPhysicalPlan = (node, summary = { stages: [], indexes: [], collectionScans: 0 }) => {
  if (!node || typeof node !== 'object') return summary;
  if (typeof node.stage === 'string') {
    summary.stages.push(node.stage);
    if (node.stage === 'COLLSCAN') summary.collectionScans += 1;
  }
  if (typeof node.indexName === 'string') summary.indexes.push(node.indexName);
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) value.forEach((child) => collectPhysicalPlan(child, summary));
    else if (value && typeof value === 'object') collectPhysicalPlan(value, summary);
  }
  return summary;
};

export const summarizeExplain = (name, explain, { pipelineResultCount } = {}) => {
  const cursorStage = explain.stages?.find((stage) => stage.$cursor)?.$cursor;
  const winningPlan = explain.queryPlanner?.winningPlan ?? cursorStage?.queryPlanner?.winningPlan;
  const execution = explain.executionStats ?? cursorStage?.executionStats;
  const physical = collectPhysicalPlan(winningPlan);
  const logicalStages = explain.stages?.map(stageName).filter(Boolean) ?? [];
  const hasUnabsorbedPipelineSort = logicalStages.includes('$sort');

  return {
    name,
    queryStats: execution
      ? {
          nReturned: Number.isFinite(execution.nReturned) ? execution.nReturned : null,
          totalDocsExamined: Number.isFinite(execution.totalDocsExamined)
            ? execution.totalDocsExamined : null,
          totalKeysExamined: Number.isFinite(execution.totalKeysExamined)
            ? execution.totalKeysExamined : null,
          executionTimeMillis: Number.isFinite(execution.executionTimeMillis)
            ? execution.executionTimeMillis : null,
        }
      : null,
    pipeline: explain.stages
      ? {
          logicalStages,
          finalResultCount: Number.isInteger(pipelineResultCount) ? pipelineResultCount : null,
          finalResultCountSource: Number.isInteger(pipelineResultCount)
            ? 'separate aggregate execution' : 'unavailable',
          finalExecutionStatsAvailable: false,
          unabsorbedSortStage: hasUnabsorbedPipelineSort,
        }
      : null,
    winningPlan: {
      physicalStages: [...new Set(physical.stages)],
      indexes: [...new Set(physical.indexes)],
      collectionScans: physical.collectionScans,
      blockingPhysicalSort: physical.stages.includes('SORT'),
      blockingPipelineSort: hasUnabsorbedPipelineSort,
    },
  };
};
