import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addNodeToGraph,
  applyTwoOptSwap,
  buildGreedyNearestNeighborTour,
  buildTraceCsv,
  clearGraph,
  computeDescentBaseline,
  computeTourDistance,
  createDefaultDemoGraph,
  createInitialState,
  createScenarioGraph,
  exportGraphToJson,
  generateRandomGraph,
  generateSwapNeighbors,
  generateTwoOptNeighbors,
  getCanonicalTourKey,
  makeEdge,
  makeEdgePairKey,
  moveNodeInGraph,
  parseGraphFromJson,
  removeNodeFromGraph,
  runTenureSensitivityLab,
  showBestTourOnGraph,
  stepSearch,
  type GraphNode,
} from './tabuSearch';

test('generateTwoOptNeighbors generates exact n*(n-3)/2 sorted distinct neighbors', () => {
  const { nodes, initialTour } = createDefaultDemoGraph();
  const neighbors = generateTwoOptNeighbors(nodes, initialTour);
  const expectedCount = (nodes.length * (nodes.length - 3)) / 2;
  assert.equal(neighbors.length, expectedCount);

  for (let i = 1; i < neighbors.length; i++) {
    assert.ok(neighbors[i - 1].distance <= neighbors[i].distance + 1e-9);
  }
});

test('applyTwoOptSwap preserves all vertices as a valid Hamiltonian permutation', () => {
  const tour = [0, 1, 2, 3, 4, 5];
  const swapped = applyTwoOptSwap(tour, 1, 4);
  assert.deepEqual(swapped, [0, 1, 4, 3, 2, 5]);
  assert.deepEqual([...swapped].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5]);
});

test('Classic Descent stops at local optimum and marks isBlocked = true', () => {
  const { nodes, initialTour } = createDefaultDemoGraph();
  let state = createInitialState(nodes, initialTour, 'descent', 5);

  let steps = 0;
  while (!state.isBlocked && steps < 100) {
    state = stepSearch(state);
    steps++;
  }

  assert.equal(state.isBlocked, true);
  assert.equal(state.status, 'local_optimum');
  assert.ok(state.explanation.includes('Bloqué dans un optimum local'));
  const frozenIteration = state.iteration;
  const afterBlockedStep = stepSearch(state);
  assert.equal(afterBlockedStep.iteration, frozenIteration);
});

test('Tabu Search populates topCandidates (max 5) with CHOISI, TABOU (ignoré), or ASPIRATION outcomes', () => {
  const { nodes, initialTour } = createDefaultDemoGraph();
  let state = createInitialState(nodes, initialTour, 'tabu', 5);

  let sawTabuIgnored = false;
  let sawAspiration = false;

  for (let k = 0; k < 20; k++) {
    state = stepSearch(state);
    assert.equal(state.topCandidates.length, 5);
    if (state.topCandidates.some((c) => c.outcome === 'tabu_ignored')) {
      sawTabuIgnored = true;
    }
    if (state.topCandidates.some((c) => c.outcome === 'aspiration')) {
      sawAspiration = true;
    }
    const chosenCount = state.topCandidates.filter(
      (c) => c.outcome === 'chosen' || c.outcome === 'aspiration'
    ).length;
    assert.ok(chosenCount <= 1);
  }

  assert.equal(sawTabuIgnored, true);
  assert.equal(sawAspiration, true);
});

test('Preset scenarios (local_trap, aspiration_demo, circle) work as expected', () => {
  // 1. local_trap: Classic Descent gets stuck higher than Tabu Search
  const trap = createScenarioGraph('local_trap', 14);
  let dTrap = createInitialState(trap.nodes, trap.initialTour, 'descent', 5);
  while (!dTrap.isBlocked && dTrap.iteration < 40) dTrap = stepSearch(dTrap);
  let tTrap = createInitialState(trap.nodes, trap.initialTour, 'tabu', 5);
  for (let i = 0; i < 35; i++) tTrap = stepSearch(tTrap);
  assert.equal(dTrap.isBlocked, true);
  assert.ok(tTrap.bestDistance < dTrap.bestDistance - 20);

  // 2. aspiration_demo: Triggers aspiration within 12 iterations
  const asp = createScenarioGraph('aspiration_demo', 12);
  let tAsp = createInitialState(asp.nodes, asp.initialTour, 'tabu', 5);
  let triggered = false;
  for (let i = 0; i < 15; i++) {
    tAsp = stepSearch(tAsp);
    if (tAsp.status === 'aspiration') triggered = true;
  }
  assert.equal(triggered, true);

  // 3. circle: Untangles into convex hull perimeter
  const circle = createScenarioGraph('circle', 10);
  assert.equal(circle.nodes.length, 10);
  let tCircle = createInitialState(circle.nodes, circle.initialTour, 'tabu', 5);
  for (let i = 0; i < 20; i++) tCircle = stepSearch(tCircle);
  assert.ok(tCircle.bestDistance < tCircle.history[0].currentDistance);
});

