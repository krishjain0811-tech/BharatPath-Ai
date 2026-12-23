import React, { useState } from 'react';
import { CandidateTrajectory, CostWeights, EvaluationMetrics } from '../types';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';

interface PlanningStatusPanelProps {
  selectedTrajectory: CandidateTrajectory;
  candidateTrajectories: CandidateTrajectory[];
  weights: CostWeights;
  onUpdateWeights: (w: Partial<CostWeights>) => void;
  onResetWeights: () => void;
  explainabilityText: string;
  tradeOffText: string;
  metrics: EvaluationMetrics;
}

const COST_FACTORS: {
  key: keyof CostWeights;
  label: string;
  valueKey: keyof CandidateTrajectory['costBreakdown'];
  hint: string;
  barClass: string;
}[] = [
  {
    key: 'wInteraction',
    label: 'Interaction risk',
    valueKey: 'interactionRisk',
    hint: 'Predicted road user conflicts',
    barClass: 'bg-sky-500',
  },
  {
    key: 'wHazard',
    label: 'Road hazard risk',
    valueKey: 'roadHazardRisk',
    hint: 'Potholes, barricades & debris',
    barClass: 'bg-amber-500',
  },
  {
    key: 'wSafetyMargin',
    label: 'Safety margin',
    valueKey: 'safetyMarginCost',
    hint: 'Dynamic clearance buffer breach',
    barClass: 'bg-rose-500',
  },
  {
    key: 'wUncertainty',
    label: 'Behavior uncertainty',
    valueKey: 'behaviorUncertainty',
    hint: 'Variance in predicted paths',
    barClass: 'bg-orange-400',
  },
  {
    key: 'wSmoothness',
    label: 'Lateral smoothness',
    valueKey: 'smoothnessCost',
    hint: 'Steering curvature penalty',
    barClass: 'bg-emerald-500',
  },
  {
    key: 'wDistance',
    label: 'Detour distance',
    valueKey: 'distanceCost',
    hint: 'Extra path length',
    barClass: 'bg-slate-400',
  },
];

