import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { AppError } from '../middleware/errorHandler.js';
import { signAccessToken } from '../utils/token.js';

const invalidCredentials = () => new AppError('Invalid email or password', 401);

export const toPublicUser = (user) => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  createdAt: user.createdAt,
  updatedAt: user.updatedAt,
});

export const register = async ({ name, email, password }) => {
  const existingUser = await User.exists({ email });
  if (existingUser) {
    throw new AppError('An account with this email already exists', 409);
  }

  const passwordHash = await bcrypt.hash(password, 12);
  let user;
  try {
    user = await User.create({ name, email, passwordHash });
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('An account with this email already exists', 409);
    }
    throw error;
  }

  return {
    user: toPublicUser(user),
    accessToken: signAccessToken(user._id),
  };
};

export const login = async ({ email, password }) => {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw invalidCredentials();
  }

  return {
    user: toPublicUser(user),
    accessToken: signAccessToken(user._id),
  };
};
