export interface GraphNode {
  id: number;
  label: string;
  x: number;
  y: number;
}

export type AlgorithmMode = 'tabu' | 'descent';

export type ScenarioPreset = 'random' | 'local_trap' | 'aspiration_demo' | 'circle';

export type InitializationMode = 'random' | 'greedy';

export type NeighborhoodType = '2opt' | 'swap';

export type StopCriterion = 'none' | 'stagnation_30';

export type StepStatus =
  | 'initial'
  | 'improvement'
  | 'degradation'
  | 'aspiration'
  | 'local_optimum'
  | 'auto_stopped';

export type CandidateOutcome = 'chosen' | 'tabu_ignored' | 'aspiration' | 'rejected';

export interface Edge {
  u: number;
  v: number;
  key: string;
}

export interface EvaluatedCandidate {
  rank: number;
  moveDescription: string;
  distance: number;
  delta: number;
  effectiveCost: number;
  penalty: number;
  addedEdges: [Edge, Edge];
  removedEdges: [Edge, Edge];
  outcome: CandidateOutcome;
}

export interface TabuEntry {
  pairKey: string;
  edge1Label: string;
  edge2Label: string;
  remainingTenure: number;
  maxTenure: number;
  addedAtIteration: number;
}

export interface AspirationInfo {
  iteration: number;
  candidateDistance: number;
  previousBestDistance: number;
  moveDescription: string;
}

export interface HistoryPoint {
  iteration: number;
  currentDistance: number;
  bestDistance: number;
  status: StepStatus;
  aspirationTriggered: boolean;
}

export interface TwoOptCandidate {
  i: number;
  j: number;
  tour: number[];
  distance: number;
  effectiveCost: number;
  penalty: number;
  removedEdges: [Edge, Edge];
  addedEdges: [Edge, Edge];
  removedPairKey: string;
  addedPairKey: string;
  moveDescription: string;
}

export interface SearchState {
  nodes: GraphNode[];
  initialTour: number[];
  currentTour: number[];
  currentDistance: number;
  bestTour: number[];
  bestDistance: number;
  iteration: number;
  mode: AlgorithmMode;
  tenure: number;
  tabuList: TabuEntry[];
  lastAddedEdges: [Edge, Edge] | null;
  lastRemovedEdges: [Edge, Edge] | null;
  lastMoveDescription: string;
  topCandidates: EvaluatedCandidate[];
  status: StepStatus;
  isBlocked: boolean;
  lastDelta: number;
  lastAspiration: AspirationInfo | null;
  diversificationEnabled: boolean;
  stagnationCount: number;
  edgeFrequency: Record<string, number>;
  diversificationPenaltyApplied: boolean;
  initializationMode: InitializationMode;
  neighborhoodType: NeighborhoodType;
  stopCriterion: StopCriterion;
  visitedTourFirstIter: Record<string, number>;
  cycleDetectedAtIteration: number | null;
  cycleCount: number;
  history: HistoryPoint[];
  explanation: string;
}

export const LOGICAL_WIDTH = 400;
export const LOGICAL_HEIGHT = 240;
const EPS = 1e-9;

export function makeEdge(u: number, v: number): Edge {
  const a = Math.min(u, v);
  const b = Math.max(u, v);
  return { u: a, v: b, key: `${a}-${b}` };
}

export function makeEdgePairKey(e1: Edge, e2: Edge): string {
  return e1.key < e2.key ? `${e1.key}|${e2.key}` : `${e2.key}|${e1.key}`;
}

export function formatEdgeLabel(nodes: GraphNode[], edge: Edge): string {
  const labelU = nodes.find((n) => n.id === edge.u)?.label ?? `S${edge.u + 1}`;
  const labelV = nodes.find((n) => n.id === edge.v)?.label ?? `S${edge.v + 1}`;
  return `${labelU}–${labelV}`;
}

export function euclideanDistance(a: GraphNode, b: GraphNode): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function computeTourDistance(nodes: GraphNode[], tour: number[]): number {
  if (tour.length < 2) return 0;
  const nodeById = new Map<number, GraphNode>();
  for (const node of nodes) {
    nodeById.set(node.id, node);
  }
  let total = 0;
  for (let i = 0; i < tour.length; i++) {
    const from = nodeById.get(tour[i]);
    const to = nodeById.get(tour[(i + 1) % tour.length]);
    if (from && to) {
      total += euclideanDistance(from, to);
    }
  }
  return total;
}

export function formatDistance(value: number): string {
  return value.toFixed(1);
}

export function applyTwoOptSwap(tour: number[], i: number, j: number): number[] {
  const next = tour.slice();
  let left = i + 1;
  let right = j;
  while (left < right) {
    const tmp = next[left];
    next[left] = next[right];
    next[right] = tmp;
    left++;
    right--;
  }
  return next;
}

function incrementEdgeFrequency(
  prev: Record<string, number>,
  tour: number[]
): Record<string, number> {
  if (tour.length < 2) return { ...prev };
  const next = { ...prev };
  for (let i = 0; i < tour.length; i++) {
    const key = makeEdge(tour[i], tour[(i + 1) % tour.length]).key;
    next[key] = (next[key] ?? 0) + 1;
  }
  return next;
}

