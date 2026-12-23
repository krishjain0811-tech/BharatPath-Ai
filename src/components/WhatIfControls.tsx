import React from 'react';
import { PerturbationType } from '../types';
import {
  AlertTriangle,
  Bike,
  Car,
  PersonStanding,
  ShieldAlert,
  Truck,
  Users,
} from 'lucide-react';

interface WhatIfControlsProps {
  onPerturb: (type: PerturbationType) => void;
  cruiseSpeedKmh: number;
  onChangeCruiseSpeed: (kmh: number) => void;
  autoReplan: boolean;
  onToggleAutoReplan: () => void;
}

const OBSTACLE_ACTIONS: {
  type: PerturbationType;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { type: 'pothole', label: 'Add pothole', icon: AlertTriangle },
  { type: 'barricade', label: 'Add barricade', icon: ShieldAlert },
  { type: 'swerve', label: 'Swerve bike', icon: Bike },
  { type: 'cow', label: 'Add cattle', icon: Users },
  { type: 'pedestrian', label: 'Add pedestrian', icon: PersonStanding },
  { type: 'auto', label: 'Add auto', icon: Car },
  { type: 'car', label: 'Add sedan', icon: Car },
  { type: 'truck', label: 'Add truck', icon: Truck },
];

export const WhatIfControls: React.FC<WhatIfControlsProps> = ({
  onPerturb,
  cruiseSpeedKmh,
  onChangeCruiseSpeed,
  autoReplan,
  onToggleAutoReplan,
}) => {
  return (
    <section className="flex flex-col justify-between gap-5 p-5 rounded-xl bg-[#111822] border border-slate-800/80 h-full">
      <div className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-100">Live Obstacles</h2>
          <span className="text-xs text-slate-400 whitespace-nowrap">
            Spawns ahead of ego vehicle
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {OBSTACLE_ACTIONS.map(({ type, label, icon: Icon }) => (
            <button
              key={type}
              onClick={() => onPerturb(type)}
              className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <Icon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="pt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
        <label className="flex-1 min-w-[200px] space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300 font-medium">Target cruise speed</span>
            <span className="font-mono tabular-nums text-sky-400 font-medium">
              {cruiseSpeedKmh} km/h
            </span>
          </div>
          <input
            type="range"
            min={12}
            max={55}
            step={1}
            value={cruiseSpeedKmh}
            onChange={(e) => onChangeCruiseSpeed(Number(e.target.value))}
            className="w-full accent-sky-500 cursor-pointer"
          />
        </label>

        <button
          onClick={onToggleAutoReplan}
          className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
            autoReplan
              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
              : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
          }`}
        >
          Auto-replan: {autoReplan ? 'On' : 'Off'}
        </button>
      </div>
    </section>
  );
};
