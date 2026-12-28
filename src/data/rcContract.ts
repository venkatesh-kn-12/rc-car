export type ContractPartId =
  | 'chassis_plate'
  | 'bumpers'
  | 'suspension_arms'
  | 'coil_over_shocks'
  | 'steering_servo_linkage'
  | 'hubs'
  | 'wheels_slick_tyres'
  | 'drive_shafts'
  | 'differential'
  | 'spur_pinion_gears'
  | 'brushless_motor'
  | 'esc'
  | 'battery_2s_strap'
  | 'sbc_standoffs'
  | 'distance_sensors'
  | 'camera_nose'
  | 'wiring_harness'
  | 'power_switch'
  | 'body_shell'
  | 'screws_standoffs';

export type LayerGroupId =
  | 'chassis'
  | 'drivetrain'
  | 'electronics'
  | 'wiring'
  | 'sensors'
  | 'body';

export type CameraPresetId = 'hero' | 'side' | 'top' | 'rear' | 'cutaway' | 'exploded';

export type ViewRenderMode = 'solid' | 'xray' | 'cutaway' | 'isolate';

export type CarConfigId = 'standard' | 'extended_high_sensor';

export interface CarConfiguration {
  id: CarConfigId;
  label: string;
  shortLabel: string;
  description: string;
  wheelbaseScale: number;
  sensorHeightOffset: number;
  frontTrackScale: number;
  approxWheelbaseMm: number;
  approxSensorHeightMm: number;
  notes: string;
}

export const CAR_CONFIGURATIONS: CarConfiguration[] = [
  {
    id: 'standard',
    label: 'Baseline · Low Nose',
    shortLabel: 'Baseline',
    description: 'Compact wheelbase with bumper-mounted sensor bar and elevated nose camera.',
    wheelbaseScale: 1.0,
    sensorHeightOffset: 0.0,
    frontTrackScale: 1.0,
    approxWheelbaseMm: 260,
    approxSensorHeightMm: 24,
    notes: 'Sharper turn-in for tight classroom tracks; sensor bar protected by front wing.',
  },
  {
    id: 'extended_high_sensor',
    label: 'Long Wheelbase · High Sensor',
    shortLabel: 'Long + High',
    description: 'Longer wheelbase (+12%) and raised distance-sensor mast for longer sightlines.',
    wheelbaseScale: 1.12,
    sensorHeightOffset: 0.34,
    frontTrackScale: 1.05,
    approxWheelbaseMm: 291,
    approxSensorHeightMm: 58,
    notes: 'More straight-line stability; raised sensors clear floor tape reflections and bumps.',
  },
];

export interface PartContractMeta {
  id: ContractPartId;
  index: string;
  displayName: string;
  function: string;
  material: string;
  approxMassGrams: number;
  group: LayerGroupId;
  explodeAxis: [number, number, number];
  explodeDistance: number;
  connections: ContractPartId[];
  specs: string[];
  failureMode: string;
  assemblyStep: number; // 1 = installed first, 20 = installed last
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  recommendedExplode: number;
  hideShellWhenFocused?: boolean;
}

export interface LayerToggleMeta {
  id: LayerGroupId;
  label: string;
}

export const LAYER_GROUPS: LayerToggleMeta[] = [
  { id: 'chassis', label: 'Chassis' },
  { id: 'drivetrain', label: 'Drivetrain' },
  { id: 'electronics', label: 'Electronics' },
  { id: 'wiring', label: 'Wiring' },
  { id: 'sensors', label: 'Sensors' },
  { id: 'body', label: 'Body' },
];

export const CAMERA_PRESETS: Array<{
  id: CameraPresetId;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}> = [
  {
    id: 'hero',
    label: '3/4',
    position: [-4.55, 2.08, 4.18],
    target: [0, 0.08, 0],
  },
  {
    id: 'side',
    label: 'Side',
    position: [0, 0.62, 6.45],
    target: [0, 0.24, 0],
  },
  {
    id: 'top',
    label: 'Top',
    position: [0, 7.6, 0.04],
    target: [0, 0.0, 0],
  },
  {
    id: 'rear',
    label: 'Rear',
    position: [4.35, 1.98, 3.45],
    target: [0.05, 0.12, 0],
  },
  {
    id: 'cutaway',
    label: 'Deck',
    position: [-3.15, 2.35, 2.95],
    target: [0.1, 0.34, 0],
  },
  {
    id: 'exploded',
    label: 'Explode',
    position: [-6.45, 3.85, 6.15],
    target: [0, 0.65, 0],
  },
];

