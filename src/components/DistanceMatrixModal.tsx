import { Grid3X3, X } from 'lucide-react';
import { euclideanDistance, formatDistance, type GraphNode } from '../algo/tabuSearch';

interface DistanceMatrixModalProps {
  isOpen: boolean;
  nodes: GraphNode[];
  onClose: () => void;
}

export function DistanceMatrixModal({
  isOpen,
  nodes,
  onClose,
}: DistanceMatrixModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="distance-matrix-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        className="flex flex-col w-full max-w-5xl max-h-[85vh] rounded-xl border border-slate-700 bg-[#0F172A] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 bg-[#131C2E] px-5 py-3 shrink-0">
          <div className="flex items-center gap-2.5">
            <Grid3X3 className="h-5 w-5 text-cyan-400 shrink-0" aria-hidden="true" />
            <div>
              <h2 id="distance-matrix-title" className="text-base font-bold text-slate-100">
                Matrice symétrique des distances euclidiennes D(i, j)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {nodes.length} sommets ({nodes[0]?.label ?? 'S1'} à{' '}
                {nodes[nodes.length - 1]?.label ?? `S${nodes.length}`}) · Calcul euclidien exact
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la matrice des distances"
            className="inline-flex items-center justify-center rounded-lg bg-slate-800 p-1.5 text-slate-300 border border-slate-700 hover:bg-slate-700 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-cyan-400"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-auto p-3">
          {nodes.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-400">
              Aucun sommet sur le graphe.
            </div>
          ) : (
            <table className="border-collapse text-[11px] font-mono w-full">
              <thead>
                <tr>
                  <th className="sticky top-0 left-0 z-20 bg-[#131C2E] border border-slate-800 px-2 py-1.5 text-slate-400 text-left">
                    D(i, j)
                  </th>
                  {nodes.map((col) => (
                    <th
                      key={col.id}
                      className="sticky top-0 z-10 bg-[#131C2E] border border-slate-800 px-2 py-1.5 text-cyan-300 font-bold text-center whitespace-nowrap"
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {nodes.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-800/35">
                    <th className="sticky left-0 z-10 bg-[#131C2E] border border-slate-800 px-2 py-1.5 text-cyan-300 font-bold text-left whitespace-nowrap">
                      {row.label}
                    </th>
                    {nodes.map((col) => {
                      const isDiag = row.id === col.id;
                      const d = isDiag ? 0 : euclideanDistance(row, col);
                      return (
                        <td
                          key={col.id}
                          className={`border border-slate-800/80 px-2 py-1.5 text-right whitespace-nowrap ${
                            isDiag
                              ? 'bg-slate-900/90 text-slate-500'
                              : 'text-slate-200'
                          }`}
                        >
                          {formatDistance(d)}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
