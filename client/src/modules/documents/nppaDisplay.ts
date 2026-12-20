export type NppaDisplayStatus =
  | 'within_cap'
  | 'ambiguous_variant'
  | 'exceeds_excl_gst_check_invoice'
  | 'no_match'
  | string;

export function getNppaAdviceTextClass(status: NppaDisplayStatus): string {
  if (status === 'exceeds_excl_gst_check_invoice') {
    return 'text-red-800 font-medium';
  }
  if (status === 'ambiguous_variant') {
    return 'text-amber-900 font-medium';
  }
  if (status === 'within_cap') {
    return 'text-emerald-800 font-medium';
  }
  return 'text-slate-600';
}
