// Five-second pilot evidence. No request, URL, cookie, user or secret data.
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { statSync } from 'node:fs';

const delay = monitorEventLoopDelay({ resolution: 20 });
delay.enable();
let previousCpu = process.cpuUsage();
let previousTime = process.hrtime.bigint();
setInterval(() => {
  const time = process.hrtime.bigint();
  const currentCpu = process.cpuUsage();
  const cpuMicros = currentCpu.user + currentCpu.system - previousCpu.user - previousCpu.system;
  const elapsedMicros = Number(time - previousTime) / 1000;
  previousCpu = currentCpu;
  previousTime = time;
  const memory = process.memoryUsage();
  const wal = statSync(`${process.env.DATABASE_PATH}-wal`, { throwIfNoEntry: false });
  console.info(JSON.stringify({ event: 'pilot_metrics', at: new Date().toISOString(), uptime_seconds: Math.round(process.uptime()),
    cpu_one_core_percent: Math.round(cpuMicros / elapsedMicros * 10000) / 100,
    rss_bytes: memory.rss, heap_used_bytes: memory.heapUsed,
    event_loop_p99_ms: Math.round(delay.percentile(99) / 10000) / 100,
    event_loop_max_ms: Math.round(delay.max / 10000) / 100, wal_bytes: wal?.size ?? 0 }));
  delay.reset();
}, 5000).unref();
