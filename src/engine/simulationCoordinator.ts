import {
  AutonomousVehicle,
  CandidateTrajectory,
  CostWeights,
  EvaluationMetrics,
  PerturbationType,
  ReplanningEvent,
  RoadHazard,
  RoadModel,
  RoadUser,
  ScenarioDefinition,
  ScenarioId,
} from '../types';
import { ObjectTracker } from './tracking';
import { generateCandidateTrajectories } from './trajectoryGeneration';
import {
  DEFAULT_COST_WEIGHTS,
  getRoadUserDimensions,
  selectLowerRiskTrajectory,
} from './riskEngine';
import { SCENARIOS } from './scenarios';
import { playReplanChime } from '../utils/audioChimes';

export interface SimulationState {
  timeSec: number;
  scenario: ScenarioDefinition;
  road: RoadModel;
  hazards: RoadHazard[];
  roadUsers: RoadUser[];
  vehicle: AutonomousVehicle;
  candidateTrajectories: CandidateTrajectory[];
  selectedTrajectory: CandidateTrajectory;
  replanningEvent: ReplanningEvent;
  metrics: EvaluationMetrics;
  isRunning: boolean;
  isCompleted: boolean;
  isTriggered: boolean;
  explainabilityText: string;
  tradeOffText: string;
}

export class SimulationCoordinator {
  private state: SimulationState;
  private tracker: ObjectTracker;
  private weights: CostWeights;
  private replanCount = 0;
  private totalReplanLatency = 0;
  private replanCooldown = 0;
  private replanBannerTimer = 0;
  private minTtcSec = 9.9;
  private maxLateralG = 0;
  private distanceTraveled = 0;
  private collidedIds = new Set<string>();
  private hitHazardIds = new Set<string>();
  private avoidedIds = new Set<string>();
  private entityCounter = 0;
  private autoReplan = true;

  constructor(scenarioId: ScenarioId = 'hero_pothole_bike') {
    this.tracker = new ObjectTracker();
    this.weights = { ...DEFAULT_COST_WEIGHTS };
    this.state = this.initializeScenario(scenarioId);
  }

  public initializeScenario(scenarioId: ScenarioId): SimulationState {
    const scenario = SCENARIOS[scenarioId] || SCENARIOS.hero_pothole_bike;
    this.replanCount = 0;
    this.totalReplanLatency = 0;
    this.replanCooldown = 0;
    this.replanBannerTimer = 0;
    this.minTtcSec = 9.9;
    this.maxLateralG = 0;
    this.distanceTraveled = 0;
    this.collidedIds.clear();
    this.hitHazardIds.clear();
    this.avoidedIds.clear();

    const clonedUsers: RoadUser[] = scenario.initialRoadUsers.map((u) => ({
      ...u,
      history: u.history.map((h) => ({ ...h })),
      predictedTrajectories: [],
    }));
    const clonedHazards: RoadHazard[] = scenario.hazards.map((h) => ({ ...h }));

    const vehicle: AutonomousVehicle = {
      x: scenario.initialVehiclePose.x,
      y: scenario.initialVehiclePose.y,
      headingDeg: 0,
      speedKmh: scenario.initialVehiclePose.speedKmh,
      targetSpeedKmh: scenario.initialVehiclePose.speedKmh,
      cruiseSpeedKmh: scenario.initialVehiclePose.speedKmh,
      length: 4.2,
      width: 1.8,
      currentTrajectoryId: 'LANE_CENTER',
      currentWaypointIndex: 0,
      safetyZoneRadius: 2.4,
      steeringAngleDeg: 0,
      lateralAccelerationG: 0,
      lateralJerk: 0,
      frenetS: scenario.initialVehiclePose.x,
      frenetD: scenario.initialVehiclePose.y,
      ttcSec: 9.9,
      maneuverState: 'CRUISING',
    };

    this.tracker.reset(clonedUsers);
    const trackedUsers = this.tracker.update(clonedUsers, clonedHazards, scenario.road, vehicle.speedKmh);

    const t0 = performance.now();
    const candidates = generateCandidateTrajectories(
      vehicle,
      scenario.road,
      clonedHazards,
      trackedUsers,
      this.weights,
    );
    const selection = selectLowerRiskTrajectory(candidates);
    const initLatency = Math.max(0.2, Math.round((performance.now() - t0) * 10) / 10);

    vehicle.currentTrajectoryId = selection.selectedTrajectory.id;

    const baseline = this.computeBaseline(candidates, selection.selectedTrajectory);

    return {
      timeSec: 0,
      scenario,
      road: scenario.road,
      hazards: clonedHazards,
      roadUsers: trackedUsers,
      vehicle,
      candidateTrajectories: candidates,
      selectedTrajectory: selection.selectedTrajectory,
      replanningEvent: {
        timestamp: Date.now(),
        triggered: false,
        reason: 'Initial safe trajectory computed.',
        oldTrajectoryId: '',
        newTrajectoryId: selection.selectedTrajectory.id,
        latencyMs: initLatency,
        riskDelta: 0,
        active: false,
      },
      metrics: {
        scenarioCompletionRatePct: 0,
        conflictEventsAvoided: 0,
        collisionEvents: 0,
        hazardHits: 0,
        replanCount: 0,
        avgReplanLatencyMs: initLatency,
        avgPredictedRisk: Math.round(selection.selectedTrajectory.costBreakdown.totalCost * 100) / 100,
        minTtcSec: 9.9,
        maxLateralG: 0,
        totalDistanceTraveled: 0,
        baselineComparison: baseline,
      },
      isRunning: false,
      isCompleted: false,
      isTriggered: false,
      explainabilityText: selection.explanation,
      tradeOffText: selection.tradeOffSummary,
    };
  }

