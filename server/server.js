require('dotenv').config();

const mongoose = require('mongoose');
const { createApp } = require('./app');

const port = Number(process.env.PORT || 5000);
const required = ['MONGODB_URI', 'JWT_SECRET', 'CONFIG_ENCRYPTION_KEY'];

async function start() {
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  if (process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long');
  }

  await mongoose.connect(process.env.MONGODB_URI);
  const app = createApp();
  const server = app.listen(port, () => {
    console.log(`ConfigVault API listening on port ${port}`);
  });

  const shutdown = async () => {
    server.close(() => {
      mongoose.disconnect()
        .then(() => process.exit(0))
        .catch((error) => {
          console.error('Unable to close the database connection:', error.message);
          process.exit(1);
        });
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

if (require.main === module) {
  start().catch((error) => {
    console.error('Unable to start ConfigVault API:', error.message);
    process.exitCode = 1;
  });
}

module.exports = { start };
