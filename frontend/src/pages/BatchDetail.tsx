import { useQuery } from '@tanstack/react-query';
import { useNavigate, useParams, Link } from 'react-router-dom';
import {
  BarChart3,
  ChevronRight,
  Egg,
  Syringe,
  Thermometer,
  TriangleAlert,
  Wheat
} from 'lucide-react';
import { BATCH_STATUS_LABELS, translate, type BatchDTO } from '@goliath/shared';
import { WeightGrowthChart } from '../components/charts/WeightGrowthChart';
import { Badge } from '../components/ui/Badge';
import { SectionTitle } from '../components/ui/SectionTitle';
import { SkeletonCard } from '../components/ui/Skeleton';
import { SubHeader } from '../components/ui/PageHeader';
import { useDailyLogs } from '../hooks/useDailyLogs';
import { useSelectedFarm } from '../hooks/useSelectedFarm';
import { getBatch, listHouses } from '../services/batchRepository';
import { listVaccines } from '../services/vaccineRepository';
import { ageInDays, formatDate, formatNumber } from '../utils/dateUtils';

export function BatchDetail() {
  const { batchId } = useParams<{ batchId: string }>();
  const { farmId } = useSelectedFarm();
  const navigate = useNavigate();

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
        subtitle={`${batch.breed} · ${translate(BATCH_STATUS_LABELS, batch.status)}`}
        onBack={() => navigate(-1)}
        action={
          <Link className="icon-btn" to={`/entry?batch=${batch.id}`} aria-label="Saisir aujourd’hui">
            <BarChart3 size={21} />
          </Link>
        }
      />

      <div className="detail-hero">
        <div>
          <span>Effectif actuel</span>
          <strong>{formatNumber(batch.currentCount, 0)}</strong>
          <small>sur {formatNumber(batch.initialCount, 0)} sujets initiaux</small>
        </div>
        <Badge
          tone={
            batch.status === 'BROODING'
              ? 'success'
              : batch.status === 'GROWING'
                ? 'info'
                : batch.status === 'SOLD'
                  ? 'warning'
                  : 'neutral'
          }
        >
          {translate(BATCH_STATUS_LABELS, batch.status)}
        </Badge>
      </div>

      <div className="detail-grid">
        <div>
          <span>Âge</span>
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
          <span>Voir les vaccins</span>
        </Link>
        <Link to={`/entry?batch=${batch.id}`} className="btn btn-primary">
          <BarChart3 size={19} />
          <span>Saisir aujourd’hui</span>
        </Link>
      </div>
    </>
  );
}
