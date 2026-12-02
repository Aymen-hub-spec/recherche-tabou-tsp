import { useEffect, useRef, useState } from 'react';
import {
  Download,
  Grid3X3,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  LOGICAL_HEIGHT,
  LOGICAL_WIDTH,
  euclideanDistance,
  makeEdge,
  type Edge,
  type EvaluatedCandidate,
  type GraphNode,
  type InitializationMode,
  type NeighborhoodType,
  type ScenarioPreset,
  type StopCriterion,
} from '../algo/tabuSearch';

interface GraphCanvasProps {
  nodes: GraphNode[];
  currentTour: number[];
  bestTour: number[];
  descentTour: number[];
  lastAddedEdges: [Edge, Edge] | null;
  hoveredCandidate: EvaluatedCandidate | null;
  nodeCountSetting: number;
  scenario: ScenarioPreset;
  showEdgeDistances: boolean;
  showDescentTour: boolean;
  projectorMode: boolean;
  isAspiration: boolean;
  initializationMode: InitializationMode;
  neighborhoodType: NeighborhoodType;
  stopCriterion: StopCriterion;
  onNodeCountChange: (count: number) => void;
  onScenarioChange: (scenario: ScenarioPreset) => void;
  onToggleDistances: () => void;
  onToggleDescentTour: () => void;
  onGenerateRandom: () => void;
  onClearGraph: () => void;
  onAddNode: (logicalX: number, logicalY: number) => void;
  onMoveNode: (nodeId: number, logicalX: number, logicalY: number) => void;
  onRemoveNode: (nodeId: number) => void;
  onExportGraph: () => void;
  onImportGraph: (rawJson: string) => void;
  onInitializationModeChange: (mode: InitializationMode) => void;
  onNeighborhoodTypeChange: (type: NeighborhoodType) => void;
  onStopCriterionChange: (criterion: StopCriterion) => void;
  onOpenDistanceMatrix: () => void;
}

interface ViewportTransform {
  scale: number;
  offsetX: number;
  offsetY: number;
}

function computeTransform(width: number, height: number): ViewportTransform {
  const pad = 22;
  const availW = Math.max(10, width - pad * 2);
  const availH = Math.max(10, height - pad * 2);
  const scale = Math.min(availW / LOGICAL_WIDTH, availH / LOGICAL_HEIGHT);
  const offsetX = (width - LOGICAL_WIDTH * scale) / 2;
  const offsetY = (height - LOGICAL_HEIGHT * scale) / 2;
  return { scale, offsetX, offsetY };
}

