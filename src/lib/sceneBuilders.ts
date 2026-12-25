import * as THREE from 'three';
import type {
  KeveshSpec,
  LayerId,
  LayerVisibilityMap,
  MishkanData,
  OpinionSelectionMap,
} from '../types/mishkan';
import { resolveOpinionVariant } from './dimensions';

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

export function buildMishkanLayers(
  data: MishkanData,
  opinionSelections: OpinionSelectionMap
): LayerGroupRecord {
  const d = data.dimensions;
  const kerashimVar = resolveOpinionVariant(data.opinions, opinionSelections, 'kerashim');
  const berichimVar = resolveOpinionVariant(data.opinions, opinionSelections, 'berichim');
  const yeriosVar = resolveOpinionVariant(data.opinions, opinionSelections, 'yerios');
  const menorahVar = resolveOpinionVariant(data.opinions, opinionSelections, 'menorah');
  const aronVar = resolveOpinionVariant(data.opinions, opinionSelections, 'aronPoles');
  const menorahBaseVar = resolveOpinionVariant(data.opinions, opinionSelections, 'menorahBase');
  const mizbeachLedgeVar = resolveOpinionVariant(data.opinions, opinionSelections, 'mizbeachLedge');

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4a438, metalness: 0.78, roughness: 0.25 });
  const pureGoldMat = new THREE.MeshStandardMaterial({ color: 0xf1c24b, metalness: 0.85, roughness: 0.18 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd2, metalness: 0.82, roughness: 0.28 });
  const bronzeMat = new THREE.MeshStandardMaterial({ color: 0xb06d38, metalness: 0.72, roughness: 0.34 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x7a4e26, roughness: 0.82 });
  const linenMat = new THREE.MeshStandardMaterial({ color: 0xf7f2e6, roughness: 0.9, side: THREE.DoubleSide });
  const tapestryMat = new THREE.MeshStandardMaterial({
    color: 0x3b4d8a,
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const goatHairMat = new THREE.MeshStandardMaterial({
    color: 0x5c5144,
    roughness: 0.92,
    side: THREE.DoubleSide,
  });
  const tachashMat = new THREE.MeshStandardMaterial({
    color: 0x8b3a2e,
    roughness: 0.85,
    side: THREE.DoubleSide,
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

  // 1. Chatzer (100 × 50 × 5 amos)
  {
    const c = d.chatzer;
    const wallGroup = new THREE.Group();
    const postGeo = new THREE.CylinderGeometry(0.14, 0.14, c.height, 8);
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
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(len, c.height), mat);
      panel.position.set((x1 + x2) / 2, c.height / 2, (z1 + z2) / 2);
      panel.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
      panel.castShadow = true;
      panel.receiveShadow = true;
      wallGroup.add(panel);

      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const px = x1 + (x2 - x1) * t;
        const pz = z1 + (z2 - z1) * t;
        const post = new THREE.Mesh(postGeo, woodMat);
        post.position.set(px, c.height / 2, pz);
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
    });
    addRun(c.xMax, -c.gateWidth / 2, c.xMax, c.gateWidth / 2, gateMat, 4);
    layers.chatzer.add(tagGroup(wallGroup, 'chatzer'));
  }

  // 2. Kerashim (48 boards, 96 silver sockets) & Berichim
  {
    const om = d.ohelMoed;
    const kGroup = new THREE.Group();
    const topT = kerashimVar?.geometry.topThickness ?? 1.0;
    const botT = kerashimVar?.geometry.bottomThickness ?? 1.0;

    const boardGeo = createBoardGeometry(om.boardWidth - 0.03, om.boardHeight, botT, topT);
    const sockGeo = new THREE.BoxGeometry(botT, om.socketHeight, 0.72);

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
      s1.position.set(bx - 0.37, om.socketHeight / 2, om.zMin - botT / 2);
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
      s1.position.set(bx - 0.37, om.socketHeight / 2, om.zMax + botT / 2);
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
      s1.position.set(om.xMin - botT / 2, om.socketHeight / 2, bz - 0.37);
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
    nBar.position.set(-15.5, bY, om.zMin - botT / 2 - 0.22);
    kGroup.add(nBar);

    const sBar = nBar.clone();
    sBar.position.z = om.zMax + botT / 2 + 0.22;
    kGroup.add(sBar);

    const wBar = new THREE.Mesh(new THREE.CylinderGeometry(bRad, bRad, 12.2, 10), barMat);
    wBar.rotation.x = Math.PI / 2;
    wBar.position.set(om.xMin - botT / 2 - 0.22, bY, 0);
    kGroup.add(wBar);

    if (barMode === 'u-shape') {
      const bendGeo = new THREE.SphereGeometry(0.45, 16, 16);
      const bendMat = new THREE.MeshStandardMaterial({
        color: 0xffd166,
        emissive: 0xc27b00,
        emissiveIntensity: 0.6,
      });
      const nwBend = new THREE.Mesh(bendGeo, bendMat);
      nwBend.position.set(om.xMin - botT / 2 - 0.22, bY, om.zMin - botT / 2 - 0.22);
      const swBend = nwBend.clone();
      swBend.position.z = om.zMax + botT / 2 + 0.22;
      kGroup.add(nwBend, swBend);
    }

    layers.kerashim.add(tagGroup(kGroup, 'kerashim'));
  }

  // 3. Yerios (Tachtonos, Izim, Tachash)
  {
    const dropT = yeriosVar?.geometry.tachtonosDrop ?? 9.0;
    const dropI = yeriosVar?.geometry.izimDrop ?? 10.0;
    const eastFold = yeriosVar?.geometry.eastFold ?? true;

    const tGroup = new THREE.Group();
    const tRoof = new THREE.Mesh(new THREE.PlaneGeometry(30.4, 12.1), tapestryMat);
    tRoof.rotation.x = -Math.PI / 2;
    tRoof.position.set(-15.2, 10.08, 0);
    const tNorth = new THREE.Mesh(new THREE.PlaneGeometry(30.4, dropT), tapestryMat);
    tNorth.position.set(-15.2, 10.08 - dropT / 2, -6.08);
    const tSouth = tNorth.clone();
    tSouth.position.z = 6.08;
    const westDrop = Math.min(8, dropT);
    const tWest = new THREE.Mesh(new THREE.PlaneGeometry(12.16, westDrop), tapestryMat);
    tWest.rotation.y = Math.PI / 2;
    tWest.position.set(-31.08, 10.08 - westDrop / 2, 0);
    tGroup.add(tRoof, tNorth, tSouth, tWest);
    layers.tachtonos.add(tagGroup(tGroup, 'yerios'));

    const iGroup = new THREE.Group();
    const iRoof = new THREE.Mesh(new THREE.PlaneGeometry(31.2, 12.4), goatHairMat);
    iRoof.rotation.x = -Math.PI / 2;
    iRoof.position.set(-15.6, 10.35, 0);
    const iNorth = new THREE.Mesh(new THREE.PlaneGeometry(31.2, dropI), goatHairMat);
    iNorth.position.set(-15.6, 10.35 - dropI / 2, -6.28);
    const iSouth = iNorth.clone();
    iSouth.position.z = 6.28;
    const iWest = new THREE.Mesh(new THREE.PlaneGeometry(12.56, dropI), goatHairMat);
    iWest.rotation.y = Math.PI / 2;
    iWest.position.set(-31.28, 10.35 - dropI / 2, 0);
    iGroup.add(iRoof, iNorth, iSouth, iWest);
    if (eastFold) {
      const fold = new THREE.Mesh(new THREE.PlaneGeometry(12.56, 2.0), goatHairMat);
      fold.rotation.y = Math.PI / 2;
      fold.position.set(0.15, 9.35, 0);
      iGroup.add(fold);
    }
    layers.izim.add(tagGroup(iGroup, 'yerios'));

    const mGroup = new THREE.Group();
    const mRoof = new THREE.Mesh(new THREE.BoxGeometry(31.6, 0.35, 12.9), tachashMat);
    mRoof.position.set(-15.8, 10.75, 0);
    mRoof.castShadow = true;
    mGroup.add(mRoof);
    layers.tachash.add(tagGroup(mGroup, 'yerios'));
  }

  // 4. Paroches (X=-20) & Masach (X=0)
  {
    const cGroup = new THREE.Group();
    const parMat = new THREE.MeshStandardMaterial({
      color: 0x5f3d85,
      roughness: 0.78,
      side: THREE.DoubleSide,
    });
    const par = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), parMat);
    par.rotation.y = Math.PI / 2;
    par.position.set(-20, 5, 0);
    cGroup.add(par);

    for (const z of [-4.5, -1.5, 1.5, 4.5]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 10, 10), goldMat);
      p.position.set(-19.8, 5, z);
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.55), silverMat);
      s.position.set(-19.8, 0.35, z);
      cGroup.add(p, s);
    }

    const masMat = new THREE.MeshStandardMaterial({
      color: 0x3b6e8a,
      transparent: true,
      opacity: 0.48,
      roughness: 0.8,
      side: THREE.DoubleSide,
    });
    const mas = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), masMat);
    mas.rotation.y = Math.PI / 2;
    mas.position.set(0, 5, 0);
    cGroup.add(mas);

    for (const z of [-4.6, -2.3, 0, 2.3, 4.6]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 10, 10), goldMat);
      p.position.set(0.2, 5, z);
      const s = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.7, 0.55), bronzeMat);
      s.position.set(0.2, 0.35, z);
      cGroup.add(p, s);
    }
    layers.curtains.add(tagGroup(cGroup, 'curtains'));
  }

  // 5. Internal Keilim
  {
    const a = d.aron;
    const aronGroup = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(a.length, a.height, a.width), pureGoldMat);
    body.position.y = a.height / 2;
    body.castShadow = true;
    const kapores = new THREE.Mesh(
      new THREE.BoxGeometry(a.length + 0.08, a.kaporesHeight, a.width + 0.08),
      pureGoldMat
    );
    kapores.position.y = a.height + a.kaporesHeight / 2;

    for (const dir of [-1, 1]) {
      const cherub = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.65, 10), pureGoldMat);
      cherub.position.set(dir * 0.65, a.height + a.kaporesHeight + 0.32, 0);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 0.35), pureGoldMat);
      wing.position.set(dir * 0.35, a.height + a.kaporesHeight + 0.7, 0);
      wing.rotation.z = dir * -0.45;
      aronGroup.add(cherub, wing);
    }

    const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, a.poleLength, 10);
    for (const pz of [-a.width / 2 - 0.1, a.width / 2 + 0.1]) {
      const pole = new THREE.Mesh(poleGeo, goldMat);
      pole.rotation.z = Math.PI / 2;
      pole.position.set(0, 0.55, pz);
      aronGroup.add(pole);
    }
    aronGroup.add(body, kapores);
    aronGroup.position.set(a.centerX, 0, a.centerZ);
    aronGroup.rotation.y = aronVar?.geometry.rotationY ?? Math.PI / 2;
    layers.innerKeilim.add(tagGroup(aronGroup, 'aron'));

    const sh = d.shulchan;
    const shGroup = new THREE.Group();
    const top = new THREE.Mesh(new THREE.BoxGeometry(sh.length, 0.18, sh.width), goldMat);
    top.position.y = sh.height;
    shGroup.add(top);
    for (const lx of [-sh.length / 2 + 0.12, sh.length / 2 - 0.12]) {
      for (const lz of [-sh.width / 2 + 0.12, sh.width / 2 - 0.12]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, sh.height, 0.12), goldMat);
        leg.position.set(lx, sh.height / 2, lz);
        shGroup.add(leg);
      }
    }
    const breadMat = new THREE.MeshStandardMaterial({ color: 0xdfb16b, roughness: 0.75 });
    for (const side of [-0.48, 0.48]) {
      for (let i = 0; i < 6; i++) {
        const loaf = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.07, 0.4), breadMat);
        loaf.position.set(side, sh.height + 0.14 + i * 0.085, 0);
        shGroup.add(loaf);
      }
    }
    shGroup.position.set(sh.centerX, 0, sh.centerZ);
    layers.innerKeilim.add(tagGroup(shGroup, 'shulchan'));

    const me = d.menorah;
    const meGroup = new THREE.Group();
    const baseStyle = menorahBaseVar?.geometry.baseStyle ?? 'tripod';
    if (baseStyle === 'tripod') {
      for (let i = 0; i < 3; i++) {
        const angle = (i * Math.PI * 2) / 3;
        const legCurve = new THREE.LineCurve3(
          new THREE.Vector3(0, 0.5, 0),
          new THREE.Vector3(Math.cos(angle) * 0.55, 0, Math.sin(angle) * 0.55)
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
      base.position.y = 0.225;
      meGroup.add(base);
    }
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, me.height, 12), pureGoldMat);
    shaft.position.y = me.height / 2;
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
        const curve = isStraight
          ? new THREE.LineCurve3(
              new THREE.Vector3(0, y0, 0),
              new THREE.Vector3(dir * r, me.height, 0)
            )
          : new THREE.QuadraticBezierCurve3(
              new THREE.Vector3(0, y0, 0),
              new THREE.Vector3(dir * r * 1.05, y0 + 0.15, 0),
              new THREE.Vector3(dir * r, me.height, 0)
            );
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.045, 8, false), pureGoldMat);
        meGroup.add(tube);

        const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), lampMat);
        lamp.position.set(dir * r, me.height + 0.09, 0);
        meGroup.add(lamp);
      }
    }
    const centerLamp = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), lampMat);
    centerLamp.position.set(0, me.height + 0.09, 0);
    meGroup.add(centerLamp);

    meGroup.position.set(me.centerX, 0, me.centerZ);
    layers.innerKeilim.add(tagGroup(meGroup, 'menorah'));

    const mz = d.mizbeachZahav;
    const mzGroup = new THREE.Group();
    const mzBody = new THREE.Mesh(new THREE.BoxGeometry(mz.length, mz.height, mz.width), pureGoldMat);
    mzBody.position.y = mz.height / 2;
    mzGroup.add(mzBody);
    for (const hx of [-mz.length / 2 + 0.08, mz.length / 2 - 0.08]) {
      for (const hz of [-mz.width / 2 + 0.08, mz.width / 2 - 0.08]) {
        const horn = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), pureGoldMat);
        horn.position.set(hx, mz.height + 0.11, hz);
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
    altarBody.position.y = mn.height / 2;
    altarBody.castShadow = true;
    altarBody.receiveShadow = true;
    mnGroup.add(altarBody);

    const gratingStyle = mizbeachLedgeVar?.geometry.gratingStyle ?? 'mid-grating';
    const bandMat = new THREE.MeshStandardMaterial({
      color: gratingStyle === 'karkov-band' ? 0xd99b43 : 0x7c4820,
      metalness: 0.78,
      roughness: 0.3,
    });
    const bandY = gratingStyle === 'karkov-band' ? mn.height - 0.35 : mn.height / 2;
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
        horn.position.set(hx, mn.height + 0.225, hz);
        mnGroup.add(horn);
      }
    }

    const keveshMesh = new THREE.Mesh(createKeveshRampGeometry(mn.kevesh), bronzeMat);
    keveshMesh.position.set(0, 0, mn.kevesh.startZ);
    keveshMesh.castShadow = true;
    keveshMesh.receiveShadow = true;
    mnGroup.add(keveshMesh);

    const fire = new THREE.Mesh(
      new THREE.ConeGeometry(0.9, 1.15, 8),
      new THREE.MeshStandardMaterial({ color: 0xff7b00, emissive: 0xd9480f, emissiveIntensity: 0.9 })
    );
    fire.position.y = mn.height + 0.55;
    mnGroup.add(fire);

    mnGroup.position.set(mn.centerX, 0, mn.centerZ);
    layers.outerKeilim.add(tagGroup(mnGroup, 'mizbeach-nechoshes'));

    const k = d.kiyor;
    const kGroup = new THREE.Group();
    const ken = new THREE.Mesh(
      new THREE.CylinderGeometry(k.radius * 0.55, k.radius * 0.85, k.baseHeight, 16),
      bronzeMat
    );
    ken.position.y = k.baseHeight / 2;
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(k.radius, k.radius * 0.6, k.height - k.baseHeight, 18),
      bronzeMat
    );
    bowl.position.y = k.baseHeight + (k.height - k.baseHeight) / 2;
    const water = new THREE.Mesh(
      new THREE.CircleGeometry(k.radius * 0.9, 18),
      new THREE.MeshStandardMaterial({ color: 0x3b8ec2, metalness: 0.35, roughness: 0.2 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = k.height - 0.08;
    kGroup.add(ken, bowl, water);
    kGroup.position.set(k.centerX, 0, k.centerZ);
    layers.outerKeilim.add(tagGroup(kGroup, 'kiyor'));
  }

  return layers;
}
