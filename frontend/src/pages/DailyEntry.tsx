import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Check,
  ChevronDown,
  Cloud,
  CloudOff,
  Egg,
  Trash2,
  Wheat
} from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import type { LocalDailyLog } from '../db/localDB';
import { WeightGrowthChart } from '../components/charts/WeightGrowthChart';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Field, SelectField } from '../components/ui/Field';
import { PageHeader } from '../components/ui/PageHeader';
import { SectionTitle } from '../components/ui/SectionTitle';
import { Sheet } from '../components/ui/Sheet';
import { Stepper } from '../components/ui/Stepper';
import { useToast } from '../components/ui/Toast';
import { errorMessage } from '../config/api';
import { useBatches } from '../hooks/useBatches';
import { useDailyLogs } from '../hooks/useDailyLogs';
import { useSelectedFarm } from '../hooks/useSelectedFarm';
import { useSync } from '../hooks/useSync';
import { listFeeds } from '../services/feedRepository';
import { deleteLog, saveLog } from '../services/logRepository';
import {
  ageInDays,
  formatDate,
  formatNumber,
  formatShortDate,
  todayISO
} from '../utils/dateUtils';

interface FormState {
  date: string;
  mortality: number;
  culling: number;
  cause: string;
  feedId: string;
  feedKg: string;
  waterLiters: string;
  avgWeightG: string;
  temperatureC: string;
  vaccineDone: boolean;
}

const emptyForm = (): FormState => ({
  date: todayISO(),
  mortality: 0,
  culling: 0,
  cause: '',
  feedId: '',
  feedKg: '',
  waterLiters: '',
  avgWeightG: '',
  temperatureC: '',
  vaccineDone: false
});

