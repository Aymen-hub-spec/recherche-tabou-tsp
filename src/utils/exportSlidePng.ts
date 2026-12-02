import { formatDistance, type AlgorithmMode, type NeighborhoodType } from '../algo/tabuSearch';

export interface SlidePngOptions {
  iteration: number;
  currentDistance: number;
  bestDistance: number;
  descentDistance: number;
  tenure: number;
  mode: AlgorithmMode;
  neighborhoodType: NeighborhoodType;
  nodeCount: number;
  explanation: string;
}

export function exportPresentationSlidePng(options: SlidePngOptions): boolean {
  const graphCanvas = document.querySelector<HTMLCanvasElement>('[data-testid="graph-canvas"]');
  const chartCanvas = document.querySelector<HTMLCanvasElement>(
    '[data-testid="convergence-canvas"]'
  );
  if (!graphCanvas) return false;

  const W = 1600;
  const H = 960;
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  const ctx = out.getContext('2d');
  if (!ctx) return false;

  // Fond sombre amphithéâtre
  ctx.fillStyle = '#0B1120';
  ctx.fillRect(0, 0, W, H);

  // En-tête diapositive
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, W, 82);
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 82);
  ctx.lineTo(W, 82);
  ctx.stroke();

  ctx.fillStyle = '#F8FAFC';
  ctx.font = '700 28px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('Recherche Tabou · Problème du Voyageur de Commerce (TSP)', 36, 41);

  const subtitle = `${options.mode === 'tabu' ? 'Mode Tabou' : 'Descente Classique'} · ${options.nodeCount} sommets · Voisinage ${
    options.neighborhoodType === '2opt' ? '2-opt' : 'Swap'
  }`;
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(subtitle, W - 36, 41);

  // Barre de statistiques clés (5 cartes)
  const gainPct =
    options.iteration > 0 && options.descentDistance > 0
      ? ((options.bestDistance - options.descentDistance) / options.descentDistance) * 100
      : null;
  const gainStr =
    gainPct === null
      ? 'En attente'
      : gainPct < -0.05
        ? `${gainPct.toFixed(1)}%`
        : `+${gainPct.toFixed(1)}%`;

  const kpis = [
    { label: 'Itération', value: String(options.iteration), color: '#F8FAFC' },
    { label: 'Distance actuelle', value: formatDistance(options.currentDistance), color: '#22D3EE' },
    { label: 'Record global', value: formatDistance(options.bestDistance), color: '#34D399' },
    {
      label: 'Tenure Tabou',
      value: options.mode === 'descent' ? '0 (Descente)' : String(options.tenure),
      color: '#FBBF24',
    },
    {
      label: 'Descente / Gain',
      value: `${formatDistance(options.descentDistance)} (${gainStr})`,
      color: gainPct !== null && gainPct < -0.05 ? '#34D399' : '#A78BFA',
    },
  ];

  const cardY = 104;
  const cardH = 84;
  const gap = 18;
  const cardW = (W - 72 - gap * (kpis.length - 1)) / kpis.length;

  kpis.forEach((kpi, idx) => {
    const x = 36 + idx * (cardW + gap);
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.roundRect(x, cardY, cardW, cardH, 10);
    ctx.fill();
    ctx.strokeStyle = '#1E293B';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#94A3B8';
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(kpi.label, x + 16, cardY + 14);

    ctx.fillStyle = kpi.color;
    ctx.font = '700 24px "JetBrains Mono", monospace';
    ctx.fillText(kpi.value, x + 16, cardY + 42);
  });

  // Cadre Graphe 2D
  const graphBoxX = 36;
  const graphBoxY = 208;
  const graphBoxW = W - 72;
  const graphBoxH = 445;

  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.roundRect(graphBoxX, graphBoxY, graphBoxW, graphBoxH, 12);
  ctx.fill();
  ctx.strokeStyle = '#1E293B';
  ctx.stroke();

  const gScale = Math.min(
    (graphBoxW - 24) / Math.max(1, graphCanvas.width),
    (graphBoxH - 24) / Math.max(1, graphCanvas.height)
  );
  const gDrawW = graphCanvas.width * gScale;
  const gDrawH = graphCanvas.height * gScale;
  ctx.drawImage(
    graphCanvas,
    graphBoxX + (graphBoxW - gDrawW) / 2,
    graphBoxY + (graphBoxH - gDrawH) / 2,
    gDrawW,
    gDrawH
  );

  // Cadre Courbe de Convergence
  const chartBoxX = 36;
  const chartBoxY = 670;
  const chartBoxW = W - 72;
  const chartBoxH = 210;

  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.roundRect(chartBoxX, chartBoxY, chartBoxW, chartBoxH, 12);
  ctx.fill();
  ctx.strokeStyle = '#1E293B';
  ctx.stroke();

  if (chartCanvas && chartCanvas.width > 0 && chartCanvas.height > 0) {
    const cScale = Math.min(
      (chartBoxW - 24) / chartCanvas.width,
      (chartBoxH - 24) / chartCanvas.height
    );
    const cDrawW = chartCanvas.width * cScale;
    const cDrawH = chartCanvas.height * cScale;
    ctx.drawImage(
      chartCanvas,
      chartBoxX + (chartBoxW - cDrawW) / 2,
      chartBoxY + (chartBoxH - cDrawH) / 2,
      cDrawW,
      cDrawH
    );
  }

  // Pied de page explicatif
  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 15px "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const maxChars = 145;
  const note =
    options.explanation.length > maxChars
      ? `${options.explanation.slice(0, maxChars - 1)}…`
      : options.explanation;
  ctx.fillText(note, 36, H - 36);

  const dataUrl = out.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `recherche-tabou-diapo-it${options.iteration}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  return true;
}