export const RC_PARTS_CONTRACT: PartContractMeta[] = [
  {
    id: 'chassis_plate',
    index: '01',
    displayName: 'Carbon-fibre chassis plate',
    function: 'Primary rigid structural deck connecting front and rear bulkheads, mounting deck hardware at a low center of gravity.',
    material: 'Woven matte twill carbon-fibre composite (approx. 2.5–3.0 mm)',
    approxMassGrams: 118,
    group: 'chassis',
    explodeAxis: [0, -1, 0],
    explodeDistance: 0.0,
    connections: ['bumpers', 'suspension_arms', 'steering_servo_linkage', 'battery_2s_strap', 'esc', 'screws_standoffs'],
    specs: ['Approx. length: 345–365 mm', 'Approx. width: 170–185 mm', 'Flat CNC-slotted educational deck'],
    failureMode: 'Delamination or cracked mounting slots cause misaligned steering toe and loose drivetrain gear mesh.',
    assemblyStep: 1,
    cameraPosition: [-3.4, 2.4, 3.5],
    cameraTarget: [0, 0.16, 0],
    recommendedExplode: 0.65,
    hideShellWhenFocused: true,
  },
  {
    id: 'bumpers',
    index: '02',
    displayName: 'Front wing & rear diffuser bumpers',
    function: 'Absorbs low-speed track bumps, protects the leading distance sensor array, and adds rear diffuser protection.',
    material: 'Matte black impact-resistant composite plastic & vermilion aero flaps',
    approxMassGrams: 54,
    group: 'chassis',
    explodeAxis: [-1, 0.18, 0],
    explodeDistance: 0.92,
    connections: ['chassis_plate', 'distance_sensors', 'screws_standoffs'],
    specs: ['Approx. front span: 180–195 mm', 'Dual-element replaceable endplates', 'Rear vertical diffuser fins'],
    failureMode: 'Broken front pylons leave the distance sensors exposed to direct collision damage.',
    assemblyStep: 2,
    cameraPosition: [-3.5, 1.05, 2.15],
    cameraTarget: [-1.85, 0.22, 0],
    recommendedExplode: 0.45,
  },
  {
    id: 'suspension_arms',
    index: '03',
    displayName: 'Double-wishbone suspension arms',
    function: 'Constrains wheel travel vertically while resisting braking dive and cornering loads at all four corners.',
    material: 'Glass-filled matte nylon / composite A-arms',
    approxMassGrams: 68,
    group: 'chassis',
    explodeAxis: [0, 0.18, 0],
    explodeDistance: 0.28,
    connections: ['chassis_plate', 'coil_over_shocks', 'hubs', 'screws_standoffs'],
    specs: ['4× upper & lower A-arm pairs', 'Approx. travel: 10–14 mm', 'Adjustable hinge pins'],
    failureMode: 'A bent or cracked arm alters wheel camber, causing unpredictable pulling under acceleration or braking.',
    assemblyStep: 3,
    cameraPosition: [-2.75, 1.15, 2.55],
    cameraTarget: [-1.15, 0.3, 0.55],
    recommendedExplode: 0.4,
    hideShellWhenFocused: true,
  },
  {
    id: 'coil_over_shocks',
    index: '04',
    displayName: 'Coil-over shock absorbers',
    function: 'Supports vehicle weight and damps track vibration to keep tyres planted and camera frames steady.',
    material: 'Dark anodised aluminium cylinders, steel shafts, helical springs',
    approxMassGrams: 52,
    group: 'chassis',
    explodeAxis: [0, 1, 0],
    explodeDistance: 0.55,
    connections: ['chassis_plate', 'suspension_arms'],
    specs: ['4× oil-damped units (approx. 55–62 mm eye-to-eye)', 'Threaded preload collars', 'Progressive steel springs'],
    failureMode: 'Leaking damper oil or missing springs makes the car bounce violently and degrades camera lane detection.',
    assemblyStep: 4,
    cameraPosition: [-2.45, 1.32, 2.25],
    cameraTarget: [-1.22, 0.42, 0.55],
    recommendedExplode: 0.35,
    hideShellWhenFocused: true,
  },
  {
    id: 'hubs',
    index: '05',
    displayName: 'Wheel hubs & brake calipers',
    function: 'Links suspension arms, tie-rods, and drive shafts to the rotating wheels; front hubs pivot for steering.',
    material: 'Anodised aluminium knuckles, steel rotors, painted dummy calipers',
    approxMassGrams: 46,
    group: 'chassis',
    explodeAxis: [0, 0, 1],
    explodeDistance: 0.38,
    connections: ['suspension_arms', 'steering_servo_linkage', 'drive_shafts', 'wheels_slick_tyres'],
    specs: ['12 mm generic hex adaptors', 'Sealed ball bearings', 'Front steering kingpins'],
    failureMode: 'Seized bearings add drivetrain drag and overheat the ESC; worn hexes let wheels slip under torque.',
    assemblyStep: 5,
    cameraPosition: [-2.4, 0.95, 2.4],
    cameraTarget: [-1.26, 0.33, 0.85],
    recommendedExplode: 0.5,
  },
  {
    id: 'steering_servo_linkage',
    index: '06',
    displayName: 'Steering servo & linkage',
    function: 'Converts PWM steering commands from the onboard computer into synchronized Ackermann front-wheel angles.',
    material: 'Anodised servo case, aluminium horn, steel tie-rods',
    approxMassGrams: 56,
    group: 'electronics',
    explodeAxis: [-0.35, 0.82, 0.45],
    explodeDistance: 0.65,
    connections: ['chassis_plate', 'hubs', 'wiring_harness', 'sbc_standoffs'],
    specs: ['50 Hz PWM (approx. 1000–2000 μs)', 'Operating voltage: 4.8–6.0 V BEC', 'Approx. ±30° mechanical lock'],
    failureMode: 'Stripped servo gears or disconnected tie-rods prevent turning, causing immediate track departure.',
    assemblyStep: 6,
    cameraPosition: [-2.15, 1.48, 2.3],
    cameraTarget: [-0.72, 0.34, 0.16],
    recommendedExplode: 0.25,
    hideShellWhenFocused: true,
  },
  {
    id: 'differential',
    index: '07',
    displayName: 'Rear differential housing',
    function: 'Allows left and right rear wheels to spin at different speeds in corners while splitting motor torque.',
    material: 'Moulded composite case with hardened steel internal gears',
    approxMassGrams: 48,
    group: 'drivetrain',
    explodeAxis: [0.55, 0.5, 0],
    explodeDistance: 0.62,
    connections: ['chassis_plate', 'spur_pinion_gears', 'drive_shafts'],
    specs: ['Sealed bevel-gear diff', 'Approx. 2.5–3.1:1 internal ratio', 'Grease-lubricated housing'],
    failureMode: 'A locked or stripped diff prevents smooth cornering or leaves the car with zero forward drive.',
    assemblyStep: 7,
    cameraPosition: [2.85, 1.55, 2.4],
    cameraTarget: [1.28, 0.35, 0],
    recommendedExplode: 0.35,
    hideShellWhenFocused: true,
  },
  {
    id: 'drive_shafts',
    index: '08',
    displayName: 'Rear CV drive shafts',
    function: 'Transfers rotational torque from the rear differential out to the left and right wheel hubs while suspension moves.',
    material: 'Hardened chrome steel shafts & cross pins',
    approxMassGrams: 28,
    group: 'drivetrain',
    explodeAxis: [0.35, 0.25, 0.85],
    explodeDistance: 0.55,
    connections: ['differential', 'hubs'],
    specs: ['2× telescopic/universal joints', 'Approx. length: 62–72 mm', 'Accommodates full bump arc'],
    failureMode: 'A popped dogbone pin or snapped shaft delivers power to only one wheel or causes violent wheel hop.',
    assemblyStep: 8,
    cameraPosition: [2.45, 1.28, 2.65],
    cameraTarget: [1.29, 0.34, 0.45],
    recommendedExplode: 0.45,
    hideShellWhenFocused: true,
  },
  {
    id: 'spur_pinion_gears',
    index: '09',
    displayName: 'Spur & pinion gear pair',
    function: 'Reduces high motor RPM into usable wheel torque and lets students adjust top speed vs acceleration.',
    material: 'Hardened acetal/nylon spur gear & brass pinion gear',
    approxMassGrams: 22,
    group: 'drivetrain',
    explodeAxis: [0.65, 0.72, 0.25],
    explodeDistance: 0.72,
    connections: ['brushless_motor', 'differential'],
    specs: ['Generic 12T–18T pinion / 30T–60T spur range', 'Approx. paper-width backlash mesh', 'Exposed inspection window'],
    failureMode: 'Too-tight mesh binds and overheats the motor; too-loose mesh strips teeth immediately under throttle.',
    assemblyStep: 9,
    cameraPosition: [2.25, 1.48, 2.25],
    cameraTarget: [1.22, 0.38, 0.05],
    recommendedExplode: 0.3,
    hideShellWhenFocused: true,
  },
  {
    id: 'brushless_motor',
    index: '10',
    displayName: 'Brushless drive motor',
    function: 'Converts three-phase electrical pulses from the ESC into efficient rotational torque to drive the car.',
    material: 'Dark anodised finned aluminium can, copper stator, steel rotor shaft',
    approxMassGrams: 162,
    group: 'drivetrain',
    explodeAxis: [0.78, 0.52, -0.35],
    explodeDistance: 0.96,
    connections: ['esc', 'spur_pinion_gears', 'wiring_harness'],
    specs: ['Generic 540-class educational range (2200–3500 kV)', '3-phase brushless sensorless/sensored', 'Approx. 3.175 mm shaft'],
    failureMode: 'Overheating or shorted stator windings trip thermal cutoff or prevent rotor startup.',
    assemblyStep: 10,
    cameraPosition: [2.75, 1.6, 2.15],
    cameraTarget: [1.18, 0.38, -0.22],
    recommendedExplode: 0.3,
    hideShellWhenFocused: true,
  },
  {
    id: 'esc',
    index: '11',
    displayName: 'Electronic speed controller (ESC)',
    function: 'Translates low-current PWM commands into switched three-phase power for the motor and regulates 5 V BEC power.',
    material: 'Finned anodised aluminium heatsink, potted PCB, capacitor bank',
    approxMassGrams: 58,
    group: 'electronics',
    explodeAxis: [0.38, 0.85, -0.38],
    explodeDistance: 0.88,
    connections: ['battery_2s_strap', 'brushless_motor', 'power_switch', 'sbc_standoffs', 'wiring_harness'],
    specs: ['Generic 35–60 A continuous range', '2S LiPo compatible input', 'Built-in 5–6 V BEC output'],
    failureMode: 'Reversed battery polarity damages MOSFETs immediately; stalled motors trigger over-current shutoff.',
    assemblyStep: 11,
    cameraPosition: [1.55, 1.78, -2.15],
    cameraTarget: [0.64, 0.44, -0.25],
    recommendedExplode: 0.25,
    hideShellWhenFocused: true,
  },
  {
    id: 'power_switch',
    index: '12',
    displayName: 'Main power rocker switch & LED',
    function: 'Provides a crisp physical isolation switch and status LED so students can kill drive power safely on the stand.',
    material: 'Matte plastic housing, brass contacts, diffused status LED',
    approxMassGrams: 12,
    group: 'electronics',
    explodeAxis: [0.15, 0.65, -0.75],
    explodeDistance: 0.65,
    connections: ['battery_2s_strap', 'esc', 'wiring_harness'],
    specs: ['SPST high-current toggle', 'Status LED indicator', 'Accessible with body shell off'],
    failureMode: 'A cracked toggle or oxidized contact causes intermittent brownouts during acceleration.',
    assemblyStep: 12,
    cameraPosition: [0.25, 1.48, -2.25],
    cameraTarget: [0.58, 0.36, -0.45],
    recommendedExplode: 0.25,
    hideShellWhenFocused: true,
  },
  {
    id: 'battery_2s_strap',
    index: '13',
    displayName: '2S LiPo battery & retention strap',
    function: 'Stores portable energy for propulsion and onboard compute, held low on the deck for balanced handling.',
    material: 'Polymer pouch cells in matte hard/soft sleeve, woven strap with vermilion tab',
    approxMassGrams: 215,
    group: 'electronics',
    explodeAxis: [0.05, 0.56, 0.82],
    explodeDistance: 0.82,
    connections: ['chassis_plate', 'esc', 'power_switch', 'wiring_harness'],
    specs: ['2S configuration (approx. 7.4 V nominal / 8.4 V full)', 'Approx. 2200–4000 mAh generic range', 'Must use low-voltage cutoff & fire-safe bag'],
    failureMode: 'Over-discharge swells cells; physical puncture or short-circuit is a severe fire hazard — verify polarity before plugging in.',
    assemblyStep: 13,
    cameraPosition: [0.15, 1.42, 2.95],
    cameraTarget: [0.16, 0.32, 0.46],
    recommendedExplode: 0.2,
    hideShellWhenFocused: true,
  },
  {
    id: 'screws_standoffs',
    index: '14',
    displayName: 'Fasteners & brass hex standoffs',
    function: 'Secures structural bulkheads, deck plates, and elevates the compute board safely above conductive carbon.',
    material: 'Machined brass hex standoffs & stainless steel M3 socket screws',
    approxMassGrams: 34,
    group: 'chassis',
    explodeAxis: [0, 1, 0],
    explodeDistance: 0.68,
    connections: ['chassis_plate', 'sbc_standoffs', 'bumpers', 'suspension_arms'],
    specs: ['4× hex brass standoffs (approx. 25–30 mm)', 'Generic M3 button/socket hardware', 'Provides electrical isolation clearance'],
    failureMode: 'Missing standoffs let the PCB flex or short against the conductive carbon-fibre plate.',
    assemblyStep: 14,
    cameraPosition: [-1.45, 1.55, 2.1],
    cameraTarget: [0.02, 0.38, 0.0],
    recommendedExplode: 0.45,
    hideShellWhenFocused: true,
  },
  {
    id: 'sbc_standoffs',
    index: '15',
    displayName: 'Single-board computer deck',
    function: 'Runs perception models, reads distance and camera data, and emits synchronized PWM throttle/steering commands.',
    material: 'Multi-layer FR-4 PCB, anodised aluminium finned heatsink, gold GPIO pins',
    approxMassGrams: 64,
    group: 'electronics',
    explodeAxis: [0, 1, 0],
    explodeDistance: 1.08,
    connections: ['screws_standoffs', 'camera_nose', 'distance_sensors', 'esc', 'steering_servo_linkage', 'wiring_harness'],
    specs: ['5 V regulated logic rail', 'Exposed 2×20 GPIO header', 'Passive aluminum SoC heatsink & LED'],
    failureMode: 'Voltage spikes or overheating cause throttling or sudden reboot — always cut drive power while flashing code.',
    assemblyStep: 15,
    cameraPosition: [-1.75, 2.05, 2.25],
    cameraTarget: [0.04, 0.62, 0],
    recommendedExplode: 0.2,
    hideShellWhenFocused: true,
  },
  {
    id: 'distance_sensors',
    index: '16',
    displayName: 'Three-sensor distance array',
    function: 'Measures forward left, center, and right clearances for obstacle avoidance, wall-following, and emergency braking.',
    material: 'Anodised sensor bar with three optical time-of-flight lenses',
    approxMassGrams: 24,
    group: 'sensors',
    explodeAxis: [-0.88, 0.48, 0],
    explodeDistance: 1.24,
    connections: ['bumpers', 'sbc_standoffs', 'wiring_harness'],
    specs: ['3× angled forward elements', 'Generic I²C interface (3.3 V)', 'Approx. 50–1500 mm classroom range'],
    failureMode: 'Smudged lenses or stray IR glare produce false obstacle stops or missed track walls.',
    assemblyStep: 16,
    cameraPosition: [-3.65, 1.08, 1.85],
    cameraTarget: [-1.92, 0.26, 0],
    recommendedExplode: 0.35,
  },
  {
    id: 'camera_nose',
    index: '17',
    displayName: 'Forward nose camera module',
    function: 'Streams forward track imagery to the computer so student vision models can steer along lane markings.',
    material: 'Matte anodized bracket, bare CMOS housing, glass optic',
    approxMassGrams: 18,
    group: 'sensors',
    explodeAxis: [-0.55, 0.84, 0],
    explodeDistance: 1.18,
    connections: ['sbc_standoffs', 'wiring_harness'],
    specs: ['Wide-angle monocular lens', 'Approx. 30–60 fps stream', 'Unobstructed elevated nose mount'],
    failureMode: 'Loose CSI ribbon cable drops video frames, causing autonomous steering to freeze on the last output.',
    assemblyStep: 17,
    cameraPosition: [-2.85, 1.38, 1.85],
    cameraTarget: [-1.25, 0.56, 0],
    recommendedExplode: 0.3,
  },
  {
    id: 'wiring_harness',
    index: '18',
    displayName: 'Power, phase & signal harness',
    function: 'Carries high-current DC from battery to ESC, 3-phase power to motor, and low-voltage I²C/CSI/PWM signals.',
    material: 'Silicone-insulated braided copper leads & twisted ribbon cable',
    approxMassGrams: 42,
    group: 'wiring',
    explodeAxis: [0, 0.96, -0.22],
    explodeDistance: 0.82,
    connections: ['battery_2s_strap', 'power_switch', 'esc', 'brushless_motor', 'sbc_standoffs', 'steering_servo_linkage', 'distance_sensors', 'camera_nose'],
    specs: ['Silicone high-flex insulation', 'Separated signal & high-current routing', 'Color-coded polarity leads'],
    failureMode: 'Chafed insulation against spinning gears or carbon edges causes intermittent resets or direct short circuits.',
    assemblyStep: 18,
    cameraPosition: [-1.15, 1.95, 2.5],
    cameraTarget: [0.1, 0.52, -0.05],
    recommendedExplode: 0.35,
    hideShellWhenFocused: true,
  },
  {
    id: 'wheels_slick_tyres',
    index: '19',
    displayName: '5-spoke alloy wheels & slick tyres',
    function: 'Translates torque and steering geometry into grip on smooth indoor floors using wide glossy slick contact patches.',
    material: 'Gunmetal 5-spoke alloy rims & glossy soft-compound rubber slicks',
    approxMassGrams: 184,
    group: 'drivetrain',
    explodeAxis: [0, 0, 1],
    explodeDistance: 0.72,
    connections: ['hubs', 'drive_shafts'],
    specs: ['Approx. front Ø 62–66 mm / rear Ø 66–70 mm', '5-spoke concave machined profile', 'Hex locknut retention'],
    failureMode: 'Dusty tyres or loose locknuts reduce grip dramatically and cause wheel wobble at speed.',
    assemblyStep: 19,
    cameraPosition: [-2.85, 0.98, 3.35],
    cameraTarget: [-1.18, 0.34, 0.88],
    recommendedExplode: 0.65,
  },
  {
    id: 'body_shell',
    index: '20',
    displayName: 'Matte black & vermilion body shell',
    function: 'Shields internal electronics and battery from debris and rollover scrapes while presenting an aerodynamic open-wheel silhouette.',
    material: 'Clearcoat-accented matte polycarbonate shell (no logos or text)',
    approxMassGrams: 92,
    group: 'body',
    explodeAxis: [0, 1, 0],
    explodeDistance: 1.62,
    connections: ['chassis_plate', 'screws_standoffs'],
    specs: ['Matte black & vermilion red livery', 'White diagonal side stripe', 'Quick-lift removable enclosure'],
    failureMode: 'Unclipped body shell can lift during runs and obstruct the nose camera sightline.',
    assemblyStep: 20,
    cameraPosition: [-4.55, 2.08, 4.18],
    cameraTarget: [0, 0.32, 0],
    recommendedExplode: 0.38,
  },
];

