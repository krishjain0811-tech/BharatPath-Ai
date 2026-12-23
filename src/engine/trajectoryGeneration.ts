import {
  AutonomousVehicle,
  CandidateTrajectory,
  CostWeights,
  RoadHazard,
  RoadModel,
  RoadUser,
} from '../types';
import { evaluateCandidateTrajectory } from './riskEngine';

/**
 * Generates a fan of smooth quintic-Hermite candidate trajectories across
 * the full drivable width of the road starting from the ego vehicle's pose.
 * Automatically shortens the lateral transition length when an obstacle sits
 * closer ahead, so the vehicle can execute a crisp bypass instead of aborting.
 */
export function generateCandidateTrajectories(
  vehicle: AutonomousVehicle,
  road: RoadModel,
  hazards: RoadHazard[],
  roadUsers: RoadUser[],
  weights?: CostWeights,
): CandidateTrajectory[] {
  const startX = vehicle.x;
  const startY = vehicle.y;
  const speedMps = Math.max(4, (vehicle.speedKmh || vehicle.cruiseSpeedKmh || 28) / 3.6);
  const lookahead = Math.min(54, Math.max(30, speedMps * 4.5));
  const horizonX = Math.min(road.lengthMeters - 2, Math.max(startX + 14, startX + lookahead));
  const numSteps = 28;
  const span = horizonX - startX;
  const dx = span / numSteps;

  const egoHalfW = (vehicle.width || 1.8) / 2;
  const maxSafeOffset = Math.max(0.6, road.widthMeters / 2 - egoHalfW - 0.08);

  const offsets: { id: string; name: string; label: string; targetY: number }[] = [
    { id: 'LEFT_OUTER', name: 'Far Left', label: 'Far Left', targetY: -maxSafeOffset },
    { id: 'LEFT_MID', name: 'Left Lane', label: 'Left Lane', targetY: -maxSafeOffset * 0.58 },
    { id: 'LEFT_INNER', name: 'Center-Left', label: 'Center-Left', targetY: -maxSafeOffset * 0.25 },
    { id: 'LANE_CENTER', name: 'Center', label: 'Center', targetY: 0 },
    { id: 'RIGHT_INNER', name: 'Center-Right', label: 'Center-Right', targetY: maxSafeOffset * 0.25 },
    { id: 'RIGHT_MID', name: 'Right Lane', label: 'Right Lane', targetY: maxSafeOffset * 0.58 },
    { id: 'RIGHT_OUTER', name: 'Far Right', label: 'Far Right', targetY: maxSafeOffset },
  ];

  // Pick transition length candidates: smooth cruise shift, plus agile shift for close obstacles
  const smoothLen = Math.max(10, span * 0.58);
  const agileLen = Math.max(6.5, Math.min(smoothLen * 0.55, 11.5));

  const buildTrajectory = (
    prof: { id: string; name: string; label: string; targetY: number },
    transitionLen: number,
  ): CandidateTrajectory => {
    const waypoints: { x: number; y: number }[] = [];
    for (let i = 0; i <= numSteps; i++) {
      const x = startX + i * dx;
      const u = Math.min(1, Math.max(0, (x - startX) / transitionLen));
      const s = u * u * u * (u * (u * 6 - 15) + 10);
      const y = startY + (prof.targetY - startY) * s;
      waypoints.push({ x, y });
    }

    const evaluation = evaluateCandidateTrajectory(
      { id: prof.id, name: prof.name, waypoints },
      vehicle,
      road,
      hazards,
      roadUsers,
      weights,
    );

    let color = '#10b981';
    if (!evaluation.isFeasible || evaluation.costBreakdown.totalCost > 0.5) {
      color = '#ef4444';
    } else if (evaluation.costBreakdown.totalCost > 0.26) {
      color = '#f59e0b';
    }

    return {
      id: prof.id,
      name: prof.name,
      label: prof.label,
      targetY: Math.round(prof.targetY * 100) / 100,
      waypoints,
      lengthMeters: Math.round(evaluation.lengthMeters * 10) / 10,
      curvatureMetric: Math.round(evaluation.curvatureMetric * 1000) / 1000,
      costBreakdown: evaluation.costBreakdown,
      isFeasible: evaluation.isFeasible,
      feasibilityReason: evaluation.feasibilityReason,
      color,
      explanation: evaluation.isFeasible
        ? `Target lateral offset ${prof.targetY >= 0 ? '+' : ''}${prof.targetY.toFixed(1)} m`
        : evaluation.feasibilityReason || 'Blocked',
    };
  };

  // For each corridor, prefer the smooth curve if feasible; otherwise fall back to the agile curve
  return offsets.map((prof) => {
    const smooth = buildTrajectory(prof, smoothLen);
    if (smooth.isFeasible) return smooth;
    const agile = buildTrajectory(prof, agileLen);
    if (agile.isFeasible) return agile;
    return smooth;
  });
}
