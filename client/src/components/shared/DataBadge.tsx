export type DataBadgeVariant =
  | 'demo'
  | 'verified'
  | 'approved'
  | 'pending'
  | 'needs_refresh'
  | 'outdated'
  | 'rejected'
  | 'cghs'
  | 'unavailable'
  | 'hfr_placeholder';

const VARIANT_CONFIG: Record<DataBadgeVariant, { label: string; className: string }> = {
  demo: {
    label: 'DEMO SAMPLE',
    className: 'bg-purple-50 text-purple-800 border-purple-200',
  },
  verified: {
    label: 'VERIFIED',
    className: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  approved: {
    label: 'APPROVED',
    className: 'bg-teal-50 text-teal-800 border-teal-200',
  },
  pending: {
    label: 'PENDING',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  needs_refresh: {
    label: 'NEEDS REFRESH',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  outdated: {
    label: 'OUTDATED',
    className: 'bg-orange-50 text-orange-800 border-orange-200',
  },
  rejected: {
    label: 'REJECTED',
    className: 'bg-red-50 text-red-800 border-red-200',
  },
  cghs: {
    label: 'CGHS OCT 2025',
    className: 'bg-sky-50 text-sky-800 border-sky-200',
  },
  unavailable: {
    label: 'Price not available — request quotation',
    className: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  hfr_placeholder: {
    label: 'ABDM HFR Placeholder',
    className: 'bg-slate-100 text-slate-600 border-slate-200',
  },
};

export function DataBadge({
  variant,
  customLabel,
}: {
  variant: DataBadgeVariant;
  customLabel?: string;
}) {
  const cfg = VARIANT_CONFIG[variant];
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold tracking-wide ${cfg.className}`}
    >
      {customLabel ?? cfg.label}
    </span>
  );
}
