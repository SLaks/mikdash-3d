import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/agent_managed.json'), 'utf8'));
const appSource = fs.readFileSync(path.join(ROOT, 'src/App.jsx'), 'utf8');
const d = data.dimensions;

let passed = 0;
function test(name, sourceCitation, fn) {
  fn();
  passed += 1;
  console.log(`PASS [${passed}]: ${name}  — Source: ${sourceCitation}`);
}

function getAABB(name) {
  if (name === 'aron') {
    const a = d.aron;
    // Conservative bounding circle/box accounting for both E-W and N-S pole orientations
    const half = Math.max(a.length, a.width, a.poleLength) / 2;
    return { xMin: a.centerX - a.width / 2, xMax: a.centerX + a.width / 2, zMin: a.centerZ - half, zMax: a.centerZ + half };
  }
  const v = d[name];
  const halfX = (v.length ?? v.span ?? (v.radius ? v.radius * 2 : 1)) / 2;
  const halfZ = (v.width ?? (v.radius ? v.radius * 2 : 1)) / 2;
  return { xMin: v.centerX - halfX, xMax: v.centerX + halfX, zMin: v.centerZ - halfZ, zMax: v.centerZ + halfZ };
}

function overlaps(a, b) {
  return a.xMin < b.xMax && a.xMax > b.xMin && a.zMin < b.zMax && a.zMax > b.zMin;
}

// --- Chatzer & Ohel Moed Structural Invariants ---
test('Chatzer dimensions are 100 x 50 x 5 amos', 'Exodus 27:14–18', () => {
  assert.equal(d.chatzer.lengthEW, 100);
  assert.equal(d.chatzer.widthNS, 50);
  assert.equal(d.chatzer.height, 5);
  assert.equal(d.chatzer.xMax - d.chatzer.xMin, 100);
  assert.equal(d.chatzer.zMax - d.chatzer.zMin, 50);
});

test('Chatzer eastern gate is 20 amos wide and centered', 'Exodus 27:16', () => {
  assert.equal(d.chatzer.gateWidth, 20);
  assert.equal((d.chatzer.widthNS - d.chatzer.gateWidth) / 2, 15);
});

test('Ohel Moed interior is 30 x 10 x 10 amos', 'Exodus 26:16–25; Shabbos 98b', () => {
  assert.equal(d.ohelMoed.interiorLengthEW, 30);
  assert.equal(d.ohelMoed.interiorWidthNS, 10);
  assert.equal(d.ohelMoed.height, 10);
  assert.equal(d.ohelMoed.xMax - d.ohelMoed.xMin, 30);
  assert.equal(d.ohelMoed.zMax - d.ohelMoed.zMin, 10);
});

test('Ohel Moed exterior accounts for 1-amah kerashim thickness', 'Shabbos 98b; Ibn Ezra Exodus 26:18', () => {
  assert.equal(d.ohelMoed.wallThickness, 1);
  assert.equal(d.ohelMoed.exteriorLengthEW, 31);
  assert.equal(d.ohelMoed.exteriorWidthNS, 12);
});

test('Kerashim counts total 48 boards (20N + 20S + 8W)', 'Exodus 26:18–25', () => {
  assert.equal(d.ohelMoed.northBoardCount, 20);
  assert.equal(d.ohelMoed.southBoardCount, 20);
  assert.equal(d.ohelMoed.westBoardCount, 8);
  assert.equal(
    d.ohelMoed.northBoardCount + d.ohelMoed.southBoardCount + d.ohelMoed.westBoardCount,
    48
  );
});

test('Board width 1.5 amos yields exact 30-amah N/S and 12-amah W spans', 'Exodus 26:16, 22–23', () => {
  assert.equal(d.ohelMoed.boardWidth, 1.5);
  assert.equal(d.ohelMoed.northBoardCount * d.ohelMoed.boardWidth, 30);
  assert.equal(d.ohelMoed.southBoardCount * d.ohelMoed.boardWidth, 30);
  assert.equal(d.ohelMoed.westBoardCount * d.ohelMoed.boardWidth, 12);
});