  private computeBaseline(candidates: CandidateTrajectory[], selected: CandidateTrajectory) {
    const direct =
      candidates.find((c) => c.id === 'LANE_CENTER') ||
      [...candidates].sort((a, b) => a.lengthMeters - b.lengthMeters)[0];

    const directRisk = direct ? direct.costBreakdown.totalCost : selected.costBreakdown.totalCost;
    const selectedRisk = selected.costBreakdown.totalCost;
    const riskReductionPct =
      !direct?.isFeasible && selected.id !== direct?.id
        ? 100
        : directRisk > 0.001
        ? Math.max(0, Math.round(((directRisk - selectedRisk) / directRisk) * 100))
        : 0;

    return {
      directPathDistance: direct ? direct.lengthMeters : selected.lengthMeters,
      directPathRisk: Math.round(directRisk * 100) / 100,
      selectedPathDistance: selected.lengthMeters,
      selectedPathRisk: Math.round(selectedRisk * 100) / 100,
      riskReductionPct,
      distanceDeltaMeters: direct
        ? Math.round((selected.lengthMeters - direct.lengthMeters) * 10) / 10
        : 0,
    };
  }

  public getState(): SimulationState {
    return this.state;
  }

  public getWeights(): CostWeights {
    return { ...this.weights };
  }

  public setWeights(w: Partial<CostWeights>) {
    this.weights = { ...this.weights, ...w };
    this.replan('Planner risk weights updated', false);
  }

  public resetWeights() {
    this.weights = { ...DEFAULT_COST_WEIGHTS };
    this.replan('Planner risk weights reset to defaults', false);
  }

  public setCruiseSpeed(kmh: number) {
    const clamped = Math.max(12, Math.min(60, kmh));
    this.state.vehicle.cruiseSpeedKmh = clamped;
    this.state.vehicle.targetSpeedKmh = clamped;
    if (!this.state.isRunning) {
      this.state.vehicle.speedKmh = clamped;
    }
    this.replan(`Cruise speed updated to ${clamped} km/h`, false);
  }

  public setAutoReplan(enabled: boolean) {
    this.autoReplan = enabled;
  }

