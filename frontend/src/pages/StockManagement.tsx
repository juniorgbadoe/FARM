import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Gauge, Plus, Wheat } from 'lucide-react';
import {
  FEED_TYPES,
  FEED_TYPE_LABELS,
  translate,
  type FeedDTO,
  type FeedType
} from '@goliath/shared';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Field, SelectField } from '../components/ui/Field';
import { PageHeader } from '../components/ui/PageHeader';
import { Sheet } from '../components/ui/Sheet';
import { useToast } from '../components/ui/Toast';
import { errorMessage } from '../config/api';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import { useSelectedFarm } from '../hooks/useSelectedFarm';
import { createFeed, listFeeds, restockFeed } from '../services/feedRepository';
import { formatNumber } from '../utils/dateUtils';

export function StockManagement() {
  const { farmId } = useSelectedFarm();
  const { notify } = useToast();
  const online = useNetworkStatus();
  const queryClient = useQueryClient();

  const feeds = useQuery({
    queryKey: ['feeds', farmId],
    queryFn: () => listFeeds(farmId),
    enabled: Boolean(farmId)
  });

  const [restockTarget, setRestockTarget] = useState<FeedDTO | null>(null);
  const [quantity, setQuantity] = useState('100');
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [feedType, setFeedType] = useState<FeedType>('STARTER');
  const [stockKg, setStockKg] = useState('0');
  const [threshold, setThreshold] = useState('100');
  const [saving, setSaving] = useState(false);

  const items = feeds.data ?? [];
  const total = items.reduce((sum, item) => sum + item.stockKg, 0);
  const lowCount = items.filter((item) => item.stockKg <= item.minThresholdKg).length;
  const low = lowCount > 0;

  async function handleRestock() {
    if (!farmId || !restockTarget) return;
    const amount = Number(quantity || 0);
    if (amount <= 0) return;
    setSaving(true);
    try {
      await restockFeed(farmId, restockTarget.id, amount);
      await queryClient.invalidateQueries({ queryKey: ['feeds', farmId] });
      notify(
        online ? 'Stock réapprovisionné' : 'Réapprovisionnement en attente de synchronisation',
        'success'
      );
      setRestockTarget(null);
      setQuantity('100');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleCreate() {
    if (!farmId || !name.trim()) return;
    setSaving(true);
    try {
      await createFeed(farmId, {
        name: name.trim(),
        feedType,
        stockKg: Number(stockKg || 0),
        minThresholdKg: Number(threshold || 0),
        unitCostPerKg: 0
      });
      await queryClient.invalidateQueries({ queryKey: ['feeds', farmId] });
      notify('Stock créé', 'success');
      setCreateOpen(false);
      setName('');
      setStockKg('0');
      setThreshold('100');
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        title="Stock de provende"
        subtitle={`${formatNumber(total, 0)} kg disponibles au total`}
        action={
          <Button icon={Plus} variant="secondary" onClick={() => setCreateOpen(true)}>
            Ajouter
          </Button>
        }
      />

      <div className="stock-summary">
        <div className="summary-icon">
          <Wheat size={25} />
        </div>
        <div>
          <span>Stock total</span>
          <strong>{formatNumber(total, 0)} kg</strong>
        </div>
        <Badge tone={low ? 'warning' : 'success'}>
          {low ? 'Stock à surveiller' : 'Stock sain'}
        </Badge>
      </div>

      <div className="stock-list">
        {items.map((feed) => (
          <StockCard
            key={feed.id}
            feed={feed}
            onRestock={() => {
              setRestockTarget(feed);
              setQuantity('100');
            }}
          />
        ))}
        {!feeds.isLoading && items.length === 0 ? (
          <EmptyState
            icon={Wheat}
            title="Aucun stock"
            text="Ajoutez un premier aliment pour suivre vos quantités."
            onAction={() => setCreateOpen(true)}
          />
        ) : null}
      </div>

      {items.length > 0 ? (
        <div className="insight-card">
          <Gauge size={22} />
          <div>
            <strong>
              {lowCount === 0
                ? 'Aucun aliment sous le seuil'
                : `${lowCount} aliment${lowCount > 1 ? 's' : ''} sous le seuil`}
            </strong>
            <span>
              {lowCount === 0
                ? 'Tous les stocks sont au-dessus de leur seuil d’alerte.'
                : 'Le seuil d’alerte est défini pour chaque type de provende.'}
            </span>
          </div>
        </div>
      ) : null}

      <Sheet
        open={Boolean(restockTarget)}
        onClose={() => setRestockTarget(null)}
        title={`Réapprovisionner · ${restockTarget?.name ?? ''}`}
      >
        <div className="form-stack sheet-form">
          <Field
            label="Quantité ajoutée"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            type="number"
            min={1}
            step="1"
            inputMode="decimal"
            unit="kg"
            help="Le stock sera mis à jour immédiatement."
          />
          <Button icon={Plus} loading={saving} onClick={() => void handleRestock()}>
            Confirmer le réapprovisionnement
          </Button>
        </div>
      </Sheet>

      <Sheet open={createOpen} onClose={() => setCreateOpen(false)} title="Créer un stock">
        <div className="form-stack sheet-form">
          <Field
            label="Nom de l’aliment"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ex. Démarrage"
            required
          />
          <SelectField
            label="Type de provende"
            value={feedType}
            onChange={(value) => setFeedType(value as FeedType)}
            options={FEED_TYPES.map((type) => ({
              value: type,
              label: translate(FEED_TYPE_LABELS, type)
            }))}
          />
          <div className="two-cols">
            <Field
              label="Stock initial"
              value={stockKg}
              onChange={(event) => setStockKg(event.target.value)}
              type="number"
              min={0}
              step="1"
              unit="kg"
            />
            <Field
              label="Seuil d’alerte"
              value={threshold}
              onChange={(event) => setThreshold(event.target.value)}
              type="number"
              min={0}
              step="1"
              unit="kg"
            />
          </div>
          <Button icon={Plus} loading={saving} onClick={() => void handleCreate()}>
            Créer le stock
          </Button>
        </div>
      </Sheet>
    </>
  );
}

function StockCard({ feed, onRestock }: { feed: FeedDTO; onRestock: () => void }) {
  const max = Math.max(feed.minThresholdKg * 4, 100);
  const percent = Math.min(100, Math.round((feed.stockKg / max) * 100));
  const low = feed.stockKg <= feed.minThresholdKg;
  const color = low ? 'red' : feed.stockKg <= feed.minThresholdKg * 1.5 ? 'amber' : 'green';

  return (
    <article className="stock-card">
      <div className="stock-head">
        <div className={`feed-icon ${color}`}>
          <Wheat size={22} />
        </div>
        <div>
          <strong>{feed.name}</strong>
          <span>{translate(FEED_TYPE_LABELS, feed.feedType)} · Goliath</span>
        </div>
        <Badge tone={low ? 'danger' : 'success'}>{low ? 'Stock faible' : 'Disponible'}</Badge>
      </div>
      <div className="stock-value">
        <strong>{formatNumber(feed.stockKg, 1)} kg</strong>
        <span>seuil {formatNumber(feed.minThresholdKg, 0)} kg</span>
      </div>
      <div className={`gauge ${color}`}>
        <span style={{ width: `${percent}%` }} />
      </div>
      <div className="stock-meta">
        <span>Seuil d’alerte : {formatNumber(feed.minThresholdKg, 0)} kg</span>
        <span>{percent} %</span>
      </div>
      <Button variant="secondary" icon={Plus} onClick={onRestock}>
        Réapprovisionner
      </Button>
    </article>
  );
}
