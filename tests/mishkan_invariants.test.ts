import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { mishkanData } from '../src/data/mishkanData';
import {
  aabbOverlaps,
  computeAronPoleGeometryWorld,
  computeKeveshSlopeDegrees,
  convertAmosToMeters,
  formatMeters,
  getVesselAABB,
  isKeveshHalachicallyValid,
  resolveAmahStandard,
  resolveComponentById,
  resolveOpinionVariant,
} from '../src/lib/dimensions';
import {
  getProvenanceLabel,
  getTextDirection,
  PRESERVED_HEBREW_TERMS,
  pickLocalizedLabel,
} from '../src/lib/localization';
import { LAYER_ELEVATIONS } from '../src/lib/sceneBuilders';
import type { OpinionSelectionMap } from '../src/types/mishkan';

const ROOT = path.resolve(import.meta.dirname, '..');
const d = mishkanData.dimensions;

const DEFAULT_OPINIONS: OpinionSelectionMap = {
  kerashim: 'r-nehemiah',
  berichim: 'miraculous-u',
  yerios: 'rashi-drape',
  menorah: 'curved',
  aronPoles: 'ew-push',
  menorahBase: 'tripod',
  mizbeachLedge: 'mid-grating',
  lechemShape: 'teiva-perutza',
  chatzerHeight: 'five-amos',
};