  public triggerPerturbation(type: PerturbationType) {
    const { road, vehicle } = this.state;
    const halfW = road.widthMeters / 2;
    const spawnX = Math.min(road.lengthMeters - 10, vehicle.x + 26);
    const id = `${type}_${++this.entityCounter}`;
    let reason = '';

    // Clamp spawn lateral position to be directly ahead within road width
    const clampY = (val: number) => Math.max(-halfW + 0.9, Math.min(halfW - 0.9, val));

    if (type === 'pothole') {
      this.state.hazards.push({
        id,
        type: 'pothole',
        x: spawnX,
        y: clampY(vehicle.y),
        width: 1.5,
        length: 2.0,
        severity: 'high',
        confidence: 0.94,
        locationLabel: 'ahead in path',
        sizeText: 'Injected deep pothole',
      });
      reason = 'New deep pothole detected directly ahead.';
    } else if (type === 'barricade') {
      this.state.hazards.push({
        id,
        type: 'barricade',
        x: spawnX,
        y: clampY(vehicle.y - 0.2),
        width: 1.6,
        length: 1.6,
        severity: 'high',
        confidence: 0.96,
        locationLabel: 'ahead in lane',
        sizeText: 'Road barricade',
      });
      reason = 'Traffic barricade placed in the active corridor.';
    } else if (type === 'swerve') {
      const bike = this.state.roadUsers.find((u) => u.class === 'bike' && u.x > vehicle.x);
      if (bike) {
        const target = clampY(vehicle.y + (bike.y < vehicle.y ? 0.4 : -0.4));
        bike.targetY = target;
        bike.vy = target > bike.y ? 1.8 : -1.8;
        bike.isEvasiveAction = true;
        bike.uncertainty = 'high';
        reason = 'Motorcycle ahead swerved into the vehicle corridor.';
      } else {
        const startY = clampY(vehicle.y - 1.5);
        const endY = clampY(vehicle.y + 0.6);
        this.state.roadUsers.push({
          id,
          class: 'bike',
          x: Math.min(road.lengthMeters - 10, vehicle.x + 20),
          y: startY,
          vx: 4.8,
          vy: startY < endY ? 1.5 : -1.5,
          speedKmh: 18,
          headingDeg: startY < endY ? 18 : -18,
          history: [{ x: Math.min(road.lengthMeters - 10, vehicle.x + 19), y: startY }],
          uncertainty: 'high',
          dynamicSafetyMargin: 2.3,
          predictedTrajectories: [],
          targetY: endY,
          isEvasiveAction: true,
        });
        reason = 'Swerving motorcycle entered the lane ahead.';
      }
    } else if (type === 'cow') {
      this.state.roadUsers.push({
        id,
        class: 'animal',
        x: Math.min(road.lengthMeters - 10, vehicle.x + 24),
        y: -halfW + 0.8,
        vx: 0.35,
        vy: 1.05,
        speedKmh: 4.0,
        headingDeg: 72,
        history: [{ x: Math.min(road.lengthMeters - 10, vehicle.x + 23.5), y: -halfW + 0.6 }],
        uncertainty: 'high',
        dynamicSafetyMargin: 3.3,
        predictedTrajectories: [],
        targetY: halfW - 1.0,
        isEvasiveAction: true,
      });
      reason = 'Stray cattle stepped onto the road ahead.';
    } else if (type === 'pedestrian') {
      const fromLeft = vehicle.y >= 0;
      this.state.roadUsers.push({
        id,
        class: 'pedestrian',
        x: Math.min(road.lengthMeters - 10, vehicle.x + 22),
        y: fromLeft ? -halfW + 0.6 : halfW - 0.6,
        vx: 0.25,
        vy: fromLeft ? 1.0 : -1.0,
        speedKmh: 3.7,
        headingDeg: fromLeft ? 75 : -75,
        history: [{ x: Math.min(road.lengthMeters - 10, vehicle.x + 21.5), y: fromLeft ? -halfW + 0.5 : halfW - 0.5 }],
        uncertainty: 'high',
        dynamicSafetyMargin: 2.1,
        predictedTrajectories: [],
        targetY: fromLeft ? halfW - 0.8 : -halfW + 0.8,
        isEvasiveAction: true,
      });
      reason = 'Pedestrian started crossing ahead.';
    } else if (type === 'auto') {
      this.state.roadUsers.push({
        id,
        class: 'auto',
        x: Math.min(road.lengthMeters - 10, vehicle.x + 30),
        y: clampY(vehicle.y + 0.8),
        vx: 3.8,
        vy: 0,
        speedKmh: 13.7,
        headingDeg: 0,
        history: [{ x: Math.min(road.lengthMeters - 10, vehicle.x + 28), y: clampY(vehicle.y + 0.8) }],
        uncertainty: 'medium',
        dynamicSafetyMargin: 2.3,
        predictedTrajectories: [],
      });
      reason = 'Slow auto-rickshaw entered ahead.';
    } else if (type === 'car') {
      this.state.roadUsers.push({
        id,
        class: 'car',
        x: Math.min(road.lengthMeters - 10, vehicle.x + 30),
        y: clampY(vehicle.y),
        vx: 3.5,
        vy: 0,
        speedKmh: 12.6,
        headingDeg: 0,
        history: [{ x: Math.min(road.lengthMeters - 10, vehicle.x + 28), y: clampY(vehicle.y) }],
        uncertainty: 'low',
        dynamicSafetyMargin: 2.3,
        predictedTrajectories: [],
      });
      reason = 'Slow sedan entered the active lane.';
    } else if (type === 'truck') {
      this.state.roadUsers.push({
        id,
        class: 'truck',
        x: Math.min(road.lengthMeters - 10, vehicle.x + 34),
        y: clampY(vehicle.y - 0.2),
        vx: 0,
        vy: 0,
        speedKmh: 0,
        headingDeg: 0,
        history: [{ x: Math.min(road.lengthMeters - 10, vehicle.x + 34), y: clampY(vehicle.y - 0.2) }],
        uncertainty: 'low',
        dynamicSafetyMargin: 2.4,
        predictedTrajectories: [],
      });
      reason = 'Stationary heavy truck detected blocking the lane.';
    }

    this.state.roadUsers = this.tracker.update(
      this.state.roadUsers,
      this.state.hazards,
      this.state.road,
      this.state.vehicle.speedKmh,
    );
    this.replan(reason, true);
  }

