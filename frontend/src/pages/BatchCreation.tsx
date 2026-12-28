import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Bird, Check, ChevronRight, Egg, Info } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Field, SelectField } from '../components/ui/Field';
import { SectionTitle } from '../components/ui/SectionTitle';
import { SubHeader } from '../components/ui/PageHeader';
import { useToast } from '../components/ui/Toast';
import { errorMessage } from '../config/api';
import { useSelectedFarm } from '../hooks/useSelectedFarm';
import { createBatch, listHouses } from '../services/batchRepository';
import { formatDate, todayISO } from '../utils/dateUtils';

export function BatchCreation() {
  const { farmId } = useSelectedFarm();
  const { notify } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const startExisting = params.get('existing') === '1';

  const houses = useQuery({
    queryKey: ['houses', farmId],
    queryFn: () => listHouses(farmId),
    enabled: Boolean(farmId)
  });

  const [step, setStep] = useState(1);
  const [existing, setExisting] = useState(startExisting);
  const [code, setCode] = useState('');
  const [houseId, setHouseId] = useState('');
  const [breed, setBreed] = useState(startExisting ? 'Poule' : 'Goliath');
  const [initialCount, setInitialCount] = useState(startExisting ? '12' : '500');
  const [arrivalDate, setArrivalDate] = useState(todayISO());
  const [hatchDate, setHatchDate] = useState(todayISO());
  const [loading, setLoading] = useState(false);

  function goBack() {
    if (step === 2) {
      setStep(1);
      return;
    }
    navigate(-1);
  }

  function toggleMode(nextExisting: boolean) {
    if (nextExisting === existing) return;
    setExisting(nextExisting);
    // Bascule les valeurs par défaut sans écraser une saisie personnalisée.
    setBreed((prev) => {
      if (nextExisting && prev === 'Goliath') return 'Poule';
      if (!nextExisting && prev === 'Poule') return 'Goliath';
      return prev;
    });
    setInitialCount((prev) => {
      if (nextExisting && prev === '500') return '12';
      if (!nextExisting && prev === '12') return '500';
      return prev;
    });
  }

  function continueToRecap() {
    const count = Number(initialCount);
    if (!code.trim() || breed.trim().length < 2 || !Number.isInteger(count) || count <= 0) {
      notify(
        existing
          ? 'Renseignez le nom du groupe, le type d’animaux et le nombre de sujets.'
          : 'Renseignez le code, la race, l’effectif et les dates.',
        'error'
      );
      return;
    }
    if (!existing && (!hatchDate || !arrivalDate)) {
      notify('Renseignez les dates d’éclosion et d’arrivée.', 'error');
      return;
    }
    setStep(2);
  }

  async function handleCreate() {
    if (!farmId) {
      notify('Sélectionnez une ferme', 'error');
      return;
    }
    setLoading(true);
    try {
      const batch = await createBatch(farmId, {
        code: code.trim(),
        breed: breed.trim(),
        initialCount: Number(initialCount),
        houseId: houseId || undefined,
        status: existing ? 'GROWING' : 'BROODING',
        existing,
        ...(existing
          ? { arrivalDate: arrivalDate || undefined }
          : { hatchDate, arrivalDate })
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['batches', farmId] }),
        queryClient.invalidateQueries({ queryKey: ['dashboard', farmId] }),
        queryClient.invalidateQueries({ queryKey: ['calendar', farmId] }),
        queryClient.invalidateQueries({ queryKey: ['population', farmId] })
      ]);
      if (existing) {
        notify('Animaux ajoutés au cheptel', 'success');
        navigate(`/population/${batch.id}`, { state: { from: '/population' } });
      } else {
        notify('Lot créé', 'success');
        navigate(`/batches/${batch.id}`);
      }
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setLoading(false);
    }
  }

  const houseLabel =
    houses.data?.find((house) => house.id === houseId)?.name ?? 'Aucun';
  const recapRows: Array<[string, string]> = existing
    ? [
        ['Nom du groupe', code],
        ['Type d’animaux', breed],
        ['Animaux présents', `${initialCount} sujets`],
        ['Bâtiment', houseLabel],
        ['Présents depuis', formatDate(arrivalDate || todayISO())]
      ]
    : [
        ['Code', code],
        ['Race', breed],
        ['Effectif initial', `${initialCount} sujets`],
        ['Bâtiment', houseLabel],
        ['Éclosion', formatDate(hatchDate)],
        ['Arrivée', formatDate(arrivalDate)]
      ];

  return (
    <>
      <SubHeader
        title={existing ? 'Animaux existants' : 'Nouveau lot'}
        subtitle={`Étape ${step} sur 2`}
        onBack={goBack}
      />
      <div className="step-progress">
        <span className="done" />
        <span className={step === 2 ? 'done' : ''} />
      </div>

      {step === 1 ? (
        <section className="form-card create-form">
          <div className="segmented create-mode" role="group" aria-label="Type d’enregistrement">
            <button
              type="button"
              className={!existing ? 'active' : ''}
              aria-pressed={!existing}
              onClick={() => toggleMode(false)}
            >
              <Egg size={16} />
              Nouveau lot
            </button>
            <button
              type="button"
              className={existing ? 'active' : ''}
              aria-pressed={existing}
              onClick={() => toggleMode(true)}
            >
              <Bird size={16} />
              Animaux existants
            </button>
          </div>

          <SectionTitle
            eyebrow={existing ? 'Déjà à la ferme' : 'Identification'}
            title={existing ? 'Votre groupe d’animaux' : 'Informations du lot'}
          />
          <Field
            label={existing ? 'Nom du groupe' : 'Code du lot'}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder={existing ? 'Poules pondeuses' : 'GOL-2026-02'}
            help={
              existing
                ? 'Ce nom doit être unique dans cette ferme.'
                : 'Le code doit être unique dans cette ferme.'
            }
            required
          />
          <SelectField
            label="Bâtiment"
            value={houseId}
            onChange={setHouseId}
            options={(houses.data ?? []).map((house) => ({
              value: house.id,
              label: `${house.name} (${house.surfaceSqm} m²)`
            }))}
            placeholder="Aucun bâtiment"
            help={
              houses.data?.length === 0
                ? 'Aucun bâtiment enregistré. Vous pourrez l’ajouter plus tard.'
                : undefined
            }
          />
          <Field
            label={existing ? 'Type d’animaux' : 'Race'}
            value={breed}
            onChange={(event) => setBreed(event.target.value)}
            placeholder={existing ? 'Poule, poule pondeuse, canard…' : undefined}
            help={existing ? 'Ex. Poule, poule pondeuse, canard, dinde.' : undefined}
            required
          />
          <Field
            label={existing ? 'Animaux présents actuellement' : 'Effectif initial'}
            value={initialCount}
            onChange={(event) => setInitialCount(event.target.value)}
            type="number"
            min={1}
            step="1"
            inputMode="numeric"
            unit="sujets"
            required
          />
          {existing ? (
            <Field
              label="Présents depuis"
              value={arrivalDate}
              onChange={(event) => setArrivalDate(event.target.value)}
              type="date"
              max={todayISO()}
              help="Date approximative. Laissez la date du jour si vous ne la connaissez pas."
            />
          ) : (
            <div className="two-cols">
              <Field
                label="Date d’éclosion"
                value={hatchDate}
                onChange={(event) => setHatchDate(event.target.value)}
                type="date"
                required
              />
              <Field
                label="Date d’arrivée"
                value={arrivalDate}
                onChange={(event) => setArrivalDate(event.target.value)}
                type="date"
                required
              />
            </div>
          )}
        </section>
      ) : (
        <section className="form-card">
          <SectionTitle eyebrow="Vérification" title="Récapitulatif" />
          <div className="recap-list">
            {recapRows.map(([label, value]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <div className="info-box">
            <Info size={20} />
            <span>
              {existing
                ? 'Aucun calendrier poussin automatique : ce groupe est déjà présent à la ferme. Vous pourrez ajouter des soins depuis l’onglet Entretien.'
                : 'Le calendrier d’entretien (modèle de la ferme) sera créé automatiquement.'}
            </span>
          </div>
        </section>
      )}

      <div className="fixed-action simple">
        {step === 2 ? (
          <Button variant="secondary" onClick={() => setStep(1)}>
            Retour
          </Button>
        ) : null}
        <Button
          icon={step === 1 ? ChevronRight : Check}
          loading={loading}
          onClick={step === 1 ? continueToRecap : () => void handleCreate()}
        >
          {step === 1 ? 'Continuer' : existing ? 'Ajouter les animaux' : 'Créer le lot'}
        </Button>
      </div>
    </>
  );
}
