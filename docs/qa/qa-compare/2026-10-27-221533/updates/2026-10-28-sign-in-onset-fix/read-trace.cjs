const fs = require('node:fs');
for (const name of ['before.atrace', 'after.atrace']) {
  const text = fs.readFileSync(__dirname + '/' + name, 'utf8');
  const pid = text.match(/briefly.preview-(\d+)/)?.[1];
  const stacks = new Map(), spans = [];
  for (const line of text.split('\n')) {
    const match = line.match(/-(\d+)\s+\([^)]*\).*? (\d+\.\d+): tracing_mark_write: ([BE])\|(\d+)(?:\|(.*))?/);
    if (!match || match[4] !== pid) continue;
    const [, tid, time, phase,, label] = match;
    if (!stacks.has(tid)) stacks.set(tid, []);
    const stack = stacks.get(tid);
    if (phase === 'B') stack.push({name: label, time: Number(time), tid});
    else {
      const start = stack.pop();
      if (start) spans.push({...start, ms: (Number(time) - start.time) * 1000});
    }
  }
  const injection = [...text.matchAll(/(\d+\.\d+): tracing_mark_write: B\|\d+\|injectMotionEvent/g)].map(m => Number(m[1]));
  const firstInput = spans.filter(s => /processInputEventForCompatibility/.test(s.name)).sort((a,b) => a.time - b.time)[0]?.time;
  const onset = spans.filter(s => s.time >= firstInput && s.time <= firstInput + 0.4);
  const summary = {name, pid, firstInput, metrics: ['Choreographer#doFrame','DrawFrame','Record View#draw()','traversal'].map(label => {
    const rows = onset.filter(s => s.name === label);
    return {label, count: rows.length, maxMs: Math.max(...rows.map(s => s.ms)), first: rows.slice(0,5).map(s=>({atMs: (s.time-firstInput)*1000, ms: s.ms}))};
  })};
  fs.writeFileSync(__dirname + '/' + name + '.summary.json', JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
}
