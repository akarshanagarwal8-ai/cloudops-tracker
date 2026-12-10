const SAFE_ERROR_NAMES = new Set([
  'AbortError',
  'Error',
  'MongoNetworkError',
  'MongoNetworkTimeoutError',
  'MongoNotConnectedError',
  'MongoParseError',
  'MongoServerError',
  'MongoServerSelectionError',
  'MongoTimeoutError',
  'MongoTopologyClosedError',
  'MongooseError',
  'MongooseServerSelectionError',
  'TypeError',
]);

const SAFE_ERROR_CODES = new Set([
  'EAI_AGAIN',
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENETUNREACH',
  'ENOTFOUND',
  'EPIPE',
  'ETIMEDOUT',
  'ERR_SERVER_NOT_RUNNING',
]);

export const safeErrorIdentifier = (error) => {
  if (SAFE_ERROR_NAMES.has(error?.name)) return error.name;
  if (SAFE_ERROR_CODES.has(error?.code)) return error.code;
  return 'UnknownError';
};
