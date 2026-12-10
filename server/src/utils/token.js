import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const signAccessToken = (userId) =>
  jwt.sign({}, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: '24h',
    subject: String(userId),
  });

export const verifyAccessToken = (token) =>
  jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
