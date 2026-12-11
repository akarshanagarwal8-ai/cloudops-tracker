import { summarizeExplain } from '../../scripts/queryPlanSummary.js';

describe('MongoDB explain summary parsing', () => {
  test('uses only the winning physical plan and reports find execution statistics', () => {
    const rawExplain = {
      queryPlanner: {
        winningPlan: { stage: 'FETCH', inputStage: { stage: 'IXSCAN', indexName: 'owner_date_winner' } },
        rejectedPlans: [{ stage: 'IXSCAN', indexName: 'rejected_priority_index' }],
      },
      executionStats: {
        nReturned: 20, totalDocsExamined: 20, totalKeysExamined: 20, executionTimeMillis: 1,
      },
    };
    const summary = summarizeExplain('owner_date', rawExplain);
    expect(summary.queryStats).toMatchObject({ nReturned: 20, totalDocsExamined: 20, totalKeysExamined: 20 });
    expect(summary.winningPlan.indexes).toEqual(['owner_date_winner']);
    expect(summary.winningPlan.collectionScans).toBe(0);
    expect(summary.winningPlan.blockingPhysicalSort).toBe(false);
    expect(summary.pipeline).toBeNull();
  });

  test('separates aggregation cursor statistics, logical stages, and separately executed final count', () => {
    const rawExplain = {
      stages: [
        {
          $cursor: {
            queryPlanner: {
              winningPlan: { stage: 'FETCH', inputStage: { stage: 'IXSCAN', indexName: 'owner_index' } },
              rejectedPlans: [{ stage: 'IXSCAN', indexName: 'rejected_index' }],
            },
            executionStats: {
              nReturned: 250,
              totalDocsExamined: 250,
              totalKeysExamined: 250,
              executionTimeMillis: 1,
            },
          },
        },
        { $addFields: { _priorityRank: { $switch: { branches: [], default: 0 } } } },
        { $sort: { _priorityRank: -1, _id: -1 } },
        { $skip: 10 },
        { $limit: 20 },
      ],
    };
    const summary = summarizeExplain('priority', rawExplain, { pipelineResultCount: 20 });
    expect(summary.queryStats).toMatchObject({
      nReturned: 250, totalDocsExamined: 250, totalKeysExamined: 250,
    });
    expect(summary.pipeline).toMatchObject({
      logicalStages: ['$cursor', '$addFields', '$sort', '$skip', '$limit'],
      finalResultCount: 20,
      finalResultCountSource: 'separate aggregate execution',
      finalExecutionStatsAvailable: false,
      unabsorbedSortStage: true,
    });
    expect(summary.winningPlan.indexes).toEqual(['owner_index']);
    expect(summary.winningPlan.blockingPipelineSort).toBe(true);
    expect(summary.winningPlan.collectionScans).toBe(0);
  });

  test('reports missing execution statistics as unavailable rather than zero', () => {
    const summary = summarizeExplain('unknown', { queryPlanner: { winningPlan: { stage: 'COLLSCAN' } } });
    expect(summary.queryStats).toBeNull();
    expect(summary.winningPlan.collectionScans).toBe(1);
  });
});