export const PlanningStatusPanel: React.FC<PlanningStatusPanelProps> = ({
  selectedTrajectory,
  candidateTrajectories,
  weights,
  onUpdateWeights,
  onResetWeights,
  explainabilityText,
  tradeOffText,
  metrics,
}) => {
  const [showTuning, setShowTuning] = useState(false);
  const cb = selectedTrajectory.costBreakdown;

  const riskLabel =
    selectedTrajectory.id === 'EMERGENCY_STOP'
      ? 'Full stop'
      : cb.totalCost > 0.45
      ? 'High risk'
      : cb.totalCost > 0.22
      ? 'Moderate risk'
      : 'Low risk';

  const riskTextClass =
    selectedTrajectory.id === 'EMERGENCY_STOP' || cb.totalCost > 0.45
      ? 'text-rose-400'
      : cb.totalCost > 0.22
      ? 'text-amber-400'
      : 'text-emerald-400';

  return (
    <section
      id="planner"
      className="p-5 rounded-xl bg-[#111822] border border-slate-800/80 space-y-6"
    >
      {/* Decision Summary */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>Active corridor</span>
            <span aria-hidden="true">·</span>
            <span className={`font-medium ${riskTextClass}`}>{riskLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {selectedTrajectory.lengthMeters.toFixed(1)} m
            </span>
          </div>
          <h2 className="text-lg font-semibold text-slate-100">{selectedTrajectory.name}</h2>
          <p className="text-sm text-slate-300 leading-relaxed">{explainabilityText}</p>
          <p className="text-xs text-slate-400">{tradeOffText}</p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right pr-3 border-r border-slate-800">
            <div className="text-xs text-slate-400">Weighted cost</div>
            <div className="text-2xl font-mono font-semibold tabular-nums text-slate-100 leading-tight">
              {cb.totalCost.toFixed(2)}
            </div>
          </div>

          <button
            onClick={() => setShowTuning((s) => !s)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
              showTuning
                ? 'bg-sky-500 text-slate-950 border-sky-500 font-semibold'
                : 'bg-slate-900 text-slate-200 border-slate-800 hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{showTuning ? 'Hide weights' : 'Tune weights'}</span>
          </button>
        </div>
      </div>

      {/* Live Run Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 py-4 border-y border-slate-800/80 text-xs">
        <div>
          <div className="text-slate-400">Progress</div>
          <div className="text-base font-mono font-semibold tabular-nums text-slate-100 mt-0.5">
            {metrics.scenarioCompletionRatePct}%
          </div>
        </div>
        <div>
          <div className="text-slate-400">Replans</div>
          <div className="text-base font-mono font-semibold tabular-nums text-slate-100 mt-0.5">
            {metrics.replanCount}
          </div>
        </div>
        <div>
          <div className="text-slate-400">Avg compute</div>
          <div className="text-base font-mono font-semibold tabular-nums text-slate-100 mt-0.5">
            {metrics.avgReplanLatencyMs.toFixed(1)} ms
          </div>
        </div>
        <div>
          <div className="text-slate-400">Min TTC</div>
          <div className="text-base font-mono font-semibold tabular-nums text-slate-100 mt-0.5">
            {metrics.minTtcSec >= 9.9 ? 'Clear' : `${metrics.minTtcSec.toFixed(1)} s`}
          </div>
        </div>
        <div>
          <div className="text-slate-400">Passed safely</div>
          <div className="text-base font-mono font-semibold tabular-nums text-emerald-400 mt-0.5">
            {metrics.conflictEventsAvoided}
          </div>
        </div>
        <div>
          <div className="text-slate-400">Collisions</div>
          <div
            className={`text-base font-mono font-semibold tabular-nums mt-0.5 ${
              metrics.collisionEvents + metrics.hazardHits > 0
                ? 'text-rose-400'
                : 'text-emerald-400'
            }`}
          >
            {metrics.collisionEvents} / {metrics.hazardHits}
          </div>
        </div>
      </div>

      {/* Cost Breakdown & Optional Inline Weight Sliders */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">Cost Breakdown</h3>
          {showTuning && (
            <button
              onClick={onResetWeights}
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset defaults</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-4">
          {COST_FACTORS.map(({ key, label, valueKey, hint, barClass }) => {
            const val = cb[valueKey];
            const pct = Math.min(100, Math.round(val * 100));
            return (
              <div key={key} className="space-y-1.5">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="text-slate-300 font-medium">{label}</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {pct}%
                    <span className="text-slate-500 ml-1.5">w={weights[key].toFixed(2)}</span>
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full transition-all duration-150 ${barClass}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                {showTuning ? (
                  <input
                    type="range"
                    min={0}
                    max={0.6}
                    step={0.02}
                    value={weights[key]}
                    onChange={(e) => onUpdateWeights({ [key]: parseFloat(e.target.value) })}
                    className="w-full accent-sky-500 cursor-pointer pt-0.5"
                    aria-label={`${label} weight`}
                  />
                ) : (
                  <div className="text-xs text-slate-500">{hint}</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Candidate Matrix */}
      <div className="space-y-2.5 overflow-x-auto">
        <h3 className="text-sm font-semibold text-slate-200">Candidate Corridors</h3>
        <table className="w-full text-left text-xs border-collapse min-w-[640px]">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400 font-medium">
              <th className="py-2 pr-3">Corridor</th>
              <th className="py-2 px-3">Length</th>
              <th className="py-2 px-3">Interaction</th>
              <th className="py-2 px-3">Hazards</th>
              <th className="py-2 px-3">Margin</th>
              <th className="py-2 px-3">Total cost</th>
              <th className="py-2 pl-3">Result</th>
            </tr>
          </thead>
          <tbody className="font-mono tabular-nums">
            {candidateTrajectories.map((cand) => {
              const isSelected = cand.id === selectedTrajectory.id;
              return (
                <tr
                  key={cand.id}
                  className={`border-b border-slate-800/60 transition-colors ${
                    isSelected
                      ? 'bg-sky-500/10 text-slate-100'
                      : 'text-slate-400 hover:bg-slate-900/60'
                  }`}
                >
                  <td className="py-2.5 pr-3 font-sans font-medium whitespace-nowrap">
                    <span className={isSelected ? 'text-sky-300' : 'text-slate-200'}>
                      {cand.name}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">{cand.lengthMeters.toFixed(1)} m</td>
                  <td className="py-2.5 px-3">
                    {Math.round(cand.costBreakdown.interactionRisk * 100)}%
                  </td>
                  <td className="py-2.5 px-3">
                    {Math.round(cand.costBreakdown.roadHazardRisk * 100)}%
                  </td>
                  <td className="py-2.5 px-3">
                    {Math.round(cand.costBreakdown.safetyMarginCost * 100)}%
                  </td>
                  <td className="py-2.5 px-3 font-semibold text-slate-200">
                    {cand.costBreakdown.totalCost.toFixed(3)}
                  </td>
                  <td className="py-2.5 pl-3 font-sans whitespace-nowrap">
                    {isSelected ? (
                      <span className="text-emerald-400 font-medium">Selected</span>
                    ) : !cand.isFeasible ? (
                      <span className="text-rose-400">{cand.feasibilityReason || 'Blocked'}</span>
                    ) : (
                      <span className="text-slate-400">Available</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
};
