import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { mishkanData } from '../src/data/mishkanData';
import {
  applyLayerState,
  buildMishkanLayers,
  createBoardGeometry,
  createKeveshRampGeometry,
  disposeObject3D,
  tagGroup,
} from '../src/lib/sceneBuilders';
import type { LayerVisibilityMap, OpinionSelectionMap } from '../src/types/mishkan';

const DEFAULT_OPINIONS: OpinionSelectionMap = {
  kerashim: 'r-nehemiah',
  berichim: 'miraculous-u',
  yerios: 'rashi-drape',
  menorah: 'curved',
  aronPoles: 'ew-push',
  menorahBase: 'tripod',
  mizbeachLedge: 'mid-grating',
};

const ALL_VISIBLE: LayerVisibilityMap = {
  chatzer: true,
  tachash: true,
  izim: true,
  tachtonos: true,
  kerashim: true,
  curtains: true,
  innerKeilim: true,
  outerKeilim: true,
};

describe('Three.js sceneBuilders', () => {
  it('createBoardGeometry builds uniform and tapered kerashim', () => {
    const uniform = createBoardGeometry(1.5, 10, 1.0, 1.0);
    uniform.computeBoundingBox();
    expect(uniform.boundingBox).not.toBeNull();
    expect(uniform.boundingBox?.max.y).toBeCloseTo(10, 3);
    uniform.dispose();

    const tapered = createBoardGeometry(1.5, 10, 1.0, 0.04);
    tapered.computeBoundingBox();
    expect(tapered.boundingBox?.max.y).toBeCloseTo(10, 3);
    tapered.dispose();
  });

  it('createKeveshRampGeometry produces a smooth ramp with exact length and height', () => {
    const geom = createKeveshRampGeometry(mishkanData.dimensions.mizbeachNechoshes.kevesh);
    geom.computeBoundingBox();
    const box = geom.boundingBox;
    expect(box).not.toBeNull();
    expect(box?.max.y).toBeCloseTo(3, 3);
    expect(box?.min.y).toBeCloseTo(0, 3);
    expect((box?.max.z ?? 0) - (box?.min.z ?? 0)).toBeCloseTo(10, 3);
    expect((box?.max.x ?? 0) - (box?.min.x ?? 0)).toBeCloseTo(4, 3);
    geom.dispose();
  });

  it('buildMishkanLayers constructs all 8 layers and supports alternate opinion variants', () => {
    const layersA = buildMishkanLayers(mishkanData, DEFAULT_OPINIONS);
    expect(Object.keys(layersA)).toHaveLength(8);
    expect(layersA.kerashim.children.length).toBeGreaterThan(0);

    applyLayerState(layersA, { ...ALL_VISIBLE, tachash: false }, 50);
    expect(layersA.tachash.visible).toBe(false);
    expect(layersA.tachtonos.position.y).toBeCloseTo(4.5, 3);
    expect(layersA.izim.position.y).toBeCloseTo(8.5, 3);
    expect(layersA.tachash.position.y).toBeCloseTo(12.5, 3);

    for (const g of Object.values(layersA)) {
      disposeObject3D(g);
    }

    const altOpinions: OpinionSelectionMap = {
      kerashim: 'r-yehuda',
      berichim: 'three-bars',
      yerios: 'ramban-drape',
      menorah: 'straight',
      aronPoles: 'ns-parallel',
      menorahBase: 'stepped-pedestal',
      mizbeachLedge: 'karkov-band',
    };
    const layersB = buildMishkanLayers(mishkanData, altOpinions);
    expect(layersB.innerKeilim.children.length).toBeGreaterThan(0);
    for (const g of Object.values(layersB)) {
      disposeObject3D(g);
    }
  });

  it('tagGroup tags nested meshes and disposeObject3D handles material arrays', () => {
    const group = new THREE.Group();
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      [new THREE.MeshBasicMaterial(), new THREE.MeshBasicMaterial()]
    );
    group.add(mesh);
    tagGroup(group, 'aron');
    expect(mesh.userData['componentId']).toBe('aron');
    disposeObject3D(group);
  });
});
