import { spawn } from 'node:child_process';
import { delimiter, resolve } from 'node:path';

const system32 = 'C:\\Windows\\System32';
const pathEntries = (process.env.PATH || '').split(delimiter);
if (process.platform === 'win32' && !pathEntries.some(entry => entry.toLowerCase() === system32.toLowerCase())) {
  process.env.PATH = `${system32}${delimiter}${process.env.PATH || ''}`;
}

const concurrently = resolve('node_modules/concurrently/dist/bin/concurrently.js');
const child = spawn(process.execPath, [
  concurrently,
  '-k',
  'npm run dev --prefix server',
  'npm run dev --prefix client',
], {
  stdio: 'inherit',
  env: process.env,
});

child.on('error', error => {
  console.error('Failed to start the application:', error.message);
  process.exitCode = 1;
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
  } else {
    process.exitCode = code ?? 1;
  }
});