export function generateTwoOptNeighbors(
  nodes: GraphNode[],
  tour: number[],
  options?: {
    diversificationActive?: boolean;
    edgeFrequency?: Record<string, number>;
    iteration?: number;
    avgEdgeLength?: number;
  }
): TwoOptCandidate[] {
  const n = tour.length;
  if (n < 4) return [];

  const divActive = options?.diversificationActive ?? false;
  const edgeFreq = options?.edgeFrequency ?? {};
  const iterDivisor = Math.max(1, options?.iteration ?? 1);
  const avgEdge = options?.avgEdgeLength ?? 60;

  const candidates: TwoOptCandidate[] = [];
  for (let i = 0; i < n - 2; i++) {
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;

      const u1 = tour[i];
      const v1 = tour[i + 1];
      const u2 = tour[j];
      const v2 = tour[(j + 1) % n];

      const rem1 = makeEdge(u1, v1);
      const rem2 = makeEdge(u2, v2);
      const add1 = makeEdge(u1, u2);
      const add2 = makeEdge(v1, v2);

      const newTour = applyTwoOptSwap(tour, i, j);
      const distance = computeTourDistance(nodes, newTour);

      let penalty = 0;
      if (divActive) {
        const freqSum = (edgeFreq[add1.key] ?? 0) + (edgeFreq[add2.key] ?? 0);
        penalty = 0.65 * avgEdge * (freqSum / iterDivisor);
      }

      candidates.push({
        i,
        j,
        tour: newTour,
        distance,
        effectiveCost: distance + penalty,
        penalty,
        removedEdges: [rem1, rem2],
        addedEdges: [add1, add2],
        removedPairKey: makeEdgePairKey(rem1, rem2),
        addedPairKey: makeEdgePairKey(add1, add2),
        moveDescription: `${formatEdgeLabel(nodes, add1)} & ${formatEdgeLabel(nodes, add2)}`,
      });
    }
  }

  candidates.sort((a, b) => a.effectiveCost - b.effectiveCost);
  return candidates;
}

export function getCanonicalTourKey(tour: number[]): string {
  const n = tour.length;
  if (n === 0) return '';
  if (n <= 2) return tour.join('-');

  let minVal = tour[0];
  let minIdx = 0;
  for (let i = 1; i < n; i++) {
    if (tour[i] < minVal) {
      minVal = tour[i];
      minIdx = i;
    }
  }

  const fwdNext = tour[(minIdx + 1) % n];
  const bwdNext = tour[(minIdx - 1 + n) % n];
  const step = fwdNext <= bwdNext ? 1 : -1;

  const ordered: number[] = [];
  for (let k = 0; k < n; k++) {
    ordered.push(tour[(minIdx + step * k + n * 2) % n]);
  }
  return ordered.join('-');
}

export function buildGreedyNearestNeighborTour(nodes: GraphNode[]): number[] {
  if (nodes.length <= 2) return nodes.map((n) => n.id);
  const byId = new Map<number, GraphNode>();
  for (const n of nodes) byId.set(n.id, n);

  const tour: number[] = [nodes[0].id];
  const remaining = new Set(nodes.slice(1).map((n) => n.id));
  let current = nodes[0];

  while (remaining.size > 0) {
    let bestId = -1;
    let bestDist = Infinity;
    for (const candidateId of remaining) {
      const cand = byId.get(candidateId);
      if (!cand) continue;
      const dist = euclideanDistance(current, cand);
      if (dist < bestDist) {
        bestDist = dist;
        bestId = candidateId;
      }
    }
    if (bestId === -1) break;
    tour.push(bestId);
    remaining.delete(bestId);
    current = byId.get(bestId)!;
  }

  return tour;
}

export function generateSwapNeighbors(
  nodes: GraphNode[],
  tour: number[],
  options?: {
    diversificationActive?: boolean;
    edgeFrequency?: Record<string, number>;
    iteration?: number;
    avgEdgeLength?: number;
  }
): TwoOptCandidate[] {
  const n = tour.length;
  if (n < 4) return [];

  const divActive = options?.diversificationActive ?? false;
  const edgeFreq = options?.edgeFrequency ?? {};
  const iterDivisor = Math.max(1, options?.iteration ?? 1);
  const avgEdge = options?.avgEdgeLength ?? 60;

  const labelById = new Map<number, string>();
  for (const node of nodes) labelById.set(node.id, node.label);

  const candidates: TwoOptCandidate[] = [];
  for (let i = 0; i < n - 1; i++) {
    for (let j = i + 1; j < n; j++) {
      const u = tour[i];
      const v = tour[j];
      const newTour = tour.slice();
      newTour[i] = v;
      newTour[j] = u;

      const distance = computeTourDistance(nodes, newTour);
      const add1 = makeEdge(newTour[i], newTour[(i + 1) % n]);
      const add2 = makeEdge(newTour[j], newTour[(j + 1) % n]);
      const rem1 = makeEdge(tour[i], tour[(i + 1) % n]);
      const rem2 = makeEdge(tour[j], tour[(j + 1) % n]);

      let penalty = 0;
      if (divActive) {
        const freqSum = (edgeFreq[add1.key] ?? 0) + (edgeFreq[add2.key] ?? 0);
        penalty = 0.65 * avgEdge * (freqSum / iterDivisor);
      }

      const a = Math.min(u, v);
      const b = Math.max(u, v);
      const swapKey = `swap-${a}-${b}`;
      const labelU = labelById.get(u) ?? `S${u + 1}`;
      const labelV = labelById.get(v) ?? `S${v + 1}`;

      candidates.push({
        i,
        j,
        tour: newTour,
        distance,
        effectiveCost: distance + penalty,
        penalty,
        removedEdges: [rem1, rem2],
        addedEdges: [add1, add2],
        removedPairKey: swapKey,
        addedPairKey: swapKey,
        moveDescription: `${labelU} ↔ ${labelV}`,
      });
    }
  }

  candidates.sort((a, b) => a.effectiveCost - b.effectiveCost);
  return candidates;
}

