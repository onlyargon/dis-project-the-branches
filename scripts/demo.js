import { spawn } from 'node:child_process';

const services = [
  ['central', 'central'],
  ['branch A', 'a'],
  ['branch B', 'b'],
  ['worker A', 'a', 'worker'],
  ['worker B', 'b', 'worker'],
];

const children = [];
let stopping = false;
let exitCode = 0;

function stop(signal) {
  if (stopping) return;
  stopping = true;
  for (const { child } of children) {
    if (child.exitCode === null && child.signalCode === null) child.kill(signal);
  }
}

for (const [name, ...args] of services) {
  const child = spawn(process.execPath, ['scripts/local.js', ...args], { stdio: 'inherit' });
  const service = { name, child };
  children.push(service);

  child.on('error', (error) => {
    console.error(`Could not start ${name}: ${error.message}`);
    exitCode = 1;
    stop('SIGTERM');
  });

  child.on('exit', (code, signal) => {
    if (!stopping) {
      console.error(`${name} exited unexpectedly${signal ? ` (${signal})` : ` with code ${code}`}. Stopping the demo.`);
      exitCode = code === 0 ? 1 : code ?? 1;
      stop('SIGTERM');
    }
    if (children.length === services.length && children.every(({ child }) =>
      child.exitCode !== null || child.signalCode !== null)) {
      process.exitCode = exitCode;
    }
  });
}

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => {
    exitCode = signal === 'SIGINT' ? 130 : 143;
    stop('SIGTERM');
  });
}

console.log('Started the demo services. Press Ctrl-C to stop all of them.');
