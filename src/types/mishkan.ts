export type StructureId =
  | 'mishkan'
  | 'bayis-rishon'
  | 'bayis-sheni'
  | 'bayis-shlishi';

export type StructureStatus = 'active' | 'planned';

export type Language = 'en' | 'he';

export type TabId = 'inspector' | 'opinions' | 'sources' | 'invariants';

export type LayerId =
  | 'chatzer'
  | 'tachash'
  | 'izim'
  | 'tachtonos'
  | 'kerashim'
  | 'curtains'
  | 'innerKeilim'
  | 'outerKeilim';

export type OpinionId =
  | 'kerashim'
  | 'berichim'
  | 'yerios'
  | 'menorah'
  | 'aronPoles'
  | 'menorahBase'
  | 'mizbeachLedge'
  | 'lechemShape'
  | 'chatzerHeight';

export type ProvenanceKind = 'explicit' | 'derived' | 'assumed';

export interface StructureEntry {
  readonly id: StructureId;
  readonly name: string;
  readonly he: string;
  readonly status: StructureStatus;
  readonly sources: string;
}

export interface AmahStandard {
  readonly id: string;
  readonly label: string;
  readonly metersPerAmah: number;
  readonly note: string;
}

export interface ChatzerDimensions {
  readonly lengthEW: number;
  readonly widthNS: number;
  readonly height: number;
  readonly gateWidth: number;
  readonly xMin: number;
  readonly xMax: number;
  readonly zMin: number;
  readonly zMax: number;
}

export interface OhelMoedDimensions {
  readonly interiorLengthEW: number;
  readonly interiorWidthNS: number;
  readonly exteriorLengthEW: number;
  readonly exteriorWidthNS: number;
  readonly wallThickness: number;
  readonly height: number;
  readonly xMin: number;
  readonly xMax: number;
  readonly zMin: number;
  readonly zMax: number;
  readonly parochesX: number;
  readonly kodeshLength: number;
  readonly kodeshHaKodashimLength: number;
  readonly northBoardCount: number;
  readonly southBoardCount: number;
  readonly westBoardCount: number;
  readonly boardWidth: number;
  readonly boardHeight: number;
  readonly socketHeight: number;
  readonly socketCount: number;
}

export interface KeveshSpec {
  readonly side: 'south' | 'north' | 'east' | 'west';
  readonly width: number;
  readonly length: number;
  readonly startZ: number;
  readonly endZ: number;
  readonly startY: number;
  readonly endY: number;
  readonly stepsCount: number;
  readonly stepRisers: number;
  readonly type: 'smooth-inclined-ramp';
}

export interface MizbeachNechoshesDimensions {
  readonly centerX: number;
  readonly centerZ: number;
  readonly length: number;
  readonly width: number;
  readonly height: number;
  readonly hornSize: number;
  readonly kevesh: KeveshSpec;
}

export interface KiyorDimensions {
  readonly centerX: number;
  readonly centerZ: number;
  readonly radius: number;
  readonly height: number;
  readonly baseHeight: number;
}

export interface AronDimensions {
  readonly centerX: number;
  readonly centerZ: number;
  readonly length: number;
  readonly width: number;
  readonly height: number;
  readonly kaporesHeight: number;
  readonly poleLength: number;
}

export interface ShulchanDimensions {
  readonly centerX: number;
  readonly centerZ: number;
  readonly length: number;
  readonly width: number;
  readonly height: number;
  readonly stackCount: number;
  readonly loavesPerStack: number;
  readonly totalLoaves: number;
  readonly snifinCount: number;
  readonly kanimPerStack: number;
  readonly totalKanim: number;
  readonly bazichinCount: number;
}

export interface MenorahDimensions {
  readonly centerX: number;
  readonly centerZ: number;
  readonly height: number;
  readonly span: number;
  readonly branchCount: number;
}

export interface MizbeachZahavDimensions {
  readonly centerX: number;
  readonly centerZ: number;
  readonly length: number;
  readonly width: number;
  readonly height: number;
}