export function createInitialState(
  nodes: GraphNode[],
  initialTour: number[],
  mode: AlgorithmMode,
  tenure: number,
  diversificationEnabled = false,
  advanced?: {
    initializationMode?: InitializationMode;
    neighborhoodType?: NeighborhoodType;
    stopCriterion?: StopCriterion;
  }
): SearchState {
  const initializationMode = advanced?.initializationMode ?? 'random';
  const neighborhoodType = advanced?.neighborhoodType ?? '2opt';
  const stopCriterion = advanced?.stopCriterion ?? 'none';

  const distance = computeTourDistance(nodes, initialTour);
  const initialFreq = incrementEdgeFrequency({}, initialTour);
  const visitedTourFirstIter: Record<string, number> = {};
  if (initialTour.length >= 3) {
    visitedTourFirstIter[getCanonicalTourKey(initialTour)] = 0;
  }

  let explanation: string;
  if (nodes.length === 0) {
    explanation = 'Graphe vide. Effectuez un clic gauche sur le canvas pour placer vos sommets.';
  } else if (nodes.length < 4) {
    explanation = `Ajoutez au moins 4 sommets sur le graphe pour démarrer le voisinage (${nodes.length} actuellement).`;
  } else {
    const startLabel =
      initializationMode === 'greedy' ? 'Cycle glouton (Plus proche voisin)' : 'Cycle initial';
    explanation = `${startLabel} prêt (${nodes.length} sommets, distance ${formatDistance(distance)}). Cliquez sur « Étape (+1) » ou « Lecture » pour lancer l'optimisation.`;
  }

  return {
    nodes,
    initialTour: [...initialTour],
    currentTour: [...initialTour],
    currentDistance: distance,
    bestTour: [...initialTour],
    bestDistance: distance,
    iteration: 0,
    mode,
    tenure,
    tabuList: [],
    lastAddedEdges: null,
    lastRemovedEdges: null,
    lastMoveDescription: 'Initialisation',
    topCandidates: [],
    status: 'initial',
    isBlocked: false,
    lastDelta: 0,
    lastAspiration: null,
    diversificationEnabled,
    stagnationCount: 0,
    edgeFrequency: initialFreq,
    diversificationPenaltyApplied: false,
    initializationMode,
    neighborhoodType,
    stopCriterion,
    visitedTourFirstIter,
    cycleDetectedAtIteration: null,
    cycleCount: 0,
    history:
      nodes.length > 0
        ? [
            {
              iteration: 0,
              currentDistance: distance,
              bestDistance: distance,
              status: 'initial',
              aspirationTriggered: false,
            },
          ]
        : [],
    explanation,
  };
}

function buildTopCandidates(
  neighbors: TwoOptCandidate[],
  currentDistance: number,
  outcomesByIndex: Map<number, CandidateOutcome>
): EvaluatedCandidate[] {
  return neighbors.slice(0, 5).map((cand, idx) => ({
    rank: idx + 1,
    moveDescription: cand.moveDescription,
    distance: cand.distance,
    delta: cand.distance - currentDistance,
    effectiveCost: cand.effectiveCost,
    penalty: cand.penalty,
    addedEdges: cand.addedEdges,
    removedEdges: cand.removedEdges,
    outcome: outcomesByIndex.get(idx) ?? 'rejected',
  }));
}