export function DailyEntry() {
  const { farmId } = useSelectedFarm();
  const { notify } = useToast();
  const { online, pending, syncNow } = useSync();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();

  const batches = useBatches(farmId);
  const selectedId = params.get('batch') ?? batches.data?.[0]?.id ?? '';
  const batch = batches.data?.find((item) => item.id === selectedId) ?? null;

  const feeds = useQuery({
    queryKey: ['feeds', farmId],
    queryFn: () => listFeeds(farmId),
    enabled: Boolean(farmId)
  });
  const logs = useDailyLogs(farmId, selectedId || null);

  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [lotSheet, setLotSheet] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [feedError, setFeedError] = useState('');

  useEffect(() => {
    setForm(emptyForm());
  }, [selectedId]);

  const weightPoints = useMemo(
    () =>
      (logs.data ?? []).map((log) => ({
        date: log.date,
        avgWeightG: log.avgWeightG ?? null
      })),
    [logs.data]
  );

  const feedOptions = (feeds.data ?? []).map((feed) => ({
    value: feed.id,
    label: `${feed.name} (${formatNumber(feed.stockKg, 0)} kg)`
  }));

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!farmId || !selectedId) {
      notify('Sélectionnez un lot', 'error');
      return;
    }

    const feedId = form.feedId || null;
    const feedKg = Number(form.feedKg || 0);
    if (feedId && feedKg <= 0) {
      setFeedError('Indiquez la quantité de provende consommée.');
      return;
    }
    setFeedError('');

    setSaving(true);
    try {
      await saveLog(farmId, {
        batchId: selectedId,
        date: form.date,
        mortality: form.mortality,
        culling: form.culling,
        cause: form.cause || null,
        feedId,
        feedKg,
        waterLiters: Number(form.waterLiters || 0),
        avgWeightG: form.avgWeightG ? Number(form.avgWeightG) : null,
        temperatureC: form.temperatureC ? Number(form.temperatureC) : null,
        vaccineDone: form.vaccineDone
      });
      await queryClient.invalidateQueries({ queryKey: ['logs', farmId, selectedId] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard', farmId] });
      await queryClient.invalidateQueries({ queryKey: ['feeds', farmId] });
      await queryClient.invalidateQueries({ queryKey: ['batches', farmId] });
      notify(
        online ? 'Saisie enregistrée et synchronisée' : 'Saisie enregistrée hors ligne',
        'success'
      );
      setForm((current) => ({
        ...emptyForm(),
        date: current.date,
        feedId: current.feedId
      }));
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!farmId || !selectedId || !deleteId) return;
    try {
      await deleteLog(farmId, selectedId, deleteId);
      await queryClient.invalidateQueries({ queryKey: ['logs', farmId, selectedId] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard', farmId] });
      setDeleteId(null);
      notify('Saisie supprimée', 'success');
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  }

  const selectedAge = batch ? ageInDays(batch.arrivalDate) : 0;

  return (
    <>
      <PageHeader title="Saisie quotidienne" subtitle="Moins d’une minute pour tout enregistrer" />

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

      <div className="entry-date">
        <span>Date de la saisie</span>
        <input
          type="date"
          value={form.date}
          onChange={(event) => update('date', event.target.value)}
          aria-label="Date de la saisie"
        />
        <Check size={18} />
      </div>

      <form onSubmit={handleSubmit}>
        <section className="form-card">
          <SectionTitle eyebrow="Santé du lot" title="Mortalité" />
          <div className="two-cols">
            <Stepper
              label="Mortalité"
              value={form.mortality}
              setValue={(value) => update('mortality', value)}
            />
            <Stepper
              label="Abattages"
              value={form.culling}
              setValue={(value) => update('culling', value)}
            />
          </div>
          <Field
            label="Cause de mortalité (optionnel)"
            value={form.cause}
            onChange={(event) => update('cause', event.target.value)}
            placeholder="Ex. diarrhée, prédation…"
          />
        </section>

        <section className="form-card">
          <SectionTitle eyebrow="Consommation" title="Alimentation & eau" />
          <SelectField
            label="Type de provende"
            value={form.feedId}
            onChange={(value) => {
              update('feedId', value);
              setFeedError('');
            }}
            options={feedOptions}
            placeholder="Aucune provende"
            icon={Wheat}
          />
          <div className="two-cols">
            <Field
              label="Quantité"
              value={form.feedKg}
              onChange={(event) => {
                update('feedKg', event.target.value);
                setFeedError('');
              }}
              type="number"
              min={0}
              step="0.01"
              inputMode="decimal"
              unit="kg"
              error={feedError}
            />
            <Field
              label="Eau distribuée"
              value={form.waterLiters}
              onChange={(event) => update('waterLiters', event.target.value)}
              type="number"
              min={0}
              step="0.1"
              inputMode="decimal"
              unit="L"
            />
          </div>
        </section>

        <section className="form-card">
          <SectionTitle eyebrow="Suivi" title="Poids & température" />
          <div className="two-cols">
            <Field
              label="Poids moyen"
              value={form.avgWeightG}
              onChange={(event) => update('avgWeightG', event.target.value)}
              type="number"
              min={0}
              step="1"
              inputMode="decimal"
              unit="g"
            />
            <Field
              label="Température"
              value={form.temperatureC}
              onChange={(event) => update('temperatureC', event.target.value)}
              type="number"
              step="0.1"
              inputMode="decimal"
              unit="°C"
            />
          </div>
          <label className="check-row">
            <input
              type="checkbox"
              checked={form.vaccineDone}
              onChange={(event) => update('vaccineDone', event.target.checked)}
            />
            <span className="fake-check">{form.vaccineDone ? <Check size={16} /> : null}</span>
            <span>
              <strong>Prophylaxie administrée aujourd’hui</strong>
              <small>Ajoute une entrée dans le calendrier sanitaire</small>
            </span>
          </label>
        </section>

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

        <div className="fixed-action">
          <div>
            {online ? <Cloud size={18} /> : <CloudOff size={18} />}
            <span>{online ? 'Synchronisation immédiate' : 'Enregistré sur cet appareil'}</span>
          </div>
          <Button type="submit" icon={Check} loading={saving} disabled={!batch}>
            Enregistrer la saisie
          </Button>
        </div>
      </form>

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
