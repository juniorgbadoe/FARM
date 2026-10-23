import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Check, ChevronDown, Egg, Syringe } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import {
  TREATMENT_TYPE_LABELS,
  VACCINE_STATUS_LABELS,
  translate,
  type VaccineDTO
} from '@goliath/shared';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { Sheet } from '../components/ui/Sheet';
import { useToast } from '../components/ui/Toast';
import { errorMessage } from '../config/api';
import { useBatches } from '../hooks/useBatches';
import { useSelectedFarm } from '../hooks/useSelectedFarm';
import { listVaccines, updateVaccineStatus } from '../services/vaccineRepository';
import { ageInDays, formatDate, formatShortDate } from '../utils/dateUtils';

export function VaccineSchedule() {
  const { farmId } = useSelectedFarm();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [lotSheet, setLotSheet] = useState(false);

  const batches = useBatches(farmId);
  const selectedId = params.get('batch') ?? batches.data?.[0]?.id ?? '';
  const batch = batches.data?.find((item) => item.id === selectedId) ?? null;

  const vaccines = useQuery({
    queryKey: ['vaccines', farmId, selectedId],
    queryFn: () => listVaccines(farmId, selectedId),
    enabled: Boolean(farmId && selectedId)
  });

  const items = [...(vaccines.data ?? [])].sort((a, b) => a.dayAge - b.dayAge);
  const administered = items.filter((item) => item.status === 'ADMINISTERED').length;

  async function handleStatus(vaccine: VaccineDTO, status: 'ADMINISTERED' | 'SKIPPED') {
    if (!farmId || !selectedId) return;
    try {
      await updateVaccineStatus(farmId, selectedId, vaccine.id, status);
      await queryClient.invalidateQueries({ queryKey: ['vaccines', farmId, selectedId] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard', farmId] });
      notify(
        status === 'ADMINISTERED' ? 'Prophylaxie marquée administrée' : 'Prophylaxie ignorée',
        'success'
      );
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  }

  return (
    <>
      <PageHeader title="Prophylaxie" subtitle="Calendrier sanitaire du lot" />

      <div className="selected-lot">
        <div className="lot-symbol">
          <Egg size={22} />
        </div>
        <div>
          <span>Lot sélectionné</span>
          <strong>
            {batch ? `${batch.code} · ${ageInDays(batch.arrivalDate)} jours` : 'Aucun lot disponible'}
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

      {items.length > 0 ? (
        <div className="vaccine-progress">
          <div>
            <span>Programme complété</span>
            <strong>
              {administered} sur {items.length}
            </strong>
          </div>
          <div className="gauge green">
            <span style={{ width: `${items.length ? (administered / items.length) * 100 : 0}%` }} />
          </div>
        </div>
      ) : null}

      <section className="timeline">
        {items.map((vaccine) => (
          <TimelineItem
            key={vaccine.id}
            vaccine={vaccine}
            onAdminister={() => void handleStatus(vaccine, 'ADMINISTERED')}
            onSkip={() => void handleStatus(vaccine, 'SKIPPED')}
          />
        ))}
      </section>

      {!vaccines.isLoading && items.length === 0 ? (
        <p className="empty-inline">
          {batches.data?.length
            ? 'Aucun événement de prophylaxie pour ce lot.'
            : 'Aucun lot. Créez un lot pour générer son calendrier sanitaire.'}
        </p>
      ) : null}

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
      </Sheet>
    </>
  );
}

function TimelineItem({
  vaccine,
  onAdminister,
  onSkip
}: {
  vaccine: VaccineDTO;
  onAdminister: () => void;
  onSkip: () => void;
}) {
  const statusTone =
    vaccine.status === 'ADMINISTERED'
      ? 'success'
      : vaccine.status === 'SKIPPED'
        ? 'neutral'
        : 'warning';
  const detail =
    vaccine.status === 'ADMINISTERED' && vaccine.administeredAt
      ? `Administré le ${new Intl.DateTimeFormat('fr-FR', {
          dateStyle: 'medium',
          timeStyle: 'short'
        }).format(new Date(vaccine.administeredAt))}`
      : vaccine.status === 'SKIPPED'
        ? 'Dose ignorée'
        : `Prévu le ${formatDate(vaccine.scheduledDate)}`;

  return (
    <div
      className={`timeline-item ${
        vaccine.status === 'ADMINISTERED'
          ? 'administre'
          : vaccine.status === 'SKIPPED'
            ? 'ignore'
            : 'planifie'
      }`}
    >
      <div className="timeline-dot">
        {vaccine.status === 'ADMINISTERED' ? <Check size={16} /> : <Syringe size={16} />}
      </div>
      <div className="timeline-content">
        <div className="timeline-date">
          <strong>J+{vaccine.dayAge}</strong>
          <span>{formatShortDate(vaccine.scheduledDate)}</span>
        </div>
        <div className="timeline-card">
          <div>
            <strong>{vaccine.diseaseName}</strong>
            <Badge tone={statusTone}>
              {translate(VACCINE_STATUS_LABELS, vaccine.status)}
            </Badge>
          </div>
          <span>
            {translate(TREATMENT_TYPE_LABELS, vaccine.treatmentType)} · {detail}
          </span>
          {vaccine.notes ? <span>{vaccine.notes}</span> : null}
          {vaccine.status === 'SCHEDULED' ? (
            <div className="timeline-actions">
              <Button icon={Check} onClick={onAdminister}>
                Marquer administré
              </Button>
              <Button variant="ghost" onClick={onSkip}>
                Ignorer
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
