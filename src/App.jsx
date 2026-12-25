import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  BookOpen,
  CheckCircle2,
  Compass,
  ExternalLink,
  Eye,
  EyeOff,
  Layers,
  Languages,
  RotateCcw,
  ScrollText,
  ShieldCheck,
} from 'lucide-react';

const TERM_BADGES = [
  'משכן',
  'אהל מועד',
  'קרשים',
  'אדנים',
  'בריחים',
  'יריעות',
  'פרוכת',
  'מסך',
  'ארון',
  'כפורת',
  'שלחן',
  'מנורה',
  'מזבח הזהב',
  'מזבח הנחושת',
  'כבש',
  'כיור',
  'חצר',
  'קלעים',
  'אמה',
  'טפח',
];

function createBoardGeometry(width, height, bottomThickness, topThickness) {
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

function createKeveshRampGeometry(kevesh) {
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
  // Rotate so length extends along +Z (from altar south face to endZ) and width spans X.
  geom.rotateY(-Math.PI / 2);
  geom.translate(kevesh.width / 2, 0, 0);
  geom.computeVertexNormals();
  return geom;
}

function tagGroup(group, componentId) {
  group.traverse((obj) => {
    obj.userData.componentId = componentId;
  });
  return group;
}

function formatMeters(amos, metersPerAmah) {
  return `${(amos * metersPerAmah).toFixed(2)} m`;
}

function ProvenanceBadge({ kind, lang }) {
  const styles = {
    explicit: {
      bg: 'rgba(28, 124, 84, 0.14)',
      color: 'var(--positive)',
      en: 'Explicit (Pasuk)',
      he: 'מפורש בפסוק',
    },
    derived: {
      bg: 'rgba(156, 107, 28, 0.16)',
      color: 'var(--primary)',
      en: 'Derived (Chazal / Mefarshim)',
      he: 'נלמד (חז״ל / מפרשים)',
    },
    assumed: {
      bg: 'rgba(95, 86, 74, 0.16)',
      color: 'var(--fg-muted)',
      en: 'Artistic / Unresolved',
      he: 'השערה אמנותית',
    },
  };
  const cfg = styles[kind] || styles.assumed;
  return (
    <span
      style={{
        display: 'inline-block',
        padding: '2px 8px',
        borderRadius: '999px',
        fontSize: '12px',
        fontWeight: 600,
        background: cfg.bg,
        color: cfg.color,
      }}
    >
      {lang === 'he' ? cfg.he : cfg.en}
    </span>
  );
}

export default function App() {
  const [data, setData] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [lang, setLang] = useState('en');
  const [activeTab, setActiveTab] = useState('inspector');
  const [activeAmahId, setActiveAmahId] = useState('chaim-naeh');
  const [activePresetId, setActivePresetId] = useState('overview');
  const [selectedId, setSelectedId] = useState('mizbeach-nechoshes');
  const [explodePct, setExplodePct] = useState(0);
  const [opinionSelections, setOpinionSelections] = useState({
    kerashim: 'r-nehemiah',
    berichim: 'miraculous-u',
    yerios: 'rashi-drape',
    menorah: 'curved',
    aronPoles: 'ew-push',
  });
  const [visibleLayers, setVisibleLayers] = useState({
    chatzer: true,
    tachash: true,
    izim: true,
    tachtonos: true,
    kerashim: true,
    curtains: true,
    innerKeilim: true,
    outerKeilim: true,
  });

  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const cameraRef = useRef(null);
  const controlsRef = useRef(null);
  const layersGroupRef = useRef({});
  const rootBuildRef = useRef(null);

  useEffect(() => {
    let active = true;
    fetch('./data/agent_managed.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((json) => {
        if (active) setData(json);
      })
      .catch((err) => {
        if (active) setLoadError(err.message);
      });
    return () => {
      active = false;
    };
  }, []);

  const amahStandard = useMemo(() => {
    if (!data) return { id: 'chaim-naeh', label: "R' Chaim Naeh", metersPerAmah: 0.48 };
    return data.amahStandards.find((s) => s.id === activeAmahId) || data.amahStandards[0];
  }, [data, activeAmahId]);

  const selectedComponent = useMemo(() => {
    if (!data) return null;
    return data.components.find((c) => c.id === selectedId) || data.components[0];
  }, [data, selectedId]);

  // Initialize Three.js viewport once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xefe6d5);
    scene.fog = new THREE.Fog(0xefe6d5, 95, 220);

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 480;
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.2, 400);
    camera.position.set(62, 34, 58);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(2, 3, 0);
    controls.maxPolarAngle = Math.PI / 2 - 0.02;
    controls.minDistance = 4;
    controls.maxDistance = 160;
    controls.update();

    const hemiLight = new THREE.HemisphereLight(0xfff6e5, 0x9b8668, 0.9);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xfff0d4, 1.35);
    dirLight.position.set(45, 70, 35);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.left = -70;
    dirLight.shadow.camera.right = 70;
    dirLight.shadow.camera.top = 50;
    dirLight.shadow.camera.bottom = -50;
    scene.add(dirLight);

    // Desert ground plane
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(320, 320),
      new THREE.MeshStandardMaterial({ color: 0xe3d3b6, roughness: 0.95 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    scene.add(ground);

    // Subtle amah grid inside the desert floor
    const grid = new THREE.GridHelper(120, 24, 0xc3b090, 0xd8c8ac);
    grid.position.y = 0;
    scene.add(grid);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    sceneRef.current = scene;
    cameraRef.current = camera;
    controlsRef.current = controls;
    rootBuildRef.current = rootGroup;

    // Click-to-inspect raycasting
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(rootGroup.children, true);
      const hit = hits.find((h) => h.object.userData.componentId);
      if (hit) {
        setSelectedId(hit.object.userData.componentId);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
    };
  }, []);

  // Build / rebuild 3D Mishkan geometry whenever data or opinionSelections change
  useEffect(() => {
    const rootGroup = rootBuildRef.current;
    if (!data || !rootGroup) return;

    while (rootGroup.children.length > 0) {
      rootGroup.remove(rootGroup.children[0]);
    }

    const d = data.dimensions;
    const getVariant = (opinionId) => {
      const op = data.opinions.find((o) => o.id === opinionId);
      return op?.variants.find((v) => v.id === opinionSelections[opinionId]) || op?.variants[0];
    };

    const kerashimVar = getVariant('kerashim');
    const berichimVar = getVariant('berichim');
    const yeriosVar = getVariant('yerios');
    const menorahVar = getVariant('menorah');
    const aronVar = getVariant('aronPoles');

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

    const layers = {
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

      const addRun = (x1, z1, x2, z2, mat, count) => {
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

      // North & South 100-amah walls
      addRun(c.xMin, c.zMin, c.xMax, c.zMin, linenMat, 20);
      addRun(c.xMin, c.zMax, c.xMax, c.zMax, linenMat, 20);
      // West 50-amah wall
      addRun(c.xMin, c.zMin, c.xMin, c.zMax, linenMat, 10);
      // East 50-amah wall: 15N + 20 gate + 15S
      addRun(c.xMax, c.zMin, c.xMax, -c.gateWidth / 2, linenMat, 3);
      addRun(c.xMax, c.gateWidth / 2, c.xMax, c.zMax, linenMat, 3);
      // Gate screen slightly translucent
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
      const topT = kerashimVar?.geometry?.topThickness ?? 1.0;
      const botT = kerashimVar?.geometry?.bottomThickness ?? 1.0;

      const boardGeo = createBoardGeometry(om.boardWidth - 0.03, om.boardHeight, botT, topT);
      const sockGeo = new THREE.BoxGeometry(botT, om.socketHeight, 0.72);

      // North wall (20 boards along X from -30 to 0)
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

      // South wall (20 boards along X from -30 to 0)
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

      // West wall (8 boards spanning 12 amos along Z from -6 to +6)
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

      // Berichim (Middle bar highlight)
      const barMat = new THREE.MeshStandardMaterial({
        color: berichimVar?.geometry?.mode === 'u-shape' ? 0xf5b72f : 0x9b6b2f,
        metalness: 0.65,
        roughness: 0.25,
      });
      const bY = berichimVar?.geometry?.heightY ?? 5;
      const bRad = berichimVar?.geometry?.barRadius ?? 0.16;

      // North bar
      const nBar = new THREE.Mesh(new THREE.CylinderGeometry(bRad, bRad, 31, 10), barMat);
      nBar.rotation.z = Math.PI / 2;
      nBar.position.set(-15.5, bY, om.zMin - botT / 2 - 0.22);
      kGroup.add(nBar);

      // South bar
      const sBar = nBar.clone();
      sBar.position.z = om.zMax + botT / 2 + 0.22;
      kGroup.add(sBar);

      // West bar
      const wBar = new THREE.Mesh(new THREE.CylinderGeometry(bRad, bRad, 12.2, 10), barMat);
      wBar.rotation.x = Math.PI / 2;
      wBar.position.set(om.xMin - botT / 2 - 0.22, bY, 0);
      kGroup.add(wBar);

      // Highlight miraculous 90° corner bends
      if (berichimVar?.geometry?.mode === 'u-shape') {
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

    // 3. Yerios layers (Tachtonos, Izim, Tachash)
    {
      const dropT = yeriosVar?.geometry?.tachtonosDrop ?? 9.0;
      const dropI = yeriosVar?.geometry?.izimDrop ?? 10.0;
      const eastFold = yeriosVar?.geometry?.eastFold ?? true;

      // Tachtonos (blue/purple ornate linen)
      const tGroup = new THREE.Group();
      const tRoof = new THREE.Mesh(new THREE.PlaneGeometry(30.4, 12.1), tapestryMat);
      tRoof.rotation.x = -Math.PI / 2;
      tRoof.position.set(-15.2, 10.08, 0);
      const tNorth = new THREE.Mesh(new THREE.PlaneGeometry(30.4, dropT), tapestryMat);
      tNorth.position.set(-15.2, 10.08 - dropT / 2, -6.08);
      const tSouth = tNorth.clone();
      tSouth.position.z = 6.08;
      const tWest = new THREE.Mesh(new THREE.PlaneGeometry(12.16, Math.min(8, dropT)), tapestryMat);
      tWest.rotation.y = Math.PI / 2;
      tWest.position.set(-31.08, 10.08 - Math.min(8, dropT) / 2, 0);
      tGroup.add(tRoof, tNorth, tSouth, tWest);
      layers.tachtonos.add(tagGroup(tGroup, 'yerios'));

      // Izim (goat hair tent)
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

      // Tachash & Eilim outer cover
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
      // Aron HaBris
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

      // Stylized facing Keruvim
      for (const dir of [-1, 1]) {
        const cherub = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.65, 10), pureGoldMat);
        cherub.position.set(dir * 0.65, a.height + a.kaporesHeight + 0.32, 0);
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 0.35), pureGoldMat);
        wing.position.set(dir * 0.35, a.height + a.kaporesHeight + 0.7, 0);
        wing.rotation.z = dir * -0.45;
        aronGroup.add(cherub, wing);
      }

      // Permanent poles
      const poleGeo = new THREE.CylinderGeometry(0.06, 0.06, a.poleLength, 10);
      for (const pz of [-a.width / 2 - 0.1, a.width / 2 + 0.1]) {
        const pole = new THREE.Mesh(poleGeo, goldMat);
        pole.rotation.z = Math.PI / 2;
        pole.position.set(0, 0.55, pz);
        aronGroup.add(pole);
      }
      aronGroup.add(body, kapores);
      aronGroup.position.set(a.centerX, 0, a.centerZ);
      aronGroup.rotation.y = aronVar?.geometry?.rotationY ?? Math.PI / 2;
      layers.innerKeilim.add(tagGroup(aronGroup, 'aron'));

      // Shulchan & Lechem HaPanim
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

      // Menorah HaZahav (curved arcs vs straight angled diagonals)
      const me = d.menorah;
      const meGroup = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.55, 0.45, 12), pureGoldMat);
      base.position.y = 0.225;
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, me.height, 12), pureGoldMat);
      shaft.position.y = me.height / 2;
      meGroup.add(base, shaft);

      const isStraight = menorahVar?.geometry?.branchStyle === 'straight';
      const radii = [0.35, 0.68, 1.0];
      const baseHeights = [1.45, 1.15, 0.85];
      const lampMat = new THREE.MeshStandardMaterial({
        color: 0xffdf70,
        emissive: 0xff9b00,
        emissiveIntensity: 1.0,
      });

      radii.forEach((r, idx) => {
        const y0 = baseHeights[idx];
        for (const dir of [-1, 1]) {
          let curve;
          if (isStraight) {
            curve = new THREE.LineCurve3(
              new THREE.Vector3(0, y0, 0),
              new THREE.Vector3(dir * r, me.height, 0)
            );
          } else {
            curve = new THREE.QuadraticBezierCurve3(
              new THREE.Vector3(0, y0, 0),
              new THREE.Vector3(dir * r * 1.05, y0 + 0.15, 0),
              new THREE.Vector3(dir * r, me.height, 0)
            );
          }
          const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.045, 8, false), pureGoldMat);
          meGroup.add(tube);

          const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), lampMat);
          lamp.position.set(dir * r, me.height + 0.09, 0);
          meGroup.add(lamp);
        }
      });
      const centerLamp = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 10), lampMat);
      centerLamp.position.set(0, me.height + 0.09, 0);
      meGroup.add(centerLamp);

      meGroup.position.set(me.centerX, 0, me.centerZ);
      layers.innerKeilim.add(tagGroup(meGroup, 'menorah'));

      // Mizbeach HaZahav (Ketores)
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

      // 4 corner horns
      for (const hx of [-mn.length / 2 + mn.hornSize / 2, mn.length / 2 - mn.hornSize / 2]) {
        for (const hz of [-mn.width / 2 + mn.hornSize / 2, mn.width / 2 - mn.hornSize / 2]) {
          const horn = new THREE.Mesh(new THREE.BoxGeometry(mn.hornSize, 0.45, mn.hornSize), bronzeMat);
          horn.position.set(hx, mn.height + 0.225, hz);
          mnGroup.add(horn);
        }
      }

      // Smooth southern inclined kevesh ramp (ExtrudeGeometry, ZERO steps per Exodus 20:23)
      const keveshMesh = new THREE.Mesh(createKeveshRampGeometry(mn.kevesh), bronzeMat);
      keveshMesh.position.set(0, 0, mn.kevesh.startZ);
      keveshMesh.castShadow = true;
      keveshMesh.receiveShadow = true;
      mnGroup.add(keveshMesh);

      // Fire glow on top of altar
      const fire = new THREE.Mesh(
        new THREE.ConeGeometry(0.9, 1.15, 8),
        new THREE.MeshStandardMaterial({ color: 0xff7b00, emissive: 0xd9480f, emissiveIntensity: 0.9 })
      );
      fire.position.y = mn.height + 0.55;
      mnGroup.add(fire);

      mnGroup.position.set(mn.centerX, 0, mn.centerZ);
      layers.outerKeilim.add(tagGroup(mnGroup, 'mizbeach-nechoshes'));

      // Kiyor & Ken
      const k = d.kiyor;
      const kGroup = new THREE.Group();
      const ken = new THREE.Mesh(new THREE.CylinderGeometry(k.radius * 0.55, k.radius * 0.85, k.baseHeight, 16), bronzeMat);
      ken.position.y = k.baseHeight / 2;
      const bowl = new THREE.Mesh(new THREE.CylinderGeometry(k.radius, k.radius * 0.6, k.height - k.baseHeight, 18), bronzeMat);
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

    layersGroupRef.current = layers;
    Object.values(layers).forEach((g) => rootGroup.add(g));
  }, [data, opinionSelections]);

  // Apply layer visibility and exploded roof heights
  useEffect(() => {
    const layers = layersGroupRef.current;
    Object.entries(visibleLayers).forEach(([key, isOn]) => {
      if (layers[key]) layers[key].visible = isOn;
    });
    const lift = explodePct / 100;
    if (layers.tachtonos) layers.tachtonos.position.y = lift * 9;
    if (layers.izim) layers.izim.position.y = lift * 17;
    if (layers.tachash) layers.tachash.position.y = lift * 25;
  }, [visibleLayers, explodePct, data, opinionSelections]);

  const applyCameraPreset = (preset) => {
    if (!cameraRef.current || !controlsRef.current) return;
    setActivePresetId(preset.id);
    cameraRef.current.position.set(...preset.pos);
    controlsRef.current.target.set(...preset.target);
    controlsRef.current.update();
  };

  if (loadError) {
    return (
      <div className="app-shell">
        <div className="card">
          <h1>Unable to load Mishkan data</h1>
          <p className="muted">{loadError}</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="app-shell">
        <div className="card">
          <p className="muted">Loading <bdi>משכן אהל מועד</bdi> 3D model…</p>
        </div>
      </div>
    );
  }

  const isHe = lang === 'he';

  return (
    <div className="app-shell" dir={isHe ? 'rtl' : 'ltr'}>
      <header className="header">
        <div className="header-top">
          <div>
            <h1 className="title">
              {isHe ? <bdi>מדמה המשכן התלת־ממדי</bdi> : <>Mishkan 3D Visualizer — <bdi>משכן אהל מועד</bdi></>}
            </h1>
            <p className="muted small" style={{ margin: '4px 0 0' }}>
              {isHe
                ? 'מודל אינטראקטיבי המבוסס על פסוקים, חז״ל, ברייתא דמלאכת המשכן והמפרשים'
                : <>Primary-source <bdi>משכן</bdi> model with switchable <bdi>מפרשים</bdi> views, verified Sefaria provenance, and source-cited invariants.</>}
            </p>
          </div>
          <div className="pill-group">
            <div className="seg" role="group" aria-label="Language toggle">
              <button
                type="button"
                className={lang === 'en' ? 'active' : ''}
                onClick={() => setLang('en')}
              >
                <Languages size={14} style={{ verticalAlign: '-2px', marginInlineEnd: 4 }} />
                EN
              </button>
              <button
                type="button"
                className={lang === 'he' ? 'active' : ''}
                onClick={() => setLang('he')}
              >
                עברית
              </button>
            </div>
            <div className="seg" role="group" aria-label="Amah standard">
              {data.amahStandards.map((std) => (
                <button
                  key={std.id}
                  type="button"
                  className={activeAmahId === std.id ? 'active' : ''}
                  onClick={() => setActiveAmahId(std.id)}
                  title={std.note}
                >
                  {std.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Multi-structure registry */}
        <div className="pill-group">
          {data.structureRegistry.map((st) => (
            <button
              key={st.id}
              type="button"
              className={`pill ${st.id === data.activeStructureId ? 'active' : ''}`}
              disabled={st.status !== 'active'}
              title={st.sources}
              style={st.status !== 'active' ? { opacity: 0.58, cursor: 'not-allowed' } : undefined}
            >
              <bdi>{isHe ? st.he : st.name}</bdi>{' '}
              {st.status !== 'active' && (
                <span style={{ fontSize: '12px', opacity: 0.85 }}>
                  ({isHe ? 'מתוכנן' : 'planned'})
                </span>
              )}
            </button>
          ))}
        </div>

        <nav className="tabs" aria-label="Sections">
          {[
            { id: 'inspector', label: isHe ? 'סייר ומקורות' : 'Inspector', icon: Compass },
            { id: 'opinions', label: isHe ? 'מפרשים ומחלוקות' : 'Mefarshim & Opinions', icon: BookOpen },
            { id: 'sources', label: isHe ? 'מקורות' : 'Sources', icon: ScrollText },
            { id: 'invariants', label: isHe ? 'בדיקות דיוק' : 'Invariants', icon: ShieldCheck },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`tab ${activeTab === id ? 'active' : ''}`}
              onClick={() => setActiveTab(id)}
            >
              <Icon size={16} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </header>

      {/* Shared 3D Stage */}
      <section className="card stage">
        <div className="pill-group" style={{ justifyContent: 'space-between' }}>
          <div className="pill-group">
            {data.cameraPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`pill ${activePresetId === preset.id ? 'active' : ''}`}
                onClick={() => applyCameraPreset(preset)}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="pill"
            onClick={() => applyCameraPreset(data.cameraPresets[0])}
          >
            <RotateCcw size={14} style={{ verticalAlign: '-2px', marginInlineEnd: 6 }} />
            {isHe ? 'איפוס מצלמה' : 'Reset'}
          </button>
        </div>

        <div className="viewport-wrap">
          <div ref={mountRef} style={{ width: '100%', height: '100%' }} />
          <div className="viewport-hint">
            {isHe ? 'גררו לסיבוב · גלגלו לזום · לחצו על כלי לבדיקת מקורות' : 'Drag to orbit · Scroll to zoom · Click any element to inspect'}
          </div>
        </div>

        <div className="slider-row">
          <Layers size={16} className="muted" />
          <span className="small" style={{ fontWeight: 500 }}>
            {isHe ? 'פתיחת כיסויים (יריעות):' : 'Exploded Roof Layers:'}
          </span>
          <input
            type="range"
            min="0"
            max="100"
            value={explodePct}
            onChange={(e) => setExplodePct(Number(e.target.value))}
          />
          <span className="small muted">{explodePct}%</span>
        </div>

        <div className="layer-grid">
          {data.layers.map((layer) => {
            const on = !!visibleLayers[layer.id];
            return (
              <button
                key={layer.id}
                type="button"
                className="layer-item"
                onClick={() => setVisibleLayers((prev) => ({ ...prev, [layer.id]: !prev[layer.id] }))}
              >
                {on ? <Eye size={15} color="var(--primary)" /> : <EyeOff size={15} className="muted" />}
                <span>
                  <bdi>{isHe ? layer.he : layer.label}</bdi>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Tab Content */}
      {activeTab === 'inspector' && selectedComponent && (
        <section className="split">
          <div className="card stack">
            <div className="subcard-head">
              <div>
                <h2 style={{ margin: 0, fontSize: '22px' }}>
                  {isHe ? <bdi>{selectedComponent.he}</bdi> : <>{selectedComponent.name} — <bdi>{selectedComponent.he}</bdi></>}
                </h2>
                <p className="muted small" style={{ margin: '4px 0 0' }}>{selectedComponent.pesukim}</p>
              </div>
              <a
                href={selectedComponent.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="pill"
                style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                Sefaria <ExternalLink size={14} />
              </a>
            </div>

            <div className="dims-grid">
              <div>
                <div className="dim-label">{isHe ? 'אורך' : 'Length'}</div>
                <div className="dim-val">
                  {selectedComponent.dimensions.length} <bdi>אמות</bdi> ({formatMeters(selectedComponent.dimensions.length, amahStandard.metersPerAmah)})
                </div>
              </div>
              <div>
                <div className="dim-label">{isHe ? 'רוחב' : 'Width'}</div>
                <div className="dim-val">
                  {selectedComponent.dimensions.width} <bdi>אמות</bdi> ({formatMeters(selectedComponent.dimensions.width, amahStandard.metersPerAmah)})
                </div>
              </div>
              <div>
                <div className="dim-label">{isHe ? 'גובה' : 'Height'}</div>
                <div className="dim-val">
                  {selectedComponent.dimensions.height} <bdi>אמות</bdi> ({formatMeters(selectedComponent.dimensions.height, amahStandard.metersPerAmah)})
                </div>
              </div>
            </div>

            <p style={{ margin: '4px 0' }}>{selectedComponent.dimensionNote}</p>
            <p className="small muted" style={{ margin: 0 }}>
              <strong>{isHe ? 'חומרים:' : 'Materials:'}</strong> {selectedComponent.materials}
            </p>

            <h3 style={{ margin: '12px 0 4px', fontSize: '16px' }}>
              {isHe ? 'מקור וגזירת המידות' : 'Source Provenance & Derivation'}
            </h3>
            <div className="stack">
              {(selectedComponent.provenance || []).map((prov, idx) => (
                <div className="subcard" key={idx}>
                  <div className="subcard-head">
                    <ProvenanceBadge kind={prov.kind} lang={lang} />
                    <a
                      href={prov.url}
                      target="_blank"
                      rel="noreferrer"
                      className="small"
                      style={{ textDecoration: 'none' }}
                    >
                      {prov.source} ↗
                    </a>
                  </div>
                  <div className="small">{prov.claim}</div>
                </div>
              ))}
            </div>

            <h3 style={{ margin: '12px 0 4px', fontSize: '16px' }}>
              {isHe ? 'דברי המפרשים' : 'Mefarshim Notes'}
            </h3>
            <div className="stack">
              {selectedComponent.commentary.map((c, idx) => (
                <div className="subcard" key={idx}>
                  <strong className="small">{c.author}</strong>
                  <span className="small muted">{c.note}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="card stack">
            <h3 style={{ margin: 0, fontSize: '17px' }}>
              {isHe ? 'רכיבי המשכן' : 'Components'}
            </h3>
            {data.components.map((comp) => (
              <button
                key={comp.id}
                type="button"
                className={`op-btn ${comp.id === selectedComponent.id ? 'active' : ''}`}
                onClick={() => setSelectedId(comp.id)}
              >
                <div style={{ fontWeight: 600 }}>
                  {isHe ? <bdi>{comp.he}</bdi> : comp.name}
                </div>
                <div style={{ fontSize: '12px', opacity: 0.85 }}>
                  <bdi>{comp.he}</bdi> · {comp.pesukim}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'opinions' && (
        <section className="stack">
          <div className="grid-2">
            {data.opinions.map((op) => (
              <div className="card stack" key={op.id}>
                <div className="subcard-head">
                  <h2 style={{ margin: 0, fontSize: '19px' }}>
                    {isHe ? <bdi>{op.he}</bdi> : <>{op.title} — <bdi>{op.he}</bdi></>}
                  </h2>
                  <span className="small muted">{op.pasuk}</span>
                </div>
                <div className="subcard" dir="rtl" style={{ fontFamily: 'serif', fontSize: '16px' }}>
                  <bdi>{op.pasukHe}</bdi>
                </div>
                {op.variants.map((v) => {
                  const isActive = opinionSelections[op.id] === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className={`op-btn ${isActive ? 'active' : ''}`}
                      onClick={() => {
                        setOpinionSelections((prev) => ({ ...prev, [op.id]: v.id }));
                        if (op.highlightComponentId) setSelectedId(op.highlightComponentId);
                      }}
                    >
                      <div style={{ fontWeight: 600 }}>
                        {isHe ? <bdi>{v.he}</bdi> : v.label}
                      </div>
                      <div style={{ fontSize: '12px', opacity: 0.9, marginTop: 2 }}>{v.deltaLabel}</div>
                      <div style={{ fontSize: '12px', opacity: 0.85, marginTop: 4 }}>{v.derivation}</div>
                      <div style={{ fontSize: '11px', opacity: 0.78, marginTop: 4 }}>{v.authorities}</div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          <div className="card">
            <h3 style={{ margin: '0 0 10px', fontSize: '18px' }}>
              {isHe ? 'אינדקס המפרשים' : 'Mefarshim Index'}
            </h3>
            <div className="grid-2">
              {data.mefarshimIndex.map((m) => (
                <div className="subcard" key={m.id}>
                  <div className="subcard-head">
                    <strong>
                      {isHe ? <bdi>{m.he}</bdi> : <>{m.name} (<bdi>{m.he}</bdi>)</>}
                    </strong>
                    <span className="small muted">{m.era}</span>
                  </div>
                  <span className="small muted">{m.focus}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'sources' && (
        <section className="card stack">
          <h2 style={{ margin: 0, fontSize: '20px' }}>
            {isHe ? 'מקורות מאומתים (ספריא)' : 'Verified Primary Sources'}
          </h2>
          <div className="grid-2">
            {data.sources.map((s) => (
              <a
                key={s.id}
                href={s.url}
                target="_blank"
                rel="noreferrer"
                className="source-link"
                style={{ background: 'var(--bg)' }}
              >
                <span>{s.label}</span>
                <ExternalLink size={15} />
              </a>
            ))}
          </div>
          <div className="subcard" style={{ marginTop: 8 }}>
            <strong className="small">
              {isHe ? 'מונחי יסוד (עברית שמורה גם במצב אנגלית):' : 'Preserved Core Hebrew Terminology:'}
            </strong>
            <div className="pill-group" style={{ marginTop: 6 }}>
              {TERM_BADGES.map((t) => (
                <span key={t} className="small" style={{ padding: '2px 8px', borderRadius: 999, background: 'var(--card)' }}>
                  <bdi>{t}</bdi>
                </span>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeTab === 'invariants' && (
        <section className="card">
          <h2 style={{ margin: '0 0 8px', fontSize: '20px' }}>
            {isHe ? 'בדיקות אינווריאנטים (29 בדיקות מקור)' : 'Halachic & Geometric Verification Checks'}
          </h2>
          {data.verificationChecks.map((chk) => (
            <div className="list-row" key={chk.id}>
              <CheckCircle2 size={20} color="var(--positive)" style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <div style={{ fontWeight: 600 }}>{chk.label}</div>
                <div className="small muted">{chk.detail}</div>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
