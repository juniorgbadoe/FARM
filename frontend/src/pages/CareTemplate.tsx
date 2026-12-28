import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Check, Info, Pencil, Plus, Sprout, Trash2 } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  CARE_CATEGORIES,
  TREATMENT_TYPE_LABELS,
  translate,
  type CareCategory,
  type CareTemplateTaskDTO
} from '@goliath/shared';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Field, SelectField } from '../components/ui/Field';
import { SubHeader } from '../components/ui/PageHeader';
import { Sheet } from '../components/ui/Sheet';
import { useToast } from '../components/ui/Toast';
import { errorMessage } from '../config/api';
import { useSelectedFarm } from '../hooks/useSelectedFarm';
import {
  createCareTemplateTask,
  deleteCareTemplateTask,
  listCareTemplate,
  updateCareTemplateTask
} from '../services/careTemplateRepository';

const CATEGORY_TONE: Record<CareCategory, 'success' | 'warning' | 'neutral' | 'info'> = {
  VACCINE: 'success',
  VITAMIN: 'info',
  TREATMENT: 'warning',
  CARE: 'neutral'
};

const CATEGORY_OPTIONS = CARE_CATEGORIES.map((category) => ({
  value: category,
  label: translate(TREATMENT_TYPE_LABELS, category)
}));

export function CareTemplate() {
  const { farmId } = useSelectedFarm();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const backTo = (location.state as { from?: string } | null)?.from ?? '/vaccines';

  const tasks = useQuery({
    queryKey: ['care-template', farmId],
    queryFn: () => listCareTemplate(farmId),
    enabled: Boolean(farmId)
  });

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<CareTemplateTaskDTO | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CareTemplateTaskDTO | null>(null);
  const [dayAge, setDayAge] = useState('0');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<CareCategory>('CARE');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const items = tasks.data ?? [];
  const grouped = items.reduce<Map<number, CareTemplateTaskDTO[]>>((map, task) => {
    const list = map.get(task.dayAge);
    if (list) list.push(task);
    else map.set(task.dayAge, [task]);
    return map;
  }, new Map());
  const ages = [...grouped.keys()].sort((a, b) => a - b);

  function openCreate() {
    setEditing(null);
    setDayAge('0');
    setTitle('');
    setCategory('CARE');
    setNotes('');
    setSheetOpen(true);
  }

  function openEdit(task: CareTemplateTaskDTO) {
    setEditing(task);
    setDayAge(String(task.dayAge));
    setTitle(task.title);
    setCategory(task.category);
    setNotes(task.notes ?? '');
    setSheetOpen(true);
  }

  async function handleSave() {
    if (!farmId) return;
    const age = Number(dayAge);
    if (!title.trim() || !Number.isInteger(age) || age < 0) {
      notify('Renseignez un titre et un âge en jours valide.', 'error');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        dayAge: age,
        title: title.trim(),
        category,
        notes: notes.trim() || null
      };
      if (editing) {
        await updateCareTemplateTask(farmId, editing.id, payload);
        notify('Étape modifiée', 'success');
      } else {
        await createCareTemplateTask(farmId, payload);
        notify('Étape ajoutée au modèle', 'success');
      }
      await queryClient.invalidateQueries({ queryKey: ['care-template', farmId] });
      setSheetOpen(false);
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!farmId || !deleteTarget) return;
    try {
      await deleteCareTemplateTask(farmId, deleteTarget.id);
      await queryClient.invalidateQueries({ queryKey: ['care-template', farmId] });
      notify('Étape supprimée du modèle', 'success');
      setDeleteTarget(null);
    } catch (error) {
      notify(errorMessage(error), 'error');
    }
  }

  return (
    <>
      <SubHeader
        title="Modèle d’entretien"
        subtitle={`${items.length} étape${items.length > 1 ? 's' : ''} · reprise${items.length > 1 ? 's' : ''} par chaque nouveau lot`}
        onBack={() => navigate(backTo)}
        action={
          <Button icon={Plus} variant="secondary" onClick={openCreate}>
            Ajouter
          </Button>
        }
      />

      <div className="info-box">
        <Info size={20} />
        <span>
          Ces étapes sont ajoutées automatiquement à chaque nouveau lot. J+0 correspond au jour
          d’arrivée du lot. Modifiez ce programme librement : les lots déjà créés ne changent pas.
        </span>
      </div>

      <div className="care-template-toolbar">
        <strong>Programme type de la ferme</strong>
        <span>
          {items.length} étape{items.length > 1 ? 's' : ''}
        </span>
      </div>

      {tasks.isLoading ? (
        <p className="empty-inline">Chargement du modèle…</p>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Sprout}
          title="Modèle vide"
          text="Ajoutez des étapes pour qu’elles soient planifiées automatiquement dans vos nouveaux lots."
          onAction={openCreate}
        />
      ) : (
        <section className="care-list" aria-label="Étapes du modèle d’entretien">
          {ages.map((age) => (
            <div key={age} className="care-day-group">
              <div className="care-day-label">
                <strong>J+{age}</strong>
                <span>
                  {age === 0 ? 'Jour d’arrivée' : `${age} jour${age > 1 ? 's' : ''} après l’arrivée`}
                </span>
              </div>
              <div className="care-day-items">
                {grouped.get(age)?.map((task) => (
                  <article key={task.id} className="care-item">
                    <div className="care-item-body">
                      <div className="care-item-top">
                        <strong>{task.title}</strong>
                        <Badge tone={CATEGORY_TONE[task.category]}>
                          {translate(TREATMENT_TYPE_LABELS, task.category)}
                        </Badge>
                      </div>
                      {task.notes ? <p>{task.notes}</p> : null}
                    </div>
                    <div className="care-item-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label={`Modifier ${task.title}`}
                        onClick={() => openEdit(task)}
                      >
                        <Pencil size={17} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        aria-label={`Supprimer ${task.title}`}
                        onClick={() => setDeleteTarget(task)}
                      >
                        <Trash2 size={17} />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          ))}
        </section>
      )}

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? 'Modifier l’étape' : 'Nouvelle étape'}
      >
        <div className="form-stack sheet-form">
          <div className="two-cols">
            <Field
              label="Âge du lot"
              value={dayAge}
              onChange={(event) => setDayAge(event.target.value)}
              type="number"
              min={0}
              step="1"
              inputMode="numeric"
              unit="jours"
              required
            />
            <SelectField
              label="Catégorie"
              value={category}
              onChange={(value) => setCategory(value as CareCategory)}
              options={CATEGORY_OPTIONS}
            />
          </div>
          <Field
            label="Titre de l’étape"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Ex. Newcastle HB1"
            required
          />
          <label className="field" htmlFor="care-notes">
            <span className="field-label">Notes (facultatif)</span>
            <span className="field-control field-area">
              <textarea
                id="care-notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Mode d’administration, précautions…"
                rows={3}
              />
            </span>
          </label>
          <div className="sheet-actions">
            <Button variant="secondary" onClick={() => setSheetOpen(false)}>
              Annuler
            </Button>
            <Button icon={Check} loading={saving} onClick={() => void handleSave()}>
              {editing ? 'Enregistrer' : 'Ajouter l’étape'}
            </Button>
          </div>
        </div>
      </Sheet>

      <Sheet
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Supprimer cette étape ?"
      >
        <div className="confirm-sheet">
          <div className="confirm-icon danger">
            <Trash2 size={26} />
          </div>
          <p>
            « {deleteTarget?.title} » sera retiré du modèle. Les événements déjà planifiés dans
            les lots existants ne sont pas supprimés.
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
    </>
  );
}
