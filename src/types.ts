export type HazardType = 'pothole' | 'rough_patch' | 'debris' | 'water_logging' | 'barricade';
export type HazardSeverity = 'low' | 'medium' | 'high';

export interface RoadHazard {
  id: string;
  type: HazardType;
  x: number; // meters from road start
  y: number; // lateral position from center (meters, -left, +right)
  width: number;
  length: number;
  severity: HazardSeverity;
  confidence: number;
  locationLabel: string;
  sizeText: string;
}

export type RoadUserClass =
  | 'bike'
  | 'auto'
  | 'pedestrian'
  | 'car'
  | 'truck'
  | 'animal'
  | 'cyclist';

export type UncertaintyLevel = 'low' | 'medium' | 'high';

export interface TrajectoryPoint {
  x: number;
  y: number;
  t: number; // seconds into the future
}

export interface PredictedTrajectory {
  id: string;
  name: string;
  probability: number; // 0.0 - 1.0
  points: TrajectoryPoint[];
  description: string;
  swerveDirection: 'left' | 'right' | 'straight';
}

export interface RoadUser {
  id: string;
  class: RoadUserClass;
  x: number;
  y: number;
  vx: number; // m/s
  vy: number; // m/s
  speedKmh: number;
  headingDeg: number;
  history: { x: number; y: number }[];
  uncertainty: UncertaintyLevel;
  dynamicSafetyMargin: number; // meters
  predictedTrajectories: PredictedTrajectory[];
  activeTrajectoryId?: string;
  isEvasiveAction?: boolean;
  nearHazardId?: string;
  targetY?: number; // smooth lateral steering goal (prevents teleportation)
}

export interface RoadModel {
  lengthMeters: number;
  widthMeters: number;
  drivableAreaPolygon: { x: number; y: number }[];
  leftBoundary: { x: number; y: number }[];
  rightBoundary: { x: number; y: number }[];
  laneDividers: { x: number; y: number }[][];
  shoulderWidth: number;
}

export interface CostBreakdown {
  interactionRisk: number; // 0 - 1
  roadHazardRisk: number; // 0 - 1
  behaviorUncertainty: number; // 0 - 1
  safetyMarginCost: number; // 0 - 1
  distanceCost: number; // normalized 0 - 1
  smoothnessCost: number; // 0 - 1 (jerk / curvature)
  totalCost: number; // weighted sum (0 - 1+)
}

export interface CostWeights {
  wInteraction: number;
  wHazard: number;
  wUncertainty: number;
  wSafetyMargin: number;
  wDistance: number;
  wSmoothness: number;
}

export interface CandidateTrajectory {
  id: string;
  name: string;
  label: string;
  targetY: number;
  waypoints: { x: number; y: number }[];
  lengthMeters: number;
  curvatureMetric: number;
  costBreakdown: CostBreakdown;
  isFeasible: boolean;
  feasibilityReason?: string;
  color: string;
  explanation: string;
}

export type ManeuverState = 'CRUISING' | 'ADAPTING' | 'BRAKING' | 'EMERGENCY_STOP' | 'COMPLETED';

export interface AutonomousVehicle {
  x: number;
  y: number;
  headingDeg: number;
  speedKmh: number;
  targetSpeedKmh: number;
  cruiseSpeedKmh: number;
  length: number;
  width: number;
  currentTrajectoryId: string;
  currentWaypointIndex: number;
  safetyZoneRadius: number;
  steeringAngleDeg: number;
  lateralAccelerationG: number;
  lateralJerk: number;
  frenetS: number;
  frenetD: number;
  ttcSec: number;
  maneuverState: ManeuverState;
}

export type CameraMode = 'CHASE' | 'COCKPIT' | 'TOP_DOWN' | 'ORBIT';

export interface ReplanningEvent {
  timestamp: number;
  triggered: boolean;
  reason: string;
  oldTrajectoryId: string;
  newTrajectoryId: string;
  latencyMs: number;
  riskDelta: number;
  active: boolean;
}

export type ScenarioId =
  | 'hero_pothole_bike'
  | 'hero_truck_blockage'
  | 'cattle_crossing'
  | 'urban_intersection'
  | 'highway_merge'
  | 'dense_market'
  | 'village_road';

export interface ScenarioDefinition {
  id: ScenarioId;
  name: string;
  shortLabel: string;
  title: string;
  description: string;
  road: RoadModel;
  hazards: RoadHazard[];
  initialRoadUsers: RoadUser[];
  initialVehiclePose: { x: number; y: number; speedKmh: number };
  triggerTimeSec?: number;
  triggerAction?: (
    users: RoadUser[],
    hazards: RoadHazard[],
    vehicle: AutonomousVehicle,
  ) => { users: RoadUser[]; hazards: RoadHazard[]; triggeredReason: string };
  difficulty: 'Core' | 'Moderate' | 'Complex';
  keyChallenges: string[];
}

export interface EvaluationMetrics {
  scenarioCompletionRatePct: number;
  conflictEventsAvoided: number;
  collisionEvents: number;
  hazardHits: number;
  replanCount: number;
  avgReplanLatencyMs: number;
  avgPredictedRisk: number;
  minTtcSec: number;
  maxLateralG: number;
  totalDistanceTraveled: number;
  baselineComparison: {
    directPathDistance: number;
    directPathRisk: number;
    selectedPathDistance: number;
    selectedPathRisk: number;
    riskReductionPct: number;
    distanceDeltaMeters: number;
  };
}

export type PerturbationType =
  | 'pothole'
  | 'barricade'
  | 'swerve'
  | 'cow'
  | 'auto'
  | 'car'
  | 'truck'
  | 'pedestrian';