export function stepSearch(state: SearchState): SearchState {
  if (state.nodes.length < 4) {
    return {
      ...state,
      explanation:
        'Il faut au minimum 4 sommets pour effectuer un voisinage TSP.',
    };
  }

  if (state.isBlocked) {
    return state;
  }

  if (
    state.mode === 'tabu' &&
    state.stopCriterion === 'stagnation_30' &&
    state.stagnationCount >= 30
  ) {
    return {
      ...state,
      status: 'auto_stopped',
      isBlocked: true,
      explanation: `Arrêt automatique : le record global (${formatDistance(state.bestDistance)}) n’a pas progressé depuis 30 itérations consécutives.`,
    };
  }

  const nextIteration = state.iteration + 1;
  const diversificationActive =
    state.diversificationEnabled &&
    state.mode === 'tabu' &&
    state.stagnationCount > 15;
  const avgEdgeLength = state.currentDistance / Math.max(1, state.currentTour.length);

  const neighborOpts = {
    diversificationActive,
    edgeFrequency: state.edgeFrequency,
    iteration: Math.max(1, state.iteration),
    avgEdgeLength,
  };

  const neighbors =
    state.neighborhoodType === 'swap'
      ? generateSwapNeighbors(state.nodes, state.currentTour, neighborOpts)
      : generateTwoOptNeighbors(state.nodes, state.currentTour, neighborOpts);

  if (neighbors.length === 0) {
    return state;
  }

  // Mode Témoin : Descente Classique (Hill Climbing sans mémoire)
  if (state.mode === 'descent') {
    const bestNeighbor = neighbors[0];
    const outcomes = new Map<number, CandidateOutcome>();

    if (bestNeighbor.distance < state.currentDistance - EPS) {
      outcomes.set(0, 'chosen');
      const delta = bestNeighbor.distance - state.currentDistance;
      const beatsBest = bestNeighbor.distance < state.bestDistance - EPS;
      const newBestTour = beatsBest ? [...bestNeighbor.tour] : [...state.bestTour];
      const newBestDistance = Math.min(state.bestDistance, bestNeighbor.distance);
      const tourKey = getCanonicalTourKey(bestNeighbor.tour);
      const nextVisited = {
        ...state.visitedTourFirstIter,
        [tourKey]: state.visitedTourFirstIter[tourKey] ?? nextIteration,
      };

      return {
        ...state,
        currentTour: bestNeighbor.tour,
        currentDistance: bestNeighbor.distance,
        bestTour: newBestTour,
        bestDistance: newBestDistance,
        iteration: nextIteration,
        lastAddedEdges: bestNeighbor.addedEdges,
        lastRemovedEdges: bestNeighbor.removedEdges,
        lastMoveDescription: bestNeighbor.moveDescription,
        topCandidates: buildTopCandidates(neighbors, state.currentDistance, outcomes),
        status: 'improvement',
        isBlocked: false,
        lastDelta: delta,
        lastAspiration: null,
        stagnationCount: beatsBest ? 0 : state.stagnationCount + 1,
        edgeFrequency: incrementEdgeFrequency(state.edgeFrequency, bestNeighbor.tour),
        diversificationPenaltyApplied: false,
        visitedTourFirstIter: nextVisited,
        cycleDetectedAtIteration: null,
        history: [
          ...state.history,
          {
            iteration: nextIteration,
            currentDistance: bestNeighbor.distance,
            bestDistance: newBestDistance,
            status: 'improvement',
            aspirationTriggered: false,
          },
        ],
        explanation: `Descente Classique (itération ${nextIteration}) : le meilleur voisin (${bestNeighbor.moveDescription}) réduit la distance de ${formatDistance(Math.abs(delta))} (${formatDistance(bestNeighbor.distance)}).`,
      };
    }

    return {
      ...state,
      iteration: nextIteration,
      status: 'local_optimum',
      isBlocked: true,
      lastDelta: 0,
      lastAddedEdges: null,
      lastRemovedEdges: null,
      lastMoveDescription: 'Aucun mouvement améliorant',
      topCandidates: buildTopCandidates(neighbors, state.currentDistance, outcomes),
      lastAspiration: null,
      stagnationCount: state.stagnationCount + 1,
      diversificationPenaltyApplied: false,
      cycleDetectedAtIteration: null,
      history: [
        ...state.history,
        {
          iteration: nextIteration,
          currentDistance: state.currentDistance,
          bestDistance: state.bestDistance,
          status: 'local_optimum',
          aspirationTriggered: false,
        },
      ],
      explanation: `Bloqué dans un optimum local ! Aucun des ${neighbors.length} voisins n’améliore la distance actuelle (${formatDistance(state.currentDistance)}). Sans mémoire ni dégradation contrôlée, la Descente Classique s’arrête ici.`,
    };
  }

  // Mode Recherche Tabou
  const tabuPairSet = new Set(state.tabuList.map((entry) => entry.pairKey));
  let chosen: TwoOptCandidate | null = null;
  let chosenIndex = -1;
  let aspirationTriggered = false;
  let skippedTabuCount = 0;
  const outcomes = new Map<number, CandidateOutcome>();

  for (let idx = 0; idx < neighbors.length; idx++) {
    const candidate = neighbors[idx];
    const isTabu = tabuPairSet.has(candidate.addedPairKey);
    if (!isTabu) {
      chosen = candidate;
      chosenIndex = idx;
      outcomes.set(idx, 'chosen');
      break;
    }

    if (candidate.distance < state.bestDistance - EPS) {
      chosen = candidate;
      chosenIndex = idx;
      aspirationTriggered = true;
      outcomes.set(idx, 'aspiration');
      break;
    }

    outcomes.set(idx, 'tabu_ignored');
    skippedTabuCount++;
  }

  let forcedTabuFallback = false;
  if (!chosen) {
    chosen = neighbors[0];
    chosenIndex = 0;
    outcomes.set(0, 'chosen');
    forcedTabuFallback = true;
  }

  const delta = chosen.distance - state.currentDistance;
  const prevBestDistance = state.bestDistance;
  const beatsGlobalBest = chosen.distance < state.bestDistance - EPS;
  const nextBestTour = beatsGlobalBest ? [...chosen.tour] : [...state.bestTour];
  const nextBestDistance = beatsGlobalBest ? chosen.distance : state.bestDistance;
  const nextStagnation = beatsGlobalBest ? 0 : state.stagnationCount + 1;

  // Détection de cycle en direct (parcours ou inverse déjà visité)
  const chosenKey = getCanonicalTourKey(chosen.tour);
  const seenEarlierAt = state.visitedTourFirstIter[chosenKey];
  const cycleDetectedAtIteration = seenEarlierAt !== undefined ? seenEarlierAt : null;
  const nextVisitedTourFirstIter =
    seenEarlierAt !== undefined
      ? state.visitedTourFirstIter
      : { ...state.visitedTourFirstIter, [chosenKey]: nextIteration };
  const nextCycleCount =
    cycleDetectedAtIteration !== null ? state.cycleCount + 1 : state.cycleCount;

  const autoStoppedNow =
    state.stopCriterion === 'stagnation_30' && nextStagnation >= 30;

  let nextStatus: StepStatus;
  if (autoStoppedNow) {
    nextStatus = 'auto_stopped';
  } else if (aspirationTriggered) {
    nextStatus = 'aspiration';
  } else if (delta < -EPS) {
    nextStatus = 'improvement';
  } else {
    nextStatus = 'degradation';
  }

  const decremented = state.tabuList
    .map((entry) => ({
      ...entry,
      remainingTenure: entry.remainingTenure - 1,
    }))
    .filter((entry) => entry.remainingTenure > 0);

  const filteredWithoutCurrent = decremented.filter(
    (entry) =>
      entry.pairKey !== chosen!.removedPairKey &&
      (!aspirationTriggered || entry.pairKey !== chosen!.addedPairKey)
  );

  let newEntry: TabuEntry;
  if (state.neighborhoodType === 'swap') {
    const labelA =
      state.nodes.find((n) => n.id === state.currentTour[chosen!.i])?.label ??
      `S${state.currentTour[chosen!.i] + 1}`;
    const labelB =
      state.nodes.find((n) => n.id === state.currentTour[chosen!.j])?.label ??
      `S${state.currentTour[chosen!.j] + 1}`;
    newEntry = {
      pairKey: chosen.removedPairKey,
      edge1Label: labelA,
      edge2Label: labelB,
      remainingTenure: state.tenure,
      maxTenure: state.tenure,
      addedAtIteration: nextIteration,
    };
  } else {
    newEntry = {
      pairKey: chosen.removedPairKey,
      edge1Label: formatEdgeLabel(state.nodes, chosen.removedEdges[0]),
      edge2Label: formatEdgeLabel(state.nodes, chosen.removedEdges[1]),
      remainingTenure: state.tenure,
      maxTenure: state.tenure,
      addedAtIteration: nextIteration,
    };
  }
  const nextTabuList = state.tenure > 0 ? [newEntry, ...filteredWithoutCurrent] : [];

  const aspirationInfo: AspirationInfo | null = aspirationTriggered
    ? {
        iteration: nextIteration,
        candidateDistance: chosen.distance,
        previousBestDistance: prevBestDistance,
        moveDescription: chosen.moveDescription,
      }
    : null;

  const diversificationNote = diversificationActive
    ? ` Diversification active (stagnation > 15 itérations) : pénalité appliquée aux arêtes fréquentes pour explorer de nouvelles zones.`
    : '';
  const cycleNote =
    cycleDetectedAtIteration !== null
      ? ` Cycle détecté (déjà vu à l'it. ${cycleDetectedAtIteration}) : tenure possiblement trop faible.`
      : '';

  let explanation: string;
  const lockedLabel =
    state.neighborhoodType === 'swap'
      ? `${newEntry.edge1Label} ↔ ${newEntry.edge2Label}`
      : `${newEntry.edge1Label} & ${newEntry.edge2Label}`;
  if (autoStoppedNow) {
    explanation = `Arrêt automatique après 30 itérations sans amélioration du record global (${formatDistance(nextBestDistance)}).`;
  } else if (aspirationTriggered) {
    explanation = `Critère d’aspiration activé ! Le mouvement ${chosen.moveDescription} était tabou, mais il atteint ${formatDistance(chosen.distance)} < record ${formatDistance(prevBestDistance)}. L’interdiction est levée et un nouveau record global est établi.${cycleNote}`;
  } else if (forcedTabuFallback) {
    explanation = `Tous les voisins disponibles étaient dans la Liste Tabou (graphe compact et tenure élevée). Le moins pénalisant (${chosen.moveDescription}) est sélectionné.${diversificationNote}${cycleNote}`;
  } else if (delta < -EPS) {
    const skippedNote =
      skippedTabuCount > 0
        ? ` (${skippedTabuCount} mouvement${skippedTabuCount > 1 ? 's' : ''} tabou${skippedTabuCount > 1 ? 's' : ''} ignoré${skippedTabuCount > 1 ? 's' : ''})`
        : '';
    explanation = `Amélioration de ${formatDistance(Math.abs(delta))}${skippedNote} via ${chosen.moveDescription} (distance ${formatDistance(chosen.distance)}). Retour arrière verrouillé ${state.tenure} tours.${diversificationNote}${cycleNote}`;
  } else {
    const deltaSign = delta >= 0 ? `+${formatDistance(delta)}` : formatDistance(delta);
    const allWorsen = neighbors[0].distance >= state.currentDistance - EPS;
    const prefix = allWorsen
      ? 'Tous les voisins dégradent le score (optimum local).'
      : 'Les meilleurs voisins améliorants sont tabous.';
    explanation = `${prefix} La Recherche Tabou accepte le meilleur voisin autorisé (${deltaSign}) pour s’échapper et verrouille ${lockedLabel} pendant ${state.tenure} tours.${diversificationNote}${cycleNote}`;
  }

  if (chosenIndex >= 0 && !outcomes.has(chosenIndex)) {
    outcomes.set(chosenIndex, aspirationTriggered ? 'aspiration' : 'chosen');
  }

  return {
    ...state,
    currentTour: chosen.tour,
    currentDistance: chosen.distance,
    bestTour: nextBestTour,
    bestDistance: nextBestDistance,
    iteration: nextIteration,
    tabuList: nextTabuList,
    lastAddedEdges: chosen.addedEdges,
    lastRemovedEdges: chosen.removedEdges,
    lastMoveDescription: chosen.moveDescription,
    topCandidates: buildTopCandidates(neighbors, state.currentDistance, outcomes),
    status: nextStatus,
    isBlocked: autoStoppedNow,
    lastDelta: delta,
    lastAspiration: aspirationInfo,
    stagnationCount: nextStagnation,
    edgeFrequency: incrementEdgeFrequency(state.edgeFrequency, chosen.tour),
    diversificationPenaltyApplied: diversificationActive,
    visitedTourFirstIter: nextVisitedTourFirstIter,
    cycleDetectedAtIteration,
    cycleCount: nextCycleCount,
    history: [
      ...state.history,
      {
        iteration: nextIteration,
        currentDistance: chosen.distance,
        bestDistance: nextBestDistance,
        status: nextStatus,
        aspirationTriggered,
      },
    ],
    explanation,
  };
}