export const PARTS_BY_ID = new Map<ContractPartId, PartContractMeta>(
  RC_PARTS_CONTRACT.map((p) => [p.id, p]),
);

export const TOTAL_APPROX_MASS_GRAMS = RC_PARTS_CONTRACT.reduce(
  (sum, part) => sum + part.approxMassGrams,
  0,
);

export interface TourStop {
  id: string;
  caption: string;
  focusParts: ContractPartId[];
  cameraPosition: [number, number, number];
  cameraTarget: [number, number, number];
  explode: number;
  shellVisible: boolean;
  dataFlowActive?: boolean;
  throttle?: number;
  steer?: number;
}

export interface GuidedTour {
  id: string;
  title: string;
  subtitle: string;
  stops: TourStop[];
}

export const GUIDED_TOURS: GuidedTour[] = [
  {
    id: 'how-it-works',
    title: 'How an RC car works',
    subtitle: 'From rigid carbon backbone to steering, power, and tyres.',
    stops: [
      {
        id: 'chassis',
        caption: 'Everything bolts to a flat carbon-fibre chassis plate so weight stays low and corners stay predictable.',
        focusParts: ['chassis_plate', 'bumpers'],
        cameraPosition: [-4.2, 2.25, 3.85],
        cameraTarget: [0, 0.14, 0],
        explode: 0.32,
        shellVisible: false,
      },
      {
        id: 'suspension',
        caption: 'Independent double-wishbone arms and coil-over shocks absorb floor bumps so the tyres stay planted.',
        focusParts: ['suspension_arms', 'coil_over_shocks', 'hubs'],
        cameraPosition: [-2.85, 1.15, 2.8],
        cameraTarget: [-1.18, 0.34, 0.65],
        explode: 0.25,
        shellVisible: false,
      },
      {
        id: 'steering',
        caption: 'A single steering servo pushes metal tie-rods using Ackermann geometry so the inside front wheel turns slightly sharper.',
        focusParts: ['steering_servo_linkage'],
        cameraPosition: [-2.25, 1.52, 2.4],
        cameraTarget: [-0.82, 0.34, 0.18],
        explode: 0.15,
        shellVisible: false,
        steer: 24,
      },
      {
        id: 'drivetrain',
        caption: 'The rear brushless motor drives a pinion and spur gear into the differential and steel shafts to spin the wide slick tyres.',
        focusParts: ['brushless_motor', 'spur_pinion_gears', 'differential', 'drive_shafts', 'wheels_slick_tyres'],
        cameraPosition: [3.2, 1.65, 2.85],
        cameraTarget: [1.18, 0.36, 0.05],
        explode: 0.22,
        shellVisible: false,
        throttle: 55,
      },
    ],
  },
  {
    id: 'ai-control',
    title: 'What the AI controls',
    subtitle: 'See the live loop from sensors through model output to wheels.',
    stops: [
      {
        id: 'perceive',
        caption: 'The nose camera captures forward track images while three distance sensors measure left, center, and right wall gaps.',
        focusParts: ['camera_nose', 'distance_sensors'],
        cameraPosition: [-3.55, 1.35, 2.2],
        cameraTarget: [-1.55, 0.38, 0],
        explode: 0.1,
        shellVisible: false,
        dataFlowActive: true,
        throttle: 45,
        steer: 12,
      },
      {
        id: 'compute',
        caption: 'The single-board computer fuses camera frames and range data, running a trained model to output target throttle and steering.',
        focusParts: ['sbc_standoffs', 'wiring_harness'],
        cameraPosition: [-1.75, 2.05, 2.35],
        cameraTarget: [0.04, 0.56, 0],
        explode: 0.08,
        shellVisible: false,
        dataFlowActive: true,
        throttle: 50,
        steer: -14,
      },
      {
        id: 'actuate',
        caption: 'PWM commands go straight to the ESC for motor speed and to the front servo for wheel angle—nothing else is automated.',
        focusParts: ['esc', 'steering_servo_linkage', 'brushless_motor'],
        cameraPosition: [2.1, 2.15, 3.3],
        cameraTarget: [0.35, 0.4, 0],
        explode: 0.0,
        shellVisible: false,
        dataFlowActive: true,
        throttle: 70,
        steer: 20,
      },
    ],
  },
  {
    id: 'sensor-placement',
    title: 'Where each sensor goes',
    subtitle: 'Why sightlines, height, and crash protection matter.',
    stops: [
      {
        id: 'range-bar',
        caption: 'The three-sensor distance bar sits low behind the front wing plane so bumps hit the wing first, not the optical lenses.',
        focusParts: ['distance_sensors', 'bumpers'],
        cameraPosition: [-3.45, 0.96, 1.85],
        cameraTarget: [-1.92, 0.24, 0],
        explode: 0.2,
        shellVisible: true,
      },
      {
        id: 'nose-cam',
        caption: 'The nose camera sits proud of the sloped cowling to keep a clean forward view over the front suspension and track markings.',
        focusParts: ['camera_nose'],
        cameraPosition: [-2.65, 1.32, 1.95],
        cameraTarget: [-1.28, 0.55, 0],
        explode: 0.0,
        shellVisible: true,
      },
    ],
  },
  {
    id: 'power-flow',
    title: 'How power flows',
    subtitle: 'Follow energy from the 2S LiPo pack to torque and logic.',
    stops: [
      {
        id: 'source',
        caption: 'Power begins at the 2S LiPo pack (approx. 7.4 V nominal) strapped low on the right side for balanced mass.',
        focusParts: ['battery_2s_strap', 'power_switch'],
        cameraPosition: [0.35, 1.65, 3.05],
        cameraTarget: [0.22, 0.34, 0.3],
        explode: 0.12,
        shellVisible: false,
        dataFlowActive: true,
      },
      {
        id: 'esc-motor',
        caption: 'Through the main switch, thick leads feed the ESC which chops DC into three-phase power for the rear brushless motor.',
        focusParts: ['esc', 'wiring_harness', 'brushless_motor'],
        cameraPosition: [2.25, 1.85, -2.35],
        cameraTarget: [0.85, 0.42, -0.2],
        explode: 0.12,
        shellVisible: false,
        dataFlowActive: true,
        throttle: 65,
      },
      {
        id: 'bec-logic',
        caption: 'A regulated 5 V rail branches off to power the single-board computer, sensors, and steering servo safely.',
        focusParts: ['sbc_standoffs', 'distance_sensors', 'camera_nose', 'steering_servo_linkage'],
        cameraPosition: [-2.25, 2.2, 2.65],
        cameraTarget: [-0.25, 0.48, 0],
        explode: 0.18,
        shellVisible: false,
        dataFlowActive: true,
      },
    ],
  },
  {
    id: 'build-order',
    title: 'Build order',
    subtitle: 'Mechanical frame first, then drivetrain, wiring, sensors, and shell.',
    stops: [
      {
        id: 'step-frame',
        caption: '1. Start bare: inspect the carbon chassis plate, fit front/rear bumpers, suspension arms, shocks, and wheel hubs.',
        focusParts: ['chassis_plate', 'bumpers', 'suspension_arms', 'coil_over_shocks', 'hubs'],
        cameraPosition: [-4.4, 2.3, 4.1],
        cameraTarget: [0, 0.25, 0],
        explode: 0.55,
        shellVisible: false,
      },
      {
        id: 'step-drive',
        caption: '2. Install differential, drive shafts, brushless motor, and set pinion-to-spur gear mesh cleanly with slight backlash.',
        focusParts: ['differential', 'drive_shafts', 'brushless_motor', 'spur_pinion_gears'],
        cameraPosition: [3.2, 1.75, 2.8],
        cameraTarget: [1.18, 0.36, 0],
        explode: 0.45,
        shellVisible: false,
      },
      {
        id: 'step-elec',
        caption: '3. Mount steering servo, brass standoffs, SBC, 2S battery strap, ESC, power switch, sensors, and route all wiring neatly.',
        focusParts: ['steering_servo_linkage', 'screws_standoffs', 'sbc_standoffs', 'battery_2s_strap', 'esc', 'power_switch', 'wiring_harness', 'distance_sensors', 'camera_nose'],
        cameraPosition: [-2.9, 2.55, 3.65],
        cameraTarget: [0, 0.45, 0],
        explode: 0.72,
        shellVisible: false,
      },
      {
        id: 'step-finish',
        caption: '4. Bench-test on a stand with wheels clear, then fit slick wheels and lower the matte black & vermilion shell.',
        focusParts: ['wheels_slick_tyres', 'body_shell'],
        cameraPosition: [-5.1, 2.55, 4.65],
        cameraTarget: [0, 0.4, 0],
        explode: 0.3,
        shellVisible: true,
      },
    ],
  },
];

