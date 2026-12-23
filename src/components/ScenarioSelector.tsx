import React from 'react';
import { SCENARIOS, SCENARIO_ORDER } from '../engine/scenarios';
import { ScenarioId } from '../types';

interface ScenarioSelectorProps {
  currentScenarioId: ScenarioId;
  onSelectScenario: (id: ScenarioId) => void;
}

export const ScenarioSelector: React.FC<ScenarioSelectorProps> = ({
  currentScenarioId,
  onSelectScenario,
}) => {
  const current = SCENARIOS[currentScenarioId];

  return (
    <section
      id="scenarios"
      className="flex flex-col justify-between gap-5 p-5 rounded-xl bg-[#111822] border border-slate-800/80 h-full"
    >
      <div className="space-y-4">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-base font-semibold text-slate-100">Road Scenarios</h2>
          <span className="text-xs text-slate-400 tabular-nums whitespace-nowrap">
            {current.difficulty} · {current.road.widthMeters.toFixed(1)} m wide
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Road scenarios">
          {SCENARIO_ORDER.map((id) => {
            const sc = SCENARIOS[id];
            const isSelected = id === currentScenarioId;
            return (
              <button
                key={id}
                role="tab"
                aria-selected={isSelected}
                onClick={() => onSelectScenario(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                  isSelected
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'bg-slate-900/90 text-slate-300 hover:bg-slate-800 hover:text-white border border-slate-800'
                }`}
              >
                {sc.shortLabel}
              </button>
            );
          })}
        </div>

        <div className="pt-3 border-t border-slate-800/80 space-y-2">
          <h3 className="text-sm font-semibold text-slate-100">{current.title}</h3>
          <p className="text-sm text-slate-400 leading-relaxed">{current.description}</p>
        </div>
      </div>

      <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
        {current.keyChallenges.map((item, idx) => (
          <React.Fragment key={item}>
            {idx > 0 && <span aria-hidden="true">·</span>}
            <span>{item}</span>
          </React.Fragment>
        ))}
      </div>
    </section>
  );
};