test('Silver sockets total 96 (2 per board), each 1 amah high', 'Exodus 26:19–25', () => {
  assert.equal(d.ohelMoed.socketCount, 96);
  assert.equal(d.ohelMoed.socketHeight, 1);
});

test('Paroches partitions Kodesh (20x10) and Kodesh HaKodashim (10x10) at X = -20', 'Exodus 26:33; Rashi', () => {
  assert.equal(d.ohelMoed.parochesX, -20);
  assert.equal(d.ohelMoed.kodeshLength, 20);
  assert.equal(d.ohelMoed.kodeshHaKodashimLength, 10);
  assert.equal(d.ohelMoed.kodeshLength + d.ohelMoed.kodeshHaKodashimLength, 30);
});

test('Ohel Moed sits completely inside western half of Chatzer', 'Rashi; Eruvin 23b', () => {
  assert.ok(d.ohelMoed.xMin > d.chatzer.xMin && d.ohelMoed.xMax <= 0);
  assert.ok(d.ohelMoed.zMin > d.chatzer.zMin && d.ohelMoed.zMax < d.chatzer.zMax);
});

// --- Keilim Dimensions & Halachic Placement ---
test('Aron dimensions 2.5 x 1.5 x 1.5 amos + 1-tefach Kapores', 'Exodus 25:10, 17; Sukkah 4b', () => {
  assert.equal(d.aron.length, 2.5);
  assert.equal(d.aron.width, 1.5);
  assert.equal(d.aron.height, 1.5);
  assert.ok(Math.abs(d.aron.kaporesHeight - 1 / 6) < 0.005);
  assert.equal(d.aron.poleLength, 5);
});

test('Aron sits entirely inside Kodesh HaKodashim (X < -20)', 'Exodus 26:33', () => {
  assert.ok(d.aron.centerX < d.ohelMoed.parochesX);
  assert.ok(d.aron.centerX - d.aron.width / 2 > d.ohelMoed.xMin);
});

test('Shulchan is 2 x 1 x 1.5 amos on North side of Kodesh', 'Exodus 25:23; Menachos 98b', () => {
  assert.equal(d.shulchan.length, 2);
  assert.equal(d.shulchan.width, 1);
  assert.equal(d.shulchan.height, 1.5);
  assert.ok(d.shulchan.centerZ < 0);
  assert.ok(d.shulchan.centerX > d.ohelMoed.parochesX && d.shulchan.centerX < 0);
});

test('Menorah is 3 amos (18 tefachim) tall with 6 side branches on South side of Kodesh', 'Exodus 25:32; Menachos 28a', () => {
  assert.equal(d.menorah.height, 3);
  assert.equal(d.menorah.branchCount, 6);
  assert.equal(d.menorah.span, 2);
  assert.ok(d.menorah.centerZ > 0);
  assert.ok(d.menorah.centerX > d.ohelMoed.parochesX && d.menorah.centerX < 0);
});

test('Mizbeach HaZahav is 1 x 1 x 2 amos centered N-S in Kodesh', 'Exodus 30:1–2; Yoma 33b', () => {
  assert.equal(d.mizbeachZahav.length, 1);
  assert.equal(d.mizbeachZahav.width, 1);
  assert.equal(d.mizbeachZahav.height, 2);
  assert.equal(d.mizbeachZahav.centerZ, 0);
});

test('Mizbeach HaNechoshes is 5 x 5 x 3 amos in eastern Chatzer', 'Exodus 27:1', () => {
  assert.equal(d.mizbeachNechoshes.length, 5);
  assert.equal(d.mizbeachNechoshes.width, 5);
  assert.equal(d.mizbeachNechoshes.height, 3);
  assert.ok(d.mizbeachNechoshes.centerX > 0 && d.mizbeachNechoshes.centerX < d.chatzer.xMax);
});