export function GraphCanvas({
  nodes,
  currentTour,
  bestTour,
  descentTour,
  lastAddedEdges,
  hoveredCandidate,
  nodeCountSetting,
  scenario,
  showEdgeDistances,
  showDescentTour,
  projectorMode,
  isAspiration,
  initializationMode,
  neighborhoodType,
  stopCriterion,
  onNodeCountChange,
  onScenarioChange,
  onToggleDistances,
  onToggleDescentTour,
  onGenerateRandom,
  onClearGraph,
  onAddNode,
  onMoveNode,
  onRemoveNode,
  onExportGraph,
  onImportGraph,
  onInitializationModeChange,
  onNeighborhoodTypeChange,
  onStopCriterionChange,
  onOpenDistanceMatrix,
}: GraphCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const optionsWrapperRef = useRef<HTMLDivElement | null>(null);
  const transformRef = useRef<ViewportTransform>({ scale: 1, offsetX: 0, offsetY: 0 });

  const draggingNodeIdRef = useRef<number | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const didDragMoveRef = useRef(false);
  const suppressNextClickRef = useRef(false);
  const [cursorStyle, setCursorStyle] = useState<'crosshair' | 'grab' | 'grabbing'>('crosshair');
  const [optionsOpen, setOptionsOpen] = useState(false);

  useEffect(() => {
    if (!optionsOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (
        optionsWrapperRef.current &&
        !optionsWrapperRef.current.contains(event.target as Node)
      ) {
        setOptionsOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOptionsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [optionsOpen]);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const draw = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(1, Math.floor(rect.width));
      const height = Math.max(1, Math.floor(rect.height));
      const dpr = window.devicePixelRatio || 1;

      if (canvas.width !== Math.floor(width * dpr) || canvas.height !== Math.floor(height * dpr)) {
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.scale(dpr, dpr);

      ctx.fillStyle = '#0B1221';
      ctx.fillRect(0, 0, width, height);

      const tf = computeTransform(width, height);
      transformRef.current = tf;

      const toScreenX = (lx: number) => tf.offsetX + lx * tf.scale;
      const toScreenY = (ly: number) => tf.offsetY + ly * tf.scale;

      ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
      const step = 40;
      for (let gx = 0; gx <= LOGICAL_WIDTH; gx += step) {
        for (let gy = 0; gy <= LOGICAL_HEIGHT; gy += step) {
          ctx.beginPath();
          ctx.arc(toScreenX(gx), toScreenY(gy), 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (nodes.length === 0) {
        ctx.fillStyle = '#94A3B8';
        ctx.font = projectorMode
          ? '600 16px "Plus Jakarta Sans", sans-serif'
          : '600 14px "Plus Jakarta Sans", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          'Graphe vide — Cliquez sur le canvas pour placer vos sommets (S1, S2...)',
          width / 2,
          height / 2
        );
        ctx.restore();
        return;
      }

      const nodeMap = new Map<number, GraphNode>();
      for (const n of nodes) {
        nodeMap.set(n.id, n);
      }

      // 0. Calque comparatif Descente Classique (pointillés violets)
      if (showDescentTour && descentTour.length >= 2) {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < descentTour.length; i++) {
          const pt = nodeMap.get(descentTour[i]);
          if (!pt) continue;
          const sx = toScreenX(pt.x);
          const sy = toScreenY(pt.y);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.strokeStyle = 'rgba(167, 139, 250, 0.78)';
        ctx.lineWidth = projectorMode ? 3.0 : 2.3;
        ctx.setLineDash([5, 5]);
        ctx.stroke();
        ctx.restore();
      }

      // 1. Meilleur parcours global en trait pointillé vert discret
      if (bestTour.length >= 2) {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < bestTour.length; i++) {
          const pt = nodeMap.get(bestTour[i]);
          if (!pt) continue;
          const sx = toScreenX(pt.x);
          const sy = toScreenY(pt.y);
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.strokeStyle = 'rgba(52, 211, 153, 0.42)';
        ctx.lineWidth = projectorMode ? 2.6 : 2.2;
        ctx.setLineDash([7, 6]);
        ctx.stroke();
        ctx.restore();
      }

      const addedKeys = new Set<string>();
      const highlightedNodes = new Set<number>();
      if (lastAddedEdges) {
        addedKeys.add(lastAddedEdges[0].key);
        addedKeys.add(lastAddedEdges[1].key);
        highlightedNodes.add(lastAddedEdges[0].u);
        highlightedNodes.add(lastAddedEdges[0].v);
        highlightedNodes.add(lastAddedEdges[1].u);
        highlightedNodes.add(lastAddedEdges[1].v);
      }

      const hoverRemovedKeys = new Set<string>();
      if (hoveredCandidate) {
        hoverRemovedKeys.add(hoveredCandidate.removedEdges[0].key);
        hoverRemovedKeys.add(hoveredCandidate.removedEdges[1].key);
      }

      const edgeMidpointLabels: Array<{ x: number; y: number; text: string; highlight: boolean }> =
        [];

      // 2. Parcours actuel en trait plein lumineux
      if (currentTour.length >= 2) {
        const segmentCount = currentTour.length === 2 ? 1 : currentTour.length;
        for (let i = 0; i < segmentCount; i++) {
          const u = currentTour[i];
          const v = currentTour[(i + 1) % currentTour.length];
          const p1 = nodeMap.get(u);
          const p2 = nodeMap.get(v);
          if (!p1 || !p2) continue;

          const key = makeEdge(u, v).key;
          const isNewEdge = addedKeys.has(key);
          const isHoverRemoved = hoverRemovedKeys.has(key);

          const x1 = toScreenX(p1.x);
          const y1 = toScreenY(p1.y);
          const x2 = toScreenX(p2.x);
          const y2 = toScreenY(p2.y);

          if (isHoverRemoved) {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.strokeStyle = 'rgba(251, 113, 133, 0.55)';
            ctx.lineWidth = projectorMode ? 3 : 2.5;
            ctx.setLineDash([4, 4]);
            ctx.stroke();
            ctx.restore();
          } else if (isNewEdge) {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.strokeStyle = isAspiration
              ? 'rgba(251, 191, 36, 0.32)'
              : 'rgba(249, 115, 22, 0.30)';
            ctx.lineWidth = projectorMode ? 11 : 9;
            ctx.lineCap = 'round';
            ctx.stroke();

            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.strokeStyle = isAspiration ? '#FBBF24' : '#FB923C';
            ctx.lineWidth = projectorMode ? 4.6 : 3.8;
            ctx.lineCap = 'round';
            ctx.stroke();
            ctx.restore();
          } else {
            ctx.save();
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = projectorMode ? 3.4 : 2.6;
            ctx.lineCap = 'round';
            ctx.stroke();
            ctx.restore();
          }

          if (showEdgeDistances) {
            edgeMidpointLabels.push({
              x: (x1 + x2) / 2,
              y: (y1 + y2) / 2,
              text: String(Math.round(euclideanDistance(p1, p2))),
              highlight: isNewEdge,
            });
          }
        }
      }

      // 3. Prévisualisation au survol des deux arêtes candidates
      const previewNodes = new Set<number>();
      if (hoveredCandidate) {
        for (const edge of hoveredCandidate.addedEdges) {
          const p1 = nodeMap.get(edge.u);
          const p2 = nodeMap.get(edge.v);
          if (!p1 || !p2) continue;
          previewNodes.add(edge.u);
          previewNodes.add(edge.v);

          const x1 = toScreenX(p1.x);
          const y1 = toScreenY(p1.y);
          const x2 = toScreenX(p2.x);
          const y2 = toScreenY(p2.y);

          ctx.save();
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.strokeStyle = 'rgba(232, 121, 249, 0.28)';
          ctx.lineWidth = projectorMode ? 10 : 8;
          ctx.setLineDash([7, 5]);
          ctx.stroke();

          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.strokeStyle = '#E879F9';
          ctx.lineWidth = projectorMode ? 3.8 : 3.2;
          ctx.setLineDash([7, 5]);
          ctx.stroke();
          ctx.restore();
        }
      }

      // 3b. Distances arrondies au milieu des arêtes du parcours actuel
      if (showEdgeDistances && edgeMidpointLabels.length > 0) {
        ctx.save();
        ctx.font = projectorMode
          ? '700 12.5px "JetBrains Mono", monospace'
          : '700 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        for (const lbl of edgeMidpointLabels) {
          const metrics = ctx.measureText(lbl.text);
          const boxW = metrics.width + (projectorMode ? 10 : 8);
          const boxH = projectorMode ? 19 : 15;
          ctx.fillStyle = 'rgba(11, 18, 33, 0.90)';
          ctx.beginPath();
          ctx.roundRect(lbl.x - boxW / 2, lbl.y - boxH / 2, boxW, boxH, 4);
          ctx.fill();
          ctx.strokeStyle = lbl.highlight
            ? 'rgba(251, 191, 36, 0.65)'
            : 'rgba(56, 189, 248, 0.42)';
          ctx.lineWidth = 1;
          ctx.stroke();

          ctx.fillStyle = lbl.highlight ? '#FDE68A' : '#E0F2FE';
          ctx.fillText(lbl.text, lbl.x, lbl.y + 0.5);
        }
        ctx.restore();
      }

      // 4. Sommets numérotés (S1, S2...) à fort contraste
      const radius =
        nodes.length > 18 ? (projectorMode ? 15 : 13) : projectorMode ? 18 : 15;
      const fontSize =
        nodes.length > 18 ? (projectorMode ? 11.5 : 10) : projectorMode ? 13.5 : 11;
      for (const node of nodes) {
        const sx = toScreenX(node.x);
        const sy = toScreenY(node.y);
        const isPreviewEndpoint = previewNodes.has(node.id);
        const isEndpoint = highlightedNodes.has(node.id);

        ctx.save();
        if (isPreviewEndpoint) {
          ctx.beginPath();
          ctx.arc(sx, sy, radius + 4.5, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(232, 121, 249, 0.25)';
          ctx.fill();
        } else if (isEndpoint) {
          ctx.beginPath();
          ctx.arc(sx, sy, radius + 4, 0, Math.PI * 2);
          ctx.fillStyle = isAspiration
            ? 'rgba(251, 191, 36, 0.25)'
            : 'rgba(251, 146, 60, 0.22)';
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(sx, sy, radius, 0, Math.PI * 2);
        ctx.fillStyle = '#0F172A';
        ctx.fill();

        ctx.lineWidth = isPreviewEndpoint || isEndpoint ? 2.6 : 2;
        ctx.strokeStyle = isPreviewEndpoint
          ? '#E879F9'
          : isEndpoint
            ? isAspiration
              ? '#FBBF24'
              : '#FB923C'
            : '#E2E8F0';
        ctx.stroke();

        ctx.fillStyle = '#F8FAFC';
        ctx.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(node.label, sx, sy + 0.5);
        ctx.restore();
      }

      ctx.restore();
    };

    draw();

    const observer = new ResizeObserver(() => {
      draw();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [
    nodes,
    currentTour,
    bestTour,
    descentTour,
    lastAddedEdges,
    hoveredCandidate,
    showEdgeDistances,
    showDescentTour,
    projectorMode,
    isAspiration,
  ]);

  const findHitNodeId = (screenX: number, screenY: number): number | null => {
    const { scale, offsetX, offsetY } = transformRef.current;
    if (scale <= 0) return null;
    const hitRadius = (nodes.length > 18 ? 15 : 18) + 6;
    let closestId: number | null = null;
    let closestDist = hitRadius;
    for (const node of nodes) {
      const sx = offsetX + node.x * scale;
      const sy = offsetY + node.y * scale;
      const dist = Math.hypot(sx - screenX, sy - screenY);
      if (dist <= closestDist) {
        closestDist = dist;
        closestId = node.id;
      }
    }
    return closestId;
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;

    const hitId = findHitNodeId(px, py);
    if (hitId !== null) {
      draggingNodeIdRef.current = hitId;
      dragStartRef.current = { x: px, y: py };
      didDragMoveRef.current = false;
      setCursorStyle('grabbing');
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Ignore in synthetic environments where pointerId capture isn't supported
      }
    }
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = event.clientX - rect.left;
    const py = event.clientY - rect.top;

    const activeDragId = draggingNodeIdRef.current;
    if (activeDragId !== null) {
      const start = dragStartRef.current;
      if (start && Math.hypot(px - start.x, py - start.y) > 2) {
        didDragMoveRef.current = true;
      }
      if (didDragMoveRef.current) {
        const { scale, offsetX, offsetY } = transformRef.current;
        if (scale > 0) {
          onMoveNode(activeDragId, (px - offsetX) / scale, (py - offsetY) / scale);
        }
      }
      return;
    }

    const hitId = findHitNodeId(px, py);
    setCursorStyle(hitId !== null ? 'grab' : 'crosshair');
  };

  const handlePointerUpOrCancel = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (canvas) {
      try {
        if (canvas.hasPointerCapture(event.pointerId)) {
          canvas.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore if not captured
      }
    }

    if (draggingNodeIdRef.current !== null) {
      suppressNextClickRef.current = true;
      draggingNodeIdRef.current = null;
      dragStartRef.current = null;
      didDragMoveRef.current = false;
      setCursorStyle('grab');
    }
  };

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const clickY = event.clientY - rect.top;

    if (findHitNodeId(clickX, clickY) !== null) {
      return;
    }

    const { scale, offsetX, offsetY } = transformRef.current;
    if (scale <= 0) return;

    const logicalX = (clickX - offsetX) / scale;
    const logicalY = (clickY - offsetY) / scale;
    onAddNode(logicalX, logicalY);
  };

  const handleCanvasContextMenu = (event: React.MouseEvent<HTMLCanvasElement>) => {
    event.preventDefault();
    const canvas = canvasRef.current;
    if (!canvas || nodes.length === 0) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const clickY = event.clientY - rect.top;
    const hitId = findHitNodeId(clickX, clickY);
    if (hitId !== null) {
      onRemoveNode(hitId);
    }
  };

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onImportGraph(reader.result);
      }
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  return (
    <section
      aria-label="Graphe 2D interactif"
      className="flex flex-col h-full min-h-[320px] rounded-xl border border-slate-800 bg-[#111827] overflow-hidden"
    >
      <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-1 border-b border-slate-800/90 bg-[#131C2E] px-2.5 py-2 shrink-0">
        <h2 className="text-sm font-bold text-slate-100 whitespace-nowrap shrink-0">
          Graphe 2D
        </h2>

        <div className="flex flex-wrap items-center gap-1 shrink-0">
          <label
            htmlFor="show-distances-checkbox"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800/70 px-1.5 py-1 text-[11px] font-semibold text-slate-200 border border-slate-700 cursor-pointer hover:bg-slate-700/80 whitespace-nowrap"
          >
            <input
              id="show-distances-checkbox"
              type="checkbox"
              checked={showEdgeDistances}
              onChange={onToggleDistances}
              className="h-3.5 w-3.5 rounded accent-cyan-400 cursor-pointer"
            />
            <span>Distances</span>
          </label>

          <label
            htmlFor="show-descent-checkbox"
            title="Affiche en pointillés violets le parcours où la Descente Classique s'est bloquée"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800/70 px-1.5 py-1 text-[11px] font-semibold text-violet-200 border border-slate-700 cursor-pointer hover:bg-slate-700/80 whitespace-nowrap"
          >
            <input
              id="show-descent-checkbox"
              type="checkbox"
              checked={showDescentTour}
              onChange={onToggleDescentTour}
              className="h-3.5 w-3.5 rounded accent-violet-400 cursor-pointer"
            />
            <span>Trajet Descente</span>
          </label>

          <div className="flex items-center gap-1">
            <label
              htmlFor="node-count-slider"
              className="text-[11px] font-semibold text-slate-300 whitespace-nowrap"
            >
              Sommets
            </label>
            <input
              id="node-count-slider"
              type="range"
              min={6}
              max={25}
              step={1}
              value={nodeCountSetting}
              onChange={(e) => onNodeCountChange(Number(e.target.value))}
              className="projector-slider w-9"
            />
            <span className="font-mono text-[11px] font-bold text-cyan-300 w-4 text-right">
              {nodeCountSetting}
            </span>
          </div>

          <select
            id="scenario-select"
            aria-label="Scénario"
            title="Scénario préconfiguré"
            value={scenario}
            onChange={(e) => onScenarioChange(e.target.value as ScenarioPreset)}
            className="rounded-lg bg-slate-800 px-1.5 py-1 text-[11px] font-semibold text-slate-100 border border-slate-700 hover:bg-slate-700 max-w-[132px] focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <option value="random">Aléatoire</option>
            <option value="local_trap">Piège à optimum local</option>
            <option value="aspiration_demo">Démo Aspiration</option>
            <option value="circle">Cercle parfait</option>
          </select>

          <button
            type="button"
            onClick={onGenerateRandom}
            title="Générer un graphe aléatoire"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-1.5 py-1 text-[11px] font-semibold text-slate-100 border border-slate-700 hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <Shuffle className="h-3 w-3 text-cyan-300" aria-hidden="true" />
            <span>Aléatoire</span>
          </button>

          <button
            type="button"
            onClick={onClearGraph}
            disabled={nodes.length === 0}
            title="Vider le graphe"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800/70 px-1.5 py-1 text-[11px] font-semibold text-rose-200 border border-slate-700 hover:bg-rose-950/60 hover:border-rose-500/50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <Trash2 className="h-3 w-3 text-rose-400" aria-hidden="true" />
            <span>Vider</span>
          </button>

          <div ref={optionsWrapperRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setOptionsOpen((v) => !v)}
              aria-expanded={optionsOpen}
              aria-haspopup="true"
              title="Options avancées : initialisation, voisinage et critère d'arrêt"
              className={`inline-flex items-center gap-1 rounded-lg px-1.5 py-1 text-[11px] font-semibold border transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-cyan-400 ${
                optionsOpen ||
                initializationMode === 'greedy' ||
                neighborhoodType === 'swap' ||
                stopCriterion === 'stagnation_30'
                  ? 'bg-cyan-500/20 text-cyan-200 border-cyan-500/50'
                  : 'bg-slate-800/80 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
            >
              <SlidersHorizontal className="h-3 w-3 text-cyan-300" aria-hidden="true" />
              <span>Options</span>
            </button>

            {optionsOpen && (
              <div
                data-testid="advanced-options-popover"
                role="region"
                aria-label="Options avancées"
                className="absolute right-0 top-full mt-1.5 z-40 w-80 rounded-xl border border-slate-700 bg-[#0F172A] p-3 shadow-2xl space-y-3"
              >
                <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                  <span className="text-xs font-bold text-slate-100">
                    Options avancées (Labo)
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    Initialisation &amp; Voisinage
                  </span>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-300">Départ</div>
                  <div className="grid grid-cols-1 gap-1">
                    <button
                      type="button"
                      onClick={() => onInitializationModeChange('random')}
                      aria-pressed={initializationMode === 'random'}
                      className={`text-left rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                        initializationMode === 'random'
                          ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:bg-slate-800/70'
                      }`}
                    >
                      Cycle aléatoire
                    </button>
                    <button
                      type="button"
                      onClick={() => onInitializationModeChange('greedy')}
                      aria-pressed={initializationMode === 'greedy'}
                      className={`text-left rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                        initializationMode === 'greedy'
                          ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:bg-slate-800/70'
                      }`}
                    >
                      Heuristique Gloutonne (Plus proche voisin)
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-300">
                    Type de voisinage
                  </div>
                  <div className="grid grid-cols-1 gap-1">
                    <button
                      type="button"
                      onClick={() => onNeighborhoodTypeChange('2opt')}
                      aria-pressed={neighborhoodType === '2opt'}
                      className={`text-left rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                        neighborhoodType === '2opt'
                          ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:bg-slate-800/70'
                      }`}
                    >
                      2-opt (inversion de segment)
                    </button>
                    <button
                      type="button"
                      onClick={() => onNeighborhoodTypeChange('swap')}
                      aria-pressed={neighborhoodType === 'swap'}
                      className={`text-left rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                        neighborhoodType === 'swap'
                          ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:bg-slate-800/70'
                      }`}
                    >
                      Swap (échange de 2 sommets)
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold text-slate-300">
                    Critère d’arrêt auto
                  </div>
                  <div className="grid grid-cols-1 gap-1">
                    <button
                      type="button"
                      onClick={() => onStopCriterionChange('none')}
                      aria-pressed={stopCriterion === 'none'}
                      className={`text-left rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                        stopCriterion === 'none'
                          ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:bg-slate-800/70'
                      }`}
                    >
                      Aucun (continu)
                    </button>
                    <button
                      type="button"
                      onClick={() => onStopCriterionChange('stagnation_30')}
                      aria-pressed={stopCriterion === 'stagnation_30'}
                      className={`text-left rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                        stopCriterion === 'stagnation_30'
                          ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-[#0B1120] text-slate-300 hover:bg-slate-800/70'
                      }`}
                    >
                      Arrêter après 30 itérations sans amélioration
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenDistanceMatrix}
            disabled={nodes.length === 0}
            title="Afficher la matrice symétrique complète des distances D(i, j)"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-800/80 px-1.5 py-1 text-[11px] font-semibold text-slate-200 border border-slate-700 hover:bg-slate-700 hover:text-cyan-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <Grid3X3 className="h-3 w-3 text-cyan-300" aria-hidden="true" />
            <span>Matrice D(i,j)</span>
          </button>

          <button
            type="button"
            onClick={onExportGraph}
            disabled={nodes.length === 0}
            title="Exporter graphe (.json)"
            aria-label="Exporter graphe"
            className="inline-flex items-center justify-center rounded-lg bg-slate-800/80 p-1.5 text-slate-200 border border-slate-700 hover:bg-slate-700 hover:text-cyan-300 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Importer graphe (.json)"
            aria-label="Importer graphe"
            className="inline-flex items-center justify-center rounded-lg bg-slate-800/80 p-1.5 text-slate-200 border border-slate-700 hover:bg-slate-700 hover:text-emerald-300 transition-colors shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleFileChange}
            aria-label="Fichier JSON du graphe"
            className="hidden"
          />
        </div>
      </div>

      <div
        ref={containerRef}
        className="relative flex-1 min-h-0 w-full"
        style={{ cursor: cursorStyle }}
      >
        <canvas
          ref={canvasRef}
          data-testid="graph-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          onClick={handleCanvasClick}
          onContextMenu={handleCanvasContextMenu}
          className="block h-full w-full touch-none"
        />

        <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
          <div className="flex flex-wrap items-center gap-3 rounded-md bg-[#0B1120]/85 px-2.5 py-1 border border-slate-800/80">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-0.5 w-4 bg-[#38BDF8]" aria-hidden="true" />
              <span>Parcours actuel</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block h-0.5 w-4 border-t-2 border-dashed border-emerald-400"
                aria-hidden="true"
              />
              <span>Record global</span>
            </span>
            {showDescentTour && (
              <span className="inline-flex items-center gap-1.5 text-violet-200">
                <span
                  className="inline-block h-0.5 w-4 border-t-2 border-dashed border-violet-400"
                  aria-hidden="true"
                />
                <span>Trajet Descente</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`inline-block h-1 w-4 rounded-full ${
                  isAspiration ? 'bg-amber-400' : 'bg-orange-400'
                }`}
                aria-hidden="true"
              />
              <span>2 nouvelles arêtes</span>
            </span>
            {hoveredCandidate && (
              <span className="inline-flex items-center gap-1.5 text-fuchsia-300">
                <span
                  className="inline-block h-0.5 w-4 border-t-2 border-dashed border-fuchsia-400"
                  aria-hidden="true"
                />
                <span>Voisin #{hoveredCandidate.rank} prévisualisé</span>
              </span>
            )}
          </div>

          <div className="hidden sm:block rounded-md bg-[#0B1120]/85 px-2.5 py-1 border border-slate-800/80 text-slate-300">
            Glisser sommet : déplacer · Clic : ajouter · Clic droit : supprimer
          </div>
        </div>
      </div>
    </section>
  );
}