function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createDefaultDemoGraph(): { nodes: GraphNode[]; initialTour: number[] } {
  return generateRandomGraph(14, 63);
}

export function generateRandomGraph(
  count: number,
  seed?: number
): { nodes: GraphNode[]; initialTour: number[] } {
  const clampedCount = Math.max(6, Math.min(25, Math.round(count)));
  const rng = seed !== undefined ? createSeededRng(seed) : Math.random;

  const padX = 36;
  const padY = 28;
  const usableW = LOGICAL_WIDTH - padX * 2;
  const usableH = LOGICAL_HEIGHT - padY * 2;
  const minDist = clampedCount > 18 ? 28 : 34;

  const nodes: GraphNode[] = [];
  let attempts = 0;

  while (nodes.length < clampedCount && attempts < 2500) {
    attempts++;
    const x = Math.round((padX + rng() * usableW) * 10) / 10;
    const y = Math.round((padY + rng() * usableH) * 10) / 10;

    let tooClose = false;
    for (const existing of nodes) {
      if (Math.hypot(existing.x - x, existing.y - y) < minDist) {
        tooClose = true;
        break;
      }
    }
    if (!tooClose) {
      const id = nodes.length;
      nodes.push({
        id,
        label: `S${id + 1}`,
        x,
        y,
      });
    }
  }

  while (nodes.length < clampedCount) {
    const id = nodes.length;
    nodes.push({
      id,
      label: `S${id + 1}`,
      x: Math.round((padX + rng() * usableW) * 10) / 10,
      y: Math.round((padY + rng() * usableH) * 10) / 10,
    });
  }

  const initialTour = nodes.map((n) => n.id);
  for (let i = initialTour.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = initialTour[i];
    initialTour[i] = initialTour[j];
    initialTour[j] = tmp;
  }

  return { nodes, initialTour };
}

