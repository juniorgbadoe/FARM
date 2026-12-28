import { useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { Check, ChevronDown, Cloud, CloudOff, Egg, Plus, Trash2 } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import type { LocalDailyLog } from '../db/localDB';
import { WeightGrowthChart } from '../components/charts/WeightGrowthChart';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { SectionTitle } from '../components/ui/SectionTitle';
import { Sheet } from '../components/ui/Sheet';
import { useToast } from '../components/ui/Toast';
import { errorMessage } from '../config/api';
import { useBatches } from '../hooks/useBatches';
import { useDailyEntry } from '../hooks/useDailyEntry';
import { useDailyLogs } from '../hooks/useDailyLogs';
import { useSelectedFarm } from '../hooks/useSelectedFarm';
import { useSync } from '../hooks/useSync';
import { deleteLog } from '../services/logRepository';
import { ageInDays, formatDate, formatNumber, formatShortDate } from '../utils/dateUtils';

export function DailyEntry() {
  const { farmId } = useSelectedFarm();
  const { notify } = useToast();
  const { online, pending, syncNow } = useSync();
  const { openEntry } = useDailyEntry();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();

  const batches = useBatches(farmId);
  const selectedId = params.get('batch') ?? batches.data?.[0]?.id ?? '';
  const batch = batches.data?.find((item) => item.id === selectedId) ?? null;

  const logs = useDailyLogs(farmId, selectedId || null);
  const [lotSheet, setLotSheet] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const weightPoints = useMemo(
    () =>
      (logs.data ?? []).map((log) => ({
        date: log.date,
        avgWeightG: log.avgWeightG ?? null
      })),
    [logs.data]
  );

  async function handleDelete() {
    if (!farmId || !selectedId || !deleteId) return;
    try {
      await deleteLog(farmId, selectedId, deleteId);
      await queryClient.invalidateQueries({ queryKey: ['logs', farmId, selectedId] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard', farmId] });
      await queryClient.invalidateQueries({ queryKey: ['calendar', farmId] });
      setDeleteId(null);
      notify('Saisie supprimée', 'success');
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  }

  const selectedAge = batch ? ageInDays(batch.arrivalDate) : 0;

  return (
    <>
      <PageHeader
        title="Saisie quotidienne"
        subtitle="Historique et tendances du lot"
        action={
          <Button icon={Plus} onClick={() => openEntry(selectedId || undefined)}>
            Saisir
          </Button>
        }
      />

      <div className="selected-lot">
        <div className="lot-symbol">
          <Egg size={22} />
        </div>
        <div>
          <span>Lot sélectionné</span>
          <strong>
            {batch ? `${batch.code} · ${selectedAge} jours` : 'Aucun lot disponible'}
          </strong>
        </div>
        <button
          type="button"
          aria-label="Changer de lot"
          onClick={() => setLotSheet(true)}
          disabled={!batches.data?.length}
        >
          <ChevronDown size={19} />
        </button>
      </div>

      {!online ? (
        <div className="sync-banner compact">
          <CloudOff size={21} />
          <div>
            <strong>Enregistrement local</strong>
            <span>
              {pending} saisie{pending > 1 ? 's' : ''} en attente de synchronisation
            </span>
          </div>
        </div>
      ) : null}

      <section>
        <SectionTitle eyebrow="Tendance" title="Courbe de croissance" />
        <WeightGrowthChart logs={weightPoints} compact />
      </section>

      <section>
        <SectionTitle
          eyebrow="Historique"
          title="Dernières saisies"
          action={
            pending > 0 ? (
              <button type="button" className="text-btn" onClick={() => void syncNow()}>
                {pending} en attente
              </button>
            ) : undefined
          }
        />
        {logs.data && logs.data.length > 0 ? (
          <div className="history-card">
            {logs.data.slice(0, 15).map((log) => (
              <HistoryRow key={log.id} log={log} onDelete={() => setDeleteId(log.id)} />
            ))}
          </div>
        ) : (
          <p className="empty-inline">Aucune saisie enregistrée pour ce lot.</p>
        )}
      </section>

      <div className="fixed-action simple">
        <div>
          {online ? <Cloud size={18} /> : <CloudOff size={18} />}
          <span>{online ? 'Synchronisation immédiate' : 'Enregistré sur cet appareil'}</span>
        </div>
        <Button
          icon={Plus}
          onClick={() => openEntry(selectedId || undefined)}
          disabled={!batch}
        >
          Nouvelle saisie
        </Button>
      </div>

      <Sheet open={lotSheet} onClose={() => setLotSheet(false)} title="Choisir un lot">
        <div className="sheet-list">
          {(batches.data ?? []).map((item) => (
            <button
              key={item.id}
              type="button"
              className={item.id === selectedId ? 'selected' : ''}
              onClick={() => {
                setParams({ batch: item.id });
                setLotSheet(false);
              }}
            >
              <span className="lot-symbol">
                <Egg size={21} />
              </span>
              <span>
                <strong>{item.code}</strong>
                <small>
                  {item.currentCount} sujets · {ageInDays(item.arrivalDate)} jours
                </small>
              </span>
              {item.id === selectedId ? <Check size={20} /> : null}
            </button>
          ))}
        </div>
        {!batches.data?.length ? (
          <p className="empty-inline">Aucun lot. Créez un lot avant la saisie.</p>
        ) : null}
      </Sheet>

      <Sheet open={Boolean(deleteId)} onClose={() => setDeleteId(null)} title="Supprimer cette saisie ?">
        <div className="confirm-sheet">
          <div className="confirm-icon danger">
            <Trash2 size={26} />
          </div>
          <p>Cette action est définitive et ne pourra pas être annulée.</p>
          <div>
            <Button variant="secondary" onClick={() => setDeleteId(null)}>
              Annuler
            </Button>
            <Button variant="danger" onClick={() => void handleDelete()}>
              Supprimer
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}

function HistoryRow({ log, onDelete }: { log: LocalDailyLog; onDelete: () => void }) {
  return (
    <div className="history-row">
      <span>{formatShortDate(log.date)}</span>
      <strong>{log.avgWeightG ? `${formatNumber(log.avgWeightG, 0)} g` : '—'}</strong>
      <span>{formatNumber(log.feedKg, 1)} kg</span>
      <div className="history-actions">
        <Badge tone={log.mortality === 0 ? 'success' : 'warning'}>
          {log.mortality === 0 ? '0 mort' : `${log.mortality} mort`}
        </Badge>
        <button
          type="button"
          className="history-delete"
          aria-label={`Supprimer la saisie du ${formatDate(log.date)}`}
          onClick={onDelete}
        >
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
}
