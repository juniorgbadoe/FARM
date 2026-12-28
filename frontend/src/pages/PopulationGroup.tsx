import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bird,
  Check,
  ClipboardList,
  HandCoins,
  HeartCrack,
  Info,
  SearchX,
  Undo2,
  type LucideIcon
} from 'lucide-react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  POPULATION_MOVEMENT_LABELS,
  POPULATION_MOVEMENT_TYPES,
  translate,
  type DailyLossDTO,
  type PopulationGroupDetailDTO,
  type PopulationMovementDTO,
  type PopulationMovementType
} from '@goliath/shared';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { SectionTitle } from '../components/ui/SectionTitle';
import { Sheet } from '../components/ui/Sheet';
import { SkeletonCard } from '../components/ui/Skeleton';
import { SubHeader } from '../components/ui/PageHeader';
import { useToast } from '../components/ui/Toast';
import { errorMessage } from '../config/api';
import { useSelectedFarm } from '../hooks/useSelectedFarm';
import {
  createPopulationMovement,
  deletePopulationMovement,
  getPopulationGroup
} from '../services/populationRepository';
import { batchStatusMeta } from '../utils/batchUtils';
import { cn } from '../utils/cn';
import { formatDate, formatNumber, todayISO } from '../utils/dateUtils';

interface MovementMeta {
  icon: LucideIcon;
  hint: string;
  notePlaceholder: string;
  sheetTitle: string;
  submitLabel: string;
  successLabel: string;
}

const MOVEMENT_META: Record<PopulationMovementType, MovementMeta> = {
  SALE: {
    icon: HandCoins,
    hint: 'Vendus au marché, à un client ou à un autre éleveur.',
    notePlaceholder: 'Acheteur, prix, marché…',
    sheetTitle: 'Enregistrer une vente',
    submitLabel: 'Enregistrer la vente',
    successLabel: 'Vente enregistrée'
  },
  DEATH: {
    icon: HeartCrack,
    hint: 'Décès constaté en dehors de la saisie quotidienne.',
    notePlaceholder: 'Cause probable…',
    sheetTitle: 'Enregistrer un décès',
    submitLabel: 'Enregistrer le décès',
    successLabel: 'Décès enregistré'
  },
  LOSS: {
    icon: SearchX,
    hint: 'Vol, prédation, disparition ou animal égaré.',
    notePlaceholder: 'Circonstances…',
    sheetTitle: 'Enregistrer une perte',
    submitLabel: 'Enregistrer la perte',
    successLabel: 'Perte enregistrée'
  }
};

const SORTIE_PARAM: Record<string, PopulationMovementType> = {
  vente: 'SALE',
  deces: 'DEATH',
  perte: 'LOSS'
};

function subjects(count: number): string {
  return `${formatNumber(count, 0)} sujet${count > 1 ? 's' : ''}`;
}

type HistoryItem =
  | { kind: 'movement'; date: string; createdAt: string; movement: PopulationMovementDTO }
  | { kind: 'daily'; date: string; createdAt: string; loss: DailyLossDTO };

