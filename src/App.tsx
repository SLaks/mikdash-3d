import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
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
import { ProvenanceBadge } from './components/ProvenanceBadge';
import { mishkanData } from './data/mishkanData';
import {
  formatMeters,
  resolveAmahStandard,
  resolveComponentById,
} from './lib/dimensions';
import { getTextDirection, PRESERVED_HEBREW_TERMS } from './lib/localization';
import {
  applyLayerState,
  buildMishkanLayers,
  disposeObject3D,
  LAYER_ELEVATIONS,
} from './lib/sceneBuilders';
import type { LayerGroupRecord } from './lib/sceneBuilders';
import { createMishkanTextureLibrary } from './lib/textures';
import type { MishkanTextureLibrary } from './lib/textures';
import type {
  CameraPreset,
  Language,
  LayerVisibilityMap,
  OpinionSelectionMap,
  TabId,
} from './types/mishkan';

const INITIAL_OPINIONS: OpinionSelectionMap = {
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

const INITIAL_LAYERS: LayerVisibilityMap = {
  chatzer: true,
  tachash: true,
  izim: true,
  tachtonos: true,
  kerashim: true,
  curtains: true,
  innerKeilim: true,
  outerKeilim: true,
};

export default function App() {
  const [lang, setLang] = useState<Language>('en');
  const [activeTab, setActiveTab] = useState<TabId>('inspector');
  const [activeAmahId, setActiveAmahId] = useState<string>('chaim-naeh');
  const [activePresetId, setActivePresetId] = useState<string>('overview');
  const [selectedId, setSelectedId] = useState<string>('mizbeach-nechoshes');
  const [explodePct, setExplodePct] = useState<number>(0);
  const [opinionSelections, setOpinionSelections] =
    useState<OpinionSelectionMap>(INITIAL_OPINIONS);
  const [visibleLayers, setVisibleLayers] =
    useState<LayerVisibilityMap>(INITIAL_LAYERS);
  const [webglError, setWebglError] = useState<string | null>(null);

  const mountRef = useRef<HTMLDivElement | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const layersGroupRef = useRef<LayerGroupRecord | null>(null);
  const rootBuildRef = useRef<THREE.Group | null>(null);
  const texturesRef = useRef<MishkanTextureLibrary | null>(null);

  const amahStandard = useMemo(
    () => resolveAmahStandard(mishkanData.amahStandards, activeAmahId),
    [activeAmahId]
  );

  const selectedComponent = useMemo(
    () => resolveComponentById(mishkanData.components, selectedId),
    [selectedId]
  );

  // Initialize Three.js viewport once (mountRef is guaranteed present on first render).
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xefe6d5);
    scene.fog = new THREE.Fog(0xefe6d5, 95, 220);

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 480;
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 250);
    camera.position.set(62, 34, 58);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true });
    } catch (err) {
      setWebglError(
        err instanceof Error ? err.message : 'WebGL rendering is unavailable in this browser.'
      );
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    const textures = createMishkanTextureLibrary();
    texturesRef.current = textures;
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

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(320, 320),
      new THREE.MeshStandardMaterial({
        color: 0xe3d3b6,
        roughness: 0.95,
        ...(textures.desertSand.map
          ? {
              map: textures.desertSand.map,
              bumpMap: textures.desertSand.bumpMap ?? undefined,
              bumpScale: 0.04,
            }
          : {}),
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = LAYER_ELEVATIONS.ground;
    ground.receiveShadow = true;
    scene.add(ground);

    const grid = new THREE.GridHelper(120, 24, 0xc3b090, 0xd8c8ac);
    grid.position.y = LAYER_ELEVATIONS.grid;
    scene.add(grid);

    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    cameraRef.current = camera;
    controlsRef.current = controls;
    rootBuildRef.current = rootGroup;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent): void => {
      downX = e.clientX;
      downY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent): void => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(rootGroup.children, true);
      const hit = hits.find(
        (h) => typeof h.object.userData['componentId'] === 'string'
      );
      if (hit) {
        setSelectedId(hit.object.userData['componentId'] as string);
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const onResize = (): void => {
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 480;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    const animate = (): void => {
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
      disposeObject3D(scene);
      envRT.dispose();
      textures.dispose();
      texturesRef.current = null;
      controls.dispose();
      renderer.dispose();
      rootBuildRef.current = null;
      layersGroupRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, []);

  // Build / rebuild 3D Mishkan geometry whenever opinionSelections change
  useEffect(() => {
    const rootGroup = rootBuildRef.current;
    if (!rootGroup) return;

    disposeObject3D(rootGroup);
    rootGroup.clear();

    const layers = buildMishkanLayers(mishkanData, opinionSelections, texturesRef.current ?? undefined);
    applyLayerState(layers, visibleLayers, explodePct);
    layersGroupRef.current = layers;

    for (const group of Object.values(layers)) {
      rootGroup.add(group);
    }
  }, [opinionSelections, visibleLayers, explodePct]);

  const applyCameraPreset = (preset: CameraPreset): void => {
    setActivePresetId(preset.id);
    if (!cameraRef.current || !controlsRef.current) return;
    cameraRef.current.position.set(preset.pos[0], preset.pos[1], preset.pos[2]);
    controlsRef.current.target.set(
      preset.target[0],
      preset.target[1],
      preset.target[2]
    );
    controlsRef.current.update();
  };

  const isHe = lang === 'he';
  const defaultPreset = mishkanData.cameraPresets[0];

  return (
    <div className="app-shell" dir={getTextDirection(lang)}>
      <header className="header">
        <div className="header-top">
          <div>
            <h1 className="title">
              {isHe ? (
                <bdi>מדמה המשכן התלת־ממדי</bdi>
              ) : (
                <>
                  Mishkan 3D Visualizer — <bdi>משכן אהל מועד</bdi>
                </>
              )}
            </h1>
            <p className="muted small" style={{ margin: '4px 0 0' }}>
              {isHe ? (
                'מודל אינטראקטיבי המבוסס על פסוקים, חז״ל, ברייתא דמלאכת המשכן והמפרשים'
              ) : (
                <>
                  Primary-source <bdi>משכן</bdi> model with switchable{' '}
                  <bdi>מפרשים</bdi> views, verified Sefaria provenance, and
                  source-cited invariants.
                </>
              )}
            </p>
          </div>
          <div className="pill-group">
            <div className="seg" role="group" aria-label="Language toggle">
              <button
                type="button"
                className={lang === 'en' ? 'active' : ''}
                onClick={() => {
                  setLang('en');
                }}
              >
                <Languages
                  size={14}
                  style={{ verticalAlign: '-2px', marginInlineEnd: 4 }}
                />
                EN
              </button>
              <button
                type="button"
                className={lang === 'he' ? 'active' : ''}
                onClick={() => {
                  setLang('he');
                }}
              >
                עברית
              </button>
            </div>
            <div className="seg" role="group" aria-label="Amah standard">
              {mishkanData.amahStandards.map((std) => (
                <button
                  key={std.id}
                  type="button"
                  className={activeAmahId === std.id ? 'active' : ''}
                  onClick={() => {
                    setActiveAmahId(std.id);
                  }}
                  title={std.note}
                >
                  {std.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="pill-group">
          {mishkanData.structureRegistry.map((st) => (
            <button
              key={st.id}
              type="button"
              className={`pill ${st.id === mishkanData.activeStructureId ? 'active' : ''}`}
              disabled={st.status !== 'active'}
              title={st.sources}
              style={
                st.status !== 'active'
                  ? { opacity: 0.58, cursor: 'not-allowed' }
                  : undefined
              }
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
          {(
            [
              {
                id: 'inspector',
                label: isHe ? 'סייר ומקורות' : 'Inspector',
                icon: Compass,
              },
              {
                id: 'opinions',
                label: isHe ? 'מפרשים ומחלוקות' : 'Mefarshim & Opinions',
                icon: BookOpen,
              },
              {
                id: 'sources',
                label: isHe ? 'מקורות' : 'Sources',
                icon: ScrollText,
              },
              {
                id: 'invariants',
                label: isHe ? 'בדיקות דיוק' : 'Invariants',
                icon: ShieldCheck,
              },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`tab ${activeTab === id ? 'active' : ''}`}
              onClick={() => {
                setActiveTab(id);
              }}
            >
              <Icon size={16} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
      </header>

      <section className="card stage">
        <div className="pill-group" style={{ justifyContent: 'space-between' }}>
          <div className="pill-group">
            {mishkanData.cameraPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className={`pill ${activePresetId === preset.id ? 'active' : ''}`}
                onClick={() => {
                  applyCameraPreset(preset);
                }}
              >
                {preset.label}
              </button>
            ))}
          </div>
          {defaultPreset && (
            <button
              type="button"
              className="pill"
              onClick={() => {
                applyCameraPreset(defaultPreset);
              }}
            >
              <RotateCcw
                size={14}
                style={{ verticalAlign: '-2px', marginInlineEnd: 6 }}
              />
              {isHe ? 'איפוס מצלמה' : 'Reset'}
            </button>
          )}
        </div>

        <div className="viewport-wrap">
          <div ref={mountRef} style={{ width: '100%', height: '100%' }} />
          {webglError ? (
            <div className="viewport-hint" role="alert">
              {webglError}
            </div>
          ) : (
            <div className="viewport-hint">
              {isHe
                ? 'גררו לסיבוב · גלגלו לזום · לחצו על כלי לבדיקת מקורות'
                : 'Drag to orbit · Scroll to zoom · Click any element to inspect'}
            </div>
          )}
        </div>

        <div className="slider-row">
          <Layers size={16} className="muted" />
          <label htmlFor="explode-roof-slider" className="small" style={{ fontWeight: 500 }}>
            {isHe ? 'פתיחת כיסויים (יריעות):' : 'Exploded Roof Layers:'}
          </label>
          <input
            id="explode-roof-slider"
            type="range"
            min="0"
            max="100"
            value={explodePct}
            onChange={(e) => {
              setExplodePct(Number(e.target.value));
            }}
          />
          <span className="small muted">{explodePct}%</span>
        </div>

        <div className="layer-grid">
          {mishkanData.layers.map((layer) => {
            const on = visibleLayers[layer.id];
            return (
              <button
                key={layer.id}
                type="button"
                className="layer-item"
                aria-pressed={on}
                onClick={() => {
                  setVisibleLayers((prev) => ({
                    ...prev,
                    [layer.id]: !prev[layer.id],
                  }));
                }}
              >
                {on ? (
                  <Eye size={15} color="var(--primary)" />
                ) : (
                  <EyeOff size={15} className="muted" />
                )}
                <span>
                  <bdi>{isHe ? layer.he : layer.label}</bdi>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {activeTab === 'inspector' && (
        <section className="split">
          <div className="card stack">
            <div className="subcard-head">
              <div>
                <h2 style={{ margin: 0, fontSize: '22px' }}>
                  {isHe ? (
                    <bdi>{selectedComponent.he}</bdi>
                  ) : (
                    <>
                      {selectedComponent.name} —{' '}
                      <bdi>{selectedComponent.he}</bdi>
                    </>
                  )}
                </h2>
                <p className="muted small" style={{ margin: '4px 0 0' }}>
                  {selectedComponent.pesukim}
                </p>
              </div>
              <a
                href={selectedComponent.sourceUrl}
                target="_blank"
                rel="noreferrer"
                className="pill"
                style={{
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                Sefaria <ExternalLink size={14} />
              </a>
            </div>

            <div className="dims-grid">
              <div>
                <div className="dim-label">{isHe ? 'אורך' : 'Length'}</div>
                <div className="dim-val">
                  {selectedComponent.dimensions.length} <bdi>אמות</bdi> (
                  {formatMeters(
                    selectedComponent.dimensions.length,
                    amahStandard.metersPerAmah
                  )}
                  )
                </div>
              </div>
              <div>
                <div className="dim-label">{isHe ? 'רוחב' : 'Width'}</div>
                <div className="dim-val">
                  {selectedComponent.dimensions.width} <bdi>אמות</bdi> (
                  {formatMeters(
                    selectedComponent.dimensions.width,
                    amahStandard.metersPerAmah
                  )}
                  )
                </div>
              </div>
              <div>
                <div className="dim-label">{isHe ? 'גובה' : 'Height'}</div>
                <div className="dim-val">
                  {selectedComponent.dimensions.height} <bdi>אמות</bdi> (
                  {formatMeters(
                    selectedComponent.dimensions.height,
                    amahStandard.metersPerAmah
                  )}
                  )
                </div>
              </div>
            </div>

            <p style={{ margin: '4px 0' }}>{selectedComponent.dimensionNote}</p>
            <p className="small muted" style={{ margin: 0 }}>
              <strong>{isHe ? 'חומרים:' : 'Materials:'}</strong>{' '}
              {selectedComponent.materials}
            </p>

            <h3 style={{ margin: '12px 0 4px', fontSize: '16px' }}>
              {isHe ? 'מקור וגזירת המידות' : 'Source Provenance & Derivation'}
            </h3>
            <div className="stack">
              {selectedComponent.provenance.map((prov, idx) => (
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
            {mishkanData.components.map((comp) => (
              <button
                key={comp.id}
                type="button"
                className={`op-btn ${comp.id === selectedComponent.id ? 'active' : ''}`}
                onClick={() => {
                  setSelectedId(comp.id);
                }}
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
            {mishkanData.opinions.map((op) => (
              <div className="card stack" key={op.id}>
                <div className="subcard-head">
                  <h2 style={{ margin: 0, fontSize: '19px' }}>
                    {isHe ? (
                      <bdi>{op.he}</bdi>
                    ) : (
                      <>
                        {op.title} — <bdi>{op.he}</bdi>
                      </>
                    )}
                  </h2>
                  <span className="small muted">{op.pasuk}</span>
                </div>
                <div
                  className="subcard"
                  dir="rtl"
                  style={{ fontFamily: 'serif', fontSize: '16px' }}
                >
                  <bdi>{op.pasukHe}</bdi>
                </div>
                {op.variants.map((v) => {
                  const isActive = opinionSelections[op.id] === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      className={`op-btn ${isActive ? 'active' : ''}`}
                      aria-pressed={isActive}
                      onClick={() => {
                        setOpinionSelections((prev) => ({
                          ...prev,
                          [op.id]: v.id,
                        }));
                        setSelectedId(op.highlightComponentId);
                      }}
                    >
                      <div style={{ fontWeight: 600 }}>
                        {isHe ? <bdi>{v.he}</bdi> : v.label}
                      </div>
                      <div
                        style={{ fontSize: '12px', opacity: 0.9, marginTop: 2 }}
                      >
                        {v.deltaLabel}
                      </div>
                      <div
                        style={{
                          fontSize: '12px',
                          opacity: 0.85,
                          marginTop: 4,
                        }}
                      >
                        {v.derivation}
                      </div>
                      <div
                        style={{
                          fontSize: '11px',
                          opacity: 0.78,
                          marginTop: 4,
                        }}
                      >
                        {v.authorities}
                      </div>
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
              {mishkanData.mefarshimIndex.map((m) => (
                <div className="subcard" key={m.id}>
                  <div className="subcard-head">
                    <strong>
                      {isHe ? (
                        <bdi>{m.he}</bdi>
                      ) : (
                        <>
                          {m.name} (<bdi>{m.he}</bdi>)
                        </>
                      )}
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
            {mishkanData.sources.map((s) => (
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
              {isHe
                ? 'מונחי יסוד (עברית שמורה גם במצב אנגלית):'
                : 'Preserved Core Hebrew Terminology:'}
            </strong>
            <div className="pill-group" style={{ marginTop: 6 }}>
              {PRESERVED_HEBREW_TERMS.map((t) => (
                <span
                  key={t}
                  className="small"
                  style={{
                    padding: '2px 8px',
                    borderRadius: 999,
                    background: 'var(--card)',
                  }}
                >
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
            {isHe
              ? 'בדיקות אינווריאנטים (מקור והלכה)'
              : 'Halachic & Geometric Verification Checks'}
          </h2>
          {mishkanData.verificationChecks.map((chk) => (
            <div className="list-row" key={chk.id}>
              <CheckCircle2
                size={20}
                color="var(--positive)"
                style={{ flexShrink: 0, marginTop: 2 }}
              />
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