describe('Mishkan structural & halachic invariants', () => {
  it('Chatzer dimensions are 100 x 50 x 5 amos (Exodus 27:14–18)', () => {
    expect(d.chatzer.lengthEW).toBe(100);
    expect(d.chatzer.widthNS).toBe(50);
    expect(d.chatzer.height).toBe(5);
    expect(d.chatzer.xMax - d.chatzer.xMin).toBe(100);
    expect(d.chatzer.zMax - d.chatzer.zMin).toBe(50);
  });

  it('Chatzer eastern gate is 20 amos wide and centered (Exodus 27:16)', () => {
    expect(d.chatzer.gateWidth).toBe(20);
    expect((d.chatzer.widthNS - d.chatzer.gateWidth) / 2).toBe(15);
  });

  it('Ohel Moed interior is 30 x 10 x 10 amos (Exodus 26:16–25; Shabbos 98b)', () => {
    expect(d.ohelMoed.interiorLengthEW).toBe(30);
    expect(d.ohelMoed.interiorWidthNS).toBe(10);
    expect(d.ohelMoed.height).toBe(10);
    expect(d.ohelMoed.xMax - d.ohelMoed.xMin).toBe(30);
    expect(d.ohelMoed.zMax - d.ohelMoed.zMin).toBe(10);
  });

  it('Ohel Moed exterior accounts for 1-amah kerashim thickness (Shabbos 98b; Ibn Ezra)', () => {
    expect(d.ohelMoed.wallThickness).toBe(1);
    expect(d.ohelMoed.exteriorLengthEW).toBe(31);
    expect(d.ohelMoed.exteriorWidthNS).toBe(12);
  });

  it('Kerashim counts total 48 boards and 96 silver sockets (Exodus 26:18–25)', () => {
    expect(d.ohelMoed.northBoardCount).toBe(20);
    expect(d.ohelMoed.southBoardCount).toBe(20);
    expect(d.ohelMoed.westBoardCount).toBe(8);
    expect(
      d.ohelMoed.northBoardCount +
        d.ohelMoed.southBoardCount +
        d.ohelMoed.westBoardCount
    ).toBe(48);
    expect(d.ohelMoed.northBoardCount * d.ohelMoed.boardWidth).toBe(30);
    expect(d.ohelMoed.westBoardCount * d.ohelMoed.boardWidth).toBe(12);
    expect(d.ohelMoed.socketCount).toBe(96);
    expect(d.ohelMoed.socketHeight).toBe(1);
  });

  it('Paroches partitions Kodesh (20x10) and Kodesh HaKodashim (10x10) at X = -20', () => {
    expect(d.ohelMoed.parochesX).toBe(-20);
    expect(d.ohelMoed.kodeshLength).toBe(20);
    expect(d.ohelMoed.kodeshHaKodashimLength).toBe(10);
    expect(d.ohelMoed.kodeshLength + d.ohelMoed.kodeshHaKodashimLength).toBe(30);
  });

  it('Ohel Moed sits completely inside western half of Chatzer (Rashi; Eruvin 23b)', () => {
    expect(d.ohelMoed.xMin).toBeGreaterThan(d.chatzer.xMin);
    expect(d.ohelMoed.xMax).toBeLessThanOrEqual(0);
    expect(d.ohelMoed.zMin).toBeGreaterThan(d.chatzer.zMin);
    expect(d.ohelMoed.zMax).toBeLessThan(d.chatzer.zMax);
  });

  it('Aron dimensions and East-West pole orientation toward Paroches (Exodus 25:10–15; Yoma 54a)', () => {
    expect(d.aron.length).toBe(2.5);
    expect(d.aron.width).toBe(1.5);
    expect(d.aron.height).toBe(1.5);
    expect(Math.abs(d.aron.kaporesHeight - 1 / 6)).toBeLessThan(0.005);
    expect(d.aron.poleLength).toBe(5);
    expect(d.aron.centerX).toBeLessThan(d.ohelMoed.parochesX);

    const ewOp = resolveOpinionVariant(mishkanData.opinions, DEFAULT_OPINIONS, 'aronPoles');
    const ewWorld = computeAronPoleGeometryWorld(d, ewOp?.geometry.rotationY ?? 0);
    expect(ewWorld.bodySpanX).toBe(1.5);
    expect(ewWorld.bodySpanZ).toBe(2.5);
    expect(ewWorld.poleAxis).toBe('east-west');
    expect(ewWorld.eastTipX).toBeGreaterThan(d.aron.centerX);

    const nsOp = resolveOpinionVariant(
      mishkanData.opinions,
      { ...DEFAULT_OPINIONS, aronPoles: 'ns-parallel' },
      'aronPoles'
    );
    const nsWorld = computeAronPoleGeometryWorld(d, nsOp?.geometry.rotationY ?? Math.PI / 2);
    expect(nsWorld.poleAxis).toBe('north-south');
  });

  it('Shulchan superstructure counts match Exodus 25:29–30, Rashi & Rambam Temidin 5', () => {
    expect(d.shulchan.stackCount).toBe(2);
    expect(d.shulchan.loavesPerStack).toBe(6);
    expect(d.shulchan.totalLoaves).toBe(12);
    expect(d.shulchan.snifinCount).toBe(4);
    expect(d.shulchan.kanimPerStack).toBe(14);
    expect(d.shulchan.totalKanim).toBe(28);
    expect(d.shulchan.bazichinCount).toBe(2);
  });

  it('CRITICAL: Mizbeach HaNechoshes kevesh has ZERO steps (Exodus 20:23)', () => {
    const k = d.mizbeachNechoshes.kevesh;
    expect(isKeveshHalachicallyValid(k, d.mizbeachNechoshes.height)).toBe(true);
    expect(isKeveshHalachicallyValid({ ...k, stepsCount: 1 }, d.mizbeachNechoshes.height)).toBe(false);
    expect(isKeveshHalachicallyValid({ ...k, stepRisers: 2 }, d.mizbeachNechoshes.height)).toBe(false);
    expect(computeKeveshSlopeDegrees(k)).toBeCloseTo(16.699, 2);

    const builderSrc = fs.readFileSync(path.join(ROOT, 'src/lib/sceneBuilders.ts'), 'utf8');
    expect(builderSrc).toContain('createKeveshRampGeometry');
    expect(builderSrc).toContain('ExtrudeGeometry');
    expect(/stepRiser|stairStep|BoxGeometry.*step/i.test(builderSrc)).toBe(false);
  });

  it('Vessel AABBs do not overlap inside Kodesh or Chatzer', () => {
    const shulchan = getVesselAABB(d, 'shulchan');
    const menorah = getVesselAABB(d, 'menorah');
    const zahav = getVesselAABB(d, 'mizbeachZahav');
    const kiyor = getVesselAABB(d, 'kiyor');
    const nechoshes = getVesselAABB(d, 'mizbeachNechoshes');
    const aron = getVesselAABB(d, 'aron');

    expect(aabbOverlaps(shulchan, menorah)).toBe(false);
    expect(aabbOverlaps(shulchan, zahav)).toBe(false);
    expect(aabbOverlaps(menorah, zahav)).toBe(false);
    expect(aabbOverlaps(kiyor, nechoshes)).toBe(false);
    expect(aron.xMax).toBeLessThan(d.ohelMoed.parochesX);
  });

  it('Horizontal layer elevations are strictly non-coplanar (zero z-fighting)', () => {
    const sorted = Object.values(LAYER_ELEVATIONS).sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) {
      const prev = sorted[i - 1] ?? 0;
      const curr = sorted[i] ?? 0;
      expect(curr - prev).toBeGreaterThanOrEqual(0.015);
    }
    const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
    expect(appSrc).toContain('PerspectiveCamera(45, width / height, 0.5, 250)');
  });
});

