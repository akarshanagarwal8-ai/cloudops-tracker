import { AppError } from './errorHandler.js';

export const validateIncidentRequest = ({ body, params, query } = {}) => (req, _res, next) => {
  const validatedBody = body?.safeParse(req.body);
  if (validatedBody && !validatedBody.success) {
    return next(new AppError(validatedBody.error.issues[0]?.message ?? 'Invalid request body', 400));
  }

  const validatedParams = params?.safeParse(req.params);
  if (validatedParams && !validatedParams.success) {
    return next(
      new AppError(validatedParams.error.issues[0]?.message ?? 'Invalid route parameters', 400),
    );
  }

  const validatedQuery = query?.safeParse(req.query);
  if (validatedQuery && !validatedQuery.success) {
    return next(new AppError(validatedQuery.error.issues[0]?.message ?? 'Invalid query parameters', 400));
  }

  if (validatedBody) req.validatedBody = validatedBody.data;
  if (validatedParams) req.validatedParams = validatedParams.data;
  if (validatedQuery) req.validatedQuery = validatedQuery.data;
  return next();
};