export interface BuildGuideChapter {
  number: string;
  id: string;
  title: string;
  summary: string;
  checklist: string[];
  caution?: string;
  cameraPreset: CameraPresetId;
  explode: number;
  shellVisible: boolean;
  focusPart?: ContractPartId;
}

export const BUILD_GUIDE_CHAPTERS: BuildGuideChapter[] = [
  {
    number: '01',
    id: 'safety',
    title: 'Safety',
    summary: 'Prepare the workspace, wear eye protection, and respect LiPo battery and spinning-drivetrain hazards before touching tools.',
    checklist: [
      'Always unplug the 2S LiPo battery before soldering, adjusting gear mesh, or flashing onboard software.',
      'Store and charge LiPo packs in a fire-resistant bag using a proper balance charger; never leave charging unattended.',
      'Test throttle commands only on a raised stand with all four slick wheels clear of the table and hands away from gears.',
      'Wear safety glasses when cutting zip-ties or tightening spring collars.',
    ],
    caution: 'Safety limits in this educational simulator are generic guidelines—never verified against your specific hardware.',
    cameraPreset: 'hero',
    explode: 0,
    shellVisible: true,
  },
  {
    number: '02',
    id: 'parts',
    title: 'Parts inventory',
    summary: 'Verify all 20 named sub-assemblies before assembly begins. Generic mass estimate: ~1.2 kg assembled (approximate).',
    checklist: [
      'Structural: carbon chassis plate, front/rear bumpers, M3 screws & 4× brass hex standoffs.',
      'Suspension & wheels: double-wishbone arms, 4× coil-over shocks, hubs/knuckles, 4× slick tyres on 5-spoke rims.',
      'Drivetrain: rear differential, 2× CV drive shafts, spur/pinion gears, brushless motor.',
      'Electronics & sensors: ESC, main power switch, 2S LiPo & strap, SBC deck, steering servo, 3 distance sensors, nose camera, harness, body shell.',
    ],
    cameraPreset: 'exploded',
    explode: 1,
    shellVisible: true,
  },
  {
    number: '03',
    id: 'tools',
    title: 'Tools',
    summary: 'Basic classroom bench tools cover the full mechanical build and initial electrical check.',
    checklist: [
      'Metric hex drivers (1.5 mm, 2.0 mm, 2.5 mm) and small box wrench for wheel hex locknuts.',
      'Digital multimeter for checking polarity and battery pack voltage before power-on.',
      'Flush cutters, zip-ties, heat-shrink tubing, and hook-and-loop cable wraps.',
      'Small calibration stand (or sturdy block) to lift the tyres off the workbench.',
    ],
    cameraPreset: 'top',
    explode: 0.45,
    shellVisible: false,
  },
  {
    number: '04',
    id: 'chassis',
    title: 'Chassis & bumpers',
    summary: 'Assemble the flat woven carbon-fibre deck and attach the front wing and rear diffuser bumpers.',
    checklist: [
      'Inspect carbon edges for loose splinters and lightly wipe mounting holes clean.',
      'Seat front and rear anodised bulkheads squarely and tighten M3 screws evenly in a cross pattern.',
      'Bolt front wing bumper pylons and rear diffuser fins snugly without over-torquing composite slots.',
    ],
    cameraPreset: 'cutaway',
    explode: 0.35,
    shellVisible: false,
    focusPart: 'chassis_plate',
  },
  {
    number: '05',
    id: 'suspension-steering',
    title: 'Suspension & steering',
    summary: 'Fit double-wishbone A-arms, oil-damped coil-over shocks, steering knuckles, servo horn, and tie-rods.',
    checklist: [
      'Confirm every A-arm pivots freely under its own weight with zero binding on hinge pins.',
      'Install coil-over shocks diagonally from shock towers to lower arms with matching preload.',
      'Center the steering servo electronically before attaching the horn so left/right lock is symmetrical.',
      'Verify front wheels toe smoothly with slight Ackermann divergence on turn-in.',
    ],
    cameraPreset: 'side',
    explode: 0.25,
    shellVisible: false,
    focusPart: 'suspension_arms',
  },
  {
    number: '06',
    id: 'drivetrain',
    title: 'Drivetrain & gear mesh',
    summary: 'Mount the rear differential, CV drive shafts, brushless motor, and set proper pinion-to-spur gear mesh.',
    checklist: [
      'Slide CV drive shafts cleanly between differential cups and rear wheel hubs.',
      'Slip a strip of notebook paper between pinion and spur teeth while tightening motor screws, then pull it out to confirm slight backlash.',
      'Spin a rear wheel gently by hand: drivetrain should glide smoothly without grinding clicks.',
    ],
    cameraPreset: 'rear',
    explode: 0.35,
    shellVisible: false,
    focusPart: 'spur_pinion_gears',
  },
  {
    number: '07',
    id: 'electronics-wiring',
    title: 'Electronics & wiring',
    summary: 'Install brass standoffs, SBC deck, ESC, power switch, 2S battery strap, and route high-current cables away from moving parts.',
    checklist: [
      'Confirm four brass hex standoffs firmly isolate the SBC underside from the carbon deck.',
      'Verify battery red (+) and black (−) leads match ESC polarity with a multimeter before connecting.',
      'Keep thick motor phase wires clear of the spur gear and secure signal wires with zip-ties away from heat sinks.',
    ],
    caution: 'Double-check every voltage rail before powering the board—incorrect BEC or battery polarity can destroy electronics instantly.',
    cameraPreset: 'cutaway',
    explode: 0.22,
    shellVisible: false,
    focusPart: 'wiring_harness',
  },
  {
    number: '08',
    id: 'sensors',
    title: 'Sensors & camera',
    summary: 'Mount the three forward distance sensors inside the bumper zone and seat the nose camera with an unobstructed view.',
    checklist: [
      'Clean optical lenses with a soft dry cloth and verify nothing obstructs left/center/right beams.',
      'Route the camera ribbon cable gently without sharp creases back to the SBC connector.',
      'Double-check sensor I²C wiring and pin assignments against your hardware documentation.',
    ],
    cameraPreset: 'hero',
    explode: 0.25,
    shellVisible: false,
    focusPart: 'distance_sensors',
  },
  {
    number: '09',
    id: 'first-power-on',
    title: 'First power-on on a stand',
    summary: 'Run initial electrical checks with all wheels elevated off the desk before installing the body shell.',
    checklist: [
      'Place car firmly on a stand so all four tyres spin freely in air.',
      'Flip the main switch ON, verify status LED lights steadily, and check battery voltage stays healthy (~7.4–8.4 V for 2S).',
      'Send gentle steering sweeps first, then a brief low-throttle pulse to verify forward wheel direction.',
    ],
    cameraPreset: 'cutaway',
    explode: 0,
    shellVisible: false,
    focusPart: 'power_switch',
  },
  {
    number: '10',
    id: 'upload-model',
    title: 'Upload & verify model',
    summary: 'Deploy your trained steering/throttle inference code onto the onboard computer and link it to hardware outputs.',
    checklist: [
      'Verify camera frames and distance sensor arrays stream cleanly before enabling motor output.',
      'Clamp maximum software throttle low (e.g. 20–30%) during your first autonomous trials.',
      'Confirm emergency stop immediately commands neutral PWM (1500 μs ESC) when triggered.',
    ],
    cameraPreset: 'cutaway',
    explode: 0.15,
    shellVisible: false,
    focusPart: 'sbc_standoffs',
  },
  {
    number: '11',
    id: 'test-track',
    title: 'Test track runs',
    summary: 'Place the finished car with body shell secured onto a clear indoor floor track marked with high-contrast boundaries.',
    checklist: [
      'Wipe slick rubber tyres lightly to clear dust before each run.',
      'Walk alongside the car at low speed during initial laps to observe braking distance and turn-in.',
      'Record camera logs alongside distance sensor readings so you can retrain weak corners.',
    ],
    cameraPreset: 'hero',
    explode: 0,
    shellVisible: true,
  },
  {
    number: '12',
    id: 'tuning',
    title: 'Tuning & balance',
    summary: 'Make one mechanical or software change per test lap so you can observe its true effect clearly.',
    checklist: [
      'Understeer in slow corners: soften front shock preload slightly or check steering dual-rate.',
      'Rear wheelspin on exit: smooth throttle ramp rate or tighten rear wing angle slightly.',
      'Jittery vision steering: verify shock damping keeps chassis pitch flat and add light low-pass filtering.',
    ],
    cameraPreset: 'side',
    explode: 0,
    shellVisible: true,
  },
  {
    number: '13',
    id: 'troubleshooting',
    title: 'Troubleshooting',
    summary: 'Quick checks for common classroom RC issues before assuming a component has failed.',
    checklist: [
      'Car powers off under throttle: battery voltage sagging or loose switch/battery connector.',
      'Motor stutters or runs backwards: swap any two brushless phase wires or recalibrate ESC endpoints.',
      'Steering pulls to one side: re-center servo trim and inspect tie-rod lengths and suspension arms.',
      'No distance reading: check I²C bus power/pull-ups and wipe lens faces free of dust.',
    ],
    cameraPreset: 'rear',
    explode: 0.18,
    shellVisible: false,
    focusPart: 'esc',
  },
];

// Keep compatibility alias for legacy references if any
export type TeardownPartId = ContractPartId;
export const TEARDOWN_PARTS = RC_PARTS_CONTRACT;
export const TOUR_ORDER: ContractPartId[] = RC_PARTS_CONTRACT
  .slice()
  .sort((a, b) => a.assemblyStep - b.assemblyStep)
  .map((p) => p.id);