test('clearGraph, removeNodeFromGraph, and showBestTourOnGraph manage graph and record accurately', () => {
  const { nodes, initialTour } = createDefaultDemoGraph();
  let state = createInitialState(nodes, initialTour, 'tabu', 5);
  for (let i = 0; i < 15; i++) state = stepSearch(state);

  // Display best record
  const shown = showBestTourOnGraph(state);
  assert.deepEqual(shown.currentTour, state.bestTour);
  assert.equal(shown.currentDistance, state.bestDistance);

  // Remove node via right-click
  const removed = removeNodeFromGraph(shown, 0);
  assert.equal(removed.nodes.length, 13);
  assert.equal(removed.iteration, 0);
  assert.equal(removed.nodes.some((n) => n.id === 0), false);

  // Clear graph
  const cleared = clearGraph(removed);
  assert.equal(cleared.nodes.length, 0);
  assert.equal(cleared.currentTour.length, 0);
  assert.equal(cleared.history.length, 0);

  // Add node back to empty graph
  const withOne = addNodeToGraph(cleared, 100, 100);
  assert.equal(withOne.nodes.length, 1);
  assert.equal(withOne.nodes[0].label, 'S1');
});

test('Diversification activates after >15 iterations of stagnation and applies frequency penalties', () => {
  const { nodes, initialTour } = createDefaultDemoGraph();
  let state = createInitialState(nodes, initialTour, 'tabu', 5, true);

  let sawDiversification = false;
  for (let i = 0; i < 45; i++) {
    state = stepSearch(state);
    if (state.diversificationPenaltyApplied) {
      sawDiversification = true;
      assert.ok(state.explanation.includes('Diversification active'));
      assert.ok(state.topCandidates.some((c) => c.penalty > 0));
      break;
    }
  }

  assert.equal(sawDiversification, true, 'Diversification should activate after >15 stagnant iterations');
});

test('Aspiration Criterion triggers when a tabu move strictly beats global bestDistance and removes lifted entry', () => {
  const nodes: GraphNode[] = [
    { id: 0, label: 'S1', x: 50, y: 50 },
    { id: 1, label: 'S2', x: 150, y: 50 },
    { id: 2, label: 'S3', x: 250, y: 50 },
    { id: 3, label: 'S4', x: 250, y: 150 },
    { id: 4, label: 'S5', x: 150, y: 150 },
    { id: 5, label: 'S6', x: 50, y: 150 },
  ];
  const tour = [0, 1, 4, 3, 2, 5];
  const base = createInitialState(nodes, tour, 'tabu', 5);
  const neighbors = generateTwoOptNeighbors(nodes, tour);
  const bestNeighbor = neighbors[0];

  const stateWithTabu = {
    ...base,
    iteration: 3,
    tabuList: [
      {
        pairKey: bestNeighbor.addedPairKey,
        edge1Label: 'S2–S3',
        edge2Label: 'S5–S6',
        remainingTenure: 4,
        maxTenure: 5,
        addedAtIteration: 2,
      },
    ],
  };

  const next = stepSearch(stateWithTabu);
  assert.equal(next.status, 'aspiration');
  assert.ok(next.lastAspiration !== null);
  assert.equal(next.bestDistance, bestNeighbor.distance);
  assert.equal(
    next.tabuList.some((e) => e.pairKey === bestNeighbor.addedPairKey),
    false
  );
  assert.equal(next.topCandidates[0].outcome, 'aspiration');
  assert.ok(computeTourDistance(nodes, next.currentTour) > 0);
  assert.equal(
    makeEdgePairKey(makeEdge(1, 2), makeEdge(3, 4)),
    makeEdgePairKey(makeEdge(3, 4), makeEdge(1, 2))
  );
});

test('generateRandomGraph respects bounds', () => {
  const { nodes, initialTour } = generateRandomGraph(18, 42);
  assert.equal(nodes.length, 18);
  assert.equal(initialTour.length, 18);
});