  public step(rawDt: number) {
    if (!this.state.isRunning || this.state.isCompleted) return;
    const dt = Math.min(0.06, Math.max(0.005, rawDt));

    this.state.timeSec += dt;
    this.replanCooldown -= dt;
    if (this.replanBannerTimer > 0) {
      this.replanBannerTimer -= dt;
      if (this.replanBannerTimer <= 0) {
        this.state.replanningEvent.active = false;
      }
    }

    const halfW = this.state.road.widthMeters / 2;

    // 1. Move road users smoothly toward any targetY without teleporting
    for (const u of this.state.roadUsers) {
      if (typeof u.targetY === 'number') {
        const dy = u.targetY - u.y;
        if (Math.abs(dy) < 0.08) {
          u.vy *= 0.7;
          if (Math.abs(u.vy) < 0.05) {
            u.vy = 0;
            u.targetY = undefined;
          }
        } else {
          const maxLatSpeed = u.class === 'bike' ? 1.8 : u.class === 'auto' ? 1.5 : 1.15;
          const desiredVy = Math.sign(dy) * Math.min(maxLatSpeed, Math.abs(dy) * 1.4);
          u.vy += (desiredVy - u.vy) * Math.min(1, dt * 4.0);
        }
      }

      u.x += u.vx * dt;
      u.y += u.vy * dt;

      // Keep road users inside road + shoulder corridor
      const edgeLimit = halfW + 0.3;
      if (u.y > edgeLimit) {
        u.y = edgeLimit;
        u.vy = Math.min(0, u.vy);
      } else if (u.y < -edgeLimit) {
        u.y = -edgeLimit;
        u.vy = Math.max(0, u.vy);
      }
    }

    // 2. Scenario dynamic event trigger
    if (
      !this.state.isTriggered &&
      this.state.scenario.triggerTimeSec &&
      this.state.timeSec >= this.state.scenario.triggerTimeSec &&
      this.state.scenario.triggerAction
    ) {
      this.state.isTriggered = true;
      const res = this.state.scenario.triggerAction(
        this.state.roadUsers,
        this.state.hazards,
        this.state.vehicle,
      );
      this.state.roadUsers = res.users;
      this.state.hazards = res.hazards;
      this.state.roadUsers = this.tracker.update(
        this.state.roadUsers,
        this.state.hazards,
        this.state.road,
        this.state.vehicle.speedKmh,
      );
      if (this.autoReplan) {
        this.replan(res.triggeredReason, true);
      }
    }

    // 3. Tracker update
    this.state.roadUsers = this.tracker.update(
      this.state.roadUsers,
      this.state.hazards,
      this.state.road,
      this.state.vehicle.speedKmh,
    );

    // 4. Periodic closed-loop replanning
    if (this.autoReplan && this.replanCooldown <= 0) {
      this.replan('Continuous closed-loop trajectory refresh', false);
      this.replanCooldown = 0.25;
    }

    // 5. Compute TTC & Adaptive Speed Control
    const v = this.state.vehicle;
    const traj = this.state.selectedTrajectory;
    const isEmergencyStop = traj.id === 'EMERGENCY_STOP';

    let minTtc = 9.9;
    const currentSpeedMps = v.speedKmh / 3.6;

    for (const u of this.state.roadUsers) {
      const dims = getRoadUserDimensions(u.class);
      const dx = u.x - v.x - (v.length / 2 + dims.length / 2);
      const dy = Math.abs(u.y - v.y);
      const relSpeed = currentSpeedMps - u.vx;
      if (dx > 0.25 && dy < v.width / 2 + dims.width / 2 + 0.15 && relSpeed > 0.3) {
        const ttc = dx / relSpeed;
        if (ttc < minTtc) minTtc = ttc;
      }
    }
    v.ttcSec = Math.round(minTtc * 10) / 10;
    if (minTtc < this.minTtcSec) this.minTtcSec = minTtc;

    // Target speed modulated by obstacle TTC, maneuver curvature, and emergency stop
    let desiredSpeedKmh = v.cruiseSpeedKmh;
    if (isEmergencyStop) {
      desiredSpeedKmh = 0;
    } else {
      if (minTtc < 1.3) {
        desiredSpeedKmh = Math.min(desiredSpeedKmh, 4);
      } else if (minTtc < 2.6) {
        desiredSpeedKmh = Math.min(desiredSpeedKmh, v.cruiseSpeedKmh * 0.55);
      } else if (minTtc < 4.0) {
        desiredSpeedKmh = Math.min(desiredSpeedKmh, v.cruiseSpeedKmh * 0.8);
      }
      if (traj.curvatureMetric > 0.04) {
        desiredSpeedKmh = Math.min(desiredSpeedKmh, v.cruiseSpeedKmh * 0.82);
      }
    }
    v.targetSpeedKmh = Math.round(desiredSpeedKmh * 10) / 10;

    // Smooth longitudinal acceleration / braking
    const speedDiffMps = v.targetSpeedKmh / 3.6 - currentSpeedMps;
    const maxAccel = isEmergencyStop ? 6.5 : speedDiffMps >= 0 ? 2.8 : 4.2;
    const nextSpeedMps = Math.max(
      0,
      currentSpeedMps + Math.max(-maxAccel * dt, Math.min(maxAccel * dt, speedDiffMps)),
    );
    v.speedKmh = Math.round(nextSpeedMps * 3.6 * 10) / 10;

    // 6. Vehicle pure-pursuit kinematic motion along selected trajectory
    if (traj && traj.waypoints.length > 1 && nextSpeedMps > 0.05) {
      const lookaheadDist = Math.max(4.5, nextSpeedMps * 0.9);
      let targetWp = traj.waypoints[traj.waypoints.length - 1];
      for (let i = 0; i < traj.waypoints.length; i++) {
        const d = Math.hypot(traj.waypoints[i].x - v.x, traj.waypoints[i].y - v.y);
        if (traj.waypoints[i].x > v.x + 1.0 && d >= lookaheadDist) {
          targetWp = traj.waypoints[i];
          v.currentWaypointIndex = i;
          break;
        }
      }

      const dx = targetWp.x - v.x;
      const dy = targetWp.y - v.y;
      const targetHeading = (Math.atan2(dy, Math.max(0.2, dx)) * 180) / Math.PI;
      const prevHeading = v.headingDeg;
      const headingDelta = targetHeading - prevHeading;
      const maxTurnRateDeg = 32; // realistic passenger car yaw rate cap
      const stepTurn = Math.max(-maxTurnRateDeg * dt, Math.min(maxTurnRateDeg * dt, headingDelta * 3.6 * dt));
      v.headingDeg = prevHeading + stepTurn;

      const rad = (v.headingDeg * Math.PI) / 180;
      const moveDist = nextSpeedMps * dt;
      v.x += moveDist * Math.cos(rad);
      v.y += moveDist * Math.sin(rad);
      v.y = Math.max(-halfW + 0.85, Math.min(halfW - 0.85, v.y));
      this.distanceTraveled += moveDist;

      v.steeringAngleDeg = Math.round(Math.max(-28, Math.min(28, headingDelta * 1.4)) * 10) / 10;
      const yawRateRad = ((v.headingDeg - prevHeading) / dt) * (Math.PI / 180);
      const ay = Math.abs(nextSpeedMps * yawRateRad) / 9.81;
      const prevAy = v.lateralAccelerationG;
      v.lateralAccelerationG = Math.round((prevAy * 0.78 + ay * 0.22) * 100) / 100;
      v.lateralJerk = Math.round(Math.abs((v.lateralAccelerationG - prevAy) / dt) * 100) / 100;
      if (v.lateralAccelerationG > this.maxLateralG) this.maxLateralG = v.lateralAccelerationG;
    } else {
      v.steeringAngleDeg *= 0.85;
      v.lateralAccelerationG *= 0.85;
      v.lateralJerk = 0;
    }

    v.frenetS = Math.round(v.x * 10) / 10;
    v.frenetD = Math.round(v.y * 100) / 100;

    // 7. Maneuver state classification
    if (isEmergencyStop) {
      v.maneuverState = 'EMERGENCY_STOP';
    } else if (v.speedKmh < v.cruiseSpeedKmh * 0.82) {
      v.maneuverState = 'BRAKING';
    } else if (Math.abs(v.steeringAngleDeg) > 3.5 || this.state.replanningEvent.active) {
      v.maneuverState = 'ADAPTING';
    } else {
      v.maneuverState = 'CRUISING';
    }

    // 8. Real collision / hazard-hit / successful-pass tracking
    for (const u of this.state.roadUsers) {
      const dims = getRoadUserDimensions(u.class);
      const overlapX = Math.abs(v.x - u.x) < v.length / 2 + dims.length / 2 - 0.15;
      const overlapY = Math.abs(v.y - u.y) < v.width / 2 + dims.width / 2 - 0.15;
      if (overlapX && overlapY && !this.collidedIds.has(u.id)) {
        this.collidedIds.add(u.id);
      } else if (v.x > u.x + dims.length / 2 + 1.5 && !this.collidedIds.has(u.id) && !this.avoidedIds.has(u.id)) {
        this.avoidedIds.add(u.id);
      }
    }

    for (const hz of this.state.hazards) {
      if (hz.type === 'rough_patch' || hz.type === 'debris') continue;
      const overlapX = Math.abs(v.x - hz.x) < v.length / 2 + hz.length / 2 - 0.2;
      const overlapY = Math.abs(v.y - hz.y) < v.width / 2 + hz.width / 2 - 0.2;
      if (overlapX && overlapY && !this.hitHazardIds.has(hz.id)) {
        this.hitHazardIds.add(hz.id);
      }
    }

    // 9. Update real metrics
    const roadEnd = this.state.road.lengthMeters - 10;
    const progressPct = Math.min(100, Math.round((v.x / roadEnd) * 100));
    this.state.metrics.scenarioCompletionRatePct = progressPct;
    this.state.metrics.collisionEvents = this.collidedIds.size;
    this.state.metrics.hazardHits = this.hitHazardIds.size;
    this.state.metrics.conflictEventsAvoided = this.avoidedIds.size;
    this.state.metrics.minTtcSec = Math.round(this.minTtcSec * 10) / 10;
    this.state.metrics.maxLateralG = Math.round(this.maxLateralG * 100) / 100;
    this.state.metrics.totalDistanceTraveled = Math.round(this.distanceTraveled * 10) / 10;

    if (v.x >= roadEnd) {
      this.state.isCompleted = true;
      this.state.isRunning = false;
      this.state.vehicle.maneuverState = 'COMPLETED';
      this.state.metrics.scenarioCompletionRatePct = 100;
    }
  }

