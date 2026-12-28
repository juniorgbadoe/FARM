import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Egg,
  Syringe,
  Truck,
  type LucideIcon
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  TREATMENT_TYPE_LABELS,
  VACCINE_STATUS_LABELS,
  translate,
  type CalendarEventDTO,
  type CalendarEventKind
} from '@goliath/shared';
import { Badge } from '../components/ui/Badge';
import { PageHeader } from '../components/ui/PageHeader';
import { errorMessage } from '../config/api';
import { useSelectedFarm } from '../hooks/useSelectedFarm';
import { getCalendar } from '../services/calendarRepository';
import { cn } from '../utils/cn';
import { formatNumber, todayISO } from '../utils/dateUtils';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAYS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];

type Filter = 'ALL' | 'VACCINE' | 'LOG' | 'LOT';
type EventTone = 'vaccine' | 'log' | 'lot';

const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'ALL', label: 'Tout' },
  { value: 'VACCINE', label: 'Soins' },
  { value: 'LOG', label: 'Saisies' },
  { value: 'LOT', label: 'Lots' }
];

const SHORT_PREFIX: Record<string, string> = {
  VACCINE: 'Vaccin',
  VITAMIN: 'Vitamine',
  TREATMENT: 'Traitement',
  CARE: 'Entretien'
};

const FILTER_DOT: Record<Exclude<Filter, 'ALL'>, string> = {
  VACCINE: 'dot-vaccine',
  LOG: 'dot-log',
  LOT: 'dot-lot'
};

const EVENT_ORDER: Record<CalendarEventKind, number> = {
  ARRIVAL: 0,
  HATCH: 1,
  VACCINE: 2,
  LOG: 3
};

const EVENT_TONE: Record<CalendarEventKind, EventTone> = {
  ARRIVAL: 'lot',
  HATCH: 'lot',
  VACCINE: 'vaccine',
  LOG: 'log'
};

const EVENT_ICON: Record<CalendarEventKind, LucideIcon> = {
  ARRIVAL: Truck,
  HATCH: Egg,
  VACCINE: Syringe,
  LOG: ClipboardList
};

const TONE_ORDER: EventTone[] = ['lot', 'vaccine', 'log'];

function parseISO(iso: string): Date {
  return new Date(`${iso}T00:00:00.000Z`);
}

function toISO(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(iso: string, days: number): string {
  return toISO(new Date(parseISO(iso).getTime() + days * DAY_MS));
}

function monthStart(iso: string): string {
  return `${iso.slice(0, 7)}-01`;
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatMonth(iso: string): string {
  return capitalize(
    new Intl.DateTimeFormat('fr-FR', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC'
    }).format(parseISO(iso))
  );
}

function formatLongDay(iso: string): string {
  return capitalize(
    new Intl.DateTimeFormat('fr-FR', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC'
    }).format(parseISO(iso))
  );
}

function relativeDay(iso: string, today: string): string | null {
  if (iso === today) return 'Aujourd’hui';
  if (iso === addDays(today, 1)) return 'Demain';
  if (iso === addDays(today, -1)) return 'Hier';
  return null;
}

function countLabel(count: number): string {
  return `${count} événement${count > 1 ? 's' : ''}`;
}

/** Semaines complètes (5 ou 6), commençant le lundi, sans ligne vide inutile. */
function buildGrid(monthIso: string): string[] {
  const first = parseISO(monthIso);
  const offset = (first.getUTCDay() + 6) % 7;
  const daysInMonth = new Date(
    Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)
  ).getUTCDate();
  const total = Math.ceil((offset + daysInMonth) / 7) * 7;
  const start = first.getTime() - offset * DAY_MS;
  return Array.from({ length: total }, (_, index) => toISO(new Date(start + index * DAY_MS)));
}

function matchesFilter(event: CalendarEventDTO, filter: Filter): boolean {
  if (filter === 'ALL') return true;
  if (filter === 'LOT') return event.kind === 'ARRIVAL' || event.kind === 'HATCH';
  return event.kind === filter;
}

function shortLabel(event: CalendarEventDTO): string {
  switch (event.kind) {
    case 'VACCINE':
      return `${SHORT_PREFIX[event.vaccine.treatmentType] ?? 'Soin'} J+${event.vaccine.dayAge}`;
    case 'LOG':
      return 'Saisie';
    case 'ARRIVAL':
      return event.isExisting ? 'Groupe' : 'Arrivée';
    case 'HATCH':
      return 'Éclosion';
  }
}

function eventLink(event: CalendarEventDTO): string {
  switch (event.kind) {
    case 'VACCINE':
      return `/vaccines?batch=${event.batchId}`;
    case 'LOG':
      return `/entry?batch=${event.batchId}`;
    default:
      return `/batches/${event.batchId}`;
  }
}

