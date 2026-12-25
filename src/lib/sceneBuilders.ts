import * as THREE from 'three';
import type {
  KeveshSpec,
  LayerId,
  LayerVisibilityMap,
  MishkanData,
  OpinionSelectionMap,
} from '../types/mishkan';
import { resolveOpinionVariant } from './dimensions';
import type { MishkanTextureLibrary, ProceduralTextureSet } from './textures';

/**
 * Distinct horizontal elevation planes (in amos) preventing coplanar z-fighting.
 * Every adjacent layer is separated by at least 0.015 amah.
 */
export const LAYER_ELEVATIONS = {
  ground: -0.08,
  grid: 0.01,
  ohelMoedFloor: 0.028,
  tachtonosRoof: 10.12,
  izimRoof: 10.42,
  tachashRoof: 10.82,
} as const;

export function createBoardGeometry(
  width: number,
  height: number,
  bottomThickness: number,
  topThickness: number
): THREE.ExtrudeGeometry {
  const halfB = bottomThickness / 2;
  const halfT = topThickness / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-halfB, 0);
  shape.lineTo(halfB, 0);
  shape.lineTo(halfT, height);
  shape.lineTo(-halfT, height);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: width,
    bevelEnabled: false,
  });
  geom.translate(0, 0, -width / 2);
  geom.computeVertexNormals();
  return geom;
}

export function createKeveshRampGeometry(kevesh: KeveshSpec): THREE.ExtrudeGeometry {
  // CRITICAL HALACHIC INVARIANT (Exodus 20:23):
  // Smooth inclined triangular prism ramp (ExtrudeGeometry) with ZERO steps/risers.
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(kevesh.length, 0);
  shape.lineTo(0, kevesh.startY);
  shape.closePath();

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: kevesh.width,
    bevelEnabled: false,
  });
  geom.rotateY(-Math.PI / 2);
  geom.translate(kevesh.width / 2, 0, 0);
  geom.computeVertexNormals();
  return geom;
}

export function createLechemHaPanimGeometry(
  shapeMode: 'teiva-perutza' | 'sefina-rokedes'
): THREE.ExtrudeGeometry {
  const halfW = 0.24;
  const baseH = 0.045;
  const wallH = 0.105;
  const shape = new THREE.Shape();

  if (shapeMode === 'sefina-rokedes') {
    // Boat-like curved/sloped upturned sides (Rambam, Temidin U'Musafin 5:1-5)
    shape.moveTo(-halfW - 0.06, wallH);
    shape.lineTo(-halfW + 0.04, 0);
    shape.lineTo(halfW - 0.04, 0);
    shape.lineTo(halfW + 0.06, wallH);
    shape.lineTo(halfW + 0.015, wallH);
    shape.lineTo(halfW - 0.04, baseH);
    shape.lineTo(-halfW + 0.04, baseH);
    shape.lineTo(-halfW - 0.015, wallH);
    shape.closePath();
  } else {
    // Open-ended box / U-shape with crisp upturned sides (Rashi on Exodus 25:29)
    shape.moveTo(-halfW, wallH);
    shape.lineTo(-halfW, 0);
    shape.lineTo(halfW, 0);
    shape.lineTo(halfW, wallH);
    shape.lineTo(halfW - 0.04, wallH);
    shape.lineTo(halfW - 0.04, baseH);
    shape.lineTo(-halfW + 0.04, baseH);
    shape.lineTo(-halfW + 0.04, wallH);
    shape.closePath();
  }

  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: 0.42,
    bevelEnabled: false,
  });
  geom.translate(0, 0, -0.21);
  geom.computeVertexNormals();
  return geom;
}

export function tagGroup(group: THREE.Group, componentId: string): THREE.Group {
  group.traverse((obj) => {
    obj.userData['componentId'] = componentId;
  });
  return group;
}

export function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      const mesh = obj as THREE.Mesh;
      geometries.add(mesh.geometry);
      if (Array.isArray(mesh.material)) {
        for (const mat of mesh.material) {
          materials.add(mat);
        }
      } else {
        materials.add(mesh.material);
      }
    }
  });

  for (const geom of geometries) {
    geom.dispose();
  }
  for (const mat of materials) {
    mat.dispose();
  }
}

export type LayerGroupRecord = Record<LayerId, THREE.Group>;