test('CRITICAL: Kevesh has ZERO steps/risers (smooth inclined ramp)', 'Exodus 20:23; Rashbam', () => {
  const k = d.mizbeachNechoshes.kevesh;
  assert.equal(k.stepsCount, 0);
  assert.equal(k.stepRisers, 0);
  assert.equal(k.type, 'smooth-inclined-ramp');
  assert.equal(k.side, 'south');
  assert.equal(k.startY, d.mizbeachNechoshes.height);
  assert.equal(k.endY, 0);
});

test('CRITICAL: App.jsx builds kevesh via ExtrudeGeometry with no stair/step risers', 'Exodus 20:23', () => {
  assert.ok(appSource.includes('createKeveshRampGeometry'));
  assert.ok(appSource.includes('ExtrudeGeometry'));
  assert.ok(!/stepRiser|stairStep|BoxGeometry.*step/i.test(appSource));
});

test('Kiyor sits between Ohel Moed entrance (X=0) and Mizbeach HaNechoshes, shifted South', 'Exodus 30:18; Zevachim 59a', () => {
  assert.ok(d.kiyor.centerX > 0 && d.kiyor.centerX < d.mizbeachNechoshes.centerX);
  assert.ok(d.kiyor.centerZ > 0);
});

test('Internal Kodesh keilim AABBs do not overlap each other', 'Geometric non-overlap invariant', () => {
  const aShulchan = getAABB('shulchan');
  const aMenorah = getAABB('menorah');
  const aZahav = getAABB('mizbeachZahav');
  assert.equal(overlaps(aShulchan, aMenorah), false);
  assert.equal(overlaps(aShulchan, aZahav), false);
  assert.equal(overlaps(aMenorah, aZahav), false);
});

test('Outer Chatzer keilim AABBs (Kiyor & Mizbeach HaNechoshes) do not overlap', 'Geometric non-overlap invariant', () => {
  assert.equal(overlaps(getAABB('kiyor'), getAABB('mizbeachNechoshes')), false);
});

// --- Mefarshim, Opinions, Provenance & Sources ---
test('All 5 machlokes opinion toggles present with 2 variants each and derivations', 'Shabbos 98b; Menachos 98b; Rashi; Ramban; Ibn Ezra', () => {
  assert.equal(data.opinions.length, 5);
  const expectedIds = ['kerashim', 'berichim', 'yerios', 'menorah', 'aronPoles'];
  for (const id of expectedIds) {
    const op = data.opinions.find((o) => o.id === id);
    assert.ok(op, `Missing opinion ${id}`);
    assert.ok(op.pasuk && op.pasukHe, `Missing pasuk text on ${id}`);
    assert.ok(op.variants.length >= 2, `Need >=2 variants on ${id}`);
    for (const v of op.variants) {
      assert.ok(v.deltaLabel && v.derivation && v.authorities, `Missing metadata on ${id}.${v.id}`);
    }
  }
});

test('R Nehemiah vs R Yehuda kerashim thicknesses match Shabbos 98b', 'Shabbos 98b', () => {
  const k = data.opinions.find((o) => o.id === 'kerashim');
  const neh = k.variants.find((v) => v.id === 'r-nehemiah');
  const yeh = k.variants.find((v) => v.id === 'r-yehuda');
  assert.equal(neh.geometry.topThickness, 1.0);
  assert.equal(neh.geometry.bottomThickness, 1.0);
  assert.equal(yeh.geometry.bottomThickness, 1.0);
  assert.ok(yeh.geometry.topThickness < 0.1);
});

