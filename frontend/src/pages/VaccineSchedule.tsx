import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  BookOpen,
  Check,
  ChevronDown,
  ClipboardList,
  Egg,
  Info,
  ListPlus,
  Pill,
  Plus,
  Stethoscope,
  Syringe,
  Trash2,
  type LucideIcon
} from 'lucide-react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import {
  CARE_CATEGORIES,
  TREATMENT_TYPE_LABELS,
  VACCINE_STATUS_LABELS,
  translate,
  type CareCategory,
  type VaccineDTO
} from '@goliath/shared';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Field, SelectField } from '../components/ui/Field';
import { PageHeader } from '../components/ui/PageHeader';
import { Sheet } from '../components/ui/Sheet';
import { useToast } from '../components/ui/Toast';
import { errorMessage } from '../config/api';
import { useBatches } from '../hooks/useBatches';
import { useSelectedFarm } from '../hooks/useSelectedFarm';
import { applyCareTemplate } from '../services/careTemplateRepository';
import {
  createVaccine,
  deleteAllVaccines,
  deleteVaccine,
  listVaccines,
  updateVaccineStatus
} from '../services/vaccineRepository';
import { ageInDays, dateOnlyToUTC, formatDate, formatShortDate, todayISO } from '../utils/dateUtils';

const DAY_MS = 24 * 60 * 60 * 1000;

const CATEGORY_ICON: Record<CareCategory, LucideIcon> = {
  VACCINE: Syringe,
  VITAMIN: Pill,
  TREATMENT: Stethoscope,
  CARE: ClipboardList
};

const CATEGORY_OPTIONS = CARE_CATEGORIES.map((category) => ({
  value: category,
  label: translate(TREATMENT_TYPE_LABELS, category)
}));

