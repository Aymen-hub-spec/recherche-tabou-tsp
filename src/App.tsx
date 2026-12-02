/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  addNodeToGraph,
  buildGreedyNearestNeighborTour,
  clearGraph,
  computeDescentBaseline,
  createDefaultDemoGraph,
  createInitialState,
  createScenarioGraph,
  exportGraphToJson,
  generateRandomGraph,
  moveNodeInGraph,
  parseGraphFromJson,
  removeNodeFromGraph,
  runTenureSensitivityLab,
  showBestTourOnGraph,
  stepSearch,
  type AlgorithmMode,
  type EvaluatedCandidate,
  type InitializationMode,
  type NeighborhoodType,
  type ScenarioPreset,
  type SearchState,
  type StopCriterion,
} from './algo/tabuSearch';
import { AlgorithmBrainPanel } from './components/AlgorithmBrainPanel';
import { ControlBar } from './components/ControlBar';
import { ConvergenceChart } from './components/ConvergenceChart';
import { DistanceMatrixModal } from './components/DistanceMatrixModal';
import { GraphCanvas } from './components/GraphCanvas';
import { PedagogicalBanner } from './components/PedagogicalBanner';
import { TenureLabModal } from './components/TenureLabModal';
import { TraceTableModal } from './components/TraceTableModal';
import { exportPresentationSlidePng } from './utils/exportSlidePng';

interface TimelineState {
  snapshots: SearchState[];
  cursorIndex: number;
}

function initDemoTimeline(): TimelineState {
  const { nodes, initialTour } = createDefaultDemoGraph();
  const initial = createInitialState(nodes, initialTour, 'tabu', 5, false);
  return { snapshots: [initial], cursorIndex: 0 };
}

