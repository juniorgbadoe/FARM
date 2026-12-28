import { BATCH_STATUS_LABELS, translate, type BatchStatus } from '@goliath/shared';

export type BadgeTone = 'success' | 'warning' | 'danger' | 'info' | 'neutral';

/**
 * Libellé et tonalité d'un lot ou groupe d'animaux.
 * Un groupe d'animaux existants est « Présent » tant qu'il reste des sujets,
 * et « Terminé » / « Vendu » lorsqu'il est vide.
 */
export function batchStatusMeta(
  status: BatchStatus,
  opts: { isExisting?: boolean; currentCount?: number } = {}
): { label: string; tone: BadgeTone } {
  if (opts.currentCount === 0 && (status === 'SOLD' || status === 'COMPLETED')) {
    return {
      label: translate(BATCH_STATUS_LABELS, status),
      tone: status === 'SOLD' ? 'warning' : 'neutral'
    };
  }
  if (opts.isExisting && (status === 'BROODING' || status === 'GROWING')) {
    return { label: 'Présent', tone: 'success' };
  }
  switch (status) {
    case 'BROODING':
      return { label: translate(BATCH_STATUS_LABELS, status), tone: 'success' };
    case 'GROWING':
      return { label: translate(BATCH_STATUS_LABELS, status), tone: 'info' };
    case 'SOLD':
      return { label: translate(BATCH_STATUS_LABELS, status), tone: 'warning' };
    case 'COMPLETED':
    default:
      return { label: translate(BATCH_STATUS_LABELS, status), tone: 'neutral' };
  }
}