export function createScenarioGraph(
  preset: ScenarioPreset,
  nodeCount: number
): { nodes: GraphNode[]; initialTour: number[] } {
  if (preset === 'local_trap') {
    const leftPts: Array<[number, number]> = [
      [48, 50],
      [125, 42],
      [145, 105],
      [128, 175],
      [52, 190],
      [36, 120],
      [88, 118],
    ];
    const rightPts: Array<[number, number]> = [
      [262, 48],
      [346, 54],
      [364, 122],
      [342, 190],
      [266, 184],
      [248, 116],
      [306, 120],
    ];
    const nodes: GraphNode[] = [...leftPts, ...rightPts].map(([x, y], index) => ({
      id: index,
      label: `S${index + 1}`,
      x,
      y,
    }));
    const initialTour = [10, 3, 11, 12, 5, 0, 8, 9, 4, 2, 6, 13, 7, 1];
    return { nodes, initialTour };
  }

  if (preset === 'aspiration_demo') {
    return generateRandomGraph(12, 67);
  }

  if (preset === 'circle') {
    const clampedCount = Math.max(6, Math.min(25, Math.round(nodeCount)));
    const cx = LOGICAL_WIDTH / 2;
    const cy = LOGICAL_HEIGHT / 2;
    const radiusX = 148;
    const radiusY = 92;
    const nodes: GraphNode[] = [];
    for (let i = 0; i < clampedCount; i++) {
      const angle = (i / clampedCount) * Math.PI * 2 - Math.PI / 2;
      nodes.push({
        id: i,
        label: `S${i + 1}`,
        x: Math.round((cx + Math.cos(angle) * radiusX) * 10) / 10,
        y: Math.round((cy + Math.sin(angle) * radiusY) * 10) / 10,
      });
    }
    // Parcours initial croisé (ordre déterministe mélangé) pour visualiser le démêlage vers le cercle parfait
    const rng = createSeededRng(19);
    const initialTour = nodes.map((n) => n.id);
    for (let i = initialTour.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [initialTour[i], initialTour[j]] = [initialTour[j], initialTour[i]];
    }
    return { nodes, initialTour };
  }

  return generateRandomGraph(nodeCount);
}

export function addNodeToGraph(
  state: SearchState,
  x: number,
  y: number
): SearchState {
  const clampedX = Math.max(18, Math.min(LOGICAL_WIDTH - 18, Math.round(x * 10) / 10));
  const clampedY = Math.max(18, Math.min(LOGICAL_HEIGHT - 18, Math.round(y * 10) / 10));

  const nextId = state.nodes.reduce((max, n) => Math.max(max, n.id), -1) + 1;
  const newNode: GraphNode = {
    id: nextId,
    label: `S${nextId + 1}`,
    x: clampedX,
    y: clampedY,
  };

  const nextNodes = [...state.nodes, newNode];
  const nextInitialTour = [...state.initialTour, nextId];

  const fresh = createInitialState(
    nextNodes,
    nextInitialTour,
    state.mode,
    state.tenure,
    state.diversificationEnabled,
    {
      initializationMode: state.initializationMode,
      neighborhoodType: state.neighborhoodType,
      stopCriterion: state.stopCriterion,
    }
  );
  return {
    ...fresh,
    explanation:
      nextNodes.length < 4
        ? `Sommet ${newNode.label} ajouté (${nextNodes.length}/4 minimum requis pour le voisinage).`
        : `Sommet ${newNode.label} ajouté manuellement au graphe (${nextNodes.length} sommets au total). Parcours réinitialisé pour l'exploration.`,
  };
}

export function removeNodeFromGraph(
  state: SearchState,
  nodeId: number
): SearchState {
  const removed = state.nodes.find((n) => n.id === nodeId);
  if (!removed) return state;

  const nextNodes = state.nodes.filter((n) => n.id !== nodeId);
  const nextInitialTour = state.initialTour.filter((id) => id !== nodeId);

  const fresh = createInitialState(
    nextNodes,
    nextInitialTour,
    state.mode,
    state.tenure,
    state.diversificationEnabled,
    {
      initializationMode: state.initializationMode,
      neighborhoodType: state.neighborhoodType,
      stopCriterion: state.stopCriterion,
    }
  );
  return {
    ...fresh,
    explanation:
      nextNodes.length === 0
        ? `Sommet ${removed.label} supprimé. Le graphe est maintenant vide.`
        : `Sommet ${removed.label} supprimé par clic droit (${nextNodes.length} sommets restants). Parcours réinitialisé.`,
  };
}

