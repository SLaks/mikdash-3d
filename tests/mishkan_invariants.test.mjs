import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(rootDir, 'data/agent_managed.json'), 'utf8'));
const d = data.dimensions;

let passed = 0;
let failed = 0;

function invariant(id, source, description, fn) {
  try {
    fn();
    passed++;
    console.log(`PASS  [${id}] (${source}) ${description}`);
  } catch (err) {
    failed++;
    console.error(`FAIL  [${id}] (${source}) ${description}: ${err.message}`);
  }
}

invariant('INV-CH-01', 'Exodus 27:9–18', 'Chatzer is 100x50x5 amos with centered 20-amah eastern gate', () => {
  assert.equal(d.chatzer.lengthEW, 100);
  assert.equal(d.chatzer.widthNS, 50);
  assert.equal(d.chatzer.height, 5);
  assert.equal(d.chatzer.gateWidth, 20);
});

invariant('INV-OM-01', 'Exodus 26:16–25; Shabbos 98b', 'Ohel Moed interior 30x10x10 amos, exterior 31x12, 48 boards, 96 sockets', () => {
  assert.equal(d.ohelMoed.interiorLengthEW, 30);
  assert.equal(d.ohelMoed.interiorWidthNS, 10);
  assert.equal(d.ohelMoed.exteriorWidthNS, 12);
  assert.equal(d.ohelMoed.northBoardCount + d.ohelMoed.southBoardCount + d.ohelMoed.westBoardCount, 48);
  assert.equal(d.ohelMoed.socketCount, 96);
});

invariant('INV-MNX-02', 'Exodus 20:23; Rashbam', 'CRITICAL: Mizbeach has ZERO steps and smooth southern kevesh ramp', () => {
  assert.equal(d.mizbeachNechoshes.length, 5);
  assert.equal(d.mizbeachNechoshes.width, 5);
  assert.equal(d.mizbeachNechoshes.height, 3);
  assert.equal(d.mizbeachNechoshes.kevesh.stepsCount, 0);
  assert.equal(d.mizbeachNechoshes.kevesh.stepRisers, 0);
  assert.equal(d.mizbeachNechoshes.kevesh.type, 'smooth-inclined-ramp');
});

invariant('INV-REG-01', 'Architecture', 'Multi-structure registry activates mishkan and stubs future Mikdashos', () => {
  assert.equal(data.activeStructureId, 'mishkan');
  const ids = data.structureRegistry.map((r) => r.id);
  for (const id of ['mishkan', 'bayis-rishon', 'bayis-sheni', 'bayis-shlishi']) {
    assert.ok(ids.includes(id));
  }
});

console.log(`\nInvariant Suite Summary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
