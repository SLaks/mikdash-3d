import type {
  AABB2D,
  AmahStandard,
  KeveshSpec,
  MishkanComponent,
  MishkanDimensions,
  OpinionGroup,
  OpinionId,
  OpinionSelectionMap,
  OpinionVariant,
} from '../types/mishkan';

export function convertAmosToMeters(amos: number, metersPerAmah: number): number {
  return amos * metersPerAmah;
}

export function formatMeters(amos: number, metersPerAmah: number): string {
  return `${convertAmosToMeters(amos, metersPerAmah).toFixed(2)} m`;
}

export function computeKeveshSlopeDegrees(kevesh: KeveshSpec): number {
  const rise = Math.abs(kevesh.startY - kevesh.endY);
  return (Math.atan2(rise, kevesh.length) * 180) / Math.PI;
}

export function isKeveshHalachicallyValid(
  kevesh: KeveshSpec,
  altarHeight: number
): boolean {
  const rampType: string = kevesh.type;
  return (
    kevesh.stepsCount === 0 &&
    kevesh.stepRisers === 0 &&
    rampType === 'smooth-inclined-ramp' &&
    kevesh.startY === altarHeight &&
    kevesh.endY === 0 &&
    kevesh.length > 0 &&
    kevesh.width > 0
  );
}

export type VesselKey =
  | 'aron'
  | 'shulchan'
  | 'menorah'
  | 'mizbeachZahav'
  | 'mizbeachNechoshes'
  | 'kiyor';

export function getVesselAABB(
  dims: MishkanDimensions,
  key: VesselKey
): AABB2D {
  switch (key) {
    case 'aron': {
      const a = dims.aron;
      const halfSpan = Math.max(a.length, a.width, a.poleLength) / 2;
      return {
        xMin: a.centerX - a.width / 2,
        xMax: a.centerX + a.width / 2,
        zMin: a.centerZ - halfSpan,
        zMax: a.centerZ + halfSpan,
      };
    }
    case 'shulchan': {
      const v = dims.shulchan;
      return {
        xMin: v.centerX - v.length / 2,
        xMax: v.centerX + v.length / 2,
        zMin: v.centerZ - v.width / 2,
        zMax: v.centerZ + v.width / 2,
      };
    }
    case 'menorah': {
      const v = dims.menorah;
      return {
        xMin: v.centerX - v.span / 2,
        xMax: v.centerX + v.span / 2,
        zMin: v.centerZ - 0.5,
        zMax: v.centerZ + 0.5,
      };
    }
    case 'mizbeachZahav': {
      const v = dims.mizbeachZahav;
      return {
        xMin: v.centerX - v.length / 2,
        xMax: v.centerX + v.length / 2,
        zMin: v.centerZ - v.width / 2,
        zMax: v.centerZ + v.width / 2,
      };
    }
    case 'mizbeachNechoshes': {
      const v = dims.mizbeachNechoshes;
      return {
        xMin: v.centerX - v.length / 2,
        xMax: v.centerX + v.length / 2,
        zMin: v.centerZ - v.width / 2,
        zMax: v.centerZ + v.width / 2,
      };
    }
    case 'kiyor': {
      const v = dims.kiyor;
      return {
        xMin: v.centerX - v.radius,
        xMax: v.centerX + v.radius,
        zMin: v.centerZ - v.radius,
        zMax: v.centerZ + v.radius,
      };
    }
  }
}

export function aabbOverlaps(a: AABB2D, b: AABB2D): boolean {
  return a.xMin < b.xMax && a.xMax > b.xMin && a.zMin < b.zMax && a.zMax > b.zMin;
}

export function resolveAmahStandard(
  standards: readonly AmahStandard[],
  id: string
): AmahStandard {
  const match = standards.find((s) => s.id === id);
  if (match) return match;
  const first = standards[0];
  if (!first) {
    throw new Error('At least one amah standard must be configured.');
  }
  return first;
}

export function resolveComponentById(
  components: readonly MishkanComponent[],
  id: string
): MishkanComponent {
  const match = components.find((c) => c.id === id);
  if (match) return match;
  const first = components[0];
  if (!first) {
    throw new Error('At least one Mishkan component must be configured.');
  }
  return first;
}

export function resolveOpinionVariant(
  opinions: readonly OpinionGroup[],
  selections: OpinionSelectionMap,
  opinionId: OpinionId
): OpinionVariant | undefined {
  const group = opinions.find((o) => o.id === opinionId);
  if (!group) return undefined;
  const selectedId = selections[opinionId];
  return group.variants.find((v) => v.id === selectedId) ?? group.variants[0];
}

export interface AronWorldPoleStats {
  readonly bodySpanX: number;
  readonly bodySpanZ: number;
  readonly poleAxis: 'east-west' | 'north-south';
  readonly eastTipX: number;
  readonly westTipX: number;
}

export function computeAronPoleGeometryWorld(
  dims: MishkanDimensions,
  rotationY: number
): AronWorldPoleStats {
  const a = dims.aron;
  const isRotated90 = Math.abs(Math.sin(rotationY)) > 0.7;
  // Base orientation (rotationY = 0, ew-push):
  //   body is 1.5 amos East-West (X) x 2.5 amos North-South (Z)
  //   poles attach to N/S ends and run East-West (X) toward the Paroches at X = -20
  const bodySpanX = isRotated90 ? a.length : a.width;
  const bodySpanZ = isRotated90 ? a.width : a.length;
  const poleAxis = isRotated90 ? 'north-south' : 'east-west';
  const poleHalf = a.poleLength / 2;
  const eastTipX = isRotated90 ? a.centerX : a.centerX + poleHalf;
  const westTipX = isRotated90 ? a.centerX : a.centerX - poleHalf;
  return { bodySpanX, bodySpanZ, poleAxis, eastTipX, westTipX };
}
