import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams, Link, useLocation } from 'react-router-dom';
import {
  BarChart3,
  ChevronRight,
  Egg,
  HandCoins,
  HeartCrack,
  SearchX,
  Syringe,
  Thermometer,
  TriangleAlert,
  Wheat
} from 'lucide-react';
import type { BatchDTO } from '@goliath/shared';
import { WeightGrowthChart } from '../components/charts/WeightGrowthChart';
import { Badge } from '../components/ui/Badge';
import { SectionTitle } from '../components/ui/SectionTitle';
import { SkeletonCard } from '../components/ui/Skeleton';
import { SubHeader } from '../components/ui/PageHeader';
import { useDailyLogs } from '../hooks/useDailyLogs';
import { useDailyEntry } from '../hooks/useDailyEntry';
import { useSelectedFarm } from '../hooks/useSelectedFarm';
import { getBatch, listHouses } from '../services/batchRepository';
import { getPopulationGroup } from '../services/populationRepository';
import { listVaccines } from '../services/vaccineRepository';
import { batchStatusMeta } from '../utils/batchUtils';
import { ageInDays, formatDate, formatNumber } from '../utils/dateUtils';

export function BatchDetail() {
  const { batchId } = useParams<{ batchId: string }>();
  const { farmId } = useSelectedFarm();
  const { openEntry } = useDailyEntry();
  const navigate = useNavigate();
  const location = useLocation();

  const batchQuery = useQuery({
    queryKey: ['batch', farmId, batchId],
    queryFn: () => getBatch(farmId as string, batchId as string),
    enabled: Boolean(farmId && batchId)
  });
  const logs = useDailyLogs(farmId, batchId ?? null);
  const vaccines = useQuery({
    queryKey: ['vaccines', farmId, batchId],
    queryFn: () => listVaccines(farmId as string, batchId as string),
    enabled: Boolean(farmId && batchId)
  });
  const houses = useQuery({
    queryKey: ['houses', farmId],
    queryFn: () => listHouses(farmId as string),
    enabled: Boolean(farmId)
  });
  const population = useQuery({
    queryKey: ['population-group', farmId, batchId],
    queryFn: () => getPopulationGroup(farmId as string, batchId as string),
    enabled: Boolean(farmId && batchId)
  });

  const batch = batchQuery.data as BatchDTO | undefined;

  if (batchQuery.isLoading) {
    return (
      <>
        <SubHeader title="Lot" subtitle="Chargement…" onBack={() => navigate(-1)} />
        <SkeletonCard />
      </>
    );
  }

  if (!batch) {
    return (
      <>
        <SubHeader title="Lot introuvable" subtitle="Ce lot n’est pas disponible" onBack={() => navigate(-1)} />
        <p className="empty-inline">Vérifiez votre connexion ou revenez au tableau de bord.</p>
      </>
    );
  }

  const house = houses.data?.find((item) => item.id === batch.houseId);
  const age = ageInDays(batch.arrivalDate);
  const statusMeta = batchStatusMeta(batch.status, {
    isExisting: batch.isExisting,
    currentCount: batch.currentCount
  });
  const summary = population.data?.summary;
  const latestLog = logs.data?.[0];
  const nextVaccine = (vaccines.data ?? [])
    .filter((item) => item.status === 'SCHEDULED')
    .sort((a, b) => a.dayAge - b.dayAge)[0];
  const weightPoints = (logs.data ?? []).map((log) => ({
    date: log.date,
    avgWeightG: log.avgWeightG ?? null
  }));

  return (
    <>
      <SubHeader
        title={batch.code}
        subtitle={`${batch.breed} · ${statusMeta.label}`}
        onBack={() => navigate(-1)}
        action={
          <button
            type="button"
            className="icon-btn"
            onClick={() => openEntry(batch.id)}
            aria-label="Saisir aujourd’hui"
          >
            <BarChart3 size={21} />
          </button>
        }
      />

      <div className="detail-hero">
        <div>
          <span>Effectif actuel</span>
          <strong>{formatNumber(batch.currentCount, 0)}</strong>
          <small>
            sur {formatNumber(batch.initialCount, 0)}{' '}
            {batch.isExisting ? 'animaux enregistrés' : 'sujets initiaux'}
          </small>
        </div>
        <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
      </div>

      <div className="detail-grid">
        <div>
          <span>{batch.isExisting ? 'Présents depuis' : 'Âge'}</span>
          <strong>{age} jours</strong>
        </div>
        <div>
          <span>Bâtiment</span>
          <strong>{house?.name ?? 'Non renseigné'}</strong>
        </div>
        <div>
          <span>Densité</span>
          <strong>
            {house?.surfaceSqm
              ? `${formatNumber(batch.currentCount / house.surfaceSqm, 1)} / m²`
              : '—'}
          </strong>
        </div>
        <div>
          <span>Poids moyen</span>
          <strong>
            {latestLog?.avgWeightG ? `${formatNumber(latestLog.avgWeightG, 0)} g` : '—'}
          </strong>
        </div>
      </div>

      <section>
        <SectionTitle
          eyebrow="Cheptel"
          title="Effectif & sorties"
          action={
            <Link
              className="text-btn"
              to={`/population/${batch.id}`}
              state={{ from: location.pathname }}
            >
              Gérer les sorties <ChevronRight size={16} />
            </Link>
          }
        />
        <div className="three-stats pop-stats" aria-label="Détail des sorties">
          <div className="sale">
            <HandCoins size={19} />
            <strong>{summary ? formatNumber(summary.sold, 0) : '—'}</strong>
            <span>Vendus</span>
          </div>
          <div className="death">
            <HeartCrack size={19} />
            <strong>{summary ? formatNumber(summary.deaths, 0) : '—'}</strong>
            <span>Décès</span>
          </div>
          <div className="loss">
            <SearchX size={19} />
            <strong>{summary ? formatNumber(summary.losses, 0) : '—'}</strong>
            <span>Pertes</span>
          </div>
        </div>
        {summary ? (
          <p className="population-note">
            {summary.exits > 0
              ? `${formatNumber(summary.exits, 0)} sortie${summary.exits > 1 ? 's' : ''} depuis le départ · ${formatNumber(summary.remaining, 0)} restant${summary.remaining > 1 ? 's' : ''}.`
              : 'Aucune sortie enregistrée pour l’instant.'}
          </p>
        ) : null}
        {batch.currentCount > 0 ? (
          <div className="care-links">
            <Link
              className="care-link"
              to={`/population/${batch.id}?sortie=vente`}
              state={{ from: location.pathname }}
            >
              <HandCoins size={16} />
              Enregistrer une sortie
            </Link>
          </div>
        ) : null}
      </section>

      <section>
        <SectionTitle eyebrow="Performance" title="Croissance" />
        <WeightGrowthChart logs={weightPoints} />
      </section>

      <section>
        <SectionTitle eyebrow="Aujourd’hui" title="Résumé sanitaire" />
        <div className="three-stats">
          <div>
            <TriangleAlert size={19} />
            <strong>{latestLog ? formatNumber(latestLog.mortality, 0) : '0'}</strong>
            <span>Mortalité</span>
          </div>
          <div>
            <Thermometer size={19} />
            <strong>
              {latestLog?.temperatureC != null
                ? `${formatNumber(latestLog.temperatureC, 1)}°`
                : '—'}
            </strong>
            <span>Température</span>
          </div>
          <div>
            <Wheat size={19} />
            <strong>{latestLog ? `${formatNumber(latestLog.feedKg, 1)} kg` : '—'}</strong>
            <span>Provende</span>
          </div>
        </div>
      </section>

      <section>
        <SectionTitle eyebrow="Suivi" title="Dernières activités" />
        <div className="activity-list">
          {latestLog ? (
            <div>
              <span className="activity-icon">
                <BarChart3 size={18} />
              </span>
              <div>
                <strong>Saisie quotidienne</strong>
                <span>
                  {formatDate(latestLog.date)} · {formatNumber(latestLog.feedKg, 1)} kg de provende
                </span>
              </div>
              <ChevronRight size={18} />
            </div>
          ) : null}
          {nextVaccine ? (
            <div>
              <span className="activity-icon">
                <Syringe size={18} />
              </span>
              <div>
                <strong>{nextVaccine.diseaseName}</strong>
                <span>
                  Prévu à J+{nextVaccine.dayAge} · {formatDate(nextVaccine.scheduledDate)}
                </span>
              </div>
              <ChevronRight size={18} />
            </div>
          ) : null}
          {latestLog && latestLog.mortality > 0 ? (
            <div>
              <span className="activity-icon warning">
                <TriangleAlert size={18} />
              </span>
              <div>
                <strong>Alerte mortalité</strong>
                <span>{latestLog.mortality} décès signalés</span>
              </div>
              <ChevronRight size={18} />
            </div>
          ) : null}
          {!latestLog && !nextVaccine ? (
            <div>
              <span className="activity-icon">
                <Egg size={18} />
              </span>
              <div>
                <strong>Aucune activité récente</strong>
                <span>Commencez par une saisie quotidienne.</span>
              </div>
              <ChevronRight size={18} />
            </div>
          ) : null}
        </div>
      </section>

      <div className="action-row">
        <Link to={`/vaccines?batch=${batch.id}`} className="btn btn-secondary">
          <Syringe size={19} />
          <span>Voir l’entretien</span>
        </Link>
        <button type="button" className="btn btn-primary" onClick={() => openEntry(batch.id)}>
          <BarChart3 size={19} />
          <span>Saisir aujourd’hui</span>
        </button>
      </div>
    </>
  );
}
