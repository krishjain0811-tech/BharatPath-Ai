import {
  PredictedTrajectory,
  RoadHazard,
  RoadModel,
  RoadUser,
  TrajectoryPoint,
  UncertaintyLevel,
} from '../types';

/**
 * Multi-hypothesis short-term behavior predictor (2.5s horizon).
 * Accounts for evasive swerves around ahead road hazards and erratic wandering
 * for vulnerable road users (animals, pedestrians).
 */
export function predictRoadUserTrajectories(
  user: RoadUser,
  hazards: RoadHazard[],
  road: RoadModel,
  dt = 0.5,
  steps = 5,
): {
  predictedTrajectories: PredictedTrajectory[];
  uncertainty: UncertaintyLevel;
  nearHazardId?: string;
  isEvasiveAlert: boolean;
} {
  const vx = user.vx;
  const vy = user.vy;
  const speed = Math.hypot(vx, vy);
  const halfW = road.widthMeters / 2;

  // Stationary agents stay in place
  if (speed < 0.25 && user.class !== 'animal' && user.class !== 'pedestrian') {
    const pts: TrajectoryPoint[] = [];
    for (let s = 1; s <= steps; s++) {
      pts.push({ x: user.x, y: user.y, t: s * dt });
    }
    return {
      predictedTrajectories: [
        {
          id: `${user.id}_static`,
          name: 'Stationary',
          probability: 1.0,
          points: pts,
          description: 'Remains stopped in place.',
          swerveDirection: 'straight',
        },
      ],
      uncertainty: 'low',
      isEvasiveAlert: false,
    };
  }

  // Check if moving forward user is heading toward any hazard ahead
  let threateningHazard: RoadHazard | null = null;
  let distToHazard = Infinity;
  const movingForward = vx > 0.5;

  if (movingForward) {
    for (const hz of hazards) {
      const dx = hz.x - user.x;
      const dy = hz.y - user.y;
      if (dx > 0 && dx < 20 && Math.abs(dy) < 2.2) {
        const d = Math.hypot(dx, dy);
        if (d < distToHazard) {
          distToHazard = d;
          threateningHazard = hz;
        }
      }
    }
  }

  const branches: PredictedTrajectory[] = [];
  let uncertainty: UncertaintyLevel = user.uncertainty;
  let isEvasiveAlert = false;

  if (threateningHazard && distToHazard < 18) {
    isEvasiveAlert = true;
    uncertainty = 'high';

    const hazardOnRight = threateningHazard.y >= user.y;
    const leftP = hazardOnRight ? 0.55 : 0.15;
    const straightP = 0.2;
    const rightP = hazardOnRight ? 0.25 : 0.65;

    const tStraight: TrajectoryPoint[] = [];
    const tLeft: TrajectoryPoint[] = [];
    const tRight: TrajectoryPoint[] = [];

    for (let s = 1; s <= steps; s++) {
      const t = s * dt;
      tStraight.push({
        x: user.x + vx * t * 0.85,
        y: user.y + vy * t,
        t,
      });
      const shift = Math.min(1.9, (t * speed) / 8 * 1.4);
      tLeft.push({
        x: user.x + vx * t,
        y: Math.max(-halfW + 0.5, user.y - shift),
        t,
      });
      tRight.push({
        x: user.x + vx * t,
        y: Math.min(halfW - 0.5, user.y + shift),
        t,
      });
    }

    branches.push(
      {
        id: `${user.id}_pred_left`,
        name: 'Swerve Left',
        probability: leftP,
        points: tLeft,
        description: 'Evasive detour to the left around hazard.',
        swerveDirection: 'left',
      },
      {
        id: `${user.id}_pred_right`,
        name: 'Swerve Right',
        probability: rightP,
        points: tRight,
        description: 'Evasive detour to the right around hazard.',
        swerveDirection: 'right',
      },
      {
        id: `${user.id}_pred_straight`,
        name: 'Maintain Heading',
        probability: straightP,
        points: tStraight,
        description: 'Slows down while staying on line.',
        swerveDirection: 'straight',
      },
    );
  } else if (user.class === 'animal') {
    uncertainty = 'high';
    const crossDir = Math.abs(vy) > 0.15 ? Math.sign(vy) : user.y > 0 ? -1 : 1;
    const tCross: TrajectoryPoint[] = [];
    const tHold: TrajectoryPoint[] = [];
    for (let s = 1; s <= steps; s++) {
      const t = s * dt;
      tCross.push({
        x: user.x + vx * t,
        y: Math.max(-halfW + 0.4, Math.min(halfW - 0.4, user.y + crossDir * Math.max(0.7, Math.abs(vy)) * t)),
        t,
      });
      tHold.push({
        x: user.x + vx * t * 0.25,
        y: user.y,
        t,
      });
    }
    branches.push(
      {
        id: `${user.id}_pred_cross`,
        name: 'Lane Crossing',
        probability: 0.7,
        points: tCross,
        description: 'Continues stepping across the carriageway.',
        swerveDirection: crossDir < 0 ? 'left' : 'right',
      },
      {
        id: `${user.id}_pred_hold`,
        name: 'Pause / Linger',
        probability: 0.3,
        points: tHold,
        description: 'Slows or stops near current spot.',
        swerveDirection: 'straight',
      },
    );
  } else {
    const tMain: TrajectoryPoint[] = [];
    for (let s = 1; s <= steps; s++) {
      const t = s * dt;
      tMain.push({
        x: user.x + vx * t,
        y: Math.max(-halfW + 0.3, Math.min(halfW - 0.3, user.y + vy * t)),
        t,
      });
    }
    branches.push({
      id: `${user.id}_pred_nominal`,
      name: 'Nominal Motion',
      probability: 0.85,
      points: tMain,
      description: 'Continues along current velocity vector.',
      swerveDirection: 'straight',
    });

    if (user.uncertainty === 'high' || user.class === 'bike' || user.class === 'pedestrian') {
      const driftSign = Math.abs(vy) > 0.1 ? Math.sign(vy) : user.y < 0 ? 1 : -1;
      const tDrift: TrajectoryPoint[] = [];
      for (let s = 1; s <= steps; s++) {
        const t = s * dt;
        tDrift.push({
          x: user.x + vx * t,
          y: Math.max(-halfW + 0.3, Math.min(halfW - 0.3, user.y + vy * t + driftSign * 0.35 * t)),
          t,
        });
      }
      branches.push({
        id: `${user.id}_pred_drift`,
        name: 'Lateral Drift',
        probability: 0.15,
        points: tDrift,
        description: 'Possible slight lateral deviation.',
        swerveDirection: driftSign < 0 ? 'left' : 'right',
      });
    }
  }

  return {
    predictedTrajectories: branches,
    uncertainty,
    nearHazardId: threateningHazard?.id,
    isEvasiveAlert,
  };
}