function toursEqual(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

export default function App() {
  const [timeline, setTimeline] = useState<TimelineState>(initDemoTimeline);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState(4);
  const [nodeCountSetting, setNodeCountSetting] = useState(14);
  const [scenario, setScenario] = useState<ScenarioPreset>('random');
  const [hoveredCandidate, setHoveredCandidate] = useState<EvaluatedCandidate | null>(null);
  const [showEdgeDistances, setShowEdgeDistances] = useState(false);
  const [showDescentTour, setShowDescentTour] = useState(false);
  const [projectorMode, setProjectorMode] = useState(false);
  const [showPseudoCode, setShowPseudoCode] = useState(false);
  const [showTraceModal, setShowTraceModal] = useState(false);
  const [showTenureLab, setShowTenureLab] = useState(false);
  const [showDistanceMatrix, setShowDistanceMatrix] = useState(false);
  const [isViewingRecord, setIsViewingRecord] = useState(false);

  const activeSnapshot = timeline.snapshots[timeline.cursorIndex] ?? timeline.snapshots[0];
  const displayState = isViewingRecord ? showBestTourOnGraph(activeSnapshot) : activeSnapshot;
  const fullHistory =
    timeline.snapshots[timeline.snapshots.length - 1]?.history ?? activeSnapshot.history;

  const descentBaseline = useMemo(
    () =>
      computeDescentBaseline(
        activeSnapshot.nodes,
        activeSnapshot.initialTour,
        activeSnapshot.neighborhoodType
      ),
    [activeSnapshot.nodes, activeSnapshot.initialTour, activeSnapshot.neighborhoodType]
  );

  const tenureLabResults = useMemo(
    () =>
      showTenureLab
        ? runTenureSensitivityLab(activeSnapshot.nodes, activeSnapshot.initialTour, {
            neighborhoodType: activeSnapshot.neighborhoodType,
            diversificationEnabled: activeSnapshot.diversificationEnabled,
          })
        : [],
    [
      showTenureLab,
      activeSnapshot.nodes,
      activeSnapshot.initialTour,
      activeSnapshot.neighborhoodType,
      activeSnapshot.diversificationEnabled,
    ]
  );

  const advanceOneStep = useCallback((prev: TimelineState): TimelineState => {
    const current = prev.snapshots[prev.cursorIndex];
    if (!current || current.nodes.length < 4 || current.isBlocked) return prev;

    const existingNext = prev.snapshots[prev.cursorIndex + 1];
    if (
      existingNext &&
      existingNext.mode === current.mode &&
      existingNext.tenure === current.tenure &&
      existingNext.diversificationEnabled === current.diversificationEnabled &&
      existingNext.neighborhoodType === current.neighborhoodType &&
      existingNext.stopCriterion === current.stopCriterion &&
      existingNext.initializationMode === current.initializationMode
    ) {
      return {
        ...prev,
        cursorIndex: prev.cursorIndex + 1,
      };
    }

    const nextSnapshot = stepSearch(current);
    const truncated = prev.snapshots.slice(0, prev.cursorIndex + 1);
    return {
      snapshots: [...truncated, nextSnapshot],
      cursorIndex: truncated.length,
    };
  }, []);

  const handleStep = useCallback(() => {
    setHoveredCandidate(null);
    setIsViewingRecord(false);
    setTimeline(advanceOneStep);
  }, [advanceOneStep]);

  const handleFastForward50 = useCallback(() => {
    setIsPlaying(false);
    setHoveredCandidate(null);
    setIsViewingRecord(false);
    setTimeline((prev) => {
      let state = prev;
      for (let i = 0; i < 50; i++) {
        const cur = state.snapshots[state.cursorIndex];
        if (!cur || cur.nodes.length < 4 || cur.isBlocked) break;
        const next = advanceOneStep(state);
        if (next === state) break;
        state = next;
      }
      return state;
    });
  }, [advanceOneStep]);

  const handleStepBack = useCallback(() => {
    setIsPlaying(false);
    setHoveredCandidate(null);
    setIsViewingRecord(false);
    setTimeline((prev) => ({
      ...prev,
      cursorIndex: Math.max(0, prev.cursorIndex - 1),
    }));
  }, []);

  const handleSelectIteration = useCallback((targetIteration: number) => {
    setIsPlaying(false);
    setHoveredCandidate(null);
    setIsViewingRecord(false);
    setTimeline((prev) => {
      const idx = prev.snapshots.findIndex((snap) => snap.iteration === targetIteration);
      if (idx === -1) return prev;
      return { ...prev, cursorIndex: idx };
    });
  }, []);

  useEffect(() => {
    if (!isPlaying) return;

    if (activeSnapshot.isBlocked) {
      setIsPlaying(false);
      return;
    }

    const intervalMs = Math.max(50, Math.round(1000 / speed));
    const timer = window.setInterval(() => {
      setIsViewingRecord(false);
      setTimeline(advanceOneStep);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isPlaying, speed, activeSnapshot.isBlocked, advanceOneStep]);

  useEffect(() => {
    if (isPlaying && activeSnapshot.isBlocked) {
      setIsPlaying(false);
    }
  }, [isPlaying, activeSnapshot.isBlocked]);

  const handleTogglePlay = useCallback(() => {
    setHoveredCandidate(null);
    setIsViewingRecord(false);
    setIsPlaying((prev) => {
      if (!prev && activeSnapshot.isBlocked) {
        return false;
      }
      if (!prev && activeSnapshot.nodes.length < 4) {
        return false;
      }
      return !prev;
    });
  }, [activeSnapshot.isBlocked, activeSnapshot.nodes.length]);

  const updateCurrentSnapshot = useCallback(
    (updater: (current: SearchState) => SearchState) => {
      setTimeline((prev) => {
        const current = prev.snapshots[prev.cursorIndex];
        if (!current) return prev;
        const updated = updater(current);
        if (updated === current) return prev;
        const nextSnapshots = prev.snapshots.slice();
        nextSnapshots[prev.cursorIndex] = updated;
        return { ...prev, snapshots: nextSnapshots };
      });
    },
    []
  );

  const handleModeChange = useCallback(
    (nextMode: AlgorithmMode) => {
      setIsPlaying(false);
      setHoveredCandidate(null);
      setIsViewingRecord(false);
      updateCurrentSnapshot((prev) => {
        if (prev.mode === nextMode) return prev;
        return {
          ...prev,
          mode: nextMode,
          isBlocked: false,
          tabuList: nextMode === 'descent' ? [] : prev.tabuList,
          explanation:
            nextMode === 'descent'
              ? 'Mode Descente Classique activé (sans mémoire ni dégradation contrôlée). Avancez pas à pas ou lancez la lecture.'
              : 'Mode Recherche Tabou activé (avec Liste Tabou et Critère d’Aspiration). Avancez pas à pas ou lancez la lecture.',
        };
      });
    },
    [updateCurrentSnapshot]
  );

  const handleResetTour = useCallback(() => {
    setIsPlaying(false);
    setHoveredCandidate(null);
    setIsViewingRecord(false);
    setTimeline((prev) => {
      const current = prev.snapshots[prev.cursorIndex] ?? prev.snapshots[0];
      const fresh = createInitialState(
        current.nodes,
        current.initialTour,
        current.mode,
        current.tenure,
        current.diversificationEnabled,
        {
          initializationMode: current.initializationMode,
          neighborhoodType: current.neighborhoodType,
          stopCriterion: current.stopCriterion,
        }
      );
      return { snapshots: [fresh], cursorIndex: 0 };
    });
  }, []);

  // Raccourcis clavier globaux pour présentation (désactivés si modale ouverte)
  useEffect(() => {
    const anyModalOpen = showTraceModal || showTenureLab || showDistanceMatrix;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (anyModalOpen) {
        if (event.key === 'Escape') {
          setShowTraceModal(false);
          setShowTenureLab(false);
          setShowDistanceMatrix(false);
        }
        return;
      }

      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName;
      if (
        tagName === 'INPUT' ||
        tagName === 'SELECT' ||
        tagName === 'TEXTAREA' ||
        target?.isContentEditable
      ) {
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        handleStep();
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handleStepBack();
      } else if (event.code === 'Space') {
        event.preventDefault();
        handleTogglePlay();
      } else if (event.key.toLowerCase() === 'r' && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        handleResetTour();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    showTraceModal,
    showTenureLab,
    showDistanceMatrix,
    handleStep,
    handleStepBack,
    handleTogglePlay,
    handleResetTour,
  ]);

  const handleTenureChange = useCallback(
    (nextTenure: number) => {
      updateCurrentSnapshot((prev) => ({
        ...prev,
        tenure: nextTenure,
      }));
    },
    [updateCurrentSnapshot]
  );

  const handleToggleDiversification = useCallback(() => {
    updateCurrentSnapshot((prev) => {
      const nextVal = !prev.diversificationEnabled;
      return {
        ...prev,
        diversificationEnabled: nextVal,
        explanation: nextVal
          ? 'Diversification (mémoire long terme) activée : si le record global stagne plus de 15 itérations, les arêtes sur-utilisées seront pénalisées.'
          : 'Diversification désactivée : sélection basée uniquement sur le coût et la Liste Tabou.',
      };
    });
  }, [updateCurrentSnapshot]);

  const handleInitializationModeChange = useCallback((nextInitMode: InitializationMode) => {
    setIsPlaying(false);
    setHoveredCandidate(null);
    setIsViewingRecord(false);
    setTimeline((prev) => {
      const current = prev.snapshots[prev.cursorIndex] ?? prev.snapshots[0];
      if (current.initializationMode === nextInitMode) return prev;
      let nextInitialTour: number[];
      if (nextInitMode === 'greedy') {
        nextInitialTour = buildGreedyNearestNeighborTour(current.nodes);
      } else {
        nextInitialTour = current.nodes.map((n) => n.id);
        for (let i = nextInitialTour.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [nextInitialTour[i], nextInitialTour[j]] = [nextInitialTour[j], nextInitialTour[i]];
        }
      }
      const fresh = createInitialState(
        current.nodes,
        nextInitialTour,
        current.mode,
        current.tenure,
        current.diversificationEnabled,
        {
          initializationMode: nextInitMode,
          neighborhoodType: current.neighborhoodType,
          stopCriterion: current.stopCriterion,
        }
      );
      return { snapshots: [fresh], cursorIndex: 0 };
    });
  }, []);

  const handleNeighborhoodTypeChange = useCallback((nextType: NeighborhoodType) => {
    setIsPlaying(false);
    setHoveredCandidate(null);
    setIsViewingRecord(false);
    setTimeline((prev) => {
      const current = prev.snapshots[prev.cursorIndex] ?? prev.snapshots[0];
      if (current.neighborhoodType === nextType) return prev;
      const fresh = createInitialState(
        current.nodes,
        current.initialTour,
        current.mode,
        current.tenure,
        current.diversificationEnabled,
        {
          initializationMode: current.initializationMode,
          neighborhoodType: nextType,
          stopCriterion: current.stopCriterion,
        }
      );
      return {
        snapshots: [
          {
            ...fresh,
            explanation:
              nextType === 'swap'
                ? 'Voisinage Swap activé (échange de 2 sommets). Parcours réinitialisé pour comparer sur la même base.'
                : 'Voisinage 2-opt activé (inversion de segment). Parcours réinitialisé pour comparer sur la même base.',
          },
        ],
        cursorIndex: 0,
      };
    });
  }, []);

  const handleStopCriterionChange = useCallback(
    (nextCriterion: StopCriterion) => {
      updateCurrentSnapshot((prev) => {
        if (prev.stopCriterion === nextCriterion) return prev;
        const resumeFromAutoStop =
          nextCriterion === 'none' && prev.status === 'auto_stopped';
        return {
          ...prev,
          stopCriterion: nextCriterion,
          isBlocked: resumeFromAutoStop ? false : prev.isBlocked,
          status: resumeFromAutoStop ? 'degradation' : prev.status,
          explanation:
            nextCriterion === 'stagnation_30'
              ? 'Critère d’arrêt automatique activé : la recherche s’arrêtera après 30 itérations consécutives sans amélioration du record.'
              : 'Critère d’arrêt automatique désactivé : exploration continue.',
        };
      });
    },
    [updateCurrentSnapshot]
  );

  const handleScenarioChange = useCallback(
    (nextScenario: ScenarioPreset) => {
      setIsPlaying(false);
      setHoveredCandidate(null);
      setIsViewingRecord(false);
      setScenario(nextScenario);
      const { nodes, initialTour: rawInitialTour } = createScenarioGraph(
        nextScenario,
        nodeCountSetting
      );
      setNodeCountSetting(Math.min(25, Math.max(6, nodes.length)));
      setShowEdgeDistances(nodes.length <= 8);
      setTimeline((prev) => {
        const current = prev.snapshots[prev.cursorIndex] ?? prev.snapshots[0];
        const initialTour =
          current.initializationMode === 'greedy'
            ? buildGreedyNearestNeighborTour(nodes)
            : rawInitialTour;
        const fresh = createInitialState(
          nodes,
          initialTour,
          current.mode,
          current.tenure,
          current.diversificationEnabled,
          {
            initializationMode: current.initializationMode,
            neighborhoodType: current.neighborhoodType,
            stopCriterion: current.stopCriterion,
          }
        );
        return { snapshots: [fresh], cursorIndex: 0 };
      });
    },
    [nodeCountSetting]
  );

  const handleGenerateRandom = useCallback(() => {
    setIsPlaying(false);
    setHoveredCandidate(null);
    setIsViewingRecord(false);
    setScenario('random');
    const { nodes, initialTour: rawInitialTour } = generateRandomGraph(nodeCountSetting);
    setShowEdgeDistances(nodes.length <= 8);
    setTimeline((prev) => {
      const current = prev.snapshots[prev.cursorIndex] ?? prev.snapshots[0];
      const initialTour =
        current.initializationMode === 'greedy'
          ? buildGreedyNearestNeighborTour(nodes)
          : rawInitialTour;
      const fresh = createInitialState(
        nodes,
        initialTour,
        current.mode,
        current.tenure,
        current.diversificationEnabled,
        {
          initializationMode: current.initializationMode,
          neighborhoodType: current.neighborhoodType,
          stopCriterion: current.stopCriterion,
        }
      );
      return { snapshots: [fresh], cursorIndex: 0 };
    });
  }, [nodeCountSetting]);

  const handleClearGraph = useCallback(() => {
    setIsPlaying(false);
    setHoveredCandidate(null);
    setIsViewingRecord(false);
    setShowEdgeDistances(true);
    setTimeline((prev) => {
      const current = prev.snapshots[prev.cursorIndex] ?? prev.snapshots[0];
      const fresh = clearGraph(current);
      return { snapshots: [fresh], cursorIndex: 0 };
    });
  }, []);

  const handleAddNode = useCallback(
    (logicalX: number, logicalY: number) => {
      setIsPlaying(false);
      setHoveredCandidate(null);
      setIsViewingRecord(false);
      const updated = addNodeToGraph(activeSnapshot, logicalX, logicalY);
      setNodeCountSetting(Math.min(25, Math.max(6, updated.nodes.length)));
      setShowEdgeDistances(updated.nodes.length <= 8);
      setTimeline({ snapshots: [updated], cursorIndex: 0 });
    },
    [activeSnapshot]
  );

  const handleMoveNode = useCallback(
    (nodeId: number, logicalX: number, logicalY: number) => {
      setIsPlaying(false);
      setHoveredCandidate(null);
      setIsViewingRecord(false);
      setTimeline((prev) => {
        const current = prev.snapshots[prev.cursorIndex] ?? prev.snapshots[0];
        const updated = moveNodeInGraph(current, nodeId, logicalX, logicalY);
        return { snapshots: [updated], cursorIndex: 0 };
      });
    },
    []
  );

  const handleRemoveNode = useCallback(
    (nodeId: number) => {
      setIsPlaying(false);
      setHoveredCandidate(null);
      setIsViewingRecord(false);
      const updated = removeNodeFromGraph(activeSnapshot, nodeId);
      if (updated.nodes.length >= 6) {
        setNodeCountSetting(Math.min(25, updated.nodes.length));
      }
      setShowEdgeDistances(updated.nodes.length <= 8);
      setTimeline({ snapshots: [updated], cursorIndex: 0 });
    },
    [activeSnapshot]
  );

  const handleExportGraph = useCallback(() => {
    if (activeSnapshot.nodes.length === 0) return;
    const json = exportGraphToJson(activeSnapshot.nodes, activeSnapshot.initialTour);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `graphe-tsp-${activeSnapshot.nodes.length}-sommets.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [activeSnapshot.nodes, activeSnapshot.initialTour]);

  const handleImportGraph = useCallback(
    (rawJson: string) => {
      setIsPlaying(false);
      setHoveredCandidate(null);
      setIsViewingRecord(false);
      try {
        const { nodes, initialTour: rawInitialTour } = parseGraphFromJson(rawJson);
        setNodeCountSetting(Math.min(25, Math.max(6, nodes.length)));
        setShowEdgeDistances(nodes.length <= 8);
        const initialTour =
          activeSnapshot.initializationMode === 'greedy'
            ? buildGreedyNearestNeighborTour(nodes)
            : rawInitialTour;
        const fresh = createInitialState(
          nodes,
          initialTour,
          activeSnapshot.mode,
          activeSnapshot.tenure,
          activeSnapshot.diversificationEnabled,
          {
            initializationMode: activeSnapshot.initializationMode,
            neighborhoodType: activeSnapshot.neighborhoodType,
            stopCriterion: activeSnapshot.stopCriterion,
          }
        );
        setTimeline({
          snapshots: [
            {
              ...fresh,
              explanation: `Graphe JSON importé (${nodes.length} sommets, distance initiale ${fresh.currentDistance.toFixed(1)}). Prêt pour la démonstration.`,
            },
          ],
          cursorIndex: 0,
        });
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Impossible de charger le fichier JSON.';
        updateCurrentSnapshot((prev) => ({
          ...prev,
          explanation: `Erreur d'importation : ${msg}`,
        }));
      }
    },
    [
      activeSnapshot.mode,
      activeSnapshot.tenure,
      activeSnapshot.diversificationEnabled,
      activeSnapshot.initializationMode,
      activeSnapshot.neighborhoodType,
      activeSnapshot.stopCriterion,
      updateCurrentSnapshot,
    ]
  );

  const handleCapturePng = useCallback(() => {
    exportPresentationSlidePng({
      iteration: displayState.iteration,
      currentDistance: displayState.currentDistance,
      bestDistance: displayState.bestDistance,
      descentDistance: descentBaseline.distance,
      tenure: displayState.tenure,
      mode: displayState.mode,
      neighborhoodType: displayState.neighborhoodType,
      nodeCount: displayState.nodes.length,
      explanation: displayState.explanation,
    });
  }, [displayState, descentBaseline.distance]);

  const handleShowRecord = useCallback(() => {
    setIsPlaying(false);
    setHoveredCandidate(null);
    setIsViewingRecord(true);
  }, []);

  const canShowRecord =
    displayState.bestTour.length >= 2 &&
    !toursEqual(displayState.currentTour, displayState.bestTour);

  return (
    <div
      data-mode={displayState.mode}
      data-status={displayState.status}
      data-projector={projectorMode ? 'on' : 'off'}
      className="flex flex-col min-h-screen lg:h-screen lg:overflow-hidden bg-[#0B1120] text-slate-100"
    >
      {/* Zone 1 : Barre de contrôle supérieure */}
      <ControlBar
        mode={displayState.mode}
        isPlaying={isPlaying}
        isBlocked={displayState.isBlocked}
        canStep={displayState.nodes.length >= 4}
        canStepBack={timeline.cursorIndex > 0}
        speed={speed}
        tenure={displayState.tenure}
        diversificationEnabled={displayState.diversificationEnabled}
        projectorMode={projectorMode}
        onModeChange={handleModeChange}
        onStepBack={handleStepBack}
        onStep={handleStep}
        onFastForward50={handleFastForward50}
        onTogglePlay={handleTogglePlay}
        onResetTour={handleResetTour}
        onSpeedChange={setSpeed}
        onTenureChange={handleTenureChange}
        onToggleDiversification={handleToggleDiversification}
        onToggleProjectorMode={() => setProjectorMode((v) => !v)}
        onCapturePng={handleCapturePng}
      />

      {/* Corps du tableau de bord : Zones 2, 3 et 4 */}
      <main className="flex flex-col flex-1 min-h-0 gap-2.5 p-3 lg:px-4 lg:py-2.5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 flex-1 min-h-0">
          {/* Zone 2 : Zone Principale (Gauche) — Canvas interactif du Graphe */}
          <div className="lg:col-span-8 flex flex-col min-h-[340px] lg:min-h-0">
            <GraphCanvas
              nodes={displayState.nodes}
              currentTour={displayState.currentTour}
              bestTour={displayState.bestTour}
              descentTour={descentBaseline.tour}
              lastAddedEdges={displayState.lastAddedEdges}
              hoveredCandidate={hoveredCandidate}
              nodeCountSetting={nodeCountSetting}
              scenario={scenario}
              showEdgeDistances={showEdgeDistances}
              showDescentTour={showDescentTour}
              projectorMode={projectorMode}
              isAspiration={displayState.status === 'aspiration'}
              initializationMode={displayState.initializationMode}
              neighborhoodType={displayState.neighborhoodType}
              stopCriterion={displayState.stopCriterion}
              onNodeCountChange={setNodeCountSetting}
              onScenarioChange={handleScenarioChange}
              onToggleDistances={() => setShowEdgeDistances((v) => !v)}
              onToggleDescentTour={() => setShowDescentTour((v) => !v)}
              onGenerateRandom={handleGenerateRandom}
              onClearGraph={handleClearGraph}
              onAddNode={handleAddNode}
              onMoveNode={handleMoveNode}
              onRemoveNode={handleRemoveNode}
              onExportGraph={handleExportGraph}
              onImportGraph={handleImportGraph}
              onInitializationModeChange={handleInitializationModeChange}
              onNeighborhoodTypeChange={handleNeighborhoodTypeChange}
              onStopCriterionChange={handleStopCriterionChange}
              onOpenDistanceMatrix={() => setShowDistanceMatrix(true)}
            />
          </div>

          {/* Zone 3 : Panneau Latéral (Droit) — Cerveau de l'Algorithme */}
          <div className="lg:col-span-4 flex flex-col min-h-[340px] lg:min-h-0">
            <AlgorithmBrainPanel
              iteration={displayState.iteration}
              currentDistance={displayState.currentDistance}
              bestDistance={displayState.bestDistance}
              canShowRecord={canShowRecord}
              status={displayState.status}
              lastDelta={displayState.lastDelta}
              mode={displayState.mode}
              tenure={displayState.tenure}
              nodeCount={displayState.nodes.length}
              neighborhoodType={displayState.neighborhoodType}
              tabuList={displayState.tabuList}
              topCandidates={displayState.topCandidates}
              lastAspiration={displayState.lastAspiration}
              diversificationEnabled={displayState.diversificationEnabled}
              stagnationCount={displayState.stagnationCount}
              cycleDetectedAtIteration={displayState.cycleDetectedAtIteration}
              descentBaseline={descentBaseline}
              showPseudoCode={showPseudoCode}
              projectorMode={projectorMode}
              onShowRecord={handleShowRecord}
              onHoverCandidate={setHoveredCandidate}
              onTogglePseudoCode={() => setShowPseudoCode((v) => !v)}
              onOpenTraceModal={() => setShowTraceModal(true)}
              onOpenTenureLab={() => setShowTenureLab(true)}
            />
          </div>
        </div>

        {/* Zone 4 : Zone Inférieure — Courbe de Convergence en direct */}
        <ConvergenceChart
          history={fullHistory}
          activeIteration={activeSnapshot.iteration}
          isBlocked={activeSnapshot.isBlocked}
          projectorMode={projectorMode}
          onSelectIteration={handleSelectIteration}
        />
      </main>

      {/* Zone 5 : Bandeau Pédagogique en direct */}
      <PedagogicalBanner
        status={displayState.status}
        explanation={displayState.explanation}
        projectorMode={projectorMode}
        cycleDetectedAtIteration={displayState.cycleDetectedAtIteration}
      />

      {/* Modale Tableau de trace académique */}
      <TraceTableModal
        isOpen={showTraceModal}
        snapshots={timeline.snapshots}
        activeIteration={activeSnapshot.iteration}
        onSelectIteration={handleSelectIteration}
        onClose={() => setShowTraceModal(false)}
      />

      {/* Modale Laboratoire de sensibilité de la Tenure */}
      <TenureLabModal
        isOpen={showTenureLab}
        results={tenureLabResults}
        nodeCount={activeSnapshot.nodes.length}
        neighborhoodLabel={activeSnapshot.neighborhoodType === '2opt' ? '2-opt' : 'Swap'}
        onClose={() => setShowTenureLab(false)}
      />

      {/* Modale Matrice complète des distances D(i, j) */}
      <DistanceMatrixModal
        isOpen={showDistanceMatrix}
        nodes={activeSnapshot.nodes}
        onClose={() => setShowDistanceMatrix(false)}
      />
    </div>
  );
}
