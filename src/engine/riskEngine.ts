import {
  AutonomousVehicle,
  CandidateTrajectory,
  CostBreakdown,
  CostWeights,
  RoadHazard,
  RoadModel,
  RoadUser,
} from '../types';

export const DEFAULT_COST_WEIGHTS: CostWeights = {
  wInteraction: 0.34,
  wHazard: 0.24,
  wSafetyMargin: 0.18,
  wUncertainty: 0.12,
  wSmoothness: 0.08,
  wDistance: 0.04,
};

/**
 * Computes the physical dynamic safety margin (meters) around a road user
 * accounting for speed, class vulnerability/unpredictability, and uncertainty.
 */
export function calculateDynamicSafetyMargin(user: RoadUser, vehicleSpeedKmh = 30): number {
  const baseMargin = 1.0;
  const speedFactor = Math.max(0, (user.speedKmh + vehicleSpeedKmh) / 60) * 0.55;

  let classMultiplier = 1.0;
  if (user.class === 'animal') classMultiplier = 1.45;
  else if (user.class === 'pedestrian') classMultiplier = 1.3;
  else if (user.class === 'bike' || user.class === 'cyclist') classMultiplier = 1.2;
  else if (user.class === 'auto') classMultiplier = 1.1;

  let uncertaintyFactor = 0.15;
  if (user.uncertainty === 'high') uncertaintyFactor = 0.85;
  else if (user.uncertainty === 'medium') uncertaintyFactor = 0.45;

  return Math.min(4.2, (baseMargin + speedFactor + uncertaintyFactor) * classMultiplier);
}

export function getRoadUserDimensions(userClass: string): { length: number; width: number } {
  switch (userClass) {
    case 'bike':
    case 'cyclist':
      return { length: 2.0, width: 0.8 };
    case 'auto':
      return { length: 2.7, width: 1.4 };
    case 'pedestrian':
      return { length: 0.65, width: 0.65 };
    case 'animal':
      return { length: 2.1, width: 0.85 };
    case 'truck':
      return { length: 7.6, width: 2.4 };
    case 'car':
    default:
      return { length: 4.0, width: 1.78 };
  }
}

function getFootprintPoints(
  x: number,
  y: number,
  theta: number,
  halfLength: number,
  halfWidth: number,
): { x: number; y: number }[] {
  const cosT = Math.cos(theta);
  const sinT = Math.sin(theta);
  return [
    { x, y },
    { x: x + halfLength * cosT - halfWidth * sinT, y: y + halfLength * sinT + halfWidth * cosT },
    { x: x + halfLength * cosT + halfWidth * sinT, y: y + halfLength * sinT - halfWidth * cosT },
    { x: x - halfLength * cosT - halfWidth * sinT, y: y - halfLength * sinT + halfWidth * cosT },
    { x: x - halfLength * cosT + halfWidth * sinT, y: y - halfLength * sinT - halfWidth * cosT },
    { x: x - halfWidth * sinT, y: y + halfWidth * cosT },
    { x: x + halfWidth * sinT, y: y - halfWidth * cosT },
  ];
}

function pointHitsBox(
  px: number,
  py: number,
  bx: number,
  by: number,
  halfLength: number,
  halfWidth: number,
): boolean {
  return Math.abs(px - bx) < halfLength && Math.abs(py - by) < halfWidth;
}

/**
 * Evaluates a candidate trajectory deterministically against road boundaries,
 * surface hazards, and current/predicted road user trajectories.
 * Always computes finite costBreakdown values for transparent UI inspection.
 */
