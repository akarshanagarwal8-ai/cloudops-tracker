import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const signAccessToken = (userId) =>
  jwt.sign({}, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '24h',
    subject: String(userId),
  });

export const verifyAccessToken = (token) => {
  const claims = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  const now = Math.floor(Date.now() / 1000);
  if (
    !claims ||
    typeof claims !== 'object' ||
    !Number.isInteger(claims.iat) ||
    !Number.isInteger(claims.exp) ||
    claims.exp <= claims.iat ||
    claims.exp - claims.iat > 24 * 60 * 60 ||
    claims.iat > now ||
    claims.exp - now > 24 * 60 * 60 ||
    typeof claims.sub !== 'string' ||
    !/^[\da-f]{24}$/i.test(claims.sub)
  ) {
    throw new jwt.JsonWebTokenError('Invalid access token claims');
  }
  return claims;
};