export interface MishkanDimensions {
  readonly chatzer: ChatzerDimensions;
  readonly ohelMoed: OhelMoedDimensions;
  readonly mizbeachNechoshes: MizbeachNechoshesDimensions;
  readonly kiyor: KiyorDimensions;
  readonly aron: AronDimensions;
  readonly shulchan: ShulchanDimensions;
  readonly menorah: MenorahDimensions;
  readonly mizbeachZahav: MizbeachZahavDimensions;
}

export interface CameraPreset {
  readonly id: string;
  readonly label: string;
  readonly pos: readonly [number, number, number];
  readonly target: readonly [number, number, number];
}

export interface LayerSpec {
  readonly id: LayerId;
  readonly label: string;
  readonly he: string;
}

export interface OpinionGeometry {
  readonly topThickness?: number;
  readonly bottomThickness?: number;
  readonly mode?: 'u-shape' | 'three-straight';
  readonly barRadius?: number;
  readonly heightY?: number;
  readonly tachtonosDrop?: number;
  readonly izimDrop?: number;
  readonly eastFold?: boolean;
  readonly branchStyle?: 'curved' | 'straight';
  readonly rotationY?: number;
  readonly poleSpan?: number;
  readonly baseStyle?: 'tripod' | 'stepped-pedestal';
  readonly gratingStyle?: 'karkov-band' | 'mid-grating';
  readonly loafShape?: 'teiva-perutza' | 'sefina-rokedes';
  readonly chatzerWallHeight?: number;
}

export interface OpinionVariant {
  readonly id: string;
  readonly label: string;
  readonly he: string;
  readonly authorities: string;
  readonly deltaLabel: string;
  readonly derivation: string;
  readonly summary: string;
  readonly geometry: OpinionGeometry;
}

export interface OpinionGroup {
  readonly id: OpinionId;
  readonly title: string;
  readonly he: string;
  readonly pasuk: string;
  readonly pasukHe: string;
  readonly highlightComponentId: string;
  readonly variants: readonly OpinionVariant[];
}

export interface ProvenanceItem {
  readonly kind: ProvenanceKind;
  readonly claim: string;
  readonly source: string;
  readonly url: string;
}

export interface CommentaryNote {
  readonly author: string;
  readonly note: string;
}

export interface ComponentDimensionsSummary {
  readonly length: number;
  readonly width: number;
  readonly height: number;
}

export interface MishkanComponent {
  readonly id: string;
  readonly name: string;
  readonly he: string;
  readonly layerId: LayerId;
  readonly dimensions: ComponentDimensionsSummary;
  readonly dimensionNote: string;
  readonly materials: string;
  readonly pesukim: string;
  readonly provenance: readonly ProvenanceItem[];
  readonly commentary: readonly CommentaryNote[];
  readonly sourceUrl: string;
}

export interface MefareshEntry {
  readonly id: string;
  readonly name: string;
  readonly he: string;
  readonly era: string;
  readonly focus: string;
}

export interface SourceEntry {
  readonly id: string;
  readonly label: string;
  readonly url: string;
}

export interface VerificationCheck {
  readonly id: string;
  readonly label: string;
  readonly status: 'pass' | 'fail';
  readonly detail: string;
}

export interface MishkanData {
  readonly projectId: string;
  readonly title: string;
  readonly schemaVersion: number;
  readonly activeStructureId: StructureId;
  readonly structureRegistry: readonly StructureEntry[];
  readonly amahStandards: readonly AmahStandard[];
  readonly dimensions: MishkanDimensions;
  readonly cameraPresets: readonly CameraPreset[];
  readonly layers: readonly LayerSpec[];
  readonly opinions: readonly OpinionGroup[];
  readonly components: readonly MishkanComponent[];
  readonly mefarshimIndex: readonly MefareshEntry[];
  readonly sources: readonly SourceEntry[];
  readonly verificationChecks: readonly VerificationCheck[];
}

export type OpinionSelectionMap = Record<OpinionId, string>;
export type LayerVisibilityMap = Record<LayerId, boolean>;

export interface AABB2D {
  readonly xMin: number;
  readonly xMax: number;
  readonly zMin: number;
  readonly zMax: number;
}