export function PopulationGroup() {
  const { batchId } = useParams<{ batchId: string }>();
  const { farmId } = useSelectedFarm();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const backTo = (location.state as { from?: string } | null)?.from ?? '/population';

  const group = useQuery({
    queryKey: ['population-group', farmId, batchId],
    queryFn: () => getPopulationGroup(farmId as string, batchId as string),
    enabled: Boolean(farmId && batchId)
  });

  const data = group.data as PopulationGroupDetailDTO | undefined;
  const batch = data?.batch;
  const summary = data?.summary;

  const [sheetOpen, setSheetOpen] = useState(false);
  const [type, setType] = useState<PopulationMovementType>('SALE');
  const [quantity, setQuantity] = useState('1');
  const [date, setDate] = useState(todayISO());
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PopulationMovementDTO | null>(null);
  const [deleting, setDeleting] = useState(false);

  const remaining = batch?.currentCount ?? 0;

  function openMovement(nextType: PopulationMovementType) {
    setType(nextType);
    setQuantity('1');
    setDate(todayISO());
    setNote('');
    setSheetOpen(true);
  }

  // Ouverture directe depuis la fiche d'un lot : /population/:id?sortie=vente
  useEffect(() => {
    const action = params.get('sortie');
    if (!action || !data || data.batch.currentCount === 0) return;
    const nextType = SORTIE_PARAM[action];
    if (nextType) openMovement(nextType);
    const nextParams = new URLSearchParams(params);
    nextParams.delete('sortie');
    // Conserve l'écran d'origine pour que la flèche retour reste cohérente.
    setParams(nextParams, { replace: true, state: location.state });
  }, [params, data, setParams, location.state]);

  const parsedQty = Number(quantity);
  const qtyValid = Number.isInteger(parsedQty) && parsedQty >= 1;
  const qtyError = !quantity
    ? 'Indiquez un nombre de sujets'
    : !qtyValid
      ? 'Nombre entier positif requis'
      : parsedQty > remaining
        ? `Il ne reste que ${subjects(remaining)}`
        : undefined;
  const nextRemaining = qtyValid && !qtyError ? remaining - parsedQty : remaining;
  const canSubmit = qtyValid && !qtyError && Boolean(date);
  const meta = MOVEMENT_META[type];

  async function invalidateAll() {
    if (!farmId || !batchId) return;
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['population', farmId] }),
      queryClient.invalidateQueries({ queryKey: ['population-group', farmId, batchId] }),
      queryClient.invalidateQueries({ queryKey: ['batches', farmId] }),
      queryClient.invalidateQueries({ queryKey: ['batch', farmId, batchId] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard', farmId] })
    ]);
  }

  async function handleSave() {
    if (!farmId || !batchId) return;
    if (!canSubmit) {
      notify('Vérifiez le nombre de sujets et la date.', 'error');
      return;
    }
    setSaving(true);
    try {
      const result = await createPopulationMovement(farmId, batchId, {
        type,
        quantity: parsedQty,
        date,
        note: note.trim() || null
      });
      await invalidateAll();
      notify(
        `${meta.successLabel} · ${subjects(result.batch.currentCount)} restant${
          result.batch.currentCount > 1 ? 's' : ''
        }`,
        'success'
      );
      setSheetOpen(false);
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!farmId || !batchId || !deleteTarget) return;
    setDeleting(true);
    try {
      const restored = remaining + deleteTarget.quantity;
      await deletePopulationMovement(farmId, batchId, deleteTarget.id);
      await invalidateAll();
      notify(`Sortie annulée · effectif rétabli à ${subjects(restored)}`, 'success');
      setDeleteTarget(null);
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setDeleting(false);
    }
  }

  if (group.isLoading) {
    return (
      <>
        <SubHeader title="Groupe" subtitle="Chargement…" onBack={() => navigate(backTo)} />
        <SkeletonCard />
      </>
    );
  }

  if (!data || !batch || !summary) {
    return (
      <>
        <SubHeader
          title="Groupe introuvable"
          subtitle="Ce groupe n’est pas disponible"
          onBack={() => navigate(backTo)}
        />
        <p className="empty-inline">
          Vérifiez votre connexion ou revenez au cheptel pour choisir un autre groupe.
        </p>
      </>
    );
  }

  const statusMeta = batchStatusMeta(batch.status, {
    isExisting: batch.isExisting,
    currentCount: batch.currentCount
  });
  const empty = batch.currentCount === 0;

  const history: HistoryItem[] = [
    ...data.movements.map((movement) => ({
      kind: 'movement' as const,
      date: movement.date,
      createdAt: movement.createdAt,
      movement
    })),
    ...data.dailyLosses.map((loss) => ({
      kind: 'daily' as const,
      date: loss.date,
      createdAt: '',
      loss
    }))
  ].sort(
    (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
  );

  return (
    <>
      <SubHeader
        title={batch.code}
        subtitle={`${batch.breed}${data.houseName ? ` · ${data.houseName}` : ''}`}
        onBack={() => navigate(backTo)}
        action={
          <Link
            to={`/batches/${batch.id}`}
            state={{ from: location.pathname + location.search }}
            className="icon-btn"
            aria-label="Voir la fiche du lot"
          >
            <ClipboardList size={20} />
          </Link>
        }
      />

      <div className="detail-hero">
        <div>
          <span>Animaux restants</span>
          <strong>{formatNumber(batch.currentCount, 0)}</strong>
          <small>
            sur {formatNumber(batch.initialCount, 0)}{' '}
            {batch.isExisting ? 'animaux enregistrés' : 'sujets initiaux'}
          </small>
        </div>
        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
      </div>

      <div className="three-stats pop-stats pop-stats-hero" aria-label="Détail des sorties">
        <div className="sale">
          <HandCoins size={19} />
          <strong>{formatNumber(summary.sold, 0)}</strong>
          <span>Vendus</span>
        </div>
        <div className="death">
          <HeartCrack size={19} />
          <strong>{formatNumber(summary.deaths, 0)}</strong>
          <span>Décès</span>
        </div>
        <div className="loss">
          <SearchX size={19} />
          <strong>{formatNumber(summary.losses, 0)}</strong>
          <span>Pertes</span>
        </div>
      </div>
      <p className="population-note">
        {summary.exits > 0
          ? `${subjects(summary.exits)} sortis au total${
              summary.dailyLosses > 0
                ? `, dont ${subjects(summary.dailyLosses)} via les saisies quotidiennes`
                : ''
            }.`
          : 'Aucune sortie enregistrée : l’effectif est complet.'}
      </p>

      {empty ? (
        <div className="info-box">
          <Info size={20} />
          <span>
            Il ne reste aucun animal dans ce groupe. Annulez une sortie ci-dessous pour rétablir
            l’effectif.
          </span>
        </div>
      ) : (
        <div className="pop-actions">
          {POPULATION_MOVEMENT_TYPES.map((movementType) => {
            const item = MOVEMENT_META[movementType];
            const Icon = item.icon;
            return (
              <Button
                key={movementType}
                icon={Icon}
                variant={movementType === 'SALE' ? 'primary' : 'secondary'}
                onClick={() => openMovement(movementType)}
              >
                {translate(POPULATION_MOVEMENT_LABELS, movementType)}
              </Button>
            );
          })}
        </div>
      )}

      <section>
        <SectionTitle
          eyebrow="Suivi"
          title="Historique des sorties"
          action={
            history.length > 0 ? (
              <span className="muted-count">{formatNumber(history.length, 0)}</span>
            ) : undefined
          }
        />
        {history.length === 0 ? (
          <div className="activity-list">
            <div>
              <span className="activity-icon">
                <Bird size={18} />
              </span>
              <div>
                <strong>Aucune sortie enregistrée</strong>
                <span>Enregistrez une vente, un décès ou une perte pour suivre l’effectif.</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="movement-list">
            {history.map((item) => {
              if (item.kind === 'daily') {
                const { loss } = item;
                const details = [
                  loss.mortality > 0 ? `mortalité : ${formatNumber(loss.mortality, 0)}` : null,
                  loss.culling > 0 ? `élimination : ${formatNumber(loss.culling, 0)}` : null,
                  loss.cause
                ]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <article key={`daily-${loss.id}`} className="movement-item">
                    <span className="movement-icon daily">
                      <ClipboardList size={18} />
                    </span>
                    <div className="movement-body">
                      <strong>Saisie quotidienne</strong>
                      <span>
                        {formatDate(loss.date)}
                        {details ? ` · ${details}` : ''}
                      </span>
                    </div>
                    <span className="movement-tag" aria-hidden="true">
                      −{formatNumber(loss.mortality + loss.culling, 0)}
                    </span>
                  </article>
                );
              }

              const { movement } = item;
              const movementMeta = MOVEMENT_META[movement.type];
              const Icon = movementMeta.icon;
              const label = translate(POPULATION_MOVEMENT_LABELS, movement.type);
              return (
                <article key={movement.id} className="movement-item">
                  <span className={cn('movement-icon', movement.type.toLowerCase())}>
                    <Icon size={18} />
                  </span>
                  <div className="movement-body">
                    <strong>
                      {label} · {subjects(movement.quantity)}
                    </strong>
                    <span>
                      {formatDate(movement.date)}
                      {movement.note ? ` · ${movement.note}` : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="movement-undo"
                    onClick={() => setDeleteTarget(movement)}
                    aria-label={`Annuler : ${label} de ${subjects(movement.quantity)} du ${formatDate(movement.date)}`}
                  >
                    <Undo2 size={15} />
                    Annuler
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className="action-row">
        <Link to={`/batches/${batch.id}`} className="btn btn-secondary">
          <ArrowLeft size={19} />
          <span>Fiche du lot</span>
        </Link>
        <Link to="/population" className="btn btn-primary">
          <Bird size={19} />
          <span>Tout le cheptel</span>
        </Link>
      </div>

      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title={meta.sheetTitle}>
        <div className="form-stack sheet-form movement-form">
          <div className="type-picker" role="group" aria-label="Type de sortie">
            {POPULATION_MOVEMENT_TYPES.map((movementType) => {
              const item = MOVEMENT_META[movementType];
              const Icon = item.icon;
              return (
                <button
                  key={movementType}
                  type="button"
                  className={cn(
                    'type-option',
                    movementType.toLowerCase(),
                    movementType === type && 'active'
                  )}
                  aria-pressed={movementType === type}
                  onClick={() => setType(movementType)}
                >
                  <Icon size={18} />
                  <span>{translate(POPULATION_MOVEMENT_LABELS, movementType)}</span>
                </button>
              );
            })}
          </div>
          <p className="movement-hint">{meta.hint}</p>

          <div className="two-cols">
            <Field
              label="Nombre de sujets"
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
              type="number"
              min={1}
              max={Math.max(remaining, 1)}
              step="1"
              inputMode="numeric"
              unit="sujets"
              error={qtyError}
              required
            />
            <Field
              label="Date de la sortie"
              value={date}
              onChange={(event) => setDate(event.target.value)}
              type="date"
              max={todayISO()}
              required
            />
          </div>

          <div className={cn('movement-preview', qtyError && 'invalid')}>
            <span>
              Actuel <strong>{formatNumber(remaining, 0)}</strong>
            </span>
            <span className="movement-preview-arrow" aria-hidden="true">
              →
            </span>
            <span>
              Après sortie{' '}
              <strong>{qtyError || !canSubmit ? '—' : formatNumber(nextRemaining, 0)}</strong>
            </span>
          </div>

          <label className="field" htmlFor="movement-note">
            <span className="field-label">Note (facultatif)</span>
            <span className="field-control field-area">
              <textarea
                id="movement-note"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={meta.notePlaceholder}
                maxLength={255}
                rows={3}
              />
            </span>
          </label>

          <div className="sheet-actions">
            <Button variant="secondary" onClick={() => setSheetOpen(false)}>
              Annuler
            </Button>
            <Button
              icon={Check}
              loading={saving}
              disabled={!canSubmit}
              onClick={() => void handleSave()}
            >
              {meta.submitLabel}
            </Button>
          </div>
        </div>
      </Sheet>

      <Sheet
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Annuler cette sortie ?"
      >
        <div className="confirm-sheet">
          <div className="confirm-icon">
            <Undo2 size={26} />
          </div>
          <p>
            {deleteTarget
              ? `La sortie de ${subjects(deleteTarget.quantity)} du ${formatDate(
                  deleteTarget.date
                )} (${translate(
                  POPULATION_MOVEMENT_LABELS,
                  deleteTarget.type
                ).toLowerCase()}) sera annulée. L’effectif passera de ${formatNumber(
                  remaining,
                  0
                )} à ${subjects(remaining + deleteTarget.quantity)}.`
              : ''}
          </p>
          <div>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
              Fermer
            </Button>
            <Button loading={deleting} onClick={() => void handleDelete()}>
              Rétablir l’effectif
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
