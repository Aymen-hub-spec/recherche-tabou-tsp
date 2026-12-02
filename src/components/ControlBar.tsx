import {
  Camera,
  FastForward,
  Keyboard,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  StepForward,
} from 'lucide-react';
import type { AlgorithmMode } from '../algo/tabuSearch';

interface ControlBarProps {
  mode: AlgorithmMode;
  isPlaying: boolean;
  isBlocked: boolean;
  canStep: boolean;
  canStepBack: boolean;
  speed: number;
  tenure: number;
  diversificationEnabled: boolean;
  projectorMode: boolean;
  onModeChange: (mode: AlgorithmMode) => void;
  onStepBack: () => void;
  onStep: () => void;
  onFastForward50: () => void;
  onTogglePlay: () => void;
  onResetTour: () => void;
  onSpeedChange: (speed: number) => void;
  onTenureChange: (tenure: number) => void;
  onToggleDiversification: () => void;
  onToggleProjectorMode: () => void;
  onCapturePng: () => void;
}

export function ControlBar({
  mode,
  isPlaying,
  isBlocked,
  canStep,
  canStepBack,
  speed,
  tenure,
  diversificationEnabled,
  projectorMode,
  onModeChange,
  onStepBack,
  onStep,
  onFastForward50,
  onTogglePlay,
  onResetTour,
  onSpeedChange,
  onTenureChange,
  onToggleDiversification,
  onToggleProjectorMode,
  onCapturePng,
}: ControlBarProps) {
  const playDisabled = !canStep || isBlocked;

  return (
    <header className="shrink-0 w-full border-b border-slate-800/90 bg-[#0F172A] px-3.5 py-2">
      <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 shrink-0">
          <h1 className="text-sm font-bold tracking-tight text-slate-100 whitespace-nowrap">
            Recherche Tabou · TSP
          </h1>
          <div className="relative group shrink-0">
            <button
              type="button"
              aria-label="Raccourcis clavier"
              title="Raccourcis clavier : → Étape suiv. · ← Étape préc. · Espace Lecture/Pause · R Réinitialiser"
              className="inline-flex items-center justify-center rounded-md border border-slate-700/90 bg-slate-800/70 p-1 text-slate-400 hover:text-cyan-300 hover:border-cyan-500/40 transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <div
              role="tooltip"
              className="pointer-events-none invisible opacity-0 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 transition-opacity duration-150 absolute left-0 top-full mt-2 z-50 w-72 rounded-lg border border-slate-700 bg-[#0B1120] p-2.5 text-[11px] text-slate-200 shadow-xl"
            >
              <div className="font-bold text-cyan-300 mb-1">Raccourcis clavier</div>
              <ul className="space-y-1 font-mono text-[10.5px]">
                <li className="flex justify-between">
                  <span className="text-slate-400">Étape suivante</span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-100">→</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-slate-400">Étape précédente</span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-100">←</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-slate-400">Lecture / Pause</span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-100">Espace</span>
                </li>
                <li className="flex justify-between">
                  <span className="text-slate-400">Réinitialiser</span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-100">R</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div
          role="group"
          aria-label="Mode d'algorithme"
          className="flex items-center gap-0.5 rounded-lg bg-[#0B1120] p-0.5 border border-slate-800 shrink-0"
        >
          <button
            type="button"
            onClick={() => onModeChange('tabu')}
            aria-pressed={mode === 'tabu'}
            className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400 ${
              mode === 'tabu'
                ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            Recherche Tabou
          </button>
          <button
            type="button"
            onClick={() => onModeChange('descent')}
            aria-pressed={mode === 'descent'}
            className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400 ${
              mode === 'descent'
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            Descente Classique
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onStepBack}
            disabled={!canStepBack}
            title="Étape précédente (Raccourci : Flèche Gauche)"
            aria-label="Étape précédente (-1 itération)"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 border border-slate-700 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            <span>◀ Étape préc.</span>
          </button>

          <button
            type="button"
            onClick={onStep}
            disabled={playDisabled}
            title="Étape suivante (+1 itération) — Raccourci : Flèche Droite"
            aria-label="Étape suivante (+1 itération)"
            className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-2 py-1 text-[11px] font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            <StepForward className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Étape (+1)</span>
          </button>

          <button
            type="button"
            onClick={onFastForward50}
            disabled={playDisabled}
            title="Exécuter instantanément 50 itérations"
            aria-label="Avance rapide +50 itérations"
            className="inline-flex items-center gap-1 rounded-lg bg-cyan-950/70 px-2 py-1 text-[11px] font-bold text-cyan-200 border border-cyan-500/40 hover:bg-cyan-900/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            <FastForward className="h-3 w-3" aria-hidden="true" />
            <span>+50 it.</span>
          </button>

          <button
            type="button"
            onClick={onTogglePlay}
            disabled={playDisabled && !isPlaying}
            title="Lecture / Pause (Raccourci : Espace)"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 ${
              isPlaying
                ? 'bg-amber-500/20 text-amber-200 border-amber-500/50 hover:bg-amber-500/30'
                : 'bg-slate-800 text-slate-100 border-slate-700 hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed'
            }`}
          >
            {isPlaying ? (
              <>
                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Lecture</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onResetTour}
            title="Réinitialiser le parcours (Raccourci : R)"
            aria-label="Réinitialiser le parcours"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800/80 px-2 py-1 text-[11px] font-semibold text-slate-200 border border-slate-700 hover:bg-slate-700 hover:text-white transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Réinitialiser</span>
          </button>
        </div>

        <div className="flex items-center gap-2 pr-1 shrink-0">
          <div className="flex items-center gap-1 shrink-0">
            <label
              htmlFor="speed-slider"
              className="text-[11px] font-semibold text-slate-300 whitespace-nowrap"
            >
              Vitesse
            </label>
            <input
              id="speed-slider"
              type="range"
              min={1}
              max={20}
              step={1}
              value={speed}
              onChange={(e) => onSpeedChange(Number(e.target.value))}
              className="projector-slider w-8"
            />
            <span className="font-mono text-[11px] font-bold text-cyan-300 w-9 text-right whitespace-nowrap">
              {speed} it/s
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <label
              htmlFor="tenure-slider"
              className={`text-[11px] font-semibold whitespace-nowrap ${
                mode === 'descent' ? 'text-slate-500' : 'text-slate-300'
              }`}
            >
              Tenure
            </label>
            <input
              id="tenure-slider"
              type="range"
              min={1}
              max={15}
              step={1}
              value={tenure}
              disabled={mode === 'descent'}
              onChange={(e) => onTenureChange(Number(e.target.value))}
              className="projector-slider w-8"
            />
            <span
              className={`font-mono text-[11px] font-bold w-4 text-right whitespace-nowrap ${
                mode === 'descent' ? 'text-slate-500' : 'text-cyan-300'
              }`}
            >
              {tenure}
            </span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={diversificationEnabled}
            disabled={mode === 'descent'}
            onClick={onToggleDiversification}
            title="Active une pénalité de fréquence sur les arêtes après 15 itérations sans record"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-cyan-400 ${
              diversificationEnabled && mode === 'tabu'
                ? 'bg-violet-500/20 text-violet-200 border-violet-400/50'
                : 'bg-slate-800/80 text-slate-300 border-slate-700 hover:bg-slate-700'
            }`}
          >
            <Shuffle className="h-3 w-3" aria-hidden="true" />
            <span>Diversification</span>
            <span
              className={`font-mono text-[10px] font-bold ${
                diversificationEnabled && mode === 'tabu'
                  ? 'text-violet-300'
                  : 'text-slate-500'
              }`}
            >
              {diversificationEnabled && mode === 'tabu' ? 'ON' : 'OFF'}
            </span>
          </button>

          <button
            type="button"
            aria-pressed={projectorMode}
            onClick={onToggleProjectorMode}
            title="Mode Projecteur : agrandit les sommets, poids d'arêtes et valeurs numériques"
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400 ${
              projectorMode
                ? 'bg-amber-500/20 text-amber-200 border-amber-400/60'
                : 'bg-slate-800/80 text-slate-200 border-slate-700 hover:bg-slate-700'
            }`}
          >
            <Monitor className="h-3 w-3" aria-hidden="true" />
            <span>Mode Projecteur</span>
          </button>

          <button
            type="button"
            onClick={onCapturePng}
            title="Capture PNG : exporter une diapositive haute résolution prête à l'emploi"
            aria-label="Capture PNG"
            className="inline-flex items-center justify-center rounded-lg bg-slate-800/80 p-1.5 text-slate-200 border border-slate-700 hover:bg-slate-700 hover:text-cyan-300 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
