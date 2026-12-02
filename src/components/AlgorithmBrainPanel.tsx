import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CircleDot,
  Code2,
  Eye,
  FlaskConical,
  ListChecks,
  Lock,
  PauseCircle,
  Repeat,
  Sparkles,
  Table2,
} from 'lucide-react';
import {
  formatDistance,
  type AlgorithmMode,
  type AspirationInfo,
  type CandidateOutcome,
  type DescentBaseline,
  type EvaluatedCandidate,
  type NeighborhoodType,
  type StepStatus,
  type TabuEntry,
} from '../algo/tabuSearch';

interface AlgorithmBrainPanelProps {
  iteration: number;
  currentDistance: number;
  bestDistance: number;
  canShowRecord: boolean;
  status: StepStatus;
  lastDelta: number;
  mode: AlgorithmMode;
  tenure: number;
  nodeCount: number;
  neighborhoodType: NeighborhoodType;
  tabuList: TabuEntry[];
  topCandidates: EvaluatedCandidate[];
  lastAspiration: AspirationInfo | null;
  diversificationEnabled: boolean;
  stagnationCount: number;
  cycleDetectedAtIteration: number | null;
  descentBaseline: DescentBaseline;
  showPseudoCode: boolean;
  projectorMode: boolean;
  onShowRecord: () => void;
  onHoverCandidate: (candidate: EvaluatedCandidate | null) => void;
  onTogglePseudoCode: () => void;
  onOpenTraceModal: () => void;
  onOpenTenureLab: () => void;
}

const PSEUDO_CODE_STEPS: Array<{ step: number; text: string }> = [
  { step: 1, text: '1. Initialiser S ← S₀, record S* ← S₀, Liste Tabou T ← ∅' },
  { step: 2, text: '2. Générer tous les voisins V(S) triés par coût' },
  { step: 3, text: '3. Choisir le meilleur voisin non tabou S′ ∈ V(S) \\ T' },
  { step: 4, text: '4. Critère d’aspiration : si S′ ∈ T et f(S′) < f(S*), accepter' },
  { step: 5, text: '5. Accepter S ← S′ (dégradation permise) et MÀJ record S*' },
  { step: 6, text: '6. Décrémenter T (tenure − 1) et verrouiller le mouvement inverse' },
];

function getActivePseudoStep(status: StepStatus): number {
  switch (status) {
    case 'initial':
      return 1;
    case 'local_optimum':
    case 'auto_stopped':
      return 2;
    case 'improvement':
      return 3;
    case 'aspiration':
      return 4;
    case 'degradation':
      return 5;
  }
}

function getStatusDisplay(status: StepStatus, lastDelta: number) {
  switch (status) {
    case 'improvement':
      return {
        label: 'Amélioration',
        detail: `${formatDistance(lastDelta)}`,
        className: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
        Icon: ArrowDownRight,
      };
    case 'degradation':
      return {
        label: 'Dégradation acceptée',
        detail: `+${formatDistance(Math.max(0, lastDelta))}`,
        className: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
        Icon: ArrowUpRight,
      };
    case 'aspiration':
      return {
        label: 'Aspiration',
        detail: `${lastDelta < 0 ? formatDistance(lastDelta) : `+${formatDistance(lastDelta)}`}`,
        className: 'bg-yellow-400/20 text-yellow-200 border-yellow-400/60',
        Icon: Sparkles,
      };
    case 'local_optimum':
      return {
        label: 'Bloqué dans un optimum local !',
        detail: 'Arrêt',
        className: 'bg-rose-500/20 text-rose-200 border-rose-500/50',
        Icon: AlertTriangle,
      };
    case 'auto_stopped':
      return {
        label: 'Arrêt auto (stagnation 30 it.)',
        detail: 'Arrêt',
        className: 'bg-amber-500/20 text-amber-200 border-amber-500/50',
        Icon: PauseCircle,
      };
    default:
      return {
        label: 'État initial',
        detail: 'Prêt',
        className: 'bg-slate-800 text-slate-200 border-slate-700',
        Icon: CircleDot,
      };
  }
}

