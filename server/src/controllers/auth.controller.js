import * as authService from '../services/auth.service.js';

export const register = async (req, res) => {
  const data = await authService.register(req.validatedBody);
  return res.status(201).json({ success: true, data });
};

export const login = async (req, res) => {
  const data = await authService.login(req.validatedBody);
  return res.status(200).json({ success: true, data });
};

export const me = async (req, res) =>
  res.status(200).json({ success: true, data: { user: authService.toPublicUser(req.user) } });
