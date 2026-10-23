export function todayISO(): string {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function dateOnlyToUTC(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

export function ageInDays(arrivalDate: string, reference = new Date()): number {
  const diff = reference.getTime() - dateOnlyToUTC(arrivalDate).getTime();
  return Math.max(0, Math.floor(diff / (24 * 60 * 60 * 1000)));
}

export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }).format(dateOnlyToUTC(iso));
}

export function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    day: '2-digit',
    month: 'short'
  }).format(dateOnlyToUTC(iso));
}

export function formatNumber(value: number, digits = 1): string {
  return new Intl.NumberFormat('fr-FR', {
    maximumFractionDigits: digits,
    minimumFractionDigits: 0
  }).format(value);
}
