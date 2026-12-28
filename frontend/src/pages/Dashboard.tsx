import { useQuery } from '@tanstack/react-query';
import { useState, type CSSProperties, type FormEvent } from 'react';
import {
  Bird,
  Check,
  ChevronRight,
  Egg,
  Info,
  Plus,
  Sprout,
  TriangleAlert,
  Warehouse,
  Wheat,
  Wifi,
  WifiOff,
  type LucideIcon
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import type { BatchDTO, DashboardDTO } from '@goliath/shared';
import { Header } from '../components/common/Header';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Field } from '../components/ui/Field';
import { SectionTitle } from '../components/ui/SectionTitle';
import { Sheet } from '../components/ui/Sheet';
import { SkeletonCard } from '../components/ui/Skeleton';
import { useToast } from '../components/ui/Toast';
import { errorMessage } from '../config/api';
import { useAuth } from '../hooks/useAuth';
import { useBatches } from '../hooks/useBatches';
import { useDailyEntry } from '../hooks/useDailyEntry';
import { useSelectedFarm } from '../hooks/useSelectedFarm';
import { useSync } from '../hooks/useSync';
import { listHouses } from '../services/batchRepository';
import { getDashboard } from '../services/dashboardRepository';
import { createFarm } from '../services/farmRepository';
import { batchStatusMeta } from '../utils/batchUtils';
import { ageInDays, formatDate, formatNumber, todayISO } from '../utils/dateUtils';

const alertTone: Record<string, string> = {
  DANGER: 'danger',
  WARNING: 'warning',
  INFO: 'info'
};

