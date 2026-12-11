import { jest } from '@jest/globals';
import Incident from '../../src/models/Incident.js';
import { createIncident } from '../../src/services/incident.service.js';

const input = {
  title: 'Database connection pool exhaustion',
  description: 'Database connections reached the configured maximum during peak load.',
  category: 'Database',
  priority: 'Critical',
};
const ownerId = '64a000000000000000000001';

describe('incident creation collision handling', () => {
  test('retries only referenceId duplicate metadata and generates a new reference per attempt', async () => {
    const references = [];
    const save = jest.spyOn(Incident.prototype, 'save').mockImplementation(async function saveAttempt() {
      references.push(this.referenceId);
      if (references.length < 3) {
        const collision = new Error('duplicate');
        collision.code = 11000;
        collision.keyPattern = { referenceId: 1 };
        throw collision;
      }
      return this;
    });

    const created = await createIncident(input, ownerId);
    expect(save).toHaveBeenCalledTimes(3);
    expect(new Set(references).size).toBe(3);
    expect(created.createdBy.toString()).toBe(ownerId);
    expect(created.statusHistory).toHaveLength(1);
    save.mockRestore();
  });

  test('retries when keyValue identifies referenceId and sanitizes five-attempt exhaustion', async () => {
    const save = jest.spyOn(Incident.prototype, 'save').mockImplementation(async () => {
      const collision = new Error('private database detail');
      collision.code = 11000;
      collision.keyValue = { referenceId: 'INC-private' };
      throw collision;
    });

    await expect(createIncident(input, ownerId)).rejects.toMatchObject({
      statusCode: 500,
      message: 'Unable to create incident',
    });
    expect(save).toHaveBeenCalledTimes(5);
    save.mockRestore();
  });

  test.each([
    ['other duplicate field', Object.assign(new Error('duplicate'), { code: 11000, keyPattern: { email: 1 } })],
    ['database failure', new Error('database unavailable')],
  ])('does not retry %s', async (_name, failure) => {
    const save = jest.spyOn(Incident.prototype, 'save').mockRejectedValue(failure);
    await expect(createIncident(input, ownerId)).rejects.toBe(failure);
    expect(save).toHaveBeenCalledTimes(1);
    save.mockRestore();
  });
});