export function moveNodeInGraph(
  state: SearchState,
  nodeId: number,
  x: number,
  y: number
): SearchState {
  const target = state.nodes.find((n) => n.id === nodeId);
  if (!target) return state;

  const clampedX = Math.max(18, Math.min(LOGICAL_WIDTH - 18, Math.round(x * 10) / 10));
  const clampedY = Math.max(18, Math.min(LOGICAL_HEIGHT - 18, Math.round(y * 10) / 10));

  const nextNodes = state.nodes.map((n) =>
    n.id === nodeId ? { ...n, x: clampedX, y: clampedY } : n
  );

  const nextInitialTour =
    state.initializationMode === 'greedy'
      ? buildGreedyNearestNeighborTour(nextNodes)
      : state.initialTour;

  const fresh = createInitialState(
    nextNodes,
    nextInitialTour,
    state.mode,
    state.tenure,
    state.diversificationEnabled,
    {
      initializationMode: state.initializationMode,
      neighborhoodType: state.neighborhoodType,
      stopCriterion: state.stopCriterion,
    }
  );
  return {
    ...fresh,
    explanation:
      nextNodes.length < 4
        ? `Sommet ${target.label} déplacé (${nextNodes.length}/4 minimum requis pour le voisinage).`
        : `Sommet ${target.label} déplacé. Distances et benchmark Descente Classique recalculés (distance initiale : ${formatDistance(fresh.currentDistance)}).`,
  };
}

export function clearGraph(state: SearchState): SearchState {
  return createInitialState(
    [],
    [],
    state.mode,
    state.tenure,
    state.diversificationEnabled,
    {
      initializationMode: state.initializationMode,
      neighborhoodType: state.neighborhoodType,
      stopCriterion: state.stopCriterion,
    }
  );
}

export function showBestTourOnGraph(state: SearchState): SearchState {
  if (state.bestTour.length < 2) return state;
  return {
    ...state,
    currentTour: [...state.bestTour],
    currentDistance: state.bestDistance,
    lastAddedEdges: null,
    lastRemovedEdges: null,
    explanation: `Meilleur parcours global affiché sur le graphe (record : ${formatDistance(state.bestDistance)}).`,
  };
}

export interface DescentBaseline {
  distance: number;
  iterations: number;
  tour: number[];
}

/**
 * Calcule automatiquement en arrière-plan le score final et le trajet
 * sur lesquels la Descente Classique se bloque à partir du même cycle initial.
 */
export function computeDescentBaseline(
  nodes: GraphNode[],
  initialTour: number[],
  neighborhoodType: NeighborhoodType = '2opt'
): DescentBaseline {
  if (nodes.length < 4) {
    return {
      distance: computeTourDistance(nodes, initialTour),
      iterations: 0,
      tour: [...initialTour],
    };
  }

  let current = createInitialState(nodes, initialTour, 'descent', 5, false, {
    neighborhoodType,
  });
  let guard = 0;
  while (!current.isBlocked && guard < 200) {
    current = stepSearch(current);
    guard++;
  }
  return {
    distance: current.bestDistance,
    iterations: current.iteration,
    tour: [...current.bestTour],
  };
}

export interface SerializedGraph {
  version: 1;
  nodes: GraphNode[];
  initialTour: number[];
}

export function exportGraphToJson(nodes: GraphNode[], initialTour: number[]): string {
  const payload: SerializedGraph = {
    version: 1,
    nodes: nodes.map((n) => ({
      id: n.id,
      label: n.label,
      x: Math.round(n.x * 10) / 10,
      y: Math.round(n.y * 10) / 10,
    })),
    initialTour: [...initialTour],
  };
  return JSON.stringify(payload, null, 2);
}

export function parseGraphFromJson(rawJson: string): {
  nodes: GraphNode[];
  initialTour: number[];
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('Fichier JSON invalide : syntaxe incorrecte.');
  }

  const rawNodes = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { nodes?: unknown }).nodes)
      ? (parsed as { nodes: unknown[] }).nodes
      : null;

  if (!rawNodes || rawNodes.length === 0) {
    throw new Error('Le fichier JSON ne contient aucun sommet valide.');
  }
  if (rawNodes.length > 40) {
    throw new Error('Le graphe importé dépasse la limite de 40 sommets.');
  }

  const nodes: GraphNode[] = [];
  const usedIds = new Set<number>();

  for (let idx = 0; idx < rawNodes.length; idx++) {
    const item = rawNodes[idx];
    if (!item || typeof item !== 'object') {
      throw new Error(`Sommet #${idx + 1} invalide dans le JSON.`);
    }
    const rec = item as Record<string, unknown>;
    if (
      typeof rec.x !== 'number' ||
      !Number.isFinite(rec.x) ||
      typeof rec.y !== 'number' ||
      !Number.isFinite(rec.y)
    ) {
      throw new Error(`Coordonnées x/y manquantes ou invalides pour le sommet #${idx + 1}.`);
    }

    const rawId =
      typeof rec.id === 'number' && Number.isInteger(rec.id) && rec.id >= 0 && !usedIds.has(rec.id)
        ? rec.id
        : idx;
    const finalId = usedIds.has(rawId)
      ? Math.max(-1, ...Array.from(usedIds)) + 1
      : rawId;
    usedIds.add(finalId);

    const label =
      typeof rec.label === 'string' && rec.label.trim().length > 0
        ? rec.label.trim().slice(0, 6)
        : `S${finalId + 1}`;

    nodes.push({
      id: finalId,
      label,
      x: Math.max(18, Math.min(LOGICAL_WIDTH - 18, Math.round(rec.x * 10) / 10)),
      y: Math.max(18, Math.min(LOGICAL_HEIGHT - 18, Math.round(rec.y * 10) / 10)),
    });
  }

  const nodeIds = new Set(nodes.map((n) => n.id));
  const rawTour =
    !Array.isArray(parsed) &&
    parsed &&
    typeof parsed === 'object' &&
    Array.isArray((parsed as { initialTour?: unknown }).initialTour)
      ? ((parsed as { initialTour: unknown[] }).initialTour as unknown[])
      : null;

  let initialTour: number[] = [];
  if (rawTour && rawTour.length === nodes.length) {
    const seen = new Set<number>();
    const valid = rawTour.every(
      (id): id is number =>
        typeof id === 'number' && nodeIds.has(id) && !seen.has(id) && (seen.add(id), true)
    );
    if (valid) {
      initialTour = rawTour;
    }
  }

  if (initialTour.length !== nodes.length) {
    initialTour = nodes.map((n) => n.id);
  }

  return { nodes, initialTour };
}

