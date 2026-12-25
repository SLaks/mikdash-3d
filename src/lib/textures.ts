import * as THREE from 'three';

export interface ProceduralTextureSet {
  readonly map: THREE.CanvasTexture | null;
  readonly bumpMap: THREE.CanvasTexture | null;
}

export interface MishkanTextureLibrary {
  readonly gold: ProceduralTextureSet;
  readonly pureGold: ProceduralTextureSet;
  readonly silver: ProceduralTextureSet;
  readonly bronze: ProceduralTextureSet;
  readonly acaciaWood: ProceduralTextureSet;
  readonly linen: ProceduralTextureSet;
  readonly tapestry: ProceduralTextureSet;
  readonly goatHair: ProceduralTextureSet;
  readonly tachashLeather: ProceduralTextureSet;
  readonly desertSand: ProceduralTextureSet;
  readonly bakedBread: ProceduralTextureSet;
  readonly water: ProceduralTextureSet;
  dispose: () => void;
}

function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function tryCreateCanvas(size: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  try {
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    return { canvas, ctx };
  } catch {
    return null;
  }
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function makeHammeredMetal(
  baseHex: string,
  highlightHex: string,
  shadowHex: string,
  seed: number,
  repeatX: number,
  repeatY: number,
  track: THREE.Texture[]
): ProceduralTextureSet {
  const size = 128;
  const colorSurf = tryCreateCanvas(size);
  const bumpSurf = tryCreateCanvas(size);
  if (!colorSurf || !bumpSurf) return { map: null, bumpMap: null };

  const rand = createSeededRandom(seed);
  colorSurf.ctx.fillStyle = baseHex;
  colorSurf.ctx.fillRect(0, 0, size, size);
  bumpSurf.ctx.fillStyle = '#808080';
  bumpSurf.ctx.fillRect(0, 0, size, size);

  // Subtle brushed metal streaks + hammered dimples
  for (let i = 0; i < 160; i++) {
    const y = rand() * size;
    colorSurf.ctx.strokeStyle = rand() > 0.5 ? highlightHex : shadowHex;
    colorSurf.ctx.globalAlpha = 0.08 + rand() * 0.08;
    colorSurf.ctx.lineWidth = 1;
    colorSurf.ctx.beginPath();
    colorSurf.ctx.moveTo(0, y);
    colorSurf.ctx.lineTo(size, y);
    colorSurf.ctx.stroke();
  }
  colorSurf.ctx.globalAlpha = 1;

  for (let i = 0; i < 95; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 3 + rand() * 7;
    colorSurf.ctx.fillStyle = rand() > 0.45 ? highlightHex : shadowHex;
    colorSurf.ctx.globalAlpha = 0.14;
    colorSurf.ctx.beginPath();
    colorSurf.ctx.arc(x, y, r, 0, Math.PI * 2);
    colorSurf.ctx.fill();

    bumpSurf.ctx.fillStyle = rand() > 0.5 ? '#b4b4b4' : '#4a4a4a';
    bumpSurf.ctx.globalAlpha = 0.28;
    bumpSurf.ctx.beginPath();
    bumpSurf.ctx.arc(x, y, r, 0, Math.PI * 2);
    bumpSurf.ctx.fill();
  }

  const map = finalizeTexture(colorSurf.canvas, repeatX, repeatY, true);
  const bumpMap = finalizeTexture(bumpSurf.canvas, repeatX, repeatY, false);
  track.push(map, bumpMap);
  return { map, bumpMap };
}

function makeWoodGrain(
  baseHex: string,
  grainHex: string,
  seed: number,
  track: THREE.Texture[]
): ProceduralTextureSet {
  const size = 128;
  const colorSurf = tryCreateCanvas(size);
  const bumpSurf = tryCreateCanvas(size);
  if (!colorSurf || !bumpSurf) return { map: null, bumpMap: null };

  const rand = createSeededRandom(seed);
  colorSurf.ctx.fillStyle = baseHex;
  colorSurf.ctx.fillRect(0, 0, size, size);
  bumpSurf.ctx.fillStyle = '#808080';
  bumpSurf.ctx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x += 2) {
    const wave = Math.sin(x * 0.18 + rand() * 0.5);
    colorSurf.ctx.strokeStyle = grainHex;
    colorSurf.ctx.globalAlpha = 0.14 + Math.abs(wave) * 0.16;
    colorSurf.ctx.lineWidth = 1.5;
    colorSurf.ctx.beginPath();
    colorSurf.ctx.moveTo(x, 0);
    colorSurf.ctx.bezierCurveTo(x + wave * 3, size * 0.33, x - wave * 3, size * 0.66, x, size);
    colorSurf.ctx.stroke();

    bumpSurf.ctx.strokeStyle = wave > 0 ? '#a8a8a8' : '#585858';
    bumpSurf.ctx.globalAlpha = 0.25;
    bumpSurf.ctx.beginPath();
    bumpSurf.ctx.moveTo(x, 0);
    bumpSurf.ctx.lineTo(x, size);
    bumpSurf.ctx.stroke();
  }

  const map = finalizeTexture(colorSurf.canvas, 1, 2, true);
  const bumpMap = finalizeTexture(bumpSurf.canvas, 1, 2, false);
  track.push(map, bumpMap);
  return { map, bumpMap };
}

