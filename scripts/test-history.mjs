import assert from 'node:assert/strict';
import { build } from 'esbuild';
await build({
  entryPoints: ['src/lib/project-history.ts'],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: '.tmp/history-test.mjs',
});
const { readHistory, persistHistory, historyKey } = await import('../.tmp/history-test.mjs');
const data = new Map();
globalThis.localStorage = {
  getItem: (key) => data.get(key) ?? null,
  setItem: (key, val) => data.set(key, val),
};
const message = {
  role: 'assistant',
  timestamp: 100,
  codeSnapshot: 'saved scene',
  content: 'Done',
  format: 'worlds',
};
data.set('any3d_chat_history', JSON.stringify([message]));
const recovered = readHistory();
assert.equal(recovered[0].code, 'saved scene');
persistHistory([], recovered);
const tabOne = readHistory();
const tabTwo = readHistory();
const next = { ...tabTwo[0], id: 'new', title: 'New', updatedAt: 101 };
persistHistory(tabTwo, [next, ...tabTwo]);
persistHistory(tabOne, [{ ...tabOne[0], title: 'Renamed' }]);
assert.deepEqual(
  readHistory().map((s) => s.title),
  ['New', 'Renamed'],
);
const all = readHistory();
persistHistory(all, []);
assert.deepEqual(readHistory(), []);
data.set(historyKey, 'broken');
assert.throws(() => persistHistory([], recovered));
assert.equal(data.get(historyKey), 'broken');
console.log('Legacy history recovery, concurrent tabs and deletion checks passed.');