test('computeDescentBaseline, candidate delta, and buildTraceCsv work accurately', () => {
  const { nodes, initialTour } = createDefaultDemoGraph();
  const baseline = computeDescentBaseline(nodes, initialTour);
  assert.ok(baseline.distance > 0);
  assert.ok(baseline.iterations >= 1);

  const s0 = createInitialState(nodes, initialTour, 'tabu', 5);
  const s1 = stepSearch(s0);
  const s2 = stepSearch(s1);

  assert.equal(
    Math.round((s1.topCandidates[0].delta - (s1.topCandidates[0].distance - s0.currentDistance)) * 1e6),
    0
  );

  const csv = buildTraceCsv([s0, s1, s2]);
  const lines = csv.trim().split('\n');
  assert.equal(lines.length, 4); // header + 3 snapshots
  assert.ok(lines[0].includes('Itération;Parcours;Distance;Mouvement 2-opt;Décision;Contenu Liste Tabou'));
  assert.equal(baseline.tour.length, nodes.length);
});

test('moveNodeInGraph updates coordinates, resets search, and recalculates distance', () => {
  const { nodes, initialTour } = createDefaultDemoGraph();
  const s0 = createInitialState(nodes, initialTour, 'tabu', 5);
  const s1 = stepSearch(s0);
  const moved = moveNodeInGraph(s1, nodes[0].id, 999, -50);

  assert.equal(moved.iteration, 0);
  assert.equal(moved.nodes[0].x, 382); // clamped LOGICAL_WIDTH - 18
  assert.equal(moved.nodes[0].y, 18); // clamped min 18
  assert.notEqual(moved.currentDistance, s0.currentDistance);
});

test('exportGraphToJson and parseGraphFromJson round-trip and validate errors', () => {
  const { nodes, initialTour } = createDefaultDemoGraph();
  const json = exportGraphToJson(nodes, initialTour);
  const restored = parseGraphFromJson(json);

  assert.equal(restored.nodes.length, nodes.length);
  assert.deepEqual(restored.initialTour, initialTour);
  assert.throws(() => parseGraphFromJson('{bad json'), /syntaxe/i);
  assert.throws(() => parseGraphFromJson('{"nodes":[]}'), /aucun sommet/i);
});

test('getCanonicalTourKey is invariant to rotation and reversal and live cycle detection fires on tenure=1', () => {
  assert.equal(getCanonicalTourKey([2, 0, 1, 3]), getCanonicalTourKey([0, 2, 3, 1]));
  assert.equal(getCanonicalTourKey([0, 1, 2, 3]), getCanonicalTourKey([3, 2, 1, 0]));

  const { nodes, initialTour } = createDefaultDemoGraph();
  let state = createInitialState(nodes, initialTour, 'tabu', 1);
  let sawCycle = false;
  for (let i = 0; i < 60; i++) {
    state = stepSearch(state);
    if (state.cycleDetectedAtIteration !== null) {
      sawCycle = true;
      assert.ok(state.cycleDetectedAtIteration < state.iteration);
      assert.ok(state.explanation.includes('Cycle détecté'));
      break;
    }
  }
  assert.equal(sawCycle, true);
});

test('buildGreedyNearestNeighborTour and generateSwapNeighbors and stagnation_30 work accurately', () => {
  const { nodes, initialTour } = createDefaultDemoGraph();
  const greedyTour = buildGreedyNearestNeighborTour(nodes);
  assert.equal(greedyTour.length, nodes.length);
  assert.ok(computeTourDistance(nodes, greedyTour) < computeTourDistance(nodes, initialTour));

  const swaps = generateSwapNeighbors(nodes, greedyTour);
  assert.equal(swaps.length, (nodes.length * (nodes.length - 1)) / 2);

  let swapState = createInitialState(nodes, greedyTour, 'tabu', 5, false, {
    initializationMode: 'greedy',
    neighborhoodType: 'swap',
    stopCriterion: 'stagnation_30',
  });
  for (let i = 0; i < 100 && !swapState.isBlocked; i++) {
    swapState = stepSearch(swapState);
  }
  assert.equal(swapState.status, 'auto_stopped');
  assert.equal(swapState.isBlocked, true);
});

test('runTenureSensitivityLab compares tenures 0, 2, 7, 20 over 100 iterations', () => {
  const { nodes, initialTour } = createDefaultDemoGraph();
  const results = runTenureSensitivityLab(nodes, initialTour);
  assert.equal(results.length, 4);
  assert.deepEqual(
    results.map((r) => r.tenure),
    [0, 2, 7, 20]
  );
  assert.ok(results[0].blockedAtIteration !== null); // Descent stops at local optimum
  assert.equal(results[2].iterationsExecuted, 100); // Tenure 7 runs full 100 iterations
  assert.ok(results[2].bestDistance <= results[0].bestDistance + 1e-6);
});

