const { createApp } = require('./app');

const port = process.env.PORT || 3000;

async function start() {
  const app = await createApp();
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Voting app is running on port ${port}`);
  });

  async function shutdown(signal) {
    console.log(`${signal} received. Shutting down gracefully.`);
    server.close(async () => {
      await app.locals.pool.end();
      process.exit(0);
    });
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

start().catch((error) => {
  console.error('Application startup failed:', error);
  process.exit(1);
});
