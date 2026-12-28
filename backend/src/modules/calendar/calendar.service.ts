import type { CalendarEventDTO, CalendarEventKind } from '@goliath/shared';
import { prisma } from '../../config/prisma';
import { dateOnly, serializeLog, serializeVaccine } from '../../utils/serialize';

const toDate = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const EVENT_ORDER: Record<CalendarEventKind, number> = {
  ARRIVAL: 0,
  HATCH: 1,
  VACCINE: 2,
  LOG: 3
};

export async function getCalendar(farmId: string, from: string, to: string) {
  const fromDate = toDate(from);
  const toDateValue = toDate(to);
  const inRange = { gte: fromDate, lte: toDateValue };

  const [batches, vaccines, logs] = await Promise.all([
    prisma.batch.findMany({
      where: { farmId, OR: [{ arrivalDate: inRange }, { hatchDate: inRange }] },
      select: {
        id: true,
        code: true,
        initialCount: true,
        arrivalDate: true,
        hatchDate: true,
        isExisting: true
      }
    }),
    prisma.vaccinationSchedule.findMany({
      where: { batch: { farmId }, scheduledDate: inRange },
      include: { batch: { select: { code: true } } }
    }),
    prisma.dailyLog.findMany({
      where: { batch: { farmId }, logDate: inRange },
      include: { batch: { select: { code: true } } }
    })
  ]);

  const events: CalendarEventDTO[] = [];

  for (const batch of batches) {
    const arrival = dateOnly(batch.arrivalDate);
    if (arrival >= from && arrival <= to) {
      events.push({
        id: `arrival:${batch.id}`,
        kind: 'ARRIVAL',
        date: arrival,
        batchId: batch.id,
        batchCode: batch.code,
        initialCount: batch.initialCount,
        isExisting: batch.isExisting
      });
    }

    const hatch = dateOnly(batch.hatchDate);
    // Un groupe d'animaux déjà présents n'est pas né à la ferme : pas d'éclosion à afficher.
    if (!batch.isExisting && hatch >= from && hatch <= to) {
      events.push({
        id: `hatch:${batch.id}`,
        kind: 'HATCH',
        date: hatch,
        batchId: batch.id,
        batchCode: batch.code,
        initialCount: batch.initialCount
      });
    }
  }

  for (const vaccine of vaccines) {
    events.push({
      id: `vaccine:${vaccine.id}`,
      kind: 'VACCINE',
      date: dateOnly(vaccine.scheduledDate),
      batchId: vaccine.batchId,
      batchCode: vaccine.batch.code,
      vaccine: serializeVaccine(vaccine)
    });
  }

  for (const log of logs) {
    events.push({
      id: `log:${log.id}`,
      kind: 'LOG',
      date: dateOnly(log.logDate),
      batchId: log.batchId,
      batchCode: log.batch.code,
      log: serializeLog(log)
    });
  }

  events.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      EVENT_ORDER[a.kind] - EVENT_ORDER[b.kind] ||
      a.batchCode.localeCompare(b.batchCode)
  );

  return { farmId, from, to, events };
}
