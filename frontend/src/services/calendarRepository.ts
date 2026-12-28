import type { CalendarDTO, CalendarEventDTO, CalendarLogEvent } from '@goliath/shared';
import { api } from '../config/api';
import { db } from '../db/localDB';

interface CachedCalendar {
  from: string;
  to: string;
  events: CalendarEventDTO[];
}

function cacheKey(farmId: string): string {
  return `goliath_calendar_${farmId}`;
}

function readCache(farmId: string): CachedCalendar | null {
  try {
    const raw = localStorage.getItem(cacheKey(farmId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedCalendar;
    if (!parsed || !Array.isArray(parsed.events)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(farmId: string, value: CachedCalendar): void {
  try {
    localStorage.setItem(cacheKey(farmId), JSON.stringify(value));
  } catch {
    // Stockage indisponible (mode privé) : le calendrier reste utilisable en ligne.
  }
}

/**
 * Saisies enregistrées hors ligne pas encore synchronisées : on les ajoute
 * au calendrier pour rester cohérent avec l'historique de la page Saisie.
 */
async function pendingLogEvents(
  farmId: string,
  from: string,
  to: string,
  serverEvents: CalendarEventDTO[]
): Promise<CalendarLogEvent[]> {
  try {
    const [logs, batches] = await Promise.all([
      db.dailyLogs.toArray(),
      db.batches.where('farmId').equals(farmId).toArray()
    ]);
    const codes = new Map(batches.map((batch) => [batch.id, batch.code]));
    const knownIds = new Set(serverEvents.map((event) => event.id));
    const knownSlots = new Set(
      serverEvents
        .filter((event): event is CalendarLogEvent => event.kind === 'LOG')
        .map((event) => `${event.batchId}:${event.date}`)
    );

    return logs
      .filter(
        (log) =>
          log.farmId === farmId &&
          !log.synced &&
          log.date >= from &&
          log.date <= to &&
          !knownIds.has(`log:${log.id}`) &&
          !knownSlots.has(`${log.batchId}:${log.date}`)
      )
      .map((log) => ({
        id: `log:${log.id}`,
        kind: 'LOG' as const,
        date: log.date,
        batchId: log.batchId,
        batchCode: codes.get(log.batchId) ?? 'Lot',
        log: {
          id: log.id,
          batchId: log.batchId,
          date: log.date,
          mortality: log.mortality,
          culling: log.culling,
          cause: log.cause ?? null,
          feedId: log.feedId ?? null,
          feedKg: log.feedKg,
          waterLiters: log.waterLiters,
          avgWeightG: log.avgWeightG ?? null,
          temperatureC: log.temperatureC ?? null,
          vaccineDone: log.vaccineDone
        }
      }));
  } catch {
    return [];
  }
}

export async function getCalendar(
  farmId: string,
  from: string,
  to: string
): Promise<CalendarDTO> {
  try {
    const { data } = await api.get<CalendarDTO>(`/farms/${farmId}/calendar`, {
      params: { from, to }
    });
    writeCache(farmId, { from, to, events: data.events });
    const pending = await pendingLogEvents(farmId, from, to, data.events);
    return { ...data, events: [...data.events, ...pending] };
  } catch (error) {
    const cached = readCache(farmId);
    if (cached) {
      const events = cached.events.filter((event) => event.date >= from && event.date <= to);
      const pending = await pendingLogEvents(farmId, from, to, events);
      return { farmId, from, to, events: [...events, ...pending] };
    }
    throw error;
  }
}
