// node tests/test.js
global.window = global;
const path = require('path');
const assert = require('assert');
require(path.join(__dirname, '../js/engine.js'));
require(path.join(__dirname, '../js/examples.js'));

for (const { name, data } of EG.EXAMPLES) {
  const r = EG.parse(JSON.stringify(data));
  assert.deepStrictEqual(r.errors, [], name);
  assert.ok(r.ok && r.checks.every((c) => c.pass), name);
  console.log('ok', name, r.answers.map((a) => `${a.label}=${a.value}`).join('; '));
}
assert.strictEqual(EG.parse('not json').ok, false);
assert.strictEqual(EG.parse('{"steps":[]}').ok, false);
const bad = EG.parse({ steps: [{ do: [{ op: 'line', from: 'zz', to: [0, 0] }, { op: 'xy', x1: 0, x2: 1 }] }] });
assert.ok(bad.ok && /unknown point "zz"/.test(bad.errors[0]));
const fenced = EG.parse('Sure!\n```json\n{"steps":[{"do":[{"op":"point","id":"p","at":{"intersect":[{"circle":[0,0],"radius":5},{"vertical":3}],"pick":"top"}}]}],"checks":[{"height":"p","equals":4}]}\n```');
assert.deepStrictEqual(fenced.errors, []);
console.log('all tests passed');
