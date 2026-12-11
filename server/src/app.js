import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import authRoutes from './routes/auth.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import healthRoutes from './routes/health.routes.js';
import incidentRoutes from './routes/incident.routes.js';

export const createApp = () => {
  const app = express();

  app.use(helmet());
  const allowedClientOrigin = new URL(env.CLIENT_URL).origin;
  app.use(
    cors({
      origin(origin, callback) {
        callback(null, origin === allowedClientOrigin);
      },
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/health', healthRoutes);
  app.use('/api/v1/dashboard', dashboardRoutes);
  app.use('/api/v1/incidents', incidentRoutes);
  app.use(notFound);
  app.use(errorHandler);

  return app;
};
