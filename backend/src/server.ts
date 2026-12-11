import { createApp } from './app';
import { defaultDbFile, loadConfig } from './config';
import { openDatabase } from './db';

const config = loadConfig();
if (process.env.NODE_ENV === 'production' && config.jwtSecret === 'dev-only-secret') {
  throw new Error('Set JWT_SECRET before running in production');
}

const db = openDatabase(defaultDbFile());
const port = Number(process.env.PORT ?? 4000);

createApp({ db, config }).listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
