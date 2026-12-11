export const INCIDENT_CATEGORIES = Object.freeze([
  'Infrastructure',
  'Network',
  'Database',
  'Security',
  'Application',
  'Other',
]);

export const INCIDENT_PRIORITIES = Object.freeze(['Low', 'Medium', 'High', 'Critical']);

export const INCIDENT_STATUSES = Object.freeze(['Open', 'In Progress', 'Resolved']);

export const INCIDENT_STATUS_TRANSITIONS = Object.freeze({
  Open: Object.freeze(['In Progress']),
  'In Progress': Object.freeze(['Resolved']),
  Resolved: Object.freeze([]),
});
