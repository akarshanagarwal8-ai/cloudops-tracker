import { AppError } from './errorHandler.js';
import User from '../models/User.js';
import { verifyAccessToken } from '../utils/token.js';

const unauthorized = () => new AppError('Authentication required', 401);

export const requireAuth = async (req, _res, next) => {
  const authorization = req.get('authorization');
  const match = authorization?.match(/^Bearer\s+([^\s]+)$/i);
  if (!match) return next(unauthorized());

  let claims;
  try {
    claims = verifyAccessToken(match[1]);
  } catch {
    return next(unauthorized());
  }

  if (
    !claims ||
    typeof claims !== 'object' ||
    !/^[\da-f]{24}$/i.test(claims.sub ?? '')
  ) {
    return next(unauthorized());
  }

  const user = await User.findById(claims.sub);
  if (!user) return next(unauthorized());

  req.user = user;
  return next();
};