export function Calendar() {
  const { farmId } = useSelectedFarm();
  const [today] = useState(todayISO);
  const [cursor, setCursor] = useState(() => monthStart(today));
  const [selected, setSelected] = useState(today);
  const [filter, setFilter] = useState<Filter>('ALL');

  const days = useMemo(() => buildGrid(cursor), [cursor]);
  const from = days[0] ?? cursor;
  const to = days[days.length - 1] ?? cursor;

  const calendar = useQuery({
    queryKey: ['calendar', farmId, from, to],
    queryFn: () => getCalendar(farmId as string, from, to),
    enabled: Boolean(farmId),
    placeholderData: keepPreviousData
  });

  const events = useMemo(() => calendar.data?.events ?? [], [calendar.data]);

  const countByFilter = useMemo(() => {
    const counts: Record<Filter, number> = { ALL: events.length, VACCINE: 0, LOG: 0, LOT: 0 };
    for (const event of events) {
      if (event.kind === 'VACCINE') counts.VACCINE += 1;
      else if (event.kind === 'LOG') counts.LOG += 1;
      else counts.LOT += 1;
    }
    return counts;
  }, [events]);

  const byDate = useMemo(() => {
    const map = new Map<string, CalendarEventDTO[]>();
    for (const event of events) {
      if (!matchesFilter(event, filter)) continue;
      const list = map.get(event.date);
      if (list) list.push(event);
      else map.set(event.date, [event]);
    }
    for (const list of map.values()) {
      list.sort(
        (a, b) =>
          EVENT_ORDER[a.kind] - EVENT_ORDER[b.kind] ||
          a.batchCode.localeCompare(b.batchCode) ||
          a.id.localeCompare(b.id)
      );
    }
    return map;
  }, [events, filter]);

  const selectedEvents = byDate.get(selected) ?? [];
  const todayMonth = monthStart(today);
  const atToday = cursor === todayMonth && selected === today;
  const waiting = calendar.isLoading;

  function shiftMonth(offset: number) {
    const base = parseISO(cursor);
    const next = toISO(new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + offset, 1)));
    setCursor(next);
    setSelected(next === todayMonth ? today : next);
  }

  function goToday() {
    setCursor(todayMonth);
    setSelected(today);
  }

  function selectDay(iso: string) {
    const month = monthStart(iso);
    if (month !== cursor) setCursor(month);
    setSelected(iso);
  }

  return (
    <>
      <PageHeader title="Calendrier" subtitle="Soins, saisies et lots réunis" />

      <div className="cal-toolbar">
        <div className="cal-month-nav">
          <button
            type="button"
            className="icon-btn"
            onClick={() => shiftMonth(-1)}
            aria-label="Mois précédent"
          >
            <ChevronLeft size={20} />
          </button>
          <h2 aria-live="polite">{formatMonth(cursor)}</h2>
          <button
            type="button"
            className="icon-btn"
            onClick={() => shiftMonth(1)}
            aria-label="Mois suivant"
          >
            <ChevronRight size={20} />
          </button>
        </div>
        <button type="button" className="cal-today-btn" onClick={goToday} disabled={atToday}>
          <CalendarDays size={15} aria-hidden="true" />
          Aujourd’hui
        </button>
      </div>

      <div className="cal-filters" role="group" aria-label="Filtrer les événements">
        {FILTERS.map((item) => (
          <button
            key={item.value}
            type="button"
            className={cn('cal-chip', filter === item.value && 'active')}
            aria-pressed={filter === item.value}
            onClick={() => setFilter(item.value)}
          >
            {item.value === 'ALL' ? null : (
              <i className={FILTER_DOT[item.value]} aria-hidden="true" />
            )}
            {item.label}
            <span>{countByFilter[item.value]}</span>
          </button>
        ))}
      </div>

      {calendar.isError && !calendar.data ? (
        <div className="cal-error" role="alert">
          <p>{errorMessage(calendar.error)}</p>
          <button type="button" className="text-btn" onClick={() => void calendar.refetch()}>
            Réessayer
          </button>
        </div>
      ) : (
        <div className="cal-layout">
          <section className="cal-card" aria-label={`Calendrier de ${formatMonth(cursor)}`}>
            <div className="cal-weekdays" aria-hidden="true">
              {WEEKDAYS.map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            <div className={cn('cal-grid', waiting && 'is-loading')}>
              {days.map((iso) => {
                const dayEvents = byDate.get(iso) ?? [];
                const tones = TONE_ORDER.filter((tone) =>
                  dayEvents.some((event) => EVENT_TONE[event.kind] === tone)
                );
                const inMonth = iso.slice(0, 7) === cursor.slice(0, 7);
                const isToday = iso === today;
                const isSelected = iso === selected;
                return (
                  <button
                    key={iso}
                    type="button"
                    className={cn(
                      'cal-day',
                      !inMonth && 'outside',
                      isToday && 'today',
                      isSelected && 'selected'
                    )}
                    aria-pressed={isSelected}
                    aria-current={isToday ? 'date' : undefined}
                    aria-label={`${formatLongDay(iso)}, ${countLabel(dayEvents.length)}`}
                    onClick={() => selectDay(iso)}
                  >
                    <span className="cal-day-num">{Number(iso.slice(8, 10))}</span>
                    <span className="cal-dots" aria-hidden="true">
                      {tones.map((tone) => (
                        <i key={tone} className={cn('cal-dot', `dot-${tone}`)} />
                      ))}
                    </span>
                    <span className="cal-day-events" aria-hidden="true">
                      {dayEvents.slice(0, 2).map((event) => (
                        <span key={event.id} className={`ev-${EVENT_TONE[event.kind]}`}>
                          {shortLabel(event)}
                        </span>
                      ))}
                      {dayEvents.length > 2 ? (
                        <span className="ev-more">+{dayEvents.length - 2}</span>
                      ) : null}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <aside
            className="cal-day-panel"
            aria-label={`Événements du ${formatLongDay(selected)}`}
          >
            <div className="cal-day-head">
              <div>
                <h3>{formatLongDay(selected)}</h3>
                <span>
                  {[relativeDay(selected, today), countLabel(selectedEvents.length)]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </div>
            </div>

            {waiting ? (
              <p className="cal-empty-text">Chargement du calendrier…</p>
            ) : selectedEvents.length > 0 ? (
              <div className="cal-events">
                {selectedEvents.map((event) => (
                  <CalendarEventRow key={event.id} event={event} />
                ))}
              </div>
            ) : (
              <div className="cal-empty">
                <CalendarDays size={26} aria-hidden="true" />
                <p>
                  {filter === 'ALL'
                    ? 'Aucun événement ce jour.'
                    : 'Aucun événement de ce type ce jour.'}
                </p>
              </div>
            )}
          </aside>
        </div>
      )}
    </>
  );
}

function CalendarEventRow({ event }: { event: CalendarEventDTO }) {
  const Icon = EVENT_ICON[event.kind];
  let title = '';
  let meta = '';
  let badge: { tone: 'success' | 'warning' | 'neutral'; label: string } | null = null;

  switch (event.kind) {
    case 'VACCINE': {
      const vaccine = event.vaccine;
      title = vaccine.diseaseName;
      meta = `Lot ${event.batchCode} · ${translate(
        TREATMENT_TYPE_LABELS,
        vaccine.treatmentType
      )} · J+${vaccine.dayAge}`;
      badge = {
        tone:
          vaccine.status === 'ADMINISTERED'
            ? 'success'
            : vaccine.status === 'SKIPPED'
              ? 'neutral'
              : 'warning',
        label: translate(VACCINE_STATUS_LABELS, vaccine.status)
      };
      break;
    }
    case 'LOG': {
      const log = event.log;
      title = `Saisie · ${event.batchCode}`;
      const parts = [
        `${formatNumber(log.feedKg, 1)} kg aliment`,
        `${formatNumber(log.waterLiters, 0)} L eau`
      ];
      if (log.avgWeightG != null) parts.push(`${formatNumber(log.avgWeightG, 0)} g`);
      meta = parts.join(' · ');
      const loss = log.mortality + log.culling;
      if (loss > 0) badge = { tone: 'warning', label: `${loss} perte${loss > 1 ? 's' : ''}` };
      break;
    }
    case 'ARRIVAL':
      if (event.isExisting) {
        title = `Groupe ${event.batchCode} enregistré`;
        meta = `${formatNumber(event.initialCount, 0)} animaux déjà présents`;
      } else {
        title = `Arrivée du lot ${event.batchCode}`;
        meta = `${formatNumber(event.initialCount, 0)} sujets`;
      }
      break;
    case 'HATCH':
      title = `Éclosion du lot ${event.batchCode}`;
      meta = `Éclosion prévue · ${formatNumber(event.initialCount, 0)} sujets`;
      break;
  }

  return (
    <Link to={eventLink(event)} className="cal-event">
      <span className={cn('cal-event-icon', EVENT_TONE[event.kind])}>
        <Icon size={18} />
      </span>
      <span className="cal-event-body">
        <span className="cal-event-top">
          <strong>{title}</strong>
          {badge ? <Badge tone={badge.tone}>{badge.label}</Badge> : null}
        </span>
        <span>{meta}</span>
      </span>
      <ChevronRight size={17} aria-hidden="true" />
    </Link>
  );
}
