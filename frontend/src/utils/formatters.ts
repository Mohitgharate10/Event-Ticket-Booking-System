const CATEGORY_STYLES: Record<string, string> = {
  concert: 'bg-purple-100 text-purple-800',
  conference: 'bg-sky-100 text-sky-800',
  sports: 'bg-emerald-100 text-emerald-800',
  theatre: 'bg-amber-100 text-amber-800',
};

export function formatEventDateTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString()}`;
}

export function getCategoryBadgeClass(category: string): string {
  return CATEGORY_STYLES[category.toLowerCase()] || 'bg-slate-100 text-slate-800';
}
