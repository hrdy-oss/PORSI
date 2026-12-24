import {
  CircleAlert,
  CircleCheck,
  Info,
  OctagonAlert,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react';
import type { BudgetStatus } from '@/engines/budget/budget';
import type { FinancialMode } from '@/types/domain';

export type StatusTone = 'neutral' | 'primary' | 'wants' | 'danger';

export interface BudgetStatusMeta {
  label: string;
  tone: StatusTone;
  icon: LucideIcon;
}

export const BUDGET_STATUS_META: Record<BudgetStatus, BudgetStatusMeta> = {
  no_budget: { label: 'Belum ada anggaran', tone: 'neutral', icon: Info },
  healthy: { label: 'Terkendali', tone: 'primary', icon: CircleCheck },
  attention: { label: 'Perlu perhatian', tone: 'wants', icon: Info },
  near_limit: { label: 'Hampir habis', tone: 'wants', icon: TriangleAlert },
  exhausted: { label: 'Anggaran habis', tone: 'danger', icon: OctagonAlert },
  overspent: { label: 'Melebihi anggaran', tone: 'danger', icon: CircleAlert },
};

export const MODE_LABEL: Record<FinancialMode, string> = {
  student: 'Mode Pelajar',
  income: 'Mode Berpenghasilan',
};

export const MODE_SHORT_LABEL: Record<FinancialMode, string> = {
  student: 'Pelajar',
  income: 'Berpenghasilan',
};
