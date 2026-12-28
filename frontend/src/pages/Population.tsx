import { useQuery } from '@tanstack/react-query';
import type { CSSProperties } from 'react';
import {
  Bird,
  ChevronRight,
  HandCoins,
  HeartCrack,
  Info,
  Plus,
  SearchX
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { PopulationOverviewDTO } from '@goliath/shared';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { SectionTitle } from '../components/ui/SectionTitle';
import { SkeletonCard } from '../components/ui/Skeleton';
import { useSelectedFarm } from '../hooks/useSelectedFarm';
import { getPopulationOverview } from '../services/populationRepository';
import { batchStatusMeta } from '../utils/batchUtils';
import { formatNumber } from '../utils/dateUtils';

function countLabel(count: number, singular: string, plural = `${singular}s`): string {
  return `${formatNumber(count, 0)} ${count > 1 ? plural : singular}`;
}

export function Population() {
  const { farmId } = useSelectedFarm();
  const navigate = useNavigate();

  const overview = useQuery({
    queryKey: ['population', farmId],
    queryFn: () => getPopulationOverview(farmId as string),
    enabled: Boolean(farmId)
  });

  const data = overview.data as PopulationOverviewDTO | undefined;
  const groups = data?.groups ?? [];
  const totals = data?.totals;
  const activeGroups = groups.filter((group) => group.batch.currentCount > 0).length;

  function goAdd() {
    navigate('/batches/new?existing=1');
  }

  return (
    <>
      <PageHeader
        title="Cheptel"
        subtitle={
          totals
            ? `${countLabel(totals.remaining, 'animal restant', 'animaux restants')} · ${countLabel(totals.groups, 'groupe')}`
            : 'Animaux déjà présents et sorties d’effectif'
        }
        action={
          <Button icon={Plus} variant="secondary" onClick={goAdd}>
            Ajouter
          </Button>
        }
      />

      {overview.isLoading ? <SkeletonCard /> : null}

      {overview.isError ? (
        <p className="empty-inline">
          Impossible de charger le cheptel. Vérifiez votre connexion puis réessayez.
        </p>
      ) : null}

      {totals && groups.length > 0 ? (
        <>
          <div className="detail-hero">
            <div>
              <span>Animaux restants</span>
              <strong>{formatNumber(totals.remaining, 0)}</strong>
              <small>sur {formatNumber(totals.initial, 0)} enregistrés au départ</small>
            </div>
            <Badge tone={totals.remaining > 0 ? 'success' : 'neutral'}>
              <Bird size={13} />
              {countLabel(activeGroups, 'groupe actif', 'groupes actifs')}
            </Badge>
          </div>

          <div className="population-stats" aria-label="Bilan des sorties">
            <div className="sale">
              <span className="population-stat-icon">
                <HandCoins size={17} />
              </span>
              <strong>{formatNumber(totals.sold, 0)}</strong>
              <span>Vendus</span>
            </div>
            <div className="death">
              <span className="population-stat-icon">
                <HeartCrack size={17} />
              </span>
              <strong>{formatNumber(totals.deaths, 0)}</strong>
              <span>Décès</span>
            </div>
            <div className="loss">
              <span className="population-stat-icon">
                <SearchX size={17} />
              </span>
              <strong>{formatNumber(totals.losses, 0)}</strong>
              <span>Pertes</span>
            </div>
            <div className="remaining">
              <span className="population-stat-icon">
                <Bird size={17} />
              </span>
              <strong>{formatNumber(totals.remaining, 0)}</strong>
              <span>Restants</span>
            </div>
          </div>
        </>
      ) : null}

      <section>
        <SectionTitle
          eyebrow="Effectifs"
          title="Groupes d’animaux"
          action={
            groups.length > 0 ? (
              <span className="muted-count">{countLabel(groups.length, 'groupe')}</span>
            ) : undefined
          }
        />

        {!overview.isLoading && data && groups.length === 0 ? (
          <EmptyState
            icon={Bird}
            title="Aucun animal enregistré"
            text="Ajoutez les poules ou autres animaux déjà présents à la ferme pour suivre leur effectif restant."
            actionLabel="Ajouter des animaux"
            onAction={goAdd}
          />
        ) : null}

        {groups.map((group, index) => {
          const meta = batchStatusMeta(group.batch.status, {
            isExisting: group.batch.isExisting,
            currentCount: group.batch.currentCount
          });
          const percent =
            group.batch.initialCount > 0
              ? Math.max(
                  0,
                  Math.min(100, Math.round((group.batch.currentCount / group.batch.initialCount) * 100))
                )
              : 0;
          return (
            <button
              type="button"
              className="lot-card population-card stagger-item"
              key={group.batch.id}
              style={{ '--i': Math.min(index, 5) } as CSSProperties}
              onClick={() =>
                navigate(`/population/${group.batch.id}`, { state: { from: '/population' } })
              }
            >
              <div className="lot-card-top">
                <div className="lot-symbol">
                  <Bird size={23} />
                </div>
                <div>
                  <strong>{group.batch.code}</strong>
                  <span>
                    {group.batch.breed}
                    {group.houseName ? ` · ${group.houseName}` : ''}
                  </span>
                </div>
                <Badge tone={meta.tone}>{meta.label}</Badge>
              </div>

              <div className="population-card-count">
                <div>
                  <strong>{formatNumber(group.batch.currentCount, 0)}</strong>
                  <span>restants sur {formatNumber(group.batch.initialCount, 0)}</span>
                </div>
                <div
                  className="lot-progress"
                  role="progressbar"
                  aria-label="Part de l’effectif restante"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                >
                  <span style={{ width: `${percent}%` }} />
                </div>
              </div>

              <div className="population-card-exits">
                <span className="sale">
                  <HandCoins size={15} />
                  {formatNumber(group.sold, 0)} vendu{group.sold > 1 ? 's' : ''}
                </span>
                <span className="death">
                  <HeartCrack size={15} />
                  {formatNumber(group.deaths, 0)} décès
                </span>
                <span className="loss">
                  <SearchX size={15} />
                  {formatNumber(group.losses, 0)} perte{group.losses > 1 ? 's' : ''}
                </span>
                <ChevronRight size={18} aria-hidden="true" />
              </div>
            </button>
          );
        })}
      </section>

      <div className="info-box">
        <Info size={20} />
        <span>
          Chaque vente, décès ou perte met à jour l’effectif restant. Une erreur ? Ouvrez un
          groupe pour annuler une sortie et rétablir l’effectif.
        </span>
      </div>
    </>
  );
}
