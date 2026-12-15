import { spawn } from 'node:child_process';
import electron from 'electron';
import { createServer, loadEnv } from 'vite';

const env = loadEnv('development', process.cwd(), 'GLOO_');
const port = Number(env.GLOO_DEV_PORT ?? 5173);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('GLOO_DEV_PORT must be an integer from 1 to 65535');
}

const server = await createServer({
  server: { host: '127.0.0.1', port, strictPort: true },
});

try {
  await server.listen();
  const child = spawn(electron, ['.'], {
    env: { ...process.env, GLOO_INTERNAL_DEV_URL: `http://127.0.0.1:${port}` },
    stdio: 'inherit',
  });

  const interrupt = () => child.kill('SIGTERM');
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', interrupt);
  try {
    const code = await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', (status) => resolve(status ?? 1));
    });
    process.exitCode = code;
  } finally {
    process.off('SIGINT', interrupt);
    process.off('SIGTERM', interrupt);
  }
} finally {
  await server.close();
}
