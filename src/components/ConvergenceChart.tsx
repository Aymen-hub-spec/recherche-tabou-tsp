import { useEffect, useRef } from 'react';
import { formatDistance, type HistoryPoint } from '../algo/tabuSearch';

interface ConvergenceChartProps {
  history: HistoryPoint[];
  activeIteration: number;
  isBlocked: boolean;
  projectorMode?: boolean;
  onSelectIteration: (iteration: number) => void;
}

interface ChartPlotBounds {
  padLeft: number;
  plotW: number;
  maxIter: number;
}

export function ConvergenceChart({
  history,
  activeIteration,
  isBlocked,
  projectorMode = false,
  onSelectIteration,
}: ConvergenceChartProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boundsRef = useRef<ChartPlotBounds>({ padLeft: 58, plotW: 100, maxIter: 10 });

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

      const padLeft = projectorMode ? 66 : 58;
      const padRight = 18;
      const padTop = 14;
      const padBottom = projectorMode ? 26 : 24;
      const plotW = Math.max(20, width - padLeft - padRight);
      const plotH = Math.max(20, height - padTop - padBottom);

      if (history.length === 0) {
        boundsRef.current = { padLeft, plotW, maxIter: 10 };
        ctx.restore();
        return;
      }

      let minVal = Infinity;
      let maxVal = -Infinity;
      for (const pt of history) {
        minVal = Math.min(minVal, pt.currentDistance, pt.bestDistance);
        maxVal = Math.max(maxVal, pt.currentDistance, pt.bestDistance);
      }

      const range = Math.max(20, maxVal - minVal);
      const yMin = Math.max(0, minVal - range * 0.12);
      const yMax = maxVal + range * 0.12;
      const ySpan = Math.max(1, yMax - yMin);

      const maxIter = Math.max(10, history[history.length - 1].iteration);
      boundsRef.current = { padLeft, plotW, maxIter };

      const toX = (iter: number) => padLeft + (iter / maxIter) * plotW;
      const toY = (val: number) => padTop + (1 - (val - yMin) / ySpan) * plotH;

      // Grille horizontale
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.fillStyle = '#94A3B8';
      ctx.font = projectorMode
        ? '700 12px "JetBrains Mono", monospace'
        : '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      const yTicks = 3;
      for (let t = 0; t <= yTicks; t++) {
        const val = yMin + (ySpan * t) / yTicks;
        const py = toY(val);
        ctx.beginPath();
        ctx.moveTo(padLeft, py);
        ctx.lineTo(width - padRight, py);
        ctx.stroke();
        ctx.fillText(formatDistance(val), padLeft - 8, py);
      }

      // Graduations axe X
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      const xStep = maxIter <= 15 ? 2 : maxIter <= 40 ? 5 : 10;
      for (let iter = 0; iter <= maxIter; iter += xStep) {
        const px = toX(iter);
        ctx.beginPath();
        ctx.moveTo(px, padTop + plotH);
        ctx.lineTo(px, padTop + plotH + 4);
        ctx.stroke();
        ctx.fillText(String(iter), px, padTop + plotH + 6);
      }

      // Axes principaux
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.beginPath();
      ctx.moveTo(padLeft, padTop);
      ctx.lineTo(padLeft, padTop + plotH);
      ctx.lineTo(width - padRight, padTop + plotH);
      ctx.stroke();

      // Marqueurs dorés aspiration
      for (const pt of history) {
        if (pt.aspirationTriggered) {
          const px = toX(pt.iteration);
          ctx.save();
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.38)';
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(px, padTop);
          ctx.lineTo(px, padTop + plotH);
          ctx.stroke();
          ctx.restore();
        }
      }

      // Courbe verte : record global
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < history.length; i++) {
        const pt = history[i];
        const px = toX(pt.iteration);
        const py = toY(pt.bestDistance);
        if (i === 0) {
          ctx.moveTo(px, py);
        } else {
          const prevY = toY(history[i - 1].bestDistance);
          ctx.lineTo(px, prevY);
          ctx.lineTo(px, py);
        }
      }
      ctx.strokeStyle = '#34D399';
      ctx.lineWidth = projectorMode ? 3.0 : 2.4;
      ctx.stroke();
      ctx.restore();

      // Courbe cyan : distance actuelle
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < history.length; i++) {
        const pt = history[i];
        const px = toX(pt.iteration);
        const py = toY(pt.currentDistance);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = projectorMode ? 2.8 : 2.2;
      ctx.stroke();
      ctx.restore();

      // Curseur vertical interactif de l'itération active
      const activePoint = history.find((pt) => pt.iteration === activeIteration);
      if (activePoint) {
        const cx = toX(activePoint.iteration);
        const cy = toY(activePoint.currentDistance);

        ctx.save();
        ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(cx, padTop);
        ctx.lineTo(cx, padTop + plotH);
        ctx.stroke();
        ctx.restore();

        // Anneau autour du point actif
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#F8FAFC';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }

      // Points clés
      for (let i = 0; i < history.length; i++) {
        const pt = history[i];
        const px = toX(pt.iteration);
        const py = toY(pt.currentDistance);

        if (pt.aspirationTriggered) {
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate(Math.PI / 4);
          ctx.fillStyle = '#FBBF24';
          ctx.strokeStyle = '#0B1120';
          ctx.lineWidth = 1.5;
          ctx.fillRect(-5, -5, 10, 10);
          ctx.strokeRect(-5, -5, 10, 10);
          ctx.restore();
        } else if (pt.status === 'degradation') {
          ctx.beginPath();
          ctx.arc(px, py, 3.5, 0, Math.PI * 2);
          ctx.fillStyle = '#FB923C';
          ctx.fill();
          ctx.strokeStyle = '#0B1120';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        } else if (i === history.length - 1) {
          ctx.beginPath();
          ctx.arc(px, py, 4, 0, Math.PI * 2);
          ctx.fillStyle = isBlocked ? '#FB7185' : '#22D3EE';
          ctx.fill();
          ctx.strokeStyle = '#0B1120';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }
      }

      ctx.restore();
    };

    draw();

    const observer = new ResizeObserver(() => {
      draw();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [history, activeIteration, isBlocked, projectorMode]);

  const handleChartClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    if (history.length <= 1) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = event.clientX - rect.left;
    const { padLeft, plotW, maxIter } = boundsRef.current;
    if (plotW <= 0) return;

    const rawIter = ((clickX - padLeft) / plotW) * maxIter;
    const maxRecordedIter = history[history.length - 1].iteration;
    const targetIter = Math.max(0, Math.min(maxRecordedIter, Math.round(rawIter)));
    onSelectIteration(targetIter);
  };

  return (
    <section
      aria-label="Courbe de convergence en direct"
      className="flex flex-col h-[142px] lg:h-[152px] shrink-0 rounded-xl border border-slate-800 bg-[#111827] overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/90 bg-[#131C2E] px-4 py-1.5 shrink-0">
        <div className="flex items-center gap-3">
          <h2 className="text-xs lg:text-sm font-bold text-slate-100">
            Courbe de Convergence en direct
          </h2>
          {history.length > 1 && (
            <span className="text-[11px] text-slate-400 hidden sm:inline">
              Cliquez sur la courbe pour revenir à une itération
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 bg-cyan-400" aria-hidden="true" />
            <span>Distance actuelle</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-0.5 w-4 bg-emerald-400" aria-hidden="true" />
            <span>Record global</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rotate-45 bg-amber-400"
              aria-hidden="true"
            />
            <span>Critère d’aspiration</span>
          </span>
        </div>
      </div>

      <div ref={containerRef} className="relative flex-1 min-h-0 w-full">
        <canvas
          ref={canvasRef}
          data-testid="convergence-canvas"
          onClick={handleChartClick}
          className={`block h-full w-full ${history.length > 1 ? 'cursor-pointer' : ''}`}
        />
      </div>
    </section>
  );
}