test('All 9 classical & expanded mefarshim indexed', 'Rashi, Ramban, Ibn Ezra, Rashbam, Chizkuni, Malbim, Abarbanel, Gemara, Baraisa', () => {
  assert.equal(data.mefarshimIndex.length, 9);
  for (const id of ['rashi', 'ramban', 'ibn-ezra', 'rashbam', 'chizkuni', 'malbim', 'abarbanel', 'gemara', 'baraisa']) {
    assert.ok(data.mefarshimIndex.some((m) => m.id === id), `Missing mefaresh ${id}`);
  }
});

test('All 16 source links use verified https:// URLs', 'Source verification invariant', () => {
  assert.equal(data.sources.length, 16);
  for (const s of data.sources) {
    assert.ok(s.url.startsWith('https://'), `Invalid URL for ${s.id}: ${s.url}`);
  }
});

test('All 10 components have explicit/derived/assumed provenance callouts with https URLs', 'Provenance callout invariant', () => {
  assert.equal(data.components.length, 10);
  for (const c of data.components) {
    assert.ok(Array.isArray(c.provenance) && c.provenance.length >= 2, `Missing provenance on ${c.id}`);
    const kinds = new Set(c.provenance.map((p) => p.kind));
    assert.ok(kinds.has('explicit'), `${c.id} missing explicit provenance`);
    assert.ok(kinds.has('derived'), `${c.id} missing derived provenance`);
    for (const p of c.provenance) {
      assert.ok(p.claim && p.source && p.url.startsWith('https://'), `Incomplete provenance on ${c.id}`);
    }
  }
});

// --- Multi-Structure Registry, Localization & GitHub Pages ---
test('Multi-structure registry includes active mishkan and 3 planned Mikdash stubs', 'Architecture extensibility requirement', () => {
  assert.equal(data.activeStructureId, 'mishkan');
  const ids = data.structureRegistry.map((s) => s.id);
  assert.deepEqual(ids, ['mishkan', 'bayis-rishon', 'bayis-sheni', 'bayis-shlishi']);
  assert.equal(data.structureRegistry.find((s) => s.id === 'mishkan').status, 'active');
  for (const planned of ['bayis-rishon', 'bayis-sheni', 'bayis-shlishi']) {
    assert.equal(data.structureRegistry.find((s) => s.id === planned).status, 'planned');
  }
});

test('Amah standards include R Chaim Naeh (0.48), Rav Moshe (0.54), Chazon Ish (0.576)', 'Halachic measurement standards', () => {
  const map = Object.fromEntries(data.amahStandards.map((s) => [s.id, s.metersPerAmah]));
  assert.equal(map['chaim-naeh'], 0.48);
  assert.equal(map['rav-moshe'], 0.54);
  assert.equal(map['chazon-ish'], 0.576);
});

test('App.jsx supports HE (rtl) / EN (ltr) toggle and keeps core Hebrew terms in <bdi>', 'UI localization invariant', () => {
  assert.ok(appSource.includes("dir={isHe ? 'rtl' : 'ltr'}"));
  assert.ok(appSource.includes('<bdi>'));
  for (const term of ['משכן', 'קרשים', 'פרוכת', 'ארון', 'שלחן', 'מנורה', 'כבש', 'כיור', 'חצר', 'אמה']) {
    assert.ok(appSource.includes(term), `Missing preserved Hebrew term ${term}`);
  }
});

test('GitHub Pages static deployment files exist with relative base path', 'Deployment requirement', () => {
  const viteConfig = fs.readFileSync(path.join(ROOT, 'vite.config.js'), 'utf8');
  const workflow = fs.readFileSync(path.join(ROOT, '.github/workflows/deploy.yml'), 'utf8');
  assert.ok(viteConfig.includes("base: './'"));
  assert.ok(workflow.includes('npm run test:invariants'));
  assert.ok(workflow.includes('npm run build'));
  assert.ok(fs.existsSync(path.join(ROOT, 'tsconfig.json')));
  assert.ok(fs.existsSync(path.join(ROOT, 'README.md')));
});

console.log(`\nAll ${passed}/29 Mishkan source-cited invariant tests passed.`);
