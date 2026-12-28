import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent } from 'react';
import { Check, Wheat } from 'lucide-react';
import { errorMessage } from '../../config/api';
import { useBatches } from '../../hooks/useBatches';
import { useSelectedFarm } from '../../hooks/useSelectedFarm';
import { useSync } from '../../hooks/useSync';
import { listFeeds } from '../../services/feedRepository';
import { saveLog } from '../../services/logRepository';
import { formatNumber, todayISO } from '../../utils/dateUtils';
import { Button } from '../ui/Button';
import { Field, SelectField } from '../ui/Field';
import { SectionTitle } from '../ui/SectionTitle';
import { Sheet } from '../ui/Sheet';
import { Stepper } from '../ui/Stepper';
import { useToast } from '../ui/Toast';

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

export function DailyEntrySheet({
  open,
  onClose,
  initialBatchId
}: {
  open: boolean;
  onClose: () => void;
  initialBatchId?: string;
}) {
  const { farmId } = useSelectedFarm();
  const { notify } = useToast();
  const { online } = useSync();
  const queryClient = useQueryClient();

  const batches = useBatches(farmId);
  const feeds = useQuery({
    queryKey: ['feeds', farmId],
    queryFn: () => listFeeds(farmId),
    enabled: Boolean(farmId) && open
  });

  const [batchId, setBatchId] = useState('');
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [feedError, setFeedError] = useState('');

  // Reset the form each time the modal opens, keeping the requested batch.
  useEffect(() => {
    if (!open) return;
    setForm(emptyForm());
    setFeedError('');
    setBatchId(initialBatchId ?? '');
  }, [open, initialBatchId]);

  // Fall back to the first batch once the list is available.
  useEffect(() => {
    if (!open || batchId) return;
    const first = batches.data?.[0]?.id;
    if (first) setBatchId(first);
  }, [open, batchId, batches.data]);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!farmId || !batchId) {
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
        batchId,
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
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['logs', farmId, batchId] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard', farmId] }),
        queryClient.invalidateQueries({ queryKey: ['feeds', farmId] }),
        queryClient.invalidateQueries({ queryKey: ['batches', farmId] }),
        queryClient.invalidateQueries({ queryKey: ['calendar', farmId] })
      ]);
      notify(
        online ? 'Saisie enregistrée et synchronisée' : 'Saisie enregistrée hors ligne',
        'success'
      );
      onClose();
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setSaving(false);
    }
  }

  const batchOptions = (batches.data ?? []).map((batch) => ({
    value: batch.id,
    label: `${batch.code} · ${batch.currentCount} sujets`
  }));

  const feedOptions = (feeds.data ?? []).map((feed) => ({
    value: feed.id,
    label: `${feed.name} (${formatNumber(feed.stockKg, 0)} kg)`
  }));

  return (
    <Sheet open={open} onClose={onClose} title="Nouvelle saisie" className="entry-sheet">
      <form className="form-stack sheet-form" onSubmit={handleSubmit}>
        <p className="muted-copy">Enregistrez la journée d’un lot en moins d’une minute.</p>

        {batches.data && batches.data.length === 0 ? (
          <p className="empty-inline">Aucun lot. Créez un lot avant la saisie.</p>
        ) : null}

        <SelectField
          label="Lot"
          value={batchId}
          onChange={setBatchId}
          options={batchOptions}
          placeholder="Sélectionner un lot"
          disabled={!batches.data?.length}
        />
        <Field
          label="Date de la saisie"
          type="date"
          value={form.date}
          onChange={(event) => update('date', event.target.value)}
          required
        />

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

        <Button
          type="submit"
          icon={Check}
          loading={saving}
          disabled={!batchId}
          className="full-btn"
        >
          Enregistrer la saisie
        </Button>
      </form>
    </Sheet>
  );
}
