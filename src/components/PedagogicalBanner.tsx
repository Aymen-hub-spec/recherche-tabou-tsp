import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Info,
  PauseCircle,
  Repeat,
  Sparkles,
} from 'lucide-react';
import type { StepStatus } from '../algo/tabuSearch';

interface PedagogicalBannerProps {
  status: StepStatus;
  explanation: string;
  cycleDetectedAtIteration?: number | null;
  projectorMode?: boolean;
}

export function PedagogicalBanner({
  status,
  explanation,
  cycleDetectedAtIteration = null,
  projectorMode = false,
}: PedagogicalBannerProps) {
  const styles: Record<
    StepStatus,
    { border: string; bg: string; iconColor: string; Icon: typeof Info }
  > = {
    initial: {
      border: 'border-slate-800',
      bg: 'bg-[#0F172A]',
      iconColor: 'text-cyan-400',
      Icon: Info,
    },
    improvement: {
      border: 'border-emerald-500/35',
      bg: 'bg-emerald-950/30',
      iconColor: 'text-emerald-400',
      Icon: ArrowDownRight,
    },
    degradation: {
      border: 'border-amber-500/40',
      bg: 'bg-amber-950/30',
      iconColor: 'text-amber-300',
      Icon: ArrowUpRight,
    },
    aspiration: {
      border: 'border-amber-400/70',
      bg: 'bg-amber-950/45',
      iconColor: 'text-amber-300',
      Icon: Sparkles,
    },
    local_optimum: {
      border: 'border-rose-500/50',
      bg: 'bg-rose-950/35',
      iconColor: 'text-rose-400',
      Icon: AlertTriangle,
    },
    auto_stopped: {
      border: 'border-amber-500/50',
      bg: 'bg-amber-950/35',
      iconColor: 'text-amber-300',
      Icon: PauseCircle,
    },
  };

  const current =
    cycleDetectedAtIteration !== null
      ? {
          border: 'border-orange-400/70',
          bg: 'bg-orange-950/35',
          iconColor: 'text-orange-300',
          Icon: Repeat,
        }
      : styles[status];
  const Icon = current.Icon;

  return (
    <footer
      aria-label="Bandeau pédagogique en direct"
      data-testid="pedagogical-banner"
      className={`shrink-0 border-t px-4 py-2.5 transition-colors duration-150 ${current.border} ${current.bg}`}
    >
      <div className="flex items-center gap-3">
        <Icon className={`h-5 w-5 shrink-0 ${current.iconColor}`} aria-hidden="true" />
        <p
          className={`${
            projectorMode
              ? 'text-base lg:text-[17px] font-semibold'
              : 'text-sm lg:text-[15px] font-medium'
          } text-slate-100 leading-snug`}
        >
          {explanation}
        </p>
      </div>
    </footer>
  );
}
