import React, { useEffect, useRef, useState, useCallback } from 'react';
import { SimulationCoordinator, SimulationState } from './engine/simulationCoordinator';
import { CameraMode, CostWeights, PerturbationType, ScenarioId } from './types';
import { ThreeDSimulationCanvas } from './components/ThreeDSimulationCanvas';
import { ScenarioSelector } from './components/ScenarioSelector';
import { WhatIfControls } from './components/WhatIfControls';
import { PlanningStatusPanel } from './components/PlanningStatusPanel';
import { isSoundEnabled, setSoundEnabled } from './utils/audioChimes';
import {
  ChevronDown,
  ChevronUp,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';

const CAMERA_MODES: { id: CameraMode; label: string }[] = [
  { id: 'CHASE', label: 'Chase' },
  { id: 'COCKPIT', label: 'Cockpit' },
  { id: 'TOP_DOWN', label: 'Top-Down' },
  { id: 'ORBIT', label: 'Orbit' },
];

const MANEUVER_LABELS: Record<SimulationState['vehicle']['maneuverState'], { text: string; cls: string }> = {
  CRUISING: { text: 'Cruising', cls: 'text-emerald-400' },
  ADAPTING: { text: 'Adapting path', cls: 'text-sky-400' },
  BRAKING: { text: 'Slowing', cls: 'text-amber-400' },
  EMERGENCY_STOP: { text: 'Emergency stop', cls: 'text-rose-400' },
  COMPLETED: { text: 'Completed', cls: 'text-emerald-400' },
};

export default function App() {
  const coordinatorRef = useRef<SimulationCoordinator | null>(null);
  if (!coordinatorRef.current) {
    coordinatorRef.current = new SimulationCoordinator('hero_pothole_bike');
  }
  const coordinator = coordinatorRef.current;

  const [state, setState] = useState<SimulationState>(() => ({ ...coordinator.getState() }));
  const [weights, setWeights] = useState<CostWeights>(() => coordinator.getWeights());
  const [cameraMode, setCameraMode] = useState<CameraMode>('CHASE');
  const [showPaths, setShowPaths] = useState(true);
  const [showSafetyZones, setShowSafetyZones] = useState(true);
  const [showPredictions, setShowPredictions] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [simSpeed, setSimSpeed] = useState<number>(1);
  const [autoReplan, setAutoReplan] = useState(true);
  const [soundOn, setSoundOn] = useState<boolean>(isSoundEnabled());
  const [dockOpen, setDockOpen] = useState(true);

  const syncState = useCallback(() => {
    setState({ ...coordinator.getState() });
  }, [coordinator]);

  // Smooth fixed-timestep simulation loop using rAF delta time
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const loop = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      if (coordinator.getState().isRunning) {
        coordinator.step(dt * simSpeed);
        syncState();
      }
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [coordinator, simSpeed, syncState]);

  const handleTogglePlay = useCallback(() => {
    coordinator.togglePlay();
    syncState();
  }, [coordinator, syncState]);

  const handleReset = useCallback(() => {
    coordinator.reset();
    syncState();
  }, [coordinator, syncState]);

  // Practical keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'r' || e.key === 'R') {
        handleReset();
      } else if (e.key === '1') {
        setCameraMode('CHASE');
      } else if (e.key === '2') {
        setCameraMode('COCKPIT');
      } else if (e.key === '3') {
        setCameraMode('TOP_DOWN');
      } else if (e.key === '4') {
        setCameraMode('ORBIT');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleReset]);

  const handleSelectScenario = (id: ScenarioId) => {
    coordinator.reset(id);
    setCameraMode('CHASE');
    syncState();
  };

  const handlePerturb = (type: PerturbationType) => {
    coordinator.triggerPerturbation(type);
    syncState();
  };

  const handleUpdateWeights = (w: Partial<CostWeights>) => {
    coordinator.setWeights(w);
    setWeights(coordinator.getWeights());
    syncState();
  };

  const handleResetWeights = () => {
    coordinator.resetWeights();
    setWeights(coordinator.getWeights());
    syncState();
  };

  const handleChangeCruiseSpeed = (kmh: number) => {
    coordinator.setCruiseSpeed(kmh);
    syncState();
  };

  const handleToggleAutoReplan = () => {
    const next = !autoReplan;
    setAutoReplan(next);
    coordinator.setAutoReplan(next);
  };

  const handleToggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    setSoundEnabled(next);
  };

  const maneuver = MANEUVER_LABELS[state.vehicle.maneuverState];

  return (
    <div className="min-h-screen bg-[#0b1117] text-slate-100 flex flex-col">
      {/* Clean 3-zone Top Bar */}
      <header className="sticky top-0 z-30 h-14 px-4 sm:px-6 border-b border-slate-800/80 bg-[#0b1117]/95 flex items-center justify-between gap-8">
        <a
          href="#simulation"
          className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          BharatPath AI
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm text-slate-400">
          <a
            href="#simulation"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Simulation
          </a>
          <a
            href="#scenarios"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Scenarios
          </a>
          <a
            href="#planner"
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Planner
          </a>
        </nav>

        <button
          onClick={handleTogglePlay}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
        >
          {state.isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          <span>{state.isRunning ? 'Pause' : state.isCompleted ? 'Replay' : 'Start'}</span>
        </button>
      </header>

      <main className="w-full max-w-[1380px] mx-auto px-4 sm:px-6 py-5 flex-1 flex flex-col gap-5">
        {/* Primary Unobstructed 3D Simulation Viewport */}
        <section
          id="simulation"
          className="relative w-full h-[460px] sm:h-[520px] lg:h-[560px] rounded-xl overflow-hidden border border-slate-800/90 bg-[#cbd8e6]"
        >
          <ThreeDSimulationCanvas
            road={state.road}
            hazards={state.hazards}
            roadUsers={state.roadUsers}
            vehicle={state.vehicle}
            candidateTrajectories={state.candidateTrajectories}
            selectedTrajectory={state.selectedTrajectory}
            replanningEvent={state.replanningEvent}
            cameraMode={cameraMode}
            onCameraModeChange={setCameraMode}
            showPaths={showPaths}
            showSafetyZones={showSafetyZones}
            showPredictions={showPredictions}
            showHeatmap={showHeatmap}
          />

          {/* Compact Top-Left Live Readout (no backdrop-blur over WebGL) */}
          <div className="pointer-events-none absolute top-3 left-3 flex flex-col gap-2">
            <div className="flex items-center gap-3.5 px-3.5 py-2 rounded-lg bg-[#0b1117]/88 border border-slate-700/60 text-xs">
              <div>
                <span className="font-mono font-semibold tabular-nums text-base text-white">
                  {state.vehicle.speedKmh.toFixed(0)}
                </span>
                <span className="text-slate-400 ml-1">km/h</span>
              </div>
              <span className="h-4 w-px bg-slate-700" aria-hidden="true" />
              <div className={`font-medium ${maneuver.cls}`}>{maneuver.text}</div>
              <span className="hidden sm:inline h-4 w-px bg-slate-700" aria-hidden="true" />
              <div className="hidden sm:block text-slate-300 font-mono tabular-nums">
                TTC {state.vehicle.ttcSec >= 9.9 ? 'Clear' : `${state.vehicle.ttcSec.toFixed(1)}s`}
              </div>
            </div>
          </div>

          {/* Compact Top-Right Replan Notice (only when a real replan fires) */}
          {state.replanningEvent.active && (
            <div className="pointer-events-none absolute top-3 right-3 max-w-xs px-3.5 py-2 rounded-lg bg-[#0b1117]/90 border border-sky-500/50 text-xs">
              <div className="flex items-center justify-between gap-3 font-medium text-sky-300">
                <span>Path updated</span>
                <span className="font-mono tabular-nums text-slate-400">
                  {state.replanningEvent.latencyMs.toFixed(1)} ms
                </span>
              </div>
              <p className="text-slate-300 mt-0.5 leading-snug">{state.replanningEvent.reason}</p>
            </div>
          )}

          {/* Completion Summary Banner */}
          {state.isCompleted && (
            <div className="absolute bottom-20 left-1/2 -translate-x-1/2 px-5 py-3.5 rounded-xl bg-[#0b1117]/94 border border-emerald-500/50 text-xs flex flex-wrap items-center justify-center gap-4 shadow-lg">
              <div className="space-y-0.5">
                <div className="font-semibold text-emerald-400">Corridor completed</div>
                <div className="text-slate-300 font-mono tabular-nums">
                  {state.metrics.totalDistanceTraveled.toFixed(1)} m · {state.metrics.replanCount}{' '}
                  replans · {state.metrics.collisionEvents} collisions · min TTC{' '}
                  {state.metrics.minTtcSec >= 9.9 ? 'Clear' : `${state.metrics.minTtcSec.toFixed(1)}s`}
                </div>
              </div>
              <button
                onClick={handleReset}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold cursor-pointer whitespace-nowrap"
              >
                Run again
              </button>
            </div>
          )}

          {/* Collapsible Bottom Control Dock */}
          <div className="absolute bottom-3 left-1/2 -translate-x-1/2 w-[min(96%,920px)] flex flex-col items-center">
            <button
              onClick={() => setDockOpen((o) => !o)}
              className="flex items-center gap-1 px-3 py-1 rounded-t-lg bg-[#0b1117]/88 border border-b-0 border-slate-700/70 text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer"
              aria-expanded={dockOpen}
            >
              {dockOpen ? (
                <>
                  <ChevronDown className="w-3 h-3" />
                  <span>Hide controls</span>
                </>
              ) : (
                <>
                  <ChevronUp className="w-3 h-3" />
                  <span>Show controls</span>
                </>
              )}
            </button>

            {dockOpen && (
              <div className="w-full px-3 py-2 rounded-xl bg-[#0b1117]/90 border border-slate-700/70 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                {/* Playback */}
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={handleTogglePlay}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium cursor-pointer whitespace-nowrap"
                  >
                    {state.isRunning ? (
                      <Pause className="w-3.5 h-3.5" />
                    ) : (
                      <Play className="w-3.5 h-3.5" />
                    )}
                    <span>{state.isRunning ? 'Pause' : 'Play'}</span>
                  </button>
                  <button
                    onClick={handleReset}
                    title="Reset scenario (R)"
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex items-center bg-slate-900 rounded-lg p-0.5 border border-slate-800">
                    {[0.5, 1, 2].map((spd) => (
                      <button
                        key={spd}
                        onClick={() => setSimSpeed(spd)}
                        className={`px-2 py-1 rounded text-[11px] font-mono tabular-nums cursor-pointer ${
                          simSpeed === spd
                            ? 'bg-slate-700 text-white font-medium'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {spd}×
                      </button>
                    ))}
                  </div>
                </div>

                {/* Camera Modes */}
                <div className="flex items-center bg-slate-900 rounded-lg p-0.5 border border-slate-800">
                  {CAMERA_MODES.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setCameraMode(m.id)}
                      className={`px-2.5 py-1 rounded text-[11px] font-medium whitespace-nowrap cursor-pointer ${
                        cameraMode === m.id
                          ? 'bg-sky-500 text-slate-950 font-semibold'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {/* Overlay Layer Toggles + Sound */}
                <div className="flex items-center gap-1">
                  {[
                    { label: 'Paths', active: showPaths, toggle: () => setShowPaths((v) => !v) },
                    {
                      label: 'Predict',
                      active: showPredictions,
                      toggle: () => setShowPredictions((v) => !v),
                    },
                    {
                      label: 'Buffers',
                      active: showSafetyZones,
                      toggle: () => setShowSafetyZones((v) => !v),
                    },
                    {
                      label: 'Heatmap',
                      active: showHeatmap,
                      toggle: () => setShowHeatmap((v) => !v),
                    },
                  ].map((layer) => (
                    <button
                      key={layer.label}
                      onClick={layer.toggle}
                      className={`px-2 py-1 rounded text-[11px] font-medium border whitespace-nowrap cursor-pointer ${
                        layer.active
                          ? 'bg-slate-800 border-slate-600 text-slate-100'
                          : 'bg-transparent border-slate-800 text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      {layer.label}
                    </button>
                  ))}
                  <button
                    onClick={handleToggleSound}
                    title={soundOn ? 'Mute alert chime' : 'Enable alert chime'}
                    className={`p-1.5 rounded-lg border cursor-pointer ${
                      soundOn
                        ? 'bg-slate-800 border-slate-600 text-sky-400'
                        : 'bg-transparent border-slate-800 text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {soundOn ? (
                      <Volume2 className="w-3.5 h-3.5" />
                    ) : (
                      <VolumeX className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Balanced 2-column Controls: Scenarios & Live Perturbations */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
          <ScenarioSelector
            currentScenarioId={state.scenario.id}
            onSelectScenario={handleSelectScenario}
          />
          <WhatIfControls
            onPerturb={handlePerturb}
            cruiseSpeedKmh={state.vehicle.cruiseSpeedKmh}
            onChangeCruiseSpeed={handleChangeCruiseSpeed}
            autoReplan={autoReplan}
            onToggleAutoReplan={handleToggleAutoReplan}
          />
        </div>

        {/* Live Planner Transparency, Cost Breakdown, Inline Tuning & Candidate Table */}
        <PlanningStatusPanel
          selectedTrajectory={state.selectedTrajectory}
          candidateTrajectories={state.candidateTrajectories}
          weights={weights}
          onUpdateWeights={handleUpdateWeights}
          onResetWeights={handleResetWeights}
          explainabilityText={state.explainabilityText}
          tradeOffText={state.tradeOffText}
          metrics={state.metrics}
        />
      </main>

      <footer className="border-t border-slate-800/80 px-4 sm:px-6 py-4 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-2 max-w-[1380px] mx-auto w-full">
        <span>BharatPath AI · Adaptive Path Planning Simulator</span>
        <span>Shortcuts: Space play/pause · R reset · 1–4 camera views · Drag to orbit</span>
      </footer>
    </div>
  );
}
