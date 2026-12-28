export enum ViewId {
  FrontThreeQuarter = 'front-three-quarter',
  SideProfile = 'side-profile',
  TopDown = 'top-down',
  Cutaway = 'cutaway',
}

export enum ViewerMode {
  Single = 'single',
  Compare = 'compare',
}

export interface CalloutPosition {
  x: number;
  y: number;
}

export interface StudioPlate {
  id: ViewId;
  plateNumber: string;
  label: string;
  shortLabel: string;
  title: string;
  description: string;
  imageSrc: string;
  imageAlt: string;
  downloadName: string;
  cameraSpec: string;
  angleNote: string;
  lightingNote: string;
  aspectNote: string;
}

export interface ChassisSubsystem {
  id: string;
  index: string;
  name: string;
  group: string;
  summary: string;
  materialNote: string;
  primaryView: ViewId;
  positions: Partial<Record<ViewId, CalloutPosition>>;
}

export interface SpecRow {
  label: string;
  value: string;
}

export interface SpecGroup {
  title: string;
  rows: SpecRow[];
}
