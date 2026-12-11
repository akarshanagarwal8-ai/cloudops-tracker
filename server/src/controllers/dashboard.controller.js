import { getDashboardStats } from '../services/dashboard.service.js';

export const getDashboardStatsController = async (req, res) => {
  const data = await getDashboardStats(req.user._id);
  return res.status(200).json({ success: true, data });
};
