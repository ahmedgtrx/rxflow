import { createServer } from 'http-server';
import { spawn } from 'node:child_process';
import { globSync, mkdirSync, createWriteStream } from 'node:fs';
import { once } from 'node:events';

const server = createServer({ root: '.', cache: -1, showDir: false, showDotfiles: false });
// Keep the connection open across the simulated reading pause.
server.server.keepAliveTimeout = 40000;
server.listen(0, '127.0.0.1');
await once(server.server, 'listening');
const port = server.server.address().port;
try {
  if (process.argv[2] === 'browser') {
    const { run } = await import('./browser.mjs');
    await run('http://127.0.0.1:' + port);
  } else {
    const profile = process.argv[3] || 'smoke';
    if (!['smoke','ramp','spike','stress','soak'].includes(profile)) throw Error('Unknown profile');
    const binary = globSync('.local-tests/k6/**/k6.exe')[0] || 'k6';
    mkdirSync('.local-tests', { recursive: true });
    const log = createWriteStream('.local-tests/' + profile + '.log');
    const samples = createWriteStream('.local-tests/' + profile + '.jsonl');
    let connections = 0;
    let requests = 0;
    server.server.on('connection', () => connections++);
    server.server.on('request', () => requests++);
    const stats = setInterval(() => server.server.getConnections((_, active) => {
      samples.write(JSON.stringify({
        time: new Date(), active, connections, requests, rssMB: Math.round(process.memoryUsage().rss / 1e6)
      }) + '\n');
    }), 5000);
    stats.unref();
    const child = spawn(binary, ['run', '--quiet', '--no-usage-report', '-e', 'PORT=' + port,
      '-e', 'PROFILE=' + profile, 'scripts/rx-tests/load.js'], {
      env: { ...process.env, NO_PROXY: '127.0.0.1', K6_NO_USAGE_REPORT: 'true' }
    });
    for (const output of [child.stdout, child.stderr]) {
      output.pipe(process.stdout, { end: false });
      output.pipe(log, { end: false });
    }
    try {
      const [code] = await once(child, 'close');
      process.exitCode = code ?? 1;
    } finally {
      clearInterval(stats);
      log.end();
      samples.end();
    }
  }
} finally {
  server.close();
  server.server.closeAllConnections();
}