  public replan(reason: string, forceBanner = true) {
    const startTime = performance.now();
    const oldTraj = this.state.selectedTrajectory;
    const oldTrajectoryId = oldTraj.id;
    const oldCost = oldTraj.costBreakdown.totalCost;

    const candidates = generateCandidateTrajectories(
      this.state.vehicle,
      this.state.road,
      this.state.hazards,
      this.state.roadUsers,
      this.weights,
    );

    const selection = selectLowerRiskTrajectory(candidates, oldTrajectoryId);
    const computeLatency = Math.max(0.1, Math.round((performance.now() - startTime) * 10) / 10);

    const pathChanged = selection.selectedTrajectory.id !== oldTrajectoryId;
    const riskDelta = Math.round((selection.selectedTrajectory.costBreakdown.totalCost - oldCost) * 100) / 100;

    this.state.candidateTrajectories = candidates;
    this.state.selectedTrajectory = selection.selectedTrajectory;
    this.state.vehicle.currentTrajectoryId = selection.selectedTrajectory.id;
    this.state.explainabilityText = selection.explanation;
    this.state.tradeOffText = selection.tradeOffSummary;
    this.state.metrics.baselineComparison = this.computeBaseline(candidates, selection.selectedTrajectory);
    this.state.metrics.avgPredictedRisk =
      Math.round(selection.selectedTrajectory.costBreakdown.totalCost * 100) / 100;

    if (pathChanged || forceBanner) {
      this.replanCount++;
      this.totalReplanLatency += computeLatency;
      this.state.metrics.replanCount = this.replanCount;
      this.state.metrics.avgReplanLatencyMs =
        Math.round((this.totalReplanLatency / this.replanCount) * 10) / 10;

      this.state.replanningEvent = {
        timestamp: Date.now(),
        triggered: true,
        reason,
        oldTrajectoryId,
        newTrajectoryId: selection.selectedTrajectory.id,
        latencyMs: computeLatency,
        riskDelta,
        active: true,
      };
      this.replanBannerTimer = 2.6;

      if (pathChanged) {
        try {
          playReplanChime();
        } catch {
          // ignore audio block
        }
      }
    }
  }

  public togglePlay(): boolean {
    if (this.state.isCompleted) {
      this.reset();
      this.state.isRunning = true;
      return true;
    }
    this.state.isRunning = !this.state.isRunning;
    return this.state.isRunning;
  }

  public reset(scenarioId?: ScenarioId) {
    this.state = this.initializeScenario(scenarioId || this.state.scenario.id);
  }
}
