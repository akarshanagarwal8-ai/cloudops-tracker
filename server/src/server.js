import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { safeErrorIdentifier } from './utils/diagnostics.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

const startServer = async () => {
  await connectDatabase();

  const server = http.createServer(createApp());
  server.listen(env.PORT, () => {
    console.info(`HTTP server listening on port ${env.PORT}`);
  });

  let isShuttingDown = false;
  const shutdown = async (signal) => {
    if (isShuttingDown) {
      console.info(`${signal} received while shutdown is already in progress`);
      return;
    }
    isShuttingDown = true;
    console.info(`${signal} received; shutting down`);

    const deadlineTimer = setTimeout(() => {
      console.error('Shutdown deadline exceeded (ETIMEDOUT)');
      server.closeAllConnections();
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);

    let shutdownComplete = false;
    try {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    } catch (error) {
      console.error(`HTTP server shutdown failed (${safeErrorIdentifier(error)})`);
      process.exitCode = 1;
      return;
    }

    try {
      await disconnectDatabase();
      shutdownComplete = true;
      console.info('Shutdown completed');
    } catch (error) {
      console.error(`Database shutdown failed (${safeErrorIdentifier(error)})`);
      process.exitCode = 1;
    } finally {
      if (shutdownComplete) clearTimeout(deadlineTimer);
    }
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

startServer().catch(async (error) => {
  console.error(`Server startup failed (${safeErrorIdentifier(error)})`);
  try {
    await disconnectDatabase();
  } catch (cleanupError) {
    console.error(`Database cleanup failed after startup error (${safeErrorIdentifier(cleanupError)})`);
  }
  process.exitCode = 1;
});