export function applyLayerState(
  layers: LayerGroupRecord,
  visibleLayers: LayerVisibilityMap,
  explodePct: number
): void {
  const layerIds: readonly LayerId[] = [
    'chatzer',
    'tachash',
    'izim',
    'tachtonos',
    'kerashim',
    'curtains',
    'innerKeilim',
    'outerKeilim',
  ];
  for (const id of layerIds) {
    layers[id].visible = visibleLayers[id];
  }
  const lift = explodePct / 100;
  layers.tachtonos.position.y = lift * 9;
  layers.izim.position.y = lift * 17;
  layers.tachash.position.y = lift * 25;
}

function mapProps(
  tex: ProceduralTextureSet | undefined,
  bumpScale: number
): Partial<THREE.MeshStandardMaterialParameters> {
  if (!tex?.map) return {};
  return {
    map: tex.map,
    bumpMap: tex.bumpMap ?? undefined,
    bumpScale,
  };
}

export function buildMishkanLayers(
  data: MishkanData,
  opinionSelections: OpinionSelectionMap,
  textures?: MishkanTextureLibrary
): LayerGroupRecord {
  const d = data.dimensions;
  const kerashimVar = resolveOpinionVariant(data.opinions, opinionSelections, 'kerashim');
  const berichimVar = resolveOpinionVariant(data.opinions, opinionSelections, 'berichim');
  const yeriosVar = resolveOpinionVariant(data.opinions, opinionSelections, 'yerios');
  const menorahVar = resolveOpinionVariant(data.opinions, opinionSelections, 'menorah');
  const aronVar = resolveOpinionVariant(data.opinions, opinionSelections, 'aronPoles');
  const menorahBaseVar = resolveOpinionVariant(data.opinions, opinionSelections, 'menorahBase');
  const mizbeachLedgeVar = resolveOpinionVariant(data.opinions, opinionSelections, 'mizbeachLedge');
  const lechemVar = resolveOpinionVariant(data.opinions, opinionSelections, 'lechemShape');
  const chatzerHeightVar = resolveOpinionVariant(data.opinions, opinionSelections, 'chatzerHeight');

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a438, metalness: 0.78, roughness: 0.25, ...mapProps(textures?.gold, 0.03) });
  const pureGoldMat = new THREE.MeshStandardMaterial({ color: 0xf1c24b, metalness: 0.85, roughness: 0.18, ...mapProps(textures?.pureGold, 0.025) });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.82, roughness: 0.28, ...mapProps(textures?.silver, 0.025) });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb06d38, metalness: 0.72, roughness: 0.34, ...mapProps(textures?.bronze, 0.04) });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a4e26, roughness: 0.82, ...mapProps(textures?.acaciaWood, 0.05) });
  const linenMat = new THREE.MeshStandardMaterial({
    color: 0xf7f2e6,
    roughness: 0.9,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    ...mapProps(textures?.linen, 0.03),
  });
  const tapestryMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.82,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
    ...(textures?.tapestry.map ? mapProps(textures.tapestry, 0.04) : { color: 0x3b4d8a }),
  });
  const goatHairMat = new THREE.MeshStandardMaterial({
    color: 0x5c5144,
    roughness: 0.92,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
    ...mapProps(textures?.goatHair, 0.06),
  });
  const tachashMat = new THREE.MeshStandardMaterial({
    color: 0x8b3a2e,
    roughness: 0.85,
    side: THREE.DoubleSide,
    ...mapProps(textures?.tachashLeather, 0.05),
  });

  const layers: LayerGroupRecord = {
    chatzer: new THREE.Group(),
    kerashim: new THREE.Group(),
    tachtonos: new THREE.Group(),
    izim: new THREE.Group(),
    tachash: new THREE.Group(),
    curtains: new THREE.Group(),
    innerKeilim: new THREE.Group(),
    outerKeilim: new THREE.Group(),
  };

  // 1. Chatzer (100 × 50; height driven by chatzerHeight toggle: 5 amos vs 15 amos)
  {
    const c = d.chatzer;
    const chatzerWallH = chatzerHeightVar?.geometry.chatzerWallHeight ?? c.height;
    const wallGroup = new THREE.Group();
    const postGeo = new THREE.CylinderGeometry(0.14, 0.14, chatzerWallH, 8);
    const socketGeo = new THREE.CylinderGeometry(0.24, 0.28, 0.45, 8);

    const addRun = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      mat: THREE.Material,
      count: number
    ): void => {
      const len = Math.hypot(x2 - x1, z2 - z1);
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(len, chatzerWallH), mat);
      panel.position.set((x1 + x2) / 2, chatzerWallH / 2 + 0.02, (z1 + z2) / 2);
      panel.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      panel.castShadow = true;
      panel.receiveShadow = true;
      wallGroup.add(panel);

      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const px = x1 + (x2 - x1) * t;
        const pz = z1 + (z2 - z1) * t;
        const post = new THREE.Mesh(postGeo, woodMat);
        post.position.set(px, chatzerWallH / 2 + 0.02, pz);
        wallGroup.add(post);
        const sock = new THREE.Mesh(socketGeo, bronzeMat);
        sock.position.set(px, 0.225, pz);
        wallGroup.add(sock);
      }
    };

    addRun(c.xMin, c.zMin, c.xMax, c.zMin, linenMat, 20);
    addRun(c.xMin, c.zMax, c.xMax, c.zMax, linenMat, 20);
    addRun(c.xMin, c.zMin, c.xMin, c.zMax, linenMat, 10);
    addRun(c.xMax, c.zMin, c.xMax, -c.gateWidth / 2, linenMat, 3);
    addRun(c.xMax, c.gateWidth / 2, c.xMax, c.zMax, linenMat, 3);

    const gateMat = new THREE.MeshStandardMaterial({
      color: 0x4b5f9e,
      roughness: 0.78,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    addRun(c.xMax, -c.gateWidth / 2, c.xMax, c.gateWidth / 2, gateMat, 4);

    // Subtle non-coplanar Ohel Moed floor slab (offset above grid to eliminate z-fighting)
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xd9cbb4,
      roughness: 0.94,
      ...mapProps(textures?.desertSand, 0.03),
    });
    const omFloor = new THREE.Mesh(new THREE.PlaneGeometry(30, 10), floorMat);
    omFloor.rotation.x = -Math.PI / 2;
    omFloor.position.set(-15, LAYER_ELEVATIONS.ohelMoedFloor, 0);
    omFloor.receiveShadow = true;
    wallGroup.add(omFloor);

    layers.chatzer.add(tagGroup(wallGroup, 'chatzer'));
  }

  // 2. Kerashim (48 boards, 96 silver sockets) & Berichim
  {
    const om = d.ohelMoed;
    const kGroup = new THREE.Group();
    const topT = kerashimVar?.geometry.topThickness ?? 1.0;
    const botT = kerashimVar?.geometry.bottomThickness ?? 1.0;

    const boardGeo = createBoardGeometry(om.boardWidth - 0.04, om.boardHeight, botT, topT);
    // Slightly wider sockets (+0.04) prevent z-fighting with board faces
    const sockGeo = new THREE.BoxGeometry(botT + 0.04, om.socketHeight, 0.72);

    for (let i = 0; i < om.northBoardCount; i++) {
      const bx = om.xMin + om.boardWidth * (i + 0.5);
      const board = new THREE.Mesh(boardGeo, goldMat);
      board.rotation.y = Math.PI / 2;
      board.position.set(bx, 0, om.zMin - botT / 2);
      board.castShadow = true;
      board.receiveShadow = true;
      kGroup.add(board);

      const s1 = new THREE.Mesh(sockGeo, silverMat);
      s1.rotation.y = Math.PI / 2;
      s1.position.set(bx - 0.37, om.socketHeight / 2 + 0.005, om.zMin - botT / 2);
      const s2 = s1.clone();
      s2.position.x = bx + 0.37;
      kGroup.add(s1, s2);
    }

    for (let i = 0; i < om.southBoardCount; i++) {
      const bx = om.xMin + om.boardWidth * (i + 0.5);
      const board = new THREE.Mesh(boardGeo, goldMat);
      board.rotation.y = -Math.PI / 2;
      board.position.set(bx, 0, om.zMax + botT / 2);
      board.castShadow = true;
      board.receiveShadow = true;
      kGroup.add(board);

      const s1 = new THREE.Mesh(sockGeo, silverMat);
      s1.rotation.y = -Math.PI / 2;
      s1.position.set(bx - 0.37, om.socketHeight / 2 + 0.005, om.zMax + botT / 2);
      const s2 = s1.clone();
      s2.position.x = bx + 0.37;
      kGroup.add(s1, s2);
    }

    for (let i = 0; i < om.westBoardCount; i++) {
      const bz = -6 + om.boardWidth * (i + 0.5);
      const board = new THREE.Mesh(boardGeo, goldMat);
      board.position.set(om.xMin - botT / 2, 0, bz);
      board.castShadow = true;
      board.receiveShadow = true;
      kGroup.add(board);

      const s1 = new THREE.Mesh(sockGeo, silverMat);
      s1.position.set(om.xMin - botT / 2, om.socketHeight / 2 + 0.005, bz - 0.37);
      const s2 = s1.clone();
      s2.position.z = bz + 0.37;
      kGroup.add(s1, s2);
    }

    const barMode = berichimVar?.geometry.mode ?? 'u-shape';
    const barMat = new THREE.MeshStandardMaterial({
      color: barMode === 'u-shape' ? 0xf5b72f : 0x9b6b2f,
      metalness: 0.65,
      roughness: 0.25,
    });
    const bY = berichimVar?.geometry.heightY ?? 5;
    const bRad = berichimVar?.geometry.barRadius ?? 0.16;

    const nBar = new THREE.Mesh(new THREE.CylinderGeometry(bRad, bRad, 31, 10), barMat);
    nBar.rotation.z = Math.PI / 2;
    nBar.position.set(-15.5, bY, om.zMin - botT / 2 - 0.26);
    kGroup.add(nBar);

    const sBar = nBar.clone();
    sBar.position.z = om.zMax + botT / 2 + 0.26;
    kGroup.add(sBar);

    const wBar = new THREE.Mesh(new THREE.CylinderGeometry(bRad, bRad, 12.2, 10), barMat);
    wBar.rotation.x = Math.PI / 2;
    wBar.position.set(om.xMin - botT / 2 - 0.26, bY, 0);
    kGroup.add(wBar);

    if (barMode === 'u-shape') {
      const bendGeo = new THREE.SphereGeometry(0.45, 16, 16);
      const bendMat = new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xc27b00,
        emissiveIntensity: 0.6,
      });
      const nwBend = new THREE.Mesh(bendGeo, bendMat);
      nwBend.position.set(om.xMin - botT / 2 - 0.26, bY, om.zMin - botT / 2 - 0.26);
      const swBend = nwBend.clone();
      swBend.position.z = om.zMax + botT / 2 + 0.26;
      kGroup.add(nwBend, swBend);
    }

    layers.kerashim.add(tagGroup(kGroup, 'kerashim'));
  }

  // 3. Yerios (Tachtonos, Izim, Tachash — strictly separated elevations & wall clearances)
  {
    const dropT = yeriosVar?.geometry.tachtonosDrop ?? 9.0;
    const dropI = yeriosVar?.geometry.izimDrop ?? 10.0;
    const eastFold = yeriosVar?.geometry.eastFold ?? true;

    const tGroup = new THREE.Group();
    const tRoof = new THREE.Mesh(new THREE.PlaneGeometry(30.4, 12.16), tapestryMat);
    tRoof.rotation.x = -Math.PI / 2;
    tRoof.position.set(-15.2, LAYER_ELEVATIONS.tachtonosRoof, 0);
    const tNorth = new THREE.Mesh(new THREE.PlaneGeometry(30.4, dropT), tapestryMat);
    tNorth.position.set(-15.2, LAYER_ELEVATIONS.tachtonosRoof - dropT / 2, -6.12);
    const tSouth = tNorth.clone();
    tSouth.position.z = 6.12;
    const westDrop = Math.min(8, dropT);
    const tWest = new THREE.Mesh(new THREE.PlaneGeometry(12.24, westDrop), tapestryMat);
    tWest.rotation.y = Math.PI / 2;
    tWest.position.set(-31.12, LAYER_ELEVATIONS.tachtonosRoof - westDrop / 2, 0);
    tGroup.add(tRoof, tNorth, tSouth, tWest);
    layers.tachtonos.add(tagGroup(tGroup, 'yerios'));

    const iGroup = new THREE.Group();
    const iRoof = new THREE.Mesh(new THREE.PlaneGeometry(31.2, 12.64), goatHairMat);
    iRoof.rotation.x = -Math.PI / 2;
    iRoof.position.set(-15.6, LAYER_ELEVATIONS.izimRoof, 0);
    const iNorth = new THREE.Mesh(new THREE.PlaneGeometry(31.2, dropI), goatHairMat);
    iNorth.position.set(-15.6, LAYER_ELEVATIONS.izimRoof - dropI / 2, -6.38);
    const iSouth = iNorth.clone();
    iSouth.position.z = 6.38;
    const iWest = new THREE.Mesh(new THREE.PlaneGeometry(12.76, dropI), goatHairMat);
    iWest.rotation.y = Math.PI / 2;
    iWest.position.set(-31.38, LAYER_ELEVATIONS.izimRoof - dropI / 2, 0);
    iGroup.add(iRoof, iNorth, iSouth, iWest);
    if (eastFold) {
      const fold = new THREE.Mesh(new THREE.PlaneGeometry(12.76, 2.0), goatHairMat);
      fold.rotation.y = Math.PI / 2;
      fold.position.set(0.24, LAYER_ELEVATIONS.izimRoof - 1.0, 0);
      iGroup.add(fold);
    }
    layers.izim.add(tagGroup(iGroup, 'yerios'));

    const mGroup = new THREE.Group();
    const mRoof = new THREE.Mesh(new THREE.BoxGeometry(31.8, 0.35, 13.05), tachashMat);
    mRoof.position.set(-15.8, LAYER_ELEVATIONS.tachashRoof, 0);
    mRoof.castShadow = true;
    mGroup.add(mRoof);
    layers.tachash.add(tagGroup(mGroup, 'yerios'));
  }

  // 4. Paroches (X=-20) & Masach (X=0) — pillars offset clear of curtain plane
  {
    const cGroup = new THREE.Group();
    const parMat = new THREE.MeshStandardMaterial({
      color: 0x5f3d85,
      roughness: 0.78,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const par = new THREE.Mesh(new THREE.PlaneGeometry(9.96, 9.96), parMat);
    par.rotation.y = Math.PI / 2;
    par.position.set(-20, 5.02, 0);
    cGroup.add(par);

    for (const z of [-4.5, -1.5, 1.5, 4.5]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 9.96, 10), goldMat);
      p.position.set(-19.74, 5.02, z);
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.55), silverMat);
      s.position.set(-19.74, 0.38, z);
      cGroup.add(p, s);
    }

    const masMat = new THREE.MeshStandardMaterial({
      color: 0x3b6e8a,
      transparent: true,
      opacity: 0.48,
      roughness: 0.8,
      side: THREE.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    const mas = new THREE.Mesh(new THREE.PlaneGeometry(9.96, 9.96), masMat);
    mas.rotation.y = Math.PI / 2;
    mas.position.set(0, 5.02, 0);
    cGroup.add(mas);

    for (const z of [-4.6, -2.3, 0, 2.3, 4.6]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 9.96, 10), goldMat);
      p.position.set(0.26, 5.02, z);
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.55), bronzeMat);
      s.position.set(0.26, 0.38, z);
      cGroup.add(p, s);
    }
    layers.curtains.add(tagGroup(cGroup, 'curtains'));
  }

  // 5. Internal Keilim
  {
    // Aron HaBris:
    //   Base orientation (rotationY = 0, ew-push):
    //     Body is 1.5 amos East-West (X) × 2.5 amos North-South (Z).
    //     Two golden poles attach at the N/S ends (z = ±a.length/2) and run strictly
    //     EAST-WEST (X axis), projecting eastward toward the Paroches at X = -20!
    const a = d.aron;
    const aronGroup = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(a.width, a.height, a.length), pureGoldMat);
    body.position.y = a.height / 2 + LAYER_ELEVATIONS.ohelMoedFloor;
    body.castShadow = true;

    const kapores = new THREE.Mesh(
      new THREE.BoxGeometry(a.width + 0.08, a.kaporesHeight, a.length + 0.08),
      pureGoldMat
    );
    kapores.position.y =
      a.height + LAYER_ELEVATIONS.ohelMoedFloor + 0.008 + a.kaporesHeight / 2;

    const keruvBaseY =
      a.height + LAYER_ELEVATIONS.ohelMoedFloor + 0.008 + a.kaporesHeight;
    for (const dir of [-1, 1]) {
      const cherub = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.65, 10), pureGoldMat);
      cherub.position.set(0, keruvBaseY + 0.325, dir * 0.65);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.08, 0.75), pureGoldMat);
      wing.position.set(0, keruvBaseY + 0.71, dir * 0.35);
      wing.rotation.x = dir * 0.45;
      aronGroup.add(cherub, wing);
    }

    const poleGeo = new THREE.CylinderGeometry(0.065, 0.065, a.poleLength, 10);
    const poleY = 0.55 + LAYER_ELEVATIONS.ohelMoedFloor;
    for (const pz of [-a.length / 2 - 0.11, a.length / 2 + 0.11]) {
      const pole = new THREE.Mesh(poleGeo, goldMat);
      // Cylinder default is Y axis; rotateZ(90°) aligns pole along X (East-West)
      pole.rotation.z = Math.PI / 2;
      pole.position.set(0.35, poleY, pz);
      aronGroup.add(pole);
    }
    aronGroup.add(body, kapores);
    aronGroup.position.set(a.centerX, 0, a.centerZ);
    aronGroup.rotation.y = aronVar?.geometry.rotationY ?? 0;
    layers.innerKeilim.add(tagGroup(aronGroup, 'aron'));

    // Shulchan & full superstructure (4 snifin, 28 kanim, 12 Lechem HaPanim, 2 bazichei levonah)
    const sh = d.shulchan;
    const shGroup = new THREE.Group();
    const topThickness = 0.16;
    const tableSurfaceY = sh.height + LAYER_ELEVATIONS.ohelMoedFloor;
    const top = new THREE.Mesh(
      new THREE.BoxGeometry(sh.length, topThickness, sh.width),
      goldMat
    );
    top.position.y = tableSurfaceY - topThickness / 2;
    shGroup.add(top);

    for (const lx of [-sh.length / 2 + 0.12, sh.length / 2 - 0.12]) {
      for (const lz of [-sh.width / 2 + 0.12, sh.width / 2 - 0.12]) {
        const leg = new THREE.Mesh(
          new THREE.BoxGeometry(0.12, tableSurfaceY - topThickness, 0.12),
          goldMat
        );
        leg.position.set(lx, (tableSurfaceY - topThickness) / 2, lz);
        shGroup.add(leg);
      }
    }

    // 4 golden snifin (vertical forked/slotted posts, 2 per stack flanking North/South)
    const snifHeight = 1.05;
    const snifGroup = new THREE.Group();
    snifGroup.name = 'shulchan-snifin';
    const snifGeo = new THREE.BoxGeometry(0.055, snifHeight, 0.055);
    const stackCentersX = [-0.48, 0.48] as const;
    for (const sx of stackCentersX) {
      for (const sz of [-0.36, 0.36]) {
        const snif = new THREE.Mesh(snifGeo, pureGoldMat);
        snif.position.set(sx, tableSurfaceY + 0.005 + snifHeight / 2, sz);
        snifGroup.add(snif);
      }
    }
    shGroup.add(snifGroup);

    // 12 Lechem HaPanim loaves (2 stacks of 6) + 28 golden kanim half-tubes (14 per stack)
    const loafShape = lechemVar?.geometry.loafShape ?? 'teiva-perutza';
    const loafGeo = createLechemHaPanimGeometry(loafShape);
    const breadMat = new THREE.MeshStandardMaterial({ color: 0xdfb16b, roughness: 0.72, ...mapProps(textures?.bakedBread, 0.035) });
    const kaneGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.56, 8);
    const kanimGroup = new THREE.Group();
    kanimGroup.name = 'shulchan-kanim';
    const loavesGroup = new THREE.Group();
    loavesGroup.name = 'shulchan-loaves';

    const loafPitchY = 0.145;
    for (const sx of stackCentersX) {
      for (let i = 0; i < sh.loavesPerStack; i++) {
        const loafY = tableSurfaceY + 0.012 + i * loafPitchY;
        const loaf = new THREE.Mesh(loafGeo, breadMat);
        loaf.position.set(sx, loafY, 0);
        loavesGroup.add(loaf);

        // 14 golden kanim per stack: 3 beneath loaves 2–5, and 2 beneath loaf 6 (3*4 + 2 = 14)
        if (i >= 1) {
          const tubeCount = i === sh.loavesPerStack - 1 ? 2 : 3;
          for (let t = 0; t < tubeCount; t++) {
            const offset =
              tubeCount === 2 ? (t === 0 ? -0.1 : 0.1) : (t - 1) * 0.13;
            const kane = new THREE.Mesh(kaneGeo, pureGoldMat);
            kane.rotation.x = Math.PI / 2;
            kane.position.set(sx + offset, loafY - 0.022, 0);
            kanimGroup.add(kane);
          }
        }
      }
    }
    shGroup.add(kanimGroup, loavesGroup);

    // 2 golden bazichei levonah (frankincense bowls resting cleanly above each stack)
    const bazichinGroup = new THREE.Group();
    bazichinGroup.name = 'shulchan-bazichin';
    const bowlGeo = new THREE.CylinderGeometry(0.11, 0.07, 0.09, 12);
    const incenseMat = new THREE.MeshStandardMaterial({ color: 0xf9f3df, roughness: 0.9 });
    const bazichY = tableSurfaceY + 0.012 + sh.loavesPerStack * loafPitchY + 0.06;
    for (const sx of stackCentersX) {
      const bowl = new THREE.Mesh(bowlGeo, pureGoldMat);
      bowl.position.set(sx, bazichY, 0);
      const incense = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), incenseMat);
      incense.position.set(sx, bazichY + 0.055, 0);
      bazichinGroup.add(bowl, incense);
    }
    shGroup.add(bazichinGroup);

    shGroup.position.set(sh.centerX, 0, sh.centerZ);
    layers.innerKeilim.add(tagGroup(shGroup, 'shulchan'));

    // Menorah HaZahav (curved arcs vs straight angled diagonals; tripod vs circular pedestal)
    const me = d.menorah;
    const meGroup = new THREE.Group();
    const baseStyle = menorahBaseVar?.geometry.baseStyle ?? 'tripod';
    if (baseStyle === 'tripod') {
      for (let i = 0; i < 3; i++) {
        const angle = (i * Math.PI * 2) / 3;
        const legCurve = new THREE.LineCurve3(
          new THREE.Vector3(0, 0.5 + LAYER_ELEVATIONS.ohelMoedFloor, 0),
          new THREE.Vector3(
            Math.cos(angle) * 0.55,
            LAYER_ELEVATIONS.ohelMoedFloor,
            Math.sin(angle) * 0.55
          )
        );
        const leg = new THREE.Mesh(
          new THREE.TubeGeometry(legCurve, 6, 0.065, 8, false),
          pureGoldMat
        );
        meGroup.add(leg);
      }
    } else {
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(0.32, 0.55, 0.45, 12),
        pureGoldMat
      );
      base.position.y = 0.225 + LAYER_ELEVATIONS.ohelMoedFloor;
      meGroup.add(base);
    }
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, me.height, 12), pureGoldMat);
    shaft.position.y = me.height / 2 + LAYER_ELEVATIONS.ohelMoedFloor;
    meGroup.add(shaft);

    const isStraight = menorahVar?.geometry.branchStyle === 'straight';
    const branchSpecs: readonly { readonly r: number; readonly y0: number }[] = [
      { r: 0.35, y0: 1.45 },
      { r: 0.68, y0: 1.15 },
      { r: 1.0, y0: 0.85 },
    ];
    const lampMat = new THREE.MeshStandardMaterial({
      color: 0xffdf70,
      emissive: 0xff9b00,
      emissiveIntensity: 1.0,
    });

    for (const { r, y0 } of branchSpecs) {
      for (const dir of [-1, 1]) {
        const startY = y0 + LAYER_ELEVATIONS.ohelMoedFloor;
        const endY = me.height + LAYER_ELEVATIONS.ohelMoedFloor;
        const curve = isStraight
          ? new THREE.LineCurve3(
              new THREE.Vector3(0, startY, 0),
              new THREE.Vector3(dir * r, endY, 0)
            )
          : new THREE.QuadraticBezierCurve3(
              new THREE.Vector3(0, startY, 0),
              new THREE.Vector3(dir * r * 1.05, startY + 0.15, 0),
              new THREE.Vector3(dir * r, endY, 0)
            );
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.045, 8, false), pureGoldMat);
        meGroup.add(tube);

        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), lampMat);
        lamp.position.set(dir * r, endY + 0.09, 0);
        meGroup.add(lamp);
      }
    }
    const centerLamp = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), lampMat);
    centerLamp.position.set(0, me.height + LAYER_ELEVATIONS.ohelMoedFloor + 0.09, 0);
    meGroup.add(centerLamp);

    meGroup.position.set(me.centerX, 0, me.centerZ);
    layers.innerKeilim.add(tagGroup(meGroup, 'menorah'));

    // Mizbeach HaZahav (Ketores)
    const mz = d.mizbeachZahav;
    const mzGroup = new THREE.Group();
    const mzBody = new THREE.Mesh(new THREE.BoxGeometry(mz.length, mz.height, mz.width), pureGoldMat);
    mzBody.position.y = mz.height / 2 + LAYER_ELEVATIONS.ohelMoedFloor;
    mzGroup.add(mzBody);
    for (const hx of [-mz.length / 2 + 0.08, mz.length / 2 - 0.08]) {
      for (const hz of [-mz.width / 2 + 0.08, mz.width / 2 - 0.08]) {
        const horn = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), pureGoldMat);
        horn.position.set(hx, mz.height + LAYER_ELEVATIONS.ohelMoedFloor + 0.11, hz);
        mzGroup.add(horn);
      }
    }
    mzGroup.position.set(mz.centerX, 0, mz.centerZ);
    layers.innerKeilim.add(tagGroup(mzGroup, 'mizbeach-zahav'));
  }

  // 6. Outer Keilim: Mizbeach HaNechoshes with smooth southern Kevesh ramp (NO STEPS) & Kiyor
  {
    const mn = d.mizbeachNechoshes;
    const mnGroup = new THREE.Group();
    const altarBody = new THREE.Mesh(new THREE.BoxGeometry(mn.length, mn.height, mn.width), bronzeMat);
    altarBody.position.y = mn.height / 2 + 0.015;
    altarBody.castShadow = true;
    altarBody.receiveShadow = true;
    mnGroup.add(altarBody);

    const gratingStyle = mizbeachLedgeVar?.geometry.gratingStyle ?? 'mid-grating';
    const bandMat = new THREE.MeshStandardMaterial({
      color: gratingStyle === 'karkov-band' ? 0xd99b43 : 0x7c4820,
      metalness: 0.78,
      roughness: 0.3,
    });
    const bandY =
      gratingStyle === 'karkov-band'
        ? mn.height - 0.33
        : mn.height / 2 + 0.015;
    const bandWidth = gratingStyle === 'karkov-band' ? mn.length + 0.65 : mn.length + 0.18;
    const bandHeight = gratingStyle === 'karkov-band' ? 0.22 : 0.42;
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(bandWidth, bandHeight, bandWidth),
      bandMat
    );
    band.position.y = bandY;
    mnGroup.add(band);

    for (const hx of [-mn.length / 2 + mn.hornSize / 2, mn.length / 2 - mn.hornSize / 2]) {
      for (const hz of [-mn.width / 2 + mn.hornSize / 2, mn.width / 2 - mn.hornSize / 2]) {
        const horn = new THREE.Mesh(
          new THREE.BoxGeometry(mn.hornSize, 0.45, mn.hornSize),
          bronzeMat
        );
        horn.position.set(hx, mn.height + 0.015 + 0.225, hz);
        mnGroup.add(horn);
      }
    }

    // Smooth southern inclined kevesh ramp offset +0.02 south to avoid coplanar z-fighting
    const keveshMesh = new THREE.Mesh(createKeveshRampGeometry(mn.kevesh), bronzeMat);
    keveshMesh.position.set(0, 0.015, mn.kevesh.startZ + 0.02);
    keveshMesh.castShadow = true;
    keveshMesh.receiveShadow = true;
    mnGroup.add(keveshMesh);

    const fire = new THREE.Mesh(
      new THREE.ConeGeometry(0.9, 1.15, 8),
      new THREE.MeshStandardMaterial({ color: 0xff7b00, emissive: 0xd9480f, emissiveIntensity: 0.9 })
    );
    fire.position.y = mn.height + 0.015 + 0.575;
    mnGroup.add(fire);

    mnGroup.position.set(mn.centerX, 0, mn.centerZ);
    layers.outerKeilim.add(tagGroup(mnGroup, 'mizbeach-nechoshes'));

    const k = d.kiyor;
    const kGroup = new THREE.Group();
    const ken = new THREE.Mesh(
      new THREE.CylinderGeometry(k.radius * 0.55, k.radius * 0.85, k.baseHeight, 16),
      bronzeMat
    );
    ken.position.y = k.baseHeight / 2 + 0.015;
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(k.radius, k.radius * 0.6, k.height - k.baseHeight, 18),
      bronzeMat
    );
    bowl.position.y = k.baseHeight + 0.015 + (k.height - k.baseHeight) / 2;
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(k.radius * 0.9, 18),
      new THREE.MeshStandardMaterial({ color: 0x3b8ec2, metalness: 0.35, roughness: 0.2, ...mapProps(textures?.water, 0.02) })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = k.height + 0.015 - 0.06;
    kGroup.add(ken, bowl, water);
    kGroup.position.set(k.centerX, 0, k.centerZ);
    layers.outerKeilim.add(tagGroup(kGroup, 'kiyor'));
  }

  return layers;
}
