import { performance } from 'node:perf_hooks';

const url = "http://localhost:3000/api/chat/get-user-conversations"//process.env.BENCHMARK_URL;
// const token = process.env.BENCHMARK_TOKEN;

if (!url) {
  throw new Error(
    'Set BENCHMARK_URL and BENCHMARK_TOKEN before running.',
  );
}

const warmupRequests = 10;
const measuredRequests = 100;
const durations = [];

async function sendRequest() {
  const start = performance.now();

  const response = await fetch(url);

  const body = await response.json();

  if (!response.ok || body.success !== true) {
    throw new Error(
      `Request failed with status ${response.status}`,
    );
  }

  return performance.now() - start;
}

for (let i = 0; i < warmupRequests; i++) {
  await sendRequest();
}

console.log('Warm-up complete. Starting benchmark...');

for (let i = 0; i < measuredRequests; i++) {
  durations.push(await sendRequest());
}

durations.sort((a, b) => a - b);

const percentile = (p) => {
  const index = Math.ceil((p / 100) * durations.length) - 1;
  return durations[index];
};

const average =
  durations.reduce((sum, value) => sum + value, 0) /
  durations.length;

console.log({
  requests: measuredRequests,
  averageMs: average.toFixed(2),
  p50Ms: percentile(50).toFixed(2),
  p95Ms: percentile(95).toFixed(2),
  minMs: durations[0].toFixed(2),
  maxMs: durations.at(-1).toFixed(2),
});
