import { useEffect, useRef } from 'react';
import { BarChart3, X } from 'lucide-react';
import { formatDistance, type TenureBenchmarkResult } from '../algo/tabuSearch';

interface TenureLabModalProps {
  isOpen: boolean;
  results: TenureBenchmarkResult[];
  nodeCount: number;
  neighborhoodLabel: string;
  onClose: () => void;
}

export function TenureLabModal({
  isOpen,
  results,
  nodeCount,
  neighborhoodLabel,
  onClose,
}: TenureLabModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen || results.length === 0) return;
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const draw = () => {
      const rect = container.getBoundingClientRect();
      const width = Math.max(300, Math.floor(rect.width));
      const height = 210;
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

      const padLeft = 64;
      const padRight = 24;
      const padTop = 32;
      const padBottom = 42;
      const plotW = Math.max(80, width - padLeft - padRight);
      const plotH = Math.max(60, height - padTop - padBottom);

      const distances = results.map((r) => r.bestDistance);
      const minD = Math.min(...distances);
      const maxD = Math.max(...distances);
      const span = Math.max(20, maxD - minD);
      const yMin = Math.max(0, minD - span * 0.45);
      const yMax = maxD + span * 0.25;
      const yRange = Math.max(1, yMax - yMin);

      // Grille horizontale
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1;
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';

      for (let t = 0; t <= 3; t++) {
        const val = yMin + (yRange * t) / 3;
        const py = padTop + (1 - (val - yMin) / yRange) * plotH;
        ctx.beginPath();
        ctx.moveTo(padLeft, py);
        ctx.lineTo(width - padRight, py);
        ctx.stroke();
        ctx.fillText(formatDistance(val), padLeft - 8, py);
      }

      // Axes
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.beginPath();
      ctx.moveTo(padLeft, padTop);
      ctx.lineTo(padLeft, padTop + plotH);
      ctx.lineTo(width - padRight, padTop + plotH);
      ctx.stroke();

      const slotW = plotW / results.length;
      const barW = Math.min(72, slotW * 0.54);
      const colors = ['#A78BFA', '#FB923C', '#34D399', '#38BDF8'];

      results.forEach((res, idx) => {
        const cx = padLeft + slotW * (idx + 0.5);
        const ratio = (res.bestDistance - yMin) / yRange;
        const barH = Math.max(8, ratio * plotH);
        const bx = cx - barW / 2;
        const by = padTop + plotH - barH;
        const isBest = Math.abs(res.bestDistance - minD) < 1e-6;

        ctx.save();
        ctx.fillStyle = isBest ? '#34D399' : colors[idx % colors.length];
        ctx.beginPath();
        ctx.roundRect(bx, by, barW, barH, [6, 6, 0, 0]);
        ctx.fill();

        if (isBest) {
          ctx.strokeStyle = '#A7F3D0';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        // Valeur au-dessus de la barre
        ctx.fillStyle = '#F8FAFC';
        ctx.font = '700 11.5px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(formatDistance(res.bestDistance), cx, by - 5);

        // Sous-label (Cycles / Aspirations)
        ctx.fillStyle = '#E2E8F0';
        ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillText(res.shortLabel, cx, padTop + plotH + 8);

        ctx.fillStyle = '#94A3B8';
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillText(
          `${res.cyclesDetected} cyc. · ${res.aspirationsTriggered} asp.`,
          cx,
          padTop + plotH + 24
        );
        ctx.restore();
      });

      ctx.restore();
    };

    draw();
    const obs = new ResizeObserver(draw);
    obs.observe(container);
    return () => obs.disconnect();
  }, [isOpen, results]);

  if (!isOpen) return null;

  const minBest =
    results.length > 0 ? Math.min(...results.map((r) => r.bestDistance)) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="tenure-lab-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="flex flex-col w-full max-w-4xl max-h-[88vh] rounded-xl border border-slate-700 bg-[#0F172A] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 bg-[#131C2E] px-5 py-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <BarChart3 className="h-5 w-5 text-cyan-400 shrink-0" aria-hidden="true" />
            <div>
              <h2 id="tenure-lab-title" className="text-base font-bold text-slate-100">
                Laboratoire de sensibilité de la Tenure (100 itérations)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Comparatif automatique sur le graphe actuel ({nodeCount} sommets · voisinage{' '}
                {neighborhoodLabel})
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le comparateur de tenure"
            className="inline-flex items-center justify-center rounded-lg bg-slate-800 p-1.5 text-slate-300 border border-slate-700 hover:bg-slate-700 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {nodeCount < 4 ? (
            <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-6 text-center text-sm text-slate-300">
              Ajoutez au moins 4 sommets sur le graphe pour exécuter le comparateur de sensibilité.
            </div>
          ) : (
            <>
              <div className="rounded-lg border border-slate-800 bg-[#0B1120] overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-[#131C2E] border-b border-slate-800 text-slate-300">
                    <tr>
                      <th className="px-3.5 py-2.5 font-semibold">Configuration</th>
                      <th className="px-3.5 py-2.5 font-semibold text-right">
                        Meilleure distance
                      </th>
                      <th className="px-3.5 py-2.5 font-semibold text-right">
                        Cycles détectés
                      </th>
                      <th className="px-3.5 py-2.5 font-semibold text-right">
                        Aspirations
                      </th>
                      <th className="px-3.5 py-2.5 font-semibold text-right">Exécution</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {results.map((row) => {
                      const isWinner = Math.abs(row.bestDistance - minBest) < 1e-6;
                      return (
                        <tr
                          key={row.tenure}
                          className={isWinner ? 'bg-emerald-950/25' : ''}
                        >
                          <td className="px-3.5 py-2.5 font-semibold text-slate-100">
                            {row.label}
                            {isWinner && (
                              <span className="ml-2 rounded border border-emerald-500/50 bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                                MEILLEUR
                              </span>
                            )}
                          </td>
                          <td
                            className={`px-3.5 py-2.5 font-mono font-bold text-right ${
                              isWinner ? 'text-emerald-300' : 'text-cyan-300'
                            }`}
                          >
                            {formatDistance(row.bestDistance)}
                          </td>
                          <td
                            className={`px-3.5 py-2.5 font-mono font-bold text-right ${
                              row.cyclesDetected > 0 ? 'text-orange-300' : 'text-slate-300'
                            }`}
                          >
                            {row.cyclesDetected}
                          </td>
                          <td className="px-3.5 py-2.5 font-mono font-bold text-amber-300 text-right">
                            {row.aspirationsTriggered}
                          </td>
                          <td className="px-3.5 py-2.5 text-right text-slate-400 font-mono">
                            {row.blockedAtIteration !== null
                              ? `Bloquée à it. ${row.blockedAtIteration}`
                              : `${row.iterationsExecuted} it.`}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#0B1221] overflow-hidden">
                <div className="border-b border-slate-800/90 bg-[#131C2E] px-3.5 py-1.5 text-xs font-bold text-slate-200">
                  Graphique comparatif — Meilleure distance atteinte (plus bas = meilleur)
                </div>
                <div ref={containerRef} className="w-full h-[210px]">
                  <canvas
                    ref={canvasRef}
                    data-testid="tenure-lab-canvas"
                    className="block w-full h-full"
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
