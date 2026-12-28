import { ChassisSubsystem, SpecGroup, StudioPlate, ViewId } from '../types/studio';

export const STUDIO_PLATES: StudioPlate[] = [
  {
    id: ViewId.FrontThreeQuarter,
    plateNumber: '01',
    label: 'Front three-quarter',
    shortLabel: 'Front 3/4',
    title: 'Front Three-Quarter Elevation',
    description:
      'Low eye-level hero stance highlighting the open-wheel formula track width, matte black and vermilion red shell with white diagonal stripe, recessed nose camera, and leading-edge sensor array.',
    imageSrc: '/src/assets/images/rc_car_front_three_quarter_1798198735547.jpg',
    imageAlt:
      'Front three-quarter studio photograph of a 1:10 scale matte black and vermilion red open-wheel autonomous RC race car on a light-grey sweep',
    downloadName: 'forma-1-10-front-three-quarter.jpg',
    cameraSpec: '85 mm · f/8 · ISO 100',
    angleNote: '22° azimuth · low eye level',
    lightingNote: 'Three-point diffused softbox',
    aspectNote: 'Seamless light-grey sweep',
  },
  {
    id: ViewId.SideProfile,
    plateNumber: '02',
    label: 'Side profile',
    shortLabel: 'Side Profile',
    title: 'Horizontal Side Profile',
    description:
      'Straight-on orthographic elevation emphasizing low center of gravity, double-wishbone ride height, woven carbon-fibre floor edge, anodized steering linkage, and exposed rear motor bay.',
    imageSrc: '/src/assets/images/rc_car_side_profile_1798198736913.jpg',
    imageAlt:
      'Side profile studio photograph of the 1:10 scale open-wheel autonomous RC race car showing wheel stance, nose camera, and carbon floor plate',
    downloadName: 'forma-1-10-side-profile.jpg',
    cameraSpec: '85 mm · f/11 · ISO 100',
    angleNote: '0° orthographic elevation',
    lightingNote: 'Balanced overhead & side fill',
    aspectNote: 'Level horizon sweep',
  },
  {
    id: ViewId.TopDown,
    plateNumber: '03',
    label: 'Top-down',
    shortLabel: 'Top-Down',
    title: 'Overhead Top-Down Plan',
    description:
      'Symmetrical overhead plan view illustrating open-wheel packaging, front and rear wing proportions, diagonal livery flow, wide glossy slick tyres, and twin-sided motor heatsink vents.',
    imageSrc: '/src/assets/images/rc_car_top_down_1798198737435.jpg',
    imageAlt:
      'Top-down overhead studio photograph of the 1:10 scale autonomous RC race car showing symmetrical double-wishbone suspension and livery geometry',
    downloadName: 'forma-1-10-top-down.jpg',
    cameraSpec: '85 mm · f/11 · ISO 100',
    angleNote: '90° zenith overhead rig',
    lightingNote: 'Dual diffused overhead bank',
    aspectNote: 'Centered plan sweep',
  },
  {
    id: ViewId.Cutaway,
    plateNumber: '04',
    label: 'Cutaway',
    shortLabel: 'Cutaway',
    title: 'Body-Off Cutaway Chassis',
    description:
      'Full shell removed to expose the educational robotics layout: carbon-fibre deck plate, single-board computer on brass standoffs, strapped 2S LiPo battery, ESC, rear brushless motor, and steering servo.',
    imageSrc: '/src/assets/images/rc_car_cutaway_exposed_1798198740312.jpg',
    imageAlt:
      'Cutaway studio photograph of the 1:10 scale autonomous RC race car with outer body shell removed to expose electronics, 2S LiPo battery, ESC, brushless motor, and single-board computer',
    downloadName: 'forma-1-10-cutaway-chassis.jpg',
    cameraSpec: '85 mm · f/11 · ISO 100',
    angleNote: '30° elevated front three-quarter',
    lightingNote: 'Soft three-point macro fill',
    aspectNote: 'Clean sweep contact shadow',
  },
];

