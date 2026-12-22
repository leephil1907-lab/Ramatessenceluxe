const { createAppContext } = require('./app');

const PORT = Number(process.env.PORT || 3000);
const HOST = '0.0.0.0';

(async () => {
  console.log('Starting Ramat Essence Luxe server (Render Node runtime)...');
  const runtime = await createAppContext({});
  const server = runtime.app.listen(PORT, HOST, () => {
    console.log(`Ramat Essence Luxe listening on http://${HOST}:${PORT} (DB: ${runtime.db.kind}, NODE_ENV=${process.env.NODE_ENV || 'development'})`);
  });

  const shutdown = async (signal) => {
    console.log(`${signal} received — closing HTTP server gracefully...`);
    server.close(async () => {
      try { await runtime.db.close(); } catch (_) { /* already closed */ }
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 15000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
})().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});
