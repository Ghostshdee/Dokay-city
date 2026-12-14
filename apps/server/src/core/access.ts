import path from 'node:path';
import { APP_ROOT, configDir, dataDir, workspace } from './paths.js';
import { createAccess } from './permissions.js';
import type { City } from './config.js';

export function accessFor(city: City) {
  const locked = ['config','config.local','logs','scripts','engines','apps/server','package.json',
    'data/city.db','data/city.db-wal','data/city.db-shm','data/city.db-journal'].map(s => path.join(APP_ROOT,s));
  locked.push(configDir(), ...['city.db','city.db-wal','city.db-shm','city.db-journal','logs'].map(s => path.join(dataDir(),s)));
  const root = workspace(city);
  return createAccess(root, city.forbidden, locked, city.policy.write);
}