export const CHASSIS_SUBSYSTEMS: ChassisSubsystem[] = [
  {
    id: 'distance-sensor',
    index: '01',
    name: 'Distance sensor array',
    group: 'Perception',
    summary:
      'Forward-facing multi-element rangefinder bar integrated cleanly into the front bumper edge for obstacle detection and wall-following control loops.',
    materialNote: 'Matte anodized housing · flush optical lenses',
    primaryView: ViewId.Cutaway,
    positions: {
      [ViewId.FrontThreeQuarter]: { x: 24.5, y: 67.5 },
      [ViewId.SideProfile]: { x: 14, y: 62 },
      [ViewId.TopDown]: { x: 16.5, y: 50 },
      [ViewId.Cutaway]: { x: 15, y: 74 },
    },
  },
  {
    id: 'nose-camera',
    index: '02',
    name: 'Nose camera module',
    group: 'Perception',
    summary:
      'Compact monocular vision sensor mounted above the nose cone on an unobstructed forward sightline for lane tracking and visual autonomy experiments.',
    materialNote: 'Bare sensor PCB · minimalist black bracket',
    primaryView: ViewId.FrontThreeQuarter,
    positions: {
      [ViewId.FrontThreeQuarter]: { x: 36, y: 39 },
      [ViewId.SideProfile]: { x: 15.5, y: 49 },
      [ViewId.TopDown]: { x: 28, y: 50 },
      [ViewId.Cutaway]: { x: 17.8, y: 62.5 },
    },
  },
  {
    id: 'suspension',
    index: '03',
    name: 'Double-wishbone suspension',
    group: 'Chassis',
    summary:
      'Independent four-corner open double-wishbone geometry paired with threaded coil-over shocks to tune camber, damping, and ride height.',
    materialNote: 'Composite arms · dark aluminum coil-overs',
    primaryView: ViewId.SideProfile,
    positions: {
      [ViewId.FrontThreeQuarter]: { x: 45, y: 47 },
      [ViewId.SideProfile]: { x: 27, y: 52 },
      [ViewId.TopDown]: { x: 30, y: 34 },
      [ViewId.Cutaway]: { x: 31.2, y: 61.5 },
    },
  },
  {
    id: 'steering-servo',
    index: '04',
    name: 'Steering servo & linkage',
    group: 'Actuation',
    summary:
      'Direct-mount front steering servo with machined aluminum horn and adjustable tie-rod linkage feeding crisp Ackermann turn-in to the front hubs.',
    materialNote: 'Metal-gear servo · steel turnbuckle rods',
    primaryView: ViewId.Cutaway,
    positions: {
      [ViewId.SideProfile]: { x: 32, y: 61 },
      [ViewId.Cutaway]: { x: 42.5, y: 54 },
    },
  },
  {
    id: 'single-board-computer',
    index: '05',
    name: 'Single-board computer',
    group: 'Compute',
    summary:
      'Elevated open-access compute deck mounted on four brass hex standoffs with exposed GPIO pins and passive heatsink for sensor fusion and autonomous policy execution.',
    materialNote: '4× brass hex standoffs · finned aluminum heatsink',
    primaryView: ViewId.Cutaway,
    positions: {
      [ViewId.Cutaway]: { x: 50, y: 42 },
    },
  },
  {
    id: 'lipo-battery',
    index: '06',
    name: '2S LiPo battery & strap',
    group: 'Power',
    summary:
      'Low-slung 2S lithium-polymer pack retained along the left-center deck by a woven hook-and-loop strap with vermilion pull tab for rapid swap-outs.',
    materialNote: '7.4 V nominal soft-pack · quick-release strap',
    primaryView: ViewId.Cutaway,
    positions: {
      [ViewId.Cutaway]: { x: 61, y: 55.5 },
    },
  },
  {
    id: 'esc',
    index: '07',
    name: 'Electronic speed controller',
    group: 'Drivetrain',
    summary:
      'Brushless speed controller positioned between the compute deck and rear motor for short high-current runs and unobstructed convective airflow.',
    materialNote: 'Finned dark aluminum sink · braided silicone leads',
    primaryView: ViewId.Cutaway,
    positions: {
      [ViewId.Cutaway]: { x: 62.5, y: 36.5 },
    },
  },
  {
    id: 'brushless-motor',
    index: '08',
    name: 'Brushless drive motor',
    group: 'Drivetrain',
    summary:
      'Rear-mounted brushless electric motor geared directly to the rear differential assembly for balanced low-inertia acceleration.',
    materialNote: 'Anodized black can · machined spur gear drive',
    primaryView: ViewId.Cutaway,
    positions: {
      [ViewId.FrontThreeQuarter]: { x: 73, y: 42.5 },
      [ViewId.SideProfile]: { x: 72.5, y: 53 },
      [ViewId.TopDown]: { x: 68, y: 39 },
      [ViewId.Cutaway]: { x: 71.5, y: 39.5 },
    },
  },
  {
    id: 'chassis-plate',
    index: '09',
    name: 'Carbon-fibre chassis plate',
    group: 'Chassis',
    summary:
      'Rigid flat woven carbon-fibre composite lower deck uniting front and rear bulkheads with drilled mounting slots for modular student hardware.',
    materialNote: 'Woven matte twill carbon composite · CNC milled edge',
    primaryView: ViewId.TopDown,
    positions: {
      [ViewId.FrontThreeQuarter]: { x: 71.5, y: 63 },
      [ViewId.SideProfile]: { x: 56, y: 72.5 },
      [ViewId.TopDown]: { x: 61, y: 29 },
      [ViewId.Cutaway]: { x: 55, y: 68 },
    },
  },
];

export const SPEC_GROUPS: SpecGroup[] = [
  {
    title: 'Vehicle architecture',
    rows: [
      { label: 'Scale', value: '1:10 open-wheel formula' },
      { label: 'Chassis plate', value: 'Woven matte carbon-fibre composite' },
      { label: 'Suspension', value: 'Double-wishbone, coil-over shocks' },
      { label: 'Wheels & tyres', value: '5-spoke alloy · glossy rubber slicks' },
      { label: 'Body shell finish', value: 'Matte black & vermilion · white stripe' },
      { label: 'Branding', value: 'Unbadged · zero logos or text' },
    ],
  },
  {
    title: 'Robotics & studio setup',
    rows: [
      { label: 'Compute deck', value: 'Single-board computer on standoffs' },
      { label: 'Propulsion', value: 'Brushless motor & finned ESC' },
      { label: 'Power pack', value: '2S LiPo battery with retention strap' },
      { label: 'Perception', value: 'Forward distance array & nose camera' },
      { label: 'Optical setup', value: '85 mm lens · f/8–f/11 sharp focus' },
      { label: 'Lighting & sweep', value: 'Three-point soft · light-grey sweep' },
    ],
  },
];