export function VaccineSchedule() {
  const { farmId } = useSelectedFarm();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const location = useLocation();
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

  const [addOpen, setAddOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CareCategory>('CARE');
  const [date, setDate] = useState(todayISO());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [applying, setApplying] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<VaccineDTO | null>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const items = [...(vaccines.data ?? [])].sort((a, b) => a.dayAge - b.dayAge);
  const administered = items.filter((item) => item.status === 'ADMINISTERED').length;

  async function refresh(nextBatchId = selectedId) {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['vaccines', farmId, nextBatchId] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard', farmId] }),
      queryClient.invalidateQueries({ queryKey: ['calendar', farmId] })
    ]);
  }

  function openAdd() {
    setTitle('');
    setCategory('CARE');
    setDate(todayISO());
    setNotes('');
    setAddOpen(true);
  }

  function previewDayAge(): number {
    if (!batch || !date) return 0;
    const diff = Math.round(
      (dateOnlyToUTC(date).getTime() - dateOnlyToUTC(batch.arrivalDate).getTime()) / DAY_MS
    );
    return Math.max(0, diff);
  }

  async function handleCreate() {
    if (!farmId || !selectedId) return;
    if (!title.trim() || !date) {
      notify('Renseignez un titre et une date.', 'error');
      return;
    }
    setSaving(true);
    try {
      await createVaccine(farmId, selectedId, {
        diseaseName: title.trim(),
        treatmentType: category,
        dayAge: previewDayAge(),
        scheduledDate: date,
        notes: notes.trim() || null
      });
      await refresh();
      notify('Événement ajouté au calendrier du lot', 'success');
      setAddOpen(false);
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleApplyTemplate() {
    if (!farmId || !selectedId) return;
    setApplying(true);
    try {
      const added = await applyCareTemplate(farmId, selectedId);
      await refresh();
      notify(
        added > 0
          ? `${added} étape${added > 1 ? 's' : ''} ajoutée${added > 1 ? 's' : ''} depuis le modèle`
          : 'Le lot contient déjà toutes les étapes du modèle',
        added > 0 ? 'success' : 'info'
      );
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setApplying(false);
    }
  }

  async function handleStatus(vaccine: VaccineDTO, status: 'ADMINISTERED' | 'SKIPPED') {
    if (!farmId || !selectedId) return;
    try {
      await updateVaccineStatus(farmId, selectedId, vaccine.id, status);
      await refresh();
      notify(
        status === 'ADMINISTERED' ? 'Étape marquée réalisée' : 'Étape ignorée',
        'success'
      );
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  }

  async function handleDelete() {
    if (!farmId || !selectedId || !deleteTarget) return;
    try {
      await deleteVaccine(farmId, selectedId, deleteTarget.id);
      await refresh();
      notify('Événement supprimé', 'success');
      setDeleteTarget(null);
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  }

  async function handleClearAll() {
    if (!farmId || !selectedId) return;
    setClearing(true);
    try {
      const deleted = await deleteAllVaccines(farmId, selectedId);
      await refresh();
      notify(
        `${deleted} événement${deleted > 1 ? 's' : ''} supprimé${deleted > 1 ? 's' : ''}`,
        'success'
      );
      setClearOpen(false);
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setClearing(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Entretien"
        subtitle="Vaccins, soins et tâches du lot"
        action={
          <Button
            icon={Plus}
            variant="secondary"
            onClick={openAdd}
            disabled={!selectedId}
          >
            Ajouter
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

      <div className="info-box">
        <Info size={20} />
        <span>
          Cochez une étape quand elle est réalisée. « Compléter avec le modèle » ajoute à ce lot
          les étapes du programme de la ferme qui manquent.
        </span>
      </div>

      <div className="care-links">
        <Link
          to="/care-template"
          state={{ from: location.pathname + location.search }}
          className="care-link"
        >
          <BookOpen size={17} />
          <span>Modèle d’entretien</span>
        </Link>
        <button
          type="button"
          className="care-link"
          onClick={() => void handleApplyTemplate()}
          disabled={!selectedId || applying}
        >
          <ListPlus size={17} />
          <span>{applying ? 'Application…' : 'Compléter avec le modèle'}</span>
        </button>
        {items.length > 0 ? (
          <button
            type="button"
            className="care-link danger"
            onClick={() => setClearOpen(true)}
            disabled={clearing}
          >
            <Trash2 size={17} />
            <span>Tout supprimer</span>
          </button>
        ) : null}
      </div>

      {items.length > 0 ? (
        <div className="vaccine-progress">
          <div>
            <span>Étapes réalisées</span>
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
            onDelete={() => setDeleteTarget(vaccine)}
          />
        ))}
      </section>

      {!vaccines.isLoading && items.length === 0 ? (
        <div className="empty-state">
          <div>
            <ClipboardList size={30} />
          </div>
          <strong>
            {batches.data?.length ? 'Aucun événement d’entretien' : 'Aucun lot disponible'}
          </strong>
          <span>
            {batches.data?.length
              ? 'Ajoutez un événement ou complétez le lot depuis votre modèle d’entretien.'
              : 'Créez un lot pour générer automatiquement son calendrier d’entretien.'}
          </span>
          {batches.data?.length ? (
            <div className="empty-actions">
              <Button icon={Plus} onClick={openAdd}>
                Ajouter un événement
              </Button>
              <Button
                icon={ListPlus}
                variant="secondary"
                loading={applying}
                onClick={() => void handleApplyTemplate()}
              >
                Utiliser le modèle
              </Button>
            </div>
          ) : null}
        </div>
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

      <Sheet open={addOpen} onClose={() => setAddOpen(false)} title="Nouvel événement d’entretien">
        <div className="form-stack sheet-form">
          <Field
            label="Titre de l’événement"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Ex. Newcastle HB1, pesée, désinfection…"
            required
          />
          <div className="two-cols">
            <SelectField
              label="Catégorie"
              value={category}
              onChange={(value) => setCategory(value as CareCategory)}
              options={CATEGORY_OPTIONS}
            />
            <Field
              label="Date prévue"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              type="date"
              required
              help={batch ? `J+${previewDayAge()} du lot ${batch.code}` : undefined}
            />
          </div>
          <label className="field" htmlFor="event-notes">
            <span className="field-label">Notes (facultatif)</span>
            <span className="field-control field-area">
              <textarea
                id="event-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Dose, mode d’administration, matériel…"
                rows={3}
              />
            </span>
          </label>
          <div className="sheet-actions">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Annuler
            </Button>
            <Button icon={Check} loading={saving} onClick={() => void handleCreate()}>
              Ajouter l’événement
            </Button>
          </div>
        </div>
      </Sheet>

      <Sheet
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Supprimer cet événement ?"
      >
        <div className="confirm-sheet">
          <div className="confirm-icon danger">
            <Trash2 size={26} />
          </div>
          <p>
            « {deleteTarget?.diseaseName} » sera retiré du calendrier de ce lot. Cette action est
            définitive.
          </p>
          <div>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Annuler
            </Button>
            <Button variant="danger" onClick={() => void handleDelete()}>
              Supprimer
            </Button>
          </div>
        </div>
      </Sheet>

      <Sheet
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title="Supprimer tous les événements ?"
      >
        <div className="confirm-sheet">
          <div className="confirm-icon danger">
            <Trash2 size={26} />
          </div>
          <p>
            Les {items.length} événement{items.length > 1 ? 's' : ''} du lot{' '}
            {batch?.code ?? ''} seront définitivement supprimés. Le modèle d’entretien de la ferme
            n’est pas modifié : vous pourrez les régénérer avec « Compléter avec le modèle ».
          </p>
          <div>
            <Button variant="secondary" onClick={() => setClearOpen(false)}>
              Annuler
            </Button>
            <Button variant="danger" loading={clearing} onClick={() => void handleClearAll()}>
              Tout supprimer
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}

function TimelineItem({
  vaccine,
  onAdminister,
  onSkip,
  onDelete
}: {
  vaccine: VaccineDTO;
  onAdminister: () => void;
  onSkip: () => void;
  onDelete: () => void;
}) {
  const category = (
    CARE_CATEGORIES as readonly string[]
  ).includes(vaccine.treatmentType)
    ? (vaccine.treatmentType as CareCategory)
    : 'CARE';
  const Icon = CATEGORY_ICON[category];
  const statusTone =
    vaccine.status === 'ADMINISTERED'
      ? 'success'
      : vaccine.status === 'SKIPPED'
        ? 'neutral'
        : 'warning';
  const detail =
    vaccine.status === 'ADMINISTERED' && vaccine.administeredAt
      ? `Réalisé le ${new Intl.DateTimeFormat('fr-FR', {
          dateStyle: 'medium',
          timeStyle: 'short'
        }).format(new Date(vaccine.administeredAt))}`
      : vaccine.status === 'SKIPPED'
        ? 'Étape ignorée'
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
        {vaccine.status === 'ADMINISTERED' ? <Check size={16} /> : <Icon size={16} />}
      </div>
      <div className="timeline-content">
        <div className="timeline-date">
          <strong>J+{vaccine.dayAge}</strong>
          <span>{formatShortDate(vaccine.scheduledDate)}</span>
        </div>
        <div className="timeline-card">
          <div>
            <strong>{vaccine.diseaseName}</strong>
            <span className="timeline-card-tools">
              <Badge tone={statusTone}>
                {translate(VACCINE_STATUS_LABELS, vaccine.status)}
              </Badge>
              <button
                type="button"
                className="icon-btn compact"
                aria-label={`Supprimer ${vaccine.diseaseName}`}
                onClick={onDelete}
              >
                <Trash2 size={16} />
              </button>
            </span>
          </div>
          <span>
            {translate(TREATMENT_TYPE_LABELS, vaccine.treatmentType)} · {detail}
          </span>
          {vaccine.notes ? <span>{vaccine.notes}</span> : null}
          {vaccine.status === 'SCHEDULED' ? (
            <div className="timeline-actions">
              <Button icon={Check} onClick={onAdminister}>
                Marquer réalisé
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