function getCandidateBadge(outcome: CandidateOutcome) {
  switch (outcome) {
    case 'chosen':
      return {
        label: 'CHOISI',
        className: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50',
      };
    case 'tabu_ignored':
      return {
        label: 'TABOU (ignoré)',
        className: 'bg-rose-500/15 text-rose-300 border-rose-500/40 line-through',
      };
    case 'aspiration':
      return {
        label: 'ASPIRATION',
        className: 'bg-amber-400/20 text-amber-200 border-amber-400/60',
      };
    default:
      return {
        label: 'Non retenu',
        className: 'bg-slate-800/90 text-slate-400 border-slate-700',
      };
  }
}

function formatDeltaLabel(delta: number): { text: string; className: string } {
  if (Math.abs(delta) < 0.05) {
    return { text: '0.0', className: 'text-slate-400' };
  }
  if (delta < 0) {
    return { text: formatDistance(delta), className: 'text-emerald-300' };
  }
  return { text: `+${formatDistance(delta)}`, className: 'text-orange-300' };
}

export function AlgorithmBrainPanel({
  iteration,
  currentDistance,
  bestDistance,
  canShowRecord,
  status,
  lastDelta,
  mode,
  tenure,
  nodeCount,
  neighborhoodType,
  tabuList,
  topCandidates,
  lastAspiration,
  diversificationEnabled,
  stagnationCount,
  cycleDetectedAtIteration,
  descentBaseline,
  showPseudoCode,
  projectorMode,
  onShowRecord,
  onHoverCandidate,
  onTogglePseudoCode,
  onOpenTraceModal,
  onOpenTenureLab,
}: AlgorithmBrainPanelProps) {
  const neighborCount =
    nodeCount >= 4
      ? neighborhoodType === 'swap'
        ? (nodeCount * (nodeCount - 1)) / 2
        : (nodeCount * (nodeCount - 3)) / 2
      : 0;
  const statusInfo = getStatusDisplay(status, lastDelta);
  const StatusIcon = statusInfo.Icon;
  const isAspirationActive = status === 'aspiration' && lastAspiration !== null;
  const activePseudoStep = getActivePseudoStep(status);

  const gainPct =
    descentBaseline.distance > 0
      ? ((bestDistance - descentBaseline.distance) / descentBaseline.distance) * 100
      : 0;
  const beatsDescent = bestDistance < descentBaseline.distance - 0.05;
  const formattedGain =
    iteration === 0
      ? 'En attente'
      : Math.abs(gainPct) < 0.05
        ? '0.0%'
        : gainPct < 0
          ? `${gainPct.toFixed(1)}%`
          : `+${gainPct.toFixed(1)}%`;

  const metricNumClass = projectorMode
    ? 'font-mono text-2xl lg:text-[26px] leading-tight font-bold mt-0.5'
    : 'font-mono text-lg lg:text-xl font-bold mt-0.5';

  return (
    <aside
      aria-label="Cerveau de l'Algorithme"
      className="flex flex-col h-full rounded-xl border border-slate-800 bg-[#111827] overflow-hidden"
    >
      <div className="flex flex-col gap-1.5 border-b border-slate-800/90 bg-[#131C2E] px-3 py-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13px] font-bold text-slate-100 whitespace-nowrap">
            Cerveau de l’Algorithme
          </h2>
          <div className="font-mono text-[10.5px] text-slate-400 whitespace-nowrap">
            {nodeCount} sommets · {neighborCount} voisins{' '}
            {neighborhoodType === '2opt' ? '2-opt' : 'Swap'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePseudoCode}
            aria-expanded={showPseudoCode}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-cyan-400 ${
              showPseudoCode
                ? 'border-cyan-500/50 bg-cyan-500/20 text-cyan-200'
                : 'border-slate-700 bg-slate-800/80 text-slate-300 hover:bg-slate-700 hover:text-white'
            }`}
          >
            <Code2 className="h-3 w-3" aria-hidden="true" />
            <span>Pseudo-code</span>
          </button>

          <button
            type="button"
            onClick={onOpenTraceModal}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2 py-0.5 text-[11px] font-semibold text-slate-300 hover:bg-slate-700 hover:text-white transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <Table2 className="h-3 w-3" aria-hidden="true" />
            <span>Tableau de trace</span>
          </button>

          <button
            type="button"
            onClick={onOpenTenureLab}
            title="Comparer 100 itérations pour Tenure = 0, 2, 7 et 20"
            className="inline-flex items-center gap-1 rounded-md border border-violet-500/40 bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold text-violet-200 hover:bg-violet-500/25 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-violet-400"
          >
            <FlaskConical className="h-3 w-3" aria-hidden="true" />
            <span>Test Tenures</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col flex-1 min-h-0 p-3 gap-2 overflow-y-auto">
        {/* Indicateurs en direct + bouton Voir record */}
        <div className="rounded-lg border border-slate-800 bg-[#0B1120] overflow-hidden shrink-0">
          <div className="grid grid-cols-[0.65fr_0.95fr_1.4fr] divide-x divide-slate-800 py-2">
            <div className="px-2.5">
              <div className="text-[11px] font-medium text-slate-400">Itération</div>
              <div data-testid="metric-iteration" className={`${metricNumClass} text-slate-100`}>
                {iteration}
              </div>
            </div>

            <div className="px-2.5">
              <div className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                Distance actuelle
              </div>
              <div
                data-testid="metric-current-distance"
                className={`${metricNumClass} text-cyan-300`}
              >
                {formatDistance(currentDistance)}
              </div>
            </div>

            <div className="px-2.5">
              <div className="text-[11px] font-medium text-slate-400 whitespace-nowrap">
                Record global
              </div>
              <div className="flex items-center justify-between gap-1.5 mt-0.5">
                <span
                  data-testid="metric-best-distance"
                  className={`${
                    projectorMode
                      ? 'font-mono text-2xl lg:text-[26px] leading-tight font-bold'
                      : 'font-mono text-lg lg:text-xl font-bold'
                  } text-emerald-400`}
                >
                  {formatDistance(bestDistance)}
                </span>
                <button
                  type="button"
                  onClick={onShowRecord}
                  disabled={!canShowRecord}
                  title="Charger et visualiser le meilleur parcours trouvé sur le graphe"
                  className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-emerald-400"
                >
                  <Eye className="h-3 w-3" aria-hidden="true" />
                  <span>Voir record</span>
                </button>
              </div>
            </div>
          </div>

          {nodeCount >= 4 && (
            <div
              data-testid="descent-benchmark"
              className={`flex items-center justify-between border-t border-slate-800/80 bg-[#0E1629] px-2.5 py-1 ${
                projectorMode ? 'text-xs' : 'text-[11px]'
              }`}
            >
              <span className="text-slate-400">
                Descente bloquée :{' '}
                <span className="font-mono font-bold text-violet-300">
                  {formatDistance(descentBaseline.distance)}
                </span>
              </span>
              <span className="text-slate-400">
                Gain Tabou :{' '}
                <span
                  data-testid="tabu-gain-value"
                  className={`font-mono font-bold ${
                    iteration === 0
                      ? 'text-slate-400 font-semibold'
                      : beatsDescent
                        ? 'text-emerald-300'
                        : 'text-slate-300'
                  }`}
                >
                  {formattedGain}
                </span>
              </span>
            </div>
          )}
        </div>

        {/* Panneau pliable Pseudo-code en direct */}
        {showPseudoCode && (
          <div
            data-testid="pseudocode-panel"
            className="rounded-lg border border-cyan-500/35 bg-[#0B1120] px-2.5 py-2 shrink-0"
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-bold text-cyan-200">
                Pseudo-code en direct (6 étapes)
              </span>
              <span className="font-mono text-[10px] text-slate-400">
                Étape active : #{activePseudoStep}
              </span>
            </div>
            <ol className="space-y-0.5 font-mono text-[10.5px]">
              {PSEUDO_CODE_STEPS.map((item) => {
                const isActive = item.step === activePseudoStep;
                const activeStyle =
                  status === 'aspiration'
                    ? 'bg-amber-400/20 text-amber-200 border-amber-400/60'
                    : status === 'local_optimum'
                      ? 'bg-rose-500/20 text-rose-200 border-rose-500/50'
                      : status === 'degradation'
                        ? 'bg-orange-500/20 text-orange-200 border-orange-500/50'
                        : 'bg-cyan-500/20 text-cyan-200 border-cyan-500/50';
                return (
                  <li
                    key={item.step}
                    data-active={isActive ? 'true' : 'false'}
                    className={`rounded border px-1.5 py-0.5 leading-snug transition-colors ${
                      isActive
                        ? `${activeStyle} font-bold`
                        : 'border-transparent text-slate-400'
                    }`}
                  >
                    {isActive ? `▶ ${item.text}` : `  ${item.text}`}
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {/* Badge d'état du mouvement + Détecteur de cycles en direct */}
        <div className="flex flex-col gap-1 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-400">
              État du mouvement
            </span>
            <div
              data-testid="status-badge"
              className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-bold ${statusInfo.className}`}
            >
              <StatusIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{statusInfo.label}</span>
              {status !== 'initial' &&
                status !== 'local_optimum' &&
                status !== 'auto_stopped' && (
                  <span className="font-mono opacity-90">({statusInfo.detail})</span>
                )}
            </div>
          </div>

          {cycleDetectedAtIteration !== null && (
            <div
              data-testid="cycle-alert-badge"
              className="flex items-center justify-center gap-1.5 rounded-md border border-orange-400/60 bg-orange-500/20 px-2.5 py-1 text-[11px] font-bold text-orange-200"
            >
              <Repeat className="h-3.5 w-3.5 text-orange-300 shrink-0" aria-hidden="true" />
              <span>Cycle détecté (déjà vu à l’it. {cycleDetectedAtIteration})</span>
            </div>
          )}
        </div>

        {/* Encart Spécial — Critère d'Aspiration */}
        <div
          data-testid="aspiration-box"
          className={`rounded-lg border px-3 py-1.5 transition-all duration-200 shrink-0 ${
            isAspirationActive
              ? 'border-amber-400/80 bg-gradient-to-r from-emerald-950/80 via-amber-950/50 to-amber-900/30 shadow-[0_0_20px_rgba(251,191,36,0.18)]'
              : 'border-slate-800 bg-[#0B1120]/70'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                isAspirationActive ? 'text-amber-300' : 'text-slate-300'
              }`}
            >
              <Sparkles
                className={`h-3.5 w-3.5 ${
                  isAspirationActive ? 'text-amber-300' : 'text-slate-500'
                }`}
                aria-hidden="true"
              />
              <span>Critère d’Aspiration</span>
            </span>
            <span
              className={`font-mono text-[11px] font-semibold ${
                isAspirationActive ? 'text-emerald-300' : 'text-slate-500'
              }`}
            >
              {isAspirationActive ? 'ACTIVÉ' : 'En veille'}
            </span>
          </div>

          {isAspirationActive && lastAspiration ? (
            <p className="mt-0.5 text-xs font-semibold text-emerald-100 leading-snug">
              Aspiration activée : mouvement tabou ({lastAspiration.moveDescription}) accepté car{' '}
              <span className="font-mono text-amber-300">
                {formatDistance(lastAspiration.candidateDistance)}
              </span>{' '}
              &lt; record{' '}
              <span className="font-mono text-emerald-300">
                {formatDistance(lastAspiration.previousBestDistance)}
              </span>
              .
            </p>
          ) : (
            <p className="mt-0.5 text-[11px] text-slate-400 leading-snug">
              {mode === 'descent'
                ? 'Inactif en Descente Classique (aucune liste tabou).'
                : `Lève une interdiction tabou si le voisin bat strictement le record (${formatDistance(bestDistance)}).`}
            </p>
          )}
        </div>

        {/* Inspecteur des Top 5 voisins candidats avec variation Δ */}
        <div
          data-testid="top-candidates-box"
          className="rounded-lg border border-slate-800 bg-[#0B1120] overflow-hidden shrink-0"
        >
          <div className="flex items-center justify-between border-b border-slate-800/90 px-3 py-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200">
              <ListChecks className="h-3.5 w-3.5 text-fuchsia-400" aria-hidden="true" />
              <span>Top 5 voisins candidats</span>
            </span>
            <span className="text-[11px] text-slate-400">Survoler pour prévisualiser</span>
          </div>

          {topCandidates.length === 0 ? (
            <div className="px-3 py-2 text-[11px] text-slate-400 text-center">
              Avancez d’une itération pour inspecter les 5 meilleurs voisins.
            </div>
          ) : (
            <ul
              className="divide-y divide-slate-800/70"
              onMouseLeave={() => onHoverCandidate(null)}
            >
              {topCandidates.map((cand) => {
                const badge = getCandidateBadge(cand.outcome);
                const isIgnoredTabu = cand.outcome === 'tabu_ignored';
                const deltaInfo = formatDeltaLabel(cand.delta);
                return (
                  <li
                    key={`${cand.rank}-${cand.moveDescription}`}
                    onMouseEnter={() => onHoverCandidate(cand)}
                    className={`flex items-center justify-between gap-2 px-2.5 py-1 ${
                      projectorMode ? 'text-xs' : 'text-[11px]'
                    } cursor-pointer transition-colors hover:bg-fuchsia-950/30 ${
                      cand.outcome === 'chosen'
                        ? 'bg-emerald-950/20'
                        : cand.outcome === 'aspiration'
                          ? 'bg-amber-950/25'
                          : ''
                    }`}
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono text-slate-500 w-4 shrink-0">
                        #{cand.rank}
                      </span>
                      <span
                        className={`font-mono font-semibold truncate ${
                          isIgnoredTabu ? 'line-through text-rose-400' : 'text-slate-200'
                        }`}
                      >
                        {cand.moveDescription}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`font-mono font-bold ${
                          isIgnoredTabu ? 'line-through text-rose-400' : 'text-cyan-300'
                        }`}
                      >
                        {formatDistance(cand.distance)}
                      </span>
                      <span
                        className={`font-mono ${
                          projectorMode ? 'text-[11px] w-12' : 'text-[10px] w-11'
                        } font-semibold text-right ${
                          isIgnoredTabu ? 'text-rose-400/80' : deltaInfo.className
                        }`}
                      >
                        {deltaInfo.text}
                      </span>
                      <span
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold whitespace-nowrap ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Tableau en temps réel de la Liste Tabou */}
        <div className="flex flex-col flex-1 min-h-[84px] rounded-lg border border-slate-800 bg-[#0B1120] overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-800/90 px-3 py-1.5 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200">
              <Lock className="h-3.5 w-3.5 text-cyan-400" aria-hidden="true" />
              <span>Liste Tabou (Mémoire)</span>
            </span>
            <div className="flex items-center gap-2 font-mono text-[11px] text-slate-400">
              {diversificationEnabled && mode === 'tabu' && (
                <span
                  className={
                    stagnationCount > 15 ? 'text-violet-300 font-bold' : 'text-slate-400'
                  }
                >
                  Stag. {stagnationCount}/15
                </span>
              )}
              <span>
                {mode === 'descent' ? 'Désactivée' : `${tabuList.length} / ${tenure} actifs`}
              </span>
            </div>
          </div>

          {mode === 'descent' ? (
            <div className="flex flex-1 items-center justify-center p-3 text-center text-xs text-slate-400">
              Mémoire désactivée : la Descente Classique n’autorise aucune dégradation et ne mémorise pas les mouvements précédents.
            </div>
          ) : tabuList.length === 0 ? (
            <div className="flex flex-1 items-center justify-center p-3 text-center text-xs text-slate-400">
              Liste Tabou vide. Les mouvements inverses seront verrouillés ici pendant {tenure}{' '}
              itérations.
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto divide-y divide-slate-800/70">
              <div className="grid grid-cols-12 px-3 py-1 text-[10px] font-semibold text-slate-400 bg-[#0F172A]/60 sticky top-0">
                <span className="col-span-7">
                  {neighborhoodType === 'swap' ? 'Échanges verrouillés' : 'Arêtes verrouillées'}
                </span>
                <span className="col-span-5 text-right">Tenure restante</span>
              </div>
              {tabuList.map((entry) => {
                const ratio = Math.max(
                  0,
                  Math.min(100, (entry.remainingTenure / Math.max(1, entry.maxTenure)) * 100)
                );
                return (
                  <div
                    key={entry.pairKey}
                    className={`grid grid-cols-12 items-center gap-2 px-3 py-1 ${
                      projectorMode ? 'text-[13px]' : 'text-xs'
                    }`}
                  >
                    <div className="col-span-7 font-mono font-semibold text-slate-200 truncate">
                      {entry.edge1Label}{' '}
                      <span className="text-slate-500">
                        {neighborhoodType === 'swap' ? '↔' : '&'}
                      </span>{' '}
                      {entry.edge2Label}
                    </div>
                    <div className="col-span-5 flex items-center justify-end gap-2">
                      <div className="h-1.5 w-12 rounded-full bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-cyan-400 transition-all duration-150"
                          style={{ width: `${ratio}%` }}
                        />
                      </div>
                      <span
                        className={`font-mono ${
                          projectorMode ? 'text-xs w-8' : 'text-[11px] w-7'
                        } font-bold text-cyan-300 text-right`}
                      >
                        {entry.remainingTenure}/{entry.maxTenure}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