export function evaluateCandidateTrajectory(
  candidate: { id: string; name: string; waypoints: { x: number; y: number }[] },
  vehicle: AutonomousVehicle,
  road: RoadModel,
  hazards: RoadHazard[],
  roadUsers: RoadUser[],
  weights: CostWeights = DEFAULT_COST_WEIGHTS,
): {
  costBreakdown: CostBreakdown;
  isFeasible: boolean;
  feasibilityReason?: string;
  lengthMeters: number;
  curvatureMetric: number;
} {
  const waypoints = candidate.waypoints;
  if (waypoints.length < 2) {
    return {
      costBreakdown: {
        interactionRisk: 1,
        roadHazardRisk: 1,
        behaviorUncertainty: 1,
        safetyMarginCost: 1,
        distanceCost: 1,
        smoothnessCost: 1,
        totalCost: 1,
      },
      isFeasible: false,
      feasibilityReason: 'Insufficient waypoints',
      lengthMeters: 0,
      curvatureMetric: 1,
    };
  }

  const egoHalfL = (vehicle.length || 4.2) / 2;
  const egoHalfW = (vehicle.width || 1.8) / 2;
  const evalSpeedMps = Math.max(3.5, (vehicle.cruiseSpeedKmh || 28) / 3.6);
  const halfRoadWidth = road.widthMeters / 2;

  let isFeasible = true;
  let feasibilityReason: string | undefined;

  // Build cumulative arc length & footprint samples for accurate time indexing
  const arcLengths: number[] = [0];
  let lengthMeters = 0;
  const footprintPoints: { x: number; y: number }[][] = [];

  for (let i = 0; i < waypoints.length; i++) {
    const pt = waypoints[i];
    if (i > 0) {
      lengthMeters += Math.hypot(pt.x - waypoints[i - 1].x, pt.y - waypoints[i - 1].y);
      arcLengths.push(lengthMeters);
    }
    let theta = 0;
    if (i < waypoints.length - 1) {
      theta = Math.atan2(waypoints[i + 1].y - pt.y, waypoints[i + 1].x - pt.x);
    } else if (i > 0) {
      theta = Math.atan2(pt.y - waypoints[i - 1].y, pt.x - waypoints[i - 1].x);
    }
    footprintPoints.push(getFootprintPoints(pt.x, pt.y, theta, egoHalfL, egoHalfW));
  }

  // 1. Road boundary check (allow slight paved edge margin)
  for (let i = 0; i < waypoints.length; i++) {
    const pts = footprintPoints[i];
    for (const fp of pts) {
      if (Math.abs(fp.y) > halfRoadWidth + 0.15) {
        isFeasible = false;
        feasibilityReason = `Exits road edge at x=${waypoints[i].x.toFixed(0)}m`;
        break;
      }
    }
    if (!isFeasible) break;
  }

  // 2. Distance & Smoothness
  const directSpan = Math.max(1, waypoints[waypoints.length - 1].x - waypoints[0].x);
  const distanceCost = Math.min(1.0, Math.max(0, (lengthMeters - directSpan) / (directSpan * 0.25)));

  let totalCurvature = 0;
  for (let i = 1; i < waypoints.length - 1; i++) {
    const dy1 = waypoints[i].y - waypoints[i - 1].y;
    const dx1 = Math.max(0.1, waypoints[i].x - waypoints[i - 1].x);
    const dy2 = waypoints[i + 1].y - waypoints[i].y;
    const dx2 = Math.max(0.1, waypoints[i + 1].x - waypoints[i].x);
    totalCurvature += Math.abs(dy2 / dx2 - dy1 / dx1);
  }
  const curvatureMetric = totalCurvature / Math.max(1, waypoints.length - 2);
  const smoothnessCost = Math.min(1.0, curvatureMetric * 4.5);

  // 3. Road Hazard Risk & Hard Collision Check
  let maxHazardPenetration = 0;
  let hazardScoreSum = 0;
  const hardHazardBuffer = 0.14;

  for (const hz of hazards) {
    const hwHz = hz.width / 2;
    const hlHz = hz.length / 2;
    const isSolidObstacle = hz.type === 'barricade' || (hz.type === 'pothole' && hz.severity === 'high');
    const severityWeight = hz.severity === 'high' ? 1.0 : hz.severity === 'medium' ? 0.6 : 0.3;

    for (let i = 0; i < waypoints.length; i++) {
      const pt = waypoints[i];
      const fps = footprintPoints[i];

      if (isSolidObstacle && isFeasible) {
        for (const fp of fps) {
          if (pointHitsBox(fp.x, fp.y, hz.x, hz.y, hlHz + hardHazardBuffer, hwHz + hardHazardBuffer)) {
            isFeasible = false;
            feasibilityReason = `Hits ${hz.type === 'barricade' ? 'barricade' : 'severe pothole'} at x=${hz.x.toFixed(0)}m`;
            break;
          }
        }
      }

      const dist = Math.hypot(pt.x - hz.x, pt.y - hz.y);
      const hazardRadius = Math.max(hwHz, hlHz) + egoHalfW * 0.85;
      if (dist < hazardRadius) {
        const penetration = (hazardRadius - dist) / hazardRadius;
        if (penetration > maxHazardPenetration) maxHazardPenetration = penetration;
        hazardScoreSum += penetration * severityWeight * hz.confidence;
      } else if (dist < hazardRadius + 1.4) {
        const prox = 1 - (dist - hazardRadius) / 1.4;
        hazardScoreSum += prox * 0.22 * severityWeight;
      }
    }
  }
  const roadHazardRisk = Math.min(1.0, maxHazardPenetration * 0.72 + Math.min(0.28, hazardScoreSum * 0.12));

  // 4. Road User Interaction Risk, Margin Violation & Footprint Collision Check
  let maxInteractionConflict = 0;
  let safetyMarginViolations = 0;
  let uncertaintySum = 0;

  for (const user of roadUsers) {
    // Skip agents far behind the ego vehicle
    if (user.x < vehicle.x - 6) continue;

    const dims = getRoadUserDimensions(user.class);
    const hwU = dims.width / 2;
    const hlU = dims.length / 2;
    const margin = calculateDynamicSafetyMargin(user, vehicle.cruiseSpeedKmh);
    const uncertFactor = user.uncertainty === 'high' ? 1.0 : user.uncertainty === 'medium' ? 0.55 : 0.2;
    const isStationary = Math.hypot(user.vx, user.vy) < 0.35;
    const hardBuffer = user.class === 'truck' ? 0.25 : 0.18;

    // A. Current/static footprint check
    for (let i = 0; i < waypoints.length; i++) {
      const pt = waypoints[i];
      const timeAtPt = arcLengths[i] / evalSpeedMps;
      const dist = Math.hypot(pt.x - user.x, pt.y - user.y);

      if (dist < margin) {
        const breach = (margin - dist) / margin;
        safetyMarginViolations = Math.max(safetyMarginViolations, breach);
      }

      // Stationary agents block the spot at all times; moving agents only when time aligns or very close
      const checkHard = isStationary || timeAtPt < 1.8 || dist < Math.max(hlU, hwU) + egoHalfL;
      if (isFeasible && checkHard) {
        const fps = footprintPoints[i];
        // For moving vehicles, compare against linearly extrapolated short-term position at timeAtPt (only up to 0.8s)
        const refX = isStationary ? user.x : user.x + user.vx * Math.min(timeAtPt, 0.8);
        const refY = isStationary ? user.y : user.y + user.vy * Math.min(timeAtPt, 0.8);
        for (const fp of fps) {
          if (pointHitsBox(fp.x, fp.y, refX, refY, hlU + hardBuffer, hwU + hardBuffer)) {
            isFeasible = false;
            feasibilityReason = `Conflict with ${user.class} at x=${Math.round(refX)}m`;
            break;
          }
        }
      }
    }

    // B. Space-time conflict check against predicted trajectories
    for (const pred of user.predictedTrajectories) {
      for (const predPt of pred.points) {
        const targetArc = predPt.t * evalSpeedMps;
        // Find waypoint closest to targetArc
        let closestIdx = -1;
        let closestDiff = 2.8;
        for (let i = 0; i < waypoints.length; i++) {
          const diff = Math.abs(arcLengths[i] - targetArc);
          if (diff < closestDiff) {
            closestDiff = diff;
            closestIdx = i;
          }
        }
        if (closestIdx < 0) continue;

        const vPt = waypoints[closestIdx];
        const conflictDist = Math.hypot(vPt.x - predPt.x, vPt.y - predPt.y);

        if (conflictDist < margin) {
          const severity = (margin - conflictDist) / margin;
          const weighted = severity * pred.probability * (1 + uncertFactor * 0.45);
          if (weighted > maxInteractionConflict) maxInteractionConflict = weighted;
          uncertaintySum += uncertFactor * pred.probability * severity * 0.45;
        }

        // Strict predicted collision for high-probability trajectories within 2.0s
        if (isFeasible && pred.probability >= 0.5 && predPt.t <= 2.0) {
          const fps = footprintPoints[closestIdx];
          for (const fp of fps) {
            if (pointHitsBox(fp.x, fp.y, predPt.x, predPt.y, hlU + 0.15, hwU + 0.15)) {
              isFeasible = false;
              feasibilityReason = `Predicted path hits ${user.class} (${predPt.t.toFixed(1)}s)`;
              break;
            }
          }
        }
      }
    }
  }

  const interactionRisk = Math.min(1.0, maxInteractionConflict);
  const safetyMarginCost = Math.min(1.0, safetyMarginViolations);
  const behaviorUncertainty = Math.min(1.0, uncertaintySum);

  const weightSum =
    weights.wInteraction +
    weights.wHazard +
    weights.wSafetyMargin +
    weights.wUncertainty +
    weights.wDistance +
    weights.wSmoothness;
  const norm = weightSum > 0.001 ? 1 / weightSum : 1;

  const totalCost =
    norm *
    (weights.wInteraction * interactionRisk +
      weights.wHazard * roadHazardRisk +
      weights.wSafetyMargin * safetyMarginCost +
      weights.wUncertainty * behaviorUncertainty +
      weights.wDistance * distanceCost +
      weights.wSmoothness * smoothnessCost);

  return {
    costBreakdown: {
      interactionRisk,
      roadHazardRisk,
      behaviorUncertainty,
      safetyMarginCost,
      distanceCost,
      smoothnessCost,
      totalCost,
    },
    isFeasible,
    feasibilityReason,
    lengthMeters,
    curvatureMetric,
  };
}