describe('Mefarshim opinions, provenance, registry & helpers', () => {
  it('All 9 opinions have pasuk trigger, variants, derivations, and deltas', () => {
    expect(mishkanData.opinions).toHaveLength(9);
    for (const op of mishkanData.opinions) {
      expect(op.pasuk.length).toBeGreaterThan(0);
      expect(op.pasukHe.length).toBeGreaterThan(0);
      expect(op.variants.length).toBeGreaterThanOrEqual(2);
      for (const v of op.variants) {
        expect(v.deltaLabel.length).toBeGreaterThan(0);
        expect(v.derivation.length).toBeGreaterThan(0);
        expect(v.authorities.length).toBeGreaterThan(0);
      }
    }
  });

  it('Opinion resolvers handle selected and fallback variants cleanly', () => {
    const neh = resolveOpinionVariant(mishkanData.opinions, DEFAULT_OPINIONS, 'kerashim');
    expect(neh?.geometry.topThickness).toBe(1.0);

    const yeh = resolveOpinionVariant(
      mishkanData.opinions,
      { ...DEFAULT_OPINIONS, kerashim: 'r-yehuda' },
      'kerashim'
    );
    expect(yeh?.geometry.topThickness).toBeLessThan(0.1);

    const ch5 = resolveOpinionVariant(mishkanData.opinions, DEFAULT_OPINIONS, 'chatzerHeight');
    expect(ch5?.geometry.chatzerWallHeight).toBe(5);

    const ch15 = resolveOpinionVariant(
      mishkanData.opinions,
      { ...DEFAULT_OPINIONS, chatzerHeight: 'fifteen-amos' },
      'chatzerHeight'
    );
    expect(ch15?.geometry.chatzerWallHeight).toBe(15);

    const fallback = resolveOpinionVariant(
      mishkanData.opinions,
      { ...DEFAULT_OPINIONS, kerashim: 'non-existent' },
      'kerashim'
    );
    expect(fallback?.id).toBe('r-nehemiah');
    expect(resolveOpinionVariant([], DEFAULT_OPINIONS, 'kerashim')).toBeUndefined();
  });

  it('All 15 mefarshim, 38 https source URLs, and 10 component provenance callouts valid', () => {
    expect(mishkanData.mefarshimIndex).toHaveLength(15);
    expect(mishkanData.sources).toHaveLength(38);
    for (const s of mishkanData.sources) {
      expect(s.url.startsWith('https://')).toBe(true);
    }
    expect(mishkanData.components).toHaveLength(10);
    for (const c of mishkanData.components) {
      const kinds = new Set(c.provenance.map((p) => p.kind));
      expect(kinds.has('explicit')).toBe(true);
      expect(kinds.has('derived')).toBe(true);
      for (const p of c.provenance) {
        expect(p.url.startsWith('https://')).toBe(true);
      }
    }
  });

  it('Dimension & localization helpers handle all branches', () => {
    expect(convertAmosToMeters(10, 0.48)).toBeCloseTo(4.8);
    expect(formatMeters(10, 0.54)).toBe('5.40 m');
    expect(resolveAmahStandard(mishkanData.amahStandards, 'chazon-ish').metersPerAmah).toBe(0.576);
    expect(resolveAmahStandard(mishkanData.amahStandards, 'missing').id).toBe('chaim-naeh');
    expect(() => resolveAmahStandard([], 'missing')).toThrow();

    expect(resolveComponentById(mishkanData.components, 'aron').id).toBe('aron');
    expect(resolveComponentById(mishkanData.components, 'missing').id).toBe('chatzer');
    expect(() => resolveComponentById([], 'missing')).toThrow();

    expect(getTextDirection('en')).toBe('ltr');
    expect(getTextDirection('he')).toBe('rtl');
    expect(getProvenanceLabel('explicit', 'en')).toContain('Explicit');
    expect(getProvenanceLabel('explicit', 'he')).toContain('מפורש');
    expect(getProvenanceLabel('derived', 'en')).toContain('Derived');
    expect(getProvenanceLabel('derived', 'he')).toContain('נלמד');
    expect(getProvenanceLabel('assumed', 'en')).toContain('Artistic');
    expect(getProvenanceLabel('assumed', 'he')).toContain('השערה');
    expect(pickLocalizedLabel('en', 'Court', 'חצר')).toBe('Court');
    expect(pickLocalizedLabel('he', 'Court', 'חצר')).toBe('חצר');
    expect(PRESERVED_HEBREW_TERMS).toContain('משכן');
    expect(PRESERVED_HEBREW_TERMS).toContain('כבש');
  });

  it('Expanded sefarim sources include Menachot 28b, Zevachim 59b/62a, Yoma 54a, Rashi 25:29, Rambam Temidin 5', () => {
    const sourceIds = new Set(mishkanData.sources.map((s) => s.id));
    for (const id of [
      'menachot-28b',
      'zevachim-59b',
      'zevachim-62a',
      'yoma-54a',
      'yoma-54a-keruvim',
      'rashi-exodus-25-29',
      'rambam-temidin-5',
      'exodus-27-18',
      'sforno-exodus',
      'kli-yakar-26-1',
      'or-hachaim-26-15',
      'bamidbar-rabbah-12',
      'shemot-rabbah-35',
      'tanchuma-terumah',
      'rambam-beis-habechira-3',
    ]) {
      expect(sourceIds.has(id)).toBe(true);
    }
  });

  it('Multi-structure registry and GitHub Pages TS configuration exist', () => {
    expect(mishkanData.activeStructureId).toBe('mishkan');
    expect(mishkanData.structureRegistry.map((s) => s.id)).toEqual([
      'mishkan',
      'bayis-rishon',
      'bayis-sheni',
      'bayis-shlishi',
    ]);
    expect(fs.existsSync(path.join(ROOT, 'vite.config.ts'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'eslint.config.ts'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'public/data/agent_managed.json'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'src/App.tsx'))).toBe(true);
    expect(fs.existsSync(path.join(ROOT, 'src/main.tsx'))).toBe(true);
  });

  it('Sefaria URLs align with exact verses and data/ mirrors public/data/', () => {
    const shulchan = resolveComponentById(mishkanData.components, 'shulchan');
    const mizbeachZahav = resolveComponentById(mishkanData.components, 'mizbeach-zahav');
    const chatzer = resolveComponentById(mishkanData.components, 'chatzer');

    expect(shulchan.provenance.some((p) => p.url.includes('Exodus.25.23'))).toBe(true);
    expect(shulchan.provenance.some((p) => p.url.includes('Exodus.25.10'))).toBe(false);
    expect(mizbeachZahav.provenance.some((p) => p.url.includes('Exodus.30.1'))).toBe(true);
    expect(mizbeachZahav.provenance.some((p) => p.url.includes('Exodus.30.18'))).toBe(false);
    expect(chatzer.provenance.some((p) => p.url.includes('Exodus.27.18'))).toBe(true);
    expect(chatzer.provenance.some((p) => p.url.endsWith('Exodus.27.1'))).toBe(false);

    const dataJson = fs.readFileSync(path.join(ROOT, 'data/agent_managed.json'), 'utf8');
    const publicJson = fs.readFileSync(path.join(ROOT, 'public/data/agent_managed.json'), 'utf8');
    expect(dataJson).toBe(publicJson);
  });
});
