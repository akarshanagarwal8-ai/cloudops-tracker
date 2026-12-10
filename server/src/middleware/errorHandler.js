export class AppError extends Error {
  constructor(message, statusCode = 500) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
  }
}

export const errorHandler = (error, _req, res, _next) => {
  const candidateStatus = error.statusCode ?? error.status;
  const statusCode = Number.isInteger(candidateStatus) ? candidateStatus : 500;
  const message = statusCode >= 500 ? 'Internal server error' : error.message;

  if (statusCode >= 500) {
    console.error('Request failed with an internal server error');
  }

  res.status(statusCode).json({
    success: false,
    error: {
      status: statusCode,
      message,
    },
  });
};