function makeWovenFabric(
  warpHex: string,
  weftHex: string,
  accentHex: string | null,
  repeatX: number,
  repeatY: number,
  track: THREE.Texture[]
): ProceduralTextureSet {
  const size = 128;
  const colorSurf = tryCreateCanvas(size);
  const bumpSurf = tryCreateCanvas(size);
  if (!colorSurf || !bumpSurf) return { map: null, bumpMap: null };

  colorSurf.ctx.fillStyle = warpHex;
  colorSurf.ctx.fillRect(0, 0, size, size);
  bumpSurf.ctx.fillStyle = '#787878';
  bumpSurf.ctx.fillRect(0, 0, size, size);

  const step = 8;
  for (let y = 0; y < size; y += step) {
    for (let x = 0; x < size; x += step) {
      const alt = ((x + y) / step) % 2 === 0;
      colorSurf.ctx.fillStyle = alt ? weftHex : warpHex;
      colorSurf.ctx.fillRect(x, y, step - 1, step - 1);

      bumpSurf.ctx.fillStyle = alt ? '#b8b8b8' : '#505050';
      bumpSurf.ctx.fillRect(x, y, step - 1, step - 1);
    }
  }

  if (accentHex) {
    // Embroidered diamond motif for ornate yerios / paroches / masach
    colorSurf.ctx.strokeStyle = accentHex;
    colorSurf.ctx.lineWidth = 3;
    colorSurf.ctx.globalAlpha = 0.72;
    colorSurf.ctx.beginPath();
    colorSurf.ctx.moveTo(size / 2, 12);
    colorSurf.ctx.lineTo(size - 12, size / 2);
    colorSurf.ctx.lineTo(size / 2, size - 12);
    colorSurf.ctx.lineTo(12, size / 2);
    colorSurf.ctx.closePath();
    colorSurf.ctx.stroke();

    colorSurf.ctx.strokeStyle = '#d9b24c';
    colorSurf.ctx.lineWidth = 1.5;
    colorSurf.ctx.beginPath();
    colorSurf.ctx.moveTo(size / 2, 28);
    colorSurf.ctx.lineTo(size - 28, size / 2);
    colorSurf.ctx.lineTo(size / 2, size - 28);
    colorSurf.ctx.lineTo(28, size / 2);
    colorSurf.ctx.closePath();
    colorSurf.ctx.stroke();
  }

  const map = finalizeTexture(colorSurf.canvas, repeatX, repeatY, true);
  const bumpMap = finalizeTexture(bumpSurf.canvas, repeatX, repeatY, false);
  track.push(map, bumpMap);
  return { map, bumpMap };
}

function makeSpeckledSurface(
  baseHex: string,
  darkHex: string,
  lightHex: string,
  seed: number,
  repeatX: number,
  repeatY: number,
  track: THREE.Texture[]
): ProceduralTextureSet {
  const size = 128;
  const colorSurf = tryCreateCanvas(size);
  const bumpSurf = tryCreateCanvas(size);
  if (!colorSurf || !bumpSurf) return { map: null, bumpMap: null };

  const rand = createSeededRandom(seed);
  colorSurf.ctx.fillStyle = baseHex;
  colorSurf.ctx.fillRect(0, 0, size, size);
  bumpSurf.ctx.fillStyle = '#808080';
  bumpSurf.ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 3.5;
    colorSurf.ctx.fillStyle = rand() > 0.5 ? lightHex : darkHex;
    colorSurf.ctx.globalAlpha = 0.2;
    colorSurf.ctx.fillRect(x, y, r, r);

    bumpSurf.ctx.fillStyle = rand() > 0.5 ? '#c0c0c0' : '#404040';
    bumpSurf.ctx.globalAlpha = 0.3;
    bumpSurf.ctx.fillRect(x, y, r, r);
  }

  const map = finalizeTexture(colorSurf.canvas, repeatX, repeatY, true);
  const bumpMap = finalizeTexture(bumpSurf.canvas, repeatX, repeatY, false);
  track.push(map, bumpMap);
  return { map, bumpMap };
}

export function createMishkanTextureLibrary(): MishkanTextureLibrary {
  const created: THREE.Texture[] = [];
  return {
    gold: makeHammeredMetal('#d4a438', '#f2cf6c', '#9c6e18', 11, 2, 2, created),
    pureGold: makeHammeredMetal('#e9b940', '#ffe48a', '#b18118', 23, 2, 2, created),
    silver: makeHammeredMetal('#c6cbd2', '#eef2f7', '#89909a', 37, 2, 2, created),
    bronze: makeHammeredMetal('#ab6835', '#d59359', '#6e3d1a', 53, 2, 2, created),
    acaciaWood: makeWoodGrain('#7a4e26', '#4d2e14', 71, created),
    linen: makeWovenFabric('#f6f1e4', '#e8dfd0', null, 8, 2, created),
    tapestry: makeWovenFabric('#364785', '#7e2f5b', '#b83232', 6, 3, created),
    goatHair: makeWovenFabric('#594e41', '#42392f', null, 7, 3, created),
    tachashLeather: makeSpeckledSurface('#86372b', '#561f18', '#b05242', 89, 4, 2, created),
    desertSand: makeSpeckledSurface('#e1cfa8', '#c3af86', '#f0e3c6', 101, 24, 24, created),
    bakedBread: makeSpeckledSurface('#dca85a', '#b07a32', '#f0c784', 113, 2, 2, created),
    water: makeHammeredMetal('#3386bd', '#72c2f0', '#1d567e', 127, 2, 2, created),
    dispose: () => {
      for (const tex of created) {
        tex.dispose();
      }
      created.length = 0;
    },
  };
}