/**
 * Selects the lowest-cost feasible trajectory (with hysteresis to avoid
 * oscillation between nearly identical paths) and builds honest explanations.
 */
export function selectLowerRiskTrajectory(
  candidates: CandidateTrajectory[],
  previousTrajectoryId?: string,
): {
  selectedTrajectory: CandidateTrajectory;
  explanation: string;
  tradeOffSummary: string;
  rankedCandidates: CandidateTrajectory[];
} {
  const feasible = candidates.filter((c) => c.isFeasible);

  if (feasible.length === 0) {
    const startPt = candidates[0]?.waypoints[0] ?? { x: 0, y: 0 };
    const stopWaypoints: { x: number; y: number }[] = [];
    for (let i = 0; i <= 10; i++) {
      stopWaypoints.push({ x: startPt.x + i * 0.4, y: startPt.y });
    }
    const emergencyStop: CandidateTrajectory = {
      id: 'EMERGENCY_STOP',
      name: 'Emergency Stop',
      label: 'Stop',
      targetY: startPt.y,
      waypoints: stopWaypoints,
      lengthMeters: 4.0,
      curvatureMetric: 0,
      costBreakdown: {
        interactionRisk: 0,
        roadHazardRisk: 0,
        behaviorUncertainty: 0,
        safetyMarginCost: 0,
        distanceCost: 0,
        smoothnessCost: 0,
        totalCost: 0,
      },
      isFeasible: true,
      feasibilityReason: 'All forward corridors blocked',
      color: '#ef4444',
      explanation: 'All forward corridors intersect an obstacle or road boundary. Braking to a full stop.',
    };
    return {
      selectedTrajectory: emergencyStop,
      explanation: emergencyStop.explanation,
      tradeOffSummary: 'No collision-free path available — prioritizing full stop over forward progress.',
      rankedCandidates: [emergencyStop, ...candidates],
    };
  }

  const sorted = [...feasible].sort(
    (a, b) => a.costBreakdown.totalCost - b.costBreakdown.totalCost,
  );

  let selected = sorted[0];

  // Mild hysteresis prevents jitter when two paths are virtually tied
  if (previousTrajectoryId) {
    const prev = feasible.find((c) => c.id === previousTrajectoryId);
    if (prev && prev.costBreakdown.totalCost - selected.costBreakdown.totalCost < 0.025) {
      selected = prev;
    }
  }

  // Compare against the direct / shortest candidate (feasible or infeasible)
  const directCandidate =
    candidates.find((c) => c.id === 'LANE_CENTER') ||
    [...candidates].sort((a, b) => a.lengthMeters - b.lengthMeters)[0];

  const shortestFeasible = [...feasible].sort((a, b) => a.lengthMeters - b.lengthMeters)[0];
  const distanceDelta = selected.lengthMeters - shortestFeasible.lengthMeters;

  let tradeOffSummary = '';
  if (!directCandidate.isFeasible && selected.id !== directCandidate.id) {
    tradeOffSummary = `Direct path blocked (${directCandidate.feasibilityReason}). Re-routing via ${selected.label} adds ${Math.max(0, distanceDelta).toFixed(1)} m.`;
  } else if (selected.id === shortestFeasible.id) {
    tradeOffSummary = 'Direct path is also the lowest-risk feasible corridor right now.';
  } else {
    const riskReductionPct =
      shortestFeasible.costBreakdown.totalCost > 0.001
        ? Math.round(
            ((shortestFeasible.costBreakdown.totalCost - selected.costBreakdown.totalCost) /
              shortestFeasible.costBreakdown.totalCost) *
              100,
          )
        : 0;
    tradeOffSummary = `Adding +${Math.max(0, distanceDelta).toFixed(1)} m lateral detour reduces predicted risk by ${Math.max(0, riskReductionPct)}% vs ${shortestFeasible.label}.`;
  }

  const reasons: string[] = [];
  if (selected.costBreakdown.interactionRisk < 0.2) {
    reasons.push('clears moving road users');
  }
  if (selected.costBreakdown.roadHazardRisk < 0.2) {
    reasons.push('avoids road surface hazards');
  }
  if (selected.costBreakdown.safetyMarginCost < 0.2) {
    reasons.push('preserves dynamic safety buffers');
  }
  if (selected.costBreakdown.smoothnessCost < 0.35) {
    reasons.push('keeps lateral steering smooth');
  }
  if (reasons.length === 0) {
    reasons.push('lowest overall weighted risk among feasible corridors');
  }

  const explanation = `${selected.name} selected — ${reasons.join(', ')}.`;

  return {
    selectedTrajectory: selected,
    explanation,
    tradeOffSummary,
    rankedCandidates: sorted,
  };
}