export function formatTourSequence(nodes: GraphNode[], tour: number[]): string {
  if (tour.length === 0) return '—';
  const map = new Map<number, string>();
  for (const n of nodes) map.set(n.id, n.label);
  return tour.map((id) => map.get(id) ?? `S${id + 1}`).join(' → ');
}

export function getStatusLabel(status: StepStatus): string {
  switch (status) {
    case 'improvement':
      return 'Amélioration';
    case 'degradation':
      return 'Dégradation acceptée';
    case 'aspiration':
      return 'Aspiration';
    case 'local_optimum':
      return 'Optimum local';
    case 'auto_stopped':
      return 'Arrêt auto (30 it.)';
    default:
      return 'Initial';
  }
}

export function buildTraceCsv(snapshots: SearchState[]): string {
  const header = [
    'Itération',
    'Parcours',
    'Distance',
    'Mouvement 2-opt',
    'Décision',
    'Contenu Liste Tabou',
  ].join(';');

  const rows = snapshots.map((snap) => {
    const tourText = formatTourSequence(snap.nodes, snap.currentTour);
    const tabuText =
      snap.tabuList.length === 0
        ? 'Vide'
        : snap.tabuList
            .map((e) => `${e.edge1Label} & ${e.edge2Label} (${e.remainingTenure})`)
            .join(' | ');
    const cols = [
      String(snap.iteration),
      `"${tourText}"`,
      formatDistance(snap.currentDistance),
      `"${snap.lastMoveDescription}"`,
      `"${getStatusLabel(snap.status)}"`,
      `"${tabuText}"`,
    ];
    return cols.join(';');
  });

  return '\uFEFF' + [header, ...rows].join('\n');
}

export interface TenureBenchmarkResult {
  tenure: number;
  label: string;
  shortLabel: string;
  bestDistance: number;
  cyclesDetected: number;
  aspirationsTriggered: number;
  iterationsExecuted: number;
  blockedAtIteration: number | null;
}

/**
 * Exécute 100 itérations sur le graphe et le cycle initial actuels pour 4 tenures :
 * 0 (Descente), 2 (Trop courte), 7 (Équilibrée), 20 (Trop rigide).
 */
export function runTenureSensitivityLab(
  nodes: GraphNode[],
  initialTour: number[],
  options?: {
    neighborhoodType?: NeighborhoodType;
    diversificationEnabled?: boolean;
  }
): TenureBenchmarkResult[] {
  const neighborhoodType = options?.neighborhoodType ?? '2opt';
  const diversificationEnabled = options?.diversificationEnabled ?? false;

  const configs: Array<{ tenure: number; mode: AlgorithmMode; label: string; shortLabel: string }> = [
    { tenure: 0, mode: 'descent', label: 'Tenure = 0 (Descente)', shortLabel: 'T=0 (Desc.)' },
    { tenure: 2, mode: 'tabu', label: 'Tenure = 2 (Trop courte)', shortLabel: 'T=2' },
    { tenure: 7, mode: 'tabu', label: 'Tenure = 7 (Équilibrée)', shortLabel: 'T=7' },
    { tenure: 20, mode: 'tabu', label: 'Tenure = 20 (Trop rigide)', shortLabel: 'T=20' },
  ];

  return configs.map((cfg) => {
    let st = createInitialState(
      nodes,
      initialTour,
      cfg.mode,
      cfg.tenure,
      cfg.mode === 'tabu' ? diversificationEnabled : false,
      { neighborhoodType, stopCriterion: 'none' }
    );

    let aspirationsTriggered = 0;
    let blockedAtIteration: number | null = null;

    for (let step = 0; step < 100; step++) {
      if (st.isBlocked) {
        blockedAtIteration = st.iteration;
        break;
      }
      st = stepSearch(st);
      if (st.status === 'aspiration') {
        aspirationsTriggered++;
      }
      if (st.isBlocked) {
        blockedAtIteration = st.iteration;
        break;
      }
    }

    return {
      tenure: cfg.tenure,
      label: cfg.label,
      shortLabel: cfg.shortLabel,
      bestDistance: st.bestDistance,
      cyclesDetected: st.cycleCount,
      aspirationsTriggered,
      iterationsExecuted: st.iteration,
      blockedAtIteration,
    };
  });
}

