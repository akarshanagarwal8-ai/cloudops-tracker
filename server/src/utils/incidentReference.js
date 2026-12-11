import { randomBytes } from 'node:crypto';

export const generateIncidentReference = (now = new Date()) => {
  const date = now.toISOString().slice(0, 10).replaceAll('-', '');
  const suffix = randomBytes(4).toString('hex').toUpperCase();
  return `INC-${date}-${suffix}`;
};