export function Dashboard() {
  const { user, refreshUser } = useAuth();
  const { farms, farmId, setFarmId } = useSelectedFarm();
  const { online } = useSync();
  const { notify } = useToast();
  const { openEntry } = useDailyEntry();
  const navigate = useNavigate();

  const [farmSheet, setFarmSheet] = useState(false);
  const [newFarm, setNewFarm] = useState('');
  const [creatingFarm, setCreatingFarm] = useState(false);

  const dashboard = useQuery({
    queryKey: ['dashboard', farmId],
    queryFn: () => getDashboard(farmId),
    enabled: Boolean(farmId)
  });

  const batches = useBatches(farmId);
  const houses = useQuery({
    queryKey: ['houses', farmId],
    queryFn: () => listHouses(farmId),
    enabled: Boolean(farmId)
  });

  const data = dashboard.data as DashboardDTO | undefined;
  const loading = Boolean(farmId) && (dashboard.isLoading || batches.isLoading);

  async function handleCreateFarm(event: FormEvent) {
    event.preventDefault();
    if (!newFarm.trim()) return;
    setCreatingFarm(true);
    try {
      const farm = await createFarm(newFarm.trim());
      await refreshUser();
      setFarmId(farm.id);
      setNewFarm('');
      setFarmSheet(false);
      notify('Ferme créée', 'success');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setCreatingFarm(false);
    }
  }

  function houseName(batch: BatchDTO): string {
    if (!batch.houseId) return 'Sans bâtiment';
    return houses.data?.find((house) => house.id === batch.houseId)?.name ?? 'Bâtiment';
  }

  if (farms.length === 0) {
    return (
      <>
        <Header
          onFarm={() => notify('Créez d’abord votre ferme')}
          onNotify={() => notify('Aucune nouvelle notification')}
        />
        <div className="welcome-row">
          <div>
            <p>Bienvenue, {user?.name?.split(' ')[0] ?? 'éleveur'}</p>
            <h1>Créons votre première ferme.</h1>
          </div>
        </div>
        <section className="form-card">
          <SectionTitle eyebrow="Démarrage" title="Votre exploitation" />
          <p className="muted-copy">
            Renseignez le nom de votre ferme pour commencer à enregistrer vos lots.
          </p>
          <form onSubmit={handleCreateFarm} className="form-stack">
            <Field
              label="Nom de la ferme"
              value={newFarm}
              onChange={(event) => setNewFarm(event.target.value)}
              placeholder="Ma Ferme Ma Passion"
              required
              minLength={2}
            />
            <Button type="submit" loading={creatingFarm} icon={Sprout}>
              Créer ma ferme
            </Button>
          </form>
        </section>
      </>
    );
  }

  return (
    <>
      <Header
        onFarm={() => setFarmSheet(true)}
        onNotify={() => notify('Aucune nouvelle notification')}
      />

      <section className="welcome-row">
        <div>
          <p>Bonjour, {user?.name?.split(' ')[0] ?? 'éleveur'}</p>
          <h1>
            {data && data.mortalityLast24h > 0
              ? 'Un point mérite votre attention.'
              : 'Tout va bien à la ferme.'}
          </h1>
        </div>
        <Badge tone={online ? 'success' : 'warning'}>
          {online ? <Wifi size={13} /> : <WifiOff size={13} />}
          {online ? 'En ligne' : 'Hors ligne'}
        </Badge>
      </section>

      {!online ? (
        <div className="sync-banner">
          <WifiOff size={22} />
          <div>
            <strong>Mode hors ligne actif</strong>
            <span>Vos saisies seront synchronisées au retour du réseau.</span>
          </div>
        </div>
      ) : null}

      {loading ? <SkeletonCard /> : null}

      {!loading ? (
        <>
          <section className="kpi-grid">
            <Kpi
              icon={Egg}
              label="Sujets vivants"
              value={data ? formatNumber(data.totalBirds, 0) : '—'}
              meta={data ? `${data.batches} lot(s)` : 'total'}
              tone="green"
            />
            <Kpi
              icon={Warehouse}
              label="Lots actifs"
              value={data ? formatNumber(data.activeBatches, 0) : '—'}
              meta="en cours"
              tone="blue"
            />
            <Kpi
              icon={TriangleAlert}
              label="Mortalité du jour"
              value={data ? formatNumber(data.mortalityLast24h, 0) : '—'}
              meta={data && data.mortalityLast24h > 0 ? 'à surveiller' : 'aucune perte'}
              tone={data && data.mortalityLast24h > 0 ? 'red' : 'green'}
            />
            <Kpi
              icon={Wheat}
              label="Stock provende"
              value={data ? `${formatNumber(data.feedStockKg, 0)} kg` : '—'}
              meta={data && data.lowStockItems > 0 ? 'stock faible' : 'kg disponibles'}
              tone={data && data.lowStockItems > 0 ? 'red' : 'amber'}
            />
          </section>

          {data && data.alerts.length > 0 ? (
            <section>
              <SectionTitle
                eyebrow="Priorités"
                title="Alertes"
                action={
                  <button type="button" className="text-btn" onClick={() => openEntry()}>
                    Agir <ChevronRight size={16} />
                  </button>
                }
              />
              <div className="alert-stack">
                {data.alerts.map((alert, index) => (
                  <AlertCard
                    key={`${alert.title}-${index}`}
                    index={index}
                    tone={alertTone[alert.type] ?? 'info'}
                    title={alert.title}
                    text={alert.message}
                    onClick={() =>
                      alert.type === 'INFO' ? notify(alert.message) : openEntry()
                    }
                  />
                ))}
              </div>
            </section>
          ) : null}

          {dashboard.isError ? (
            <div className="sync-banner compact">
              <Info size={21} />
              <div>
                <strong>Données partiellement disponibles</strong>
                <span>Affichage des lots en cache local.</span>
              </div>
            </div>
          ) : null}

          <section>
            <SectionTitle
              eyebrow="En cours"
              title="Vos lots"
              action={
                <span className="section-actions">
                  <Link className="text-btn" to="/population">
                    Cheptel <ChevronRight size={16} />
                  </Link>
                  <Link className="text-btn" to="/batches/new">
                    Nouveau <ChevronRight size={16} />
                  </Link>
                </span>
              }
            />
            {batches.data && batches.data.length > 0 ? (
              batches.data.map((batch, index) => {
                const statusMeta = batchStatusMeta(batch.status, {
                  isExisting: batch.isExisting,
                  currentCount: batch.currentCount
                });
                const LotIcon = batch.isExisting ? Bird : Egg;
                return (
                  <button
                    type="button"
                    className="lot-card stagger-item"
                    key={batch.id}
                    style={{ '--i': Math.min(index, 5) } as CSSProperties}
                    onClick={() => navigate(`/batches/${batch.id}`)}
                  >
                    <div className="lot-card-top">
                      <div className="lot-symbol">
                        <LotIcon size={24} />
                      </div>
                      <div>
                        <strong>{batch.code}</strong>
                        <span>
                          {batch.breed} · {houseName(batch)}
                        </span>
                      </div>
                      <Badge tone={statusMeta.tone}>{statusMeta.label}</Badge>
                    </div>
                    <div className="lot-stats">
                      <div>
                        <span>{batch.isExisting ? 'Présents depuis' : 'Âge'}</span>
                        <strong>
                          {ageInDays(batch.arrivalDate, new Date(`${todayISO()}T12:00:00`))} j
                        </strong>
                      </div>
                      <div>
                        <span>Effectif</span>
                        <strong>{formatNumber(batch.currentCount, 0)}</strong>
                      </div>
                      <div>
                        <span>{batch.isExisting ? 'Enregistré' : 'Arrivée'}</span>
                        <strong>{formatDate(batch.arrivalDate)}</strong>
                      </div>
                    </div>
                  </button>
                );
              })
            ) : (
              <EmptyState
                icon={Egg}
                title="Aucun lot"
                text="Créez votre premier lot ou ajoutez les animaux déjà présents à la ferme."
                onAction={() => navigate('/batches/new')}
              />
            )}
          </section>

          <div className="dashboard-actions">
            <Link to="/batches/new" className="btn btn-secondary">
              <Plus size={19} />
              <span>Nouveau lot</span>
            </Link>
            <button type="button" className="btn btn-primary" onClick={() => openEntry()}>
              <Wheat size={19} />
              <span>Saisie du jour</span>
            </button>
          </div>
        </>
      ) : null}

      <Sheet open={farmSheet} onClose={() => setFarmSheet(false)} title="Choisir une ferme">
        <div className="sheet-list">
          {farms.map((farm) => (
            <button
              key={farm.id}
              type="button"
              className={farm.id === farmId ? 'selected' : ''}
              onClick={() => {
                setFarmId(farm.id);
                setFarmSheet(false);
              }}
            >
              <span className="setting-icon success">
                <Sprout size={20} />
              </span>
              <span>
                <strong>{farm.name}</strong>
                <small>{farm.role === 'OWNER' ? 'Propriétaire' : 'Membre de la ferme'}</small>
              </span>
              {farm.id === farmId ? <Check size={20} className="text-green" /> : null}
            </button>
          ))}
        </div>

        <form className="form-stack sheet-form" onSubmit={handleCreateFarm}>
          <Field
            label="Nouvelle ferme"
            value={newFarm}
            onChange={(event) => setNewFarm(event.target.value)}
            placeholder="Nom de la ferme"
            required
            minLength={2}
          />
          <Button type="submit" variant="secondary" icon={Plus} loading={creatingFarm}>
            Ajouter une ferme
          </Button>
        </form>
      </Sheet>
    </>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  meta,
  tone
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  meta: string;
  tone: string;
}) {
  return (
    <div className="kpi-card">
      <div className={`kpi-icon ${tone}`}>
        <Icon size={21} />
      </div>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>{meta}</small>
    </div>
  );
}

function AlertCard({
  index,
  tone,
  title,
  text,
  onClick
}: {
  index: number;
  tone: string;
  title: string;
  text: string;
  onClick: () => void;
}) {
  const Icon = tone === 'info' ? Info : TriangleAlert;
  return (
    <button
      type="button"
      className={`alert-card stagger-item ${tone}`}
      style={{ '--i': Math.min(index, 5) } as CSSProperties}
      onClick={onClick}
    >
      <span className="alert-icon">
        <Icon size={20} />
      </span>
      <span className="alert-copy">
        <strong>{title}</strong>
        <small>{text}</small>
      </span>
      <span className="alert-action">
        Voir <ChevronRight size={15} />
      </span>
    </button>
  );
}
