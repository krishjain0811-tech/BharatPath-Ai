import { RoadHazard, RoadModel, RoadUser } from '../types';
import { calculateDynamicSafetyMargin } from './riskEngine';
import { predictRoadUserTrajectories } from './prediction';

export class ObjectTracker {
  private trackedUsers: Map<string, RoadUser> = new Map();

  public reset(initialUsers: RoadUser[] = []) {
    this.trackedUsers.clear();
    for (const u of initialUsers) {
      this.trackedUsers.set(u.id, {
        ...u,
        history: [{ x: u.x, y: u.y }],
        dynamicSafetyMargin: calculateDynamicSafetyMargin(u),
      });
    }
  }

  public update(
    users: RoadUser[],
    hazards: RoadHazard[],
    road: RoadModel,
    vehicleSpeedKmh = 30,
  ): RoadUser[] {
    const updatedList: RoadUser[] = [];
    const activeIds = new Set<string>();

    for (const incoming of users) {
      activeIds.add(incoming.id);
      const prev = this.trackedUsers.get(incoming.id);

      let tracked: RoadUser;
      if (!prev) {
        tracked = {
          ...incoming,
          history: [{ x: incoming.x, y: incoming.y }],
        };
      } else {
        // Use the agent's physical velocity directly to prevent teleport-induced spikes
        const filteredVx = prev.vx * 0.25 + incoming.vx * 0.75;
        const filteredVy = prev.vy * 0.25 + incoming.vy * 0.75;
        const speedMps = Math.hypot(filteredVx, filteredVy);
        const speedKmh = Math.round(speedMps * 3.6 * 10) / 10;
        const headingDeg =
          speedMps > 0.15 ? (Math.atan2(filteredVy, filteredVx) * 180) / Math.PI : incoming.headingDeg;

        const lastPt = prev.history[prev.history.length - 1];
        const newHistory = [...prev.history];
        if (!lastPt || Math.hypot(incoming.x - lastPt.x, incoming.y - lastPt.y) > 0.4) {
          newHistory.push({ x: incoming.x, y: incoming.y });
          if (newHistory.length > 24) newHistory.shift();
        }

        tracked = {
          ...incoming,
          vx: incoming.vx,
          vy: incoming.vy,
          speedKmh,
          headingDeg,
          history: newHistory,
        };
      }

      tracked.dynamicSafetyMargin = calculateDynamicSafetyMargin(tracked, vehicleSpeedKmh);
      const prediction = predictRoadUserTrajectories(tracked, hazards, road);
      tracked.predictedTrajectories = prediction.predictedTrajectories;
      if (prediction.isEvasiveAlert || incoming.isEvasiveAction) {
        tracked.uncertainty = 'high';
      } else if (incoming.class !== 'animal') {
        tracked.uncertainty = prediction.uncertainty;
      }
      tracked.nearHazardId = prediction.nearHazardId;

      this.trackedUsers.set(tracked.id, tracked);
      updatedList.push(tracked);
    }

    // Prune removed users
    for (const id of Array.from(this.trackedUsers.keys())) {
      if (!activeIds.has(id)) {
        this.trackedUsers.delete(id);
      }
    }

    return updatedList;
  }

  public getTrackedUsers(): RoadUser[] {
    return Array.from(this.trackedUsers.values());
  }
}
