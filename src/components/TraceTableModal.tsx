import { Download, X } from 'lucide-react';
import {
  buildTraceCsv,
  formatDistance,
  formatTourSequence,
  getStatusLabel,
  type SearchState,
} from '../algo/tabuSearch';

interface TraceTableModalProps {
  isOpen: boolean;
  snapshots: SearchState[];
  activeIteration: number;
  onSelectIteration: (iteration: number) => void;
  onClose: () => void;
}

export function TraceTableModal({
  isOpen,
  snapshots,
  activeIteration,
  onSelectIteration,
  onClose,
}: TraceTableModalProps) {
  if (!isOpen) return null;

  const handleExportCsv = () => {
    const csv = buildTraceCsv(snapshots);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'recherche-tabou-trace.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="trace-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="flex flex-col w-full max-w-6xl max-h-[85vh] rounded-xl border border-slate-700 bg-[#0F172A] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 bg-[#131C2E] px-5 py-3 shrink-0">
          <div>
            <h2 id="trace-modal-title" className="text-base font-bold text-slate-100">
              Tableau de trace académique
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {snapshots.length} état{snapshots.length > 1 ? 's' : ''} enregistré
              {snapshots.length > 1 ? 's' : ''} · Cliquez sur une ligne pour restaurer l’itération
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-bold text-emerald-200 border border-emerald-500/40 hover:bg-emerald-500/30 transition-colors whitespace-nowrap focus-visible:outline-2 focus-visible:outline-emerald-400"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Exporter CSV</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Fermer le tableau de trace"
              className="inline-flex items-center justify-center rounded-lg bg-slate-800 p-1.5 text-slate-300 border border-slate-700 hover:bg-slate-700 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#131C2E] border-b border-slate-800 text-slate-300">
              <tr>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Itération</th>
                <th className="px-3 py-2.5 font-semibold">Parcours</th>
                <th className="px-3 py-2.5 font-semibold text-right whitespace-nowrap">
                  Distance
                </th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">
                  Mouvement 2-opt
                </th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">Décision</th>
                <th className="px-3 py-2.5 font-semibold">Contenu Liste Tabou</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {snapshots.map((snap) => {
                const isCurrent = snap.iteration === activeIteration;
                const tabuSummary =
                  snap.tabuList.length === 0
                    ? 'Vide'
                    : snap.tabuList
                        .map(
                          (entry) =>
                            `${entry.edge1Label} & ${entry.edge2Label} (${entry.remainingTenure})`
                        )
                        .join(' · ');

                return (
                  <tr
                    key={snap.iteration}
                    onClick={() => {
                      onSelectIteration(snap.iteration);
                      onClose();
                    }}
                    className={`cursor-pointer transition-colors hover:bg-slate-800/60 ${
                      isCurrent ? 'bg-cyan-950/35' : ''
                    }`}
                  >
                    <td className="px-3 py-2 font-mono font-bold text-slate-200 whitespace-nowrap align-top">
                      {snap.iteration}
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-300 min-w-[200px] leading-snug align-top">
                      {formatTourSequence(snap.nodes, snap.currentTour)}
                    </td>
                    <td className="px-3 py-2 font-mono font-bold text-cyan-300 text-right whitespace-nowrap align-top">
                      {formatDistance(snap.currentDistance)}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-200 whitespace-nowrap align-top">
                      {snap.lastMoveDescription}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap align-top">
                      <span
                        className={`font-semibold ${
                          snap.status === 'aspiration'
                            ? 'text-amber-300'
                            : snap.status === 'improvement'
                              ? 'text-emerald-300'
                              : snap.status === 'degradation'
                                ? 'text-orange-300'
                                : snap.status === 'local_optimum'
                                  ? 'text-rose-300'
                                  : 'text-slate-400'
                        }`}
                      >
                        {getStatusLabel(snap.status)}
                      </span>
                    </td>
                    <td className="px-3 py-2 font-mono text-[11px] text-slate-400 min-w-[220px] leading-snug align-top">
                      {tabuSummary}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
