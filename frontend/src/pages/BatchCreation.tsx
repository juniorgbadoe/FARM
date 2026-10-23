import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Check, ChevronRight, Info } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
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

  const houses = useQuery({
    queryKey: ['houses', farmId],
    queryFn: () => listHouses(farmId),
    enabled: Boolean(farmId)
  });

  const [step, setStep] = useState(1);
  const [code, setCode] = useState('');
  const [houseId, setHouseId] = useState('');
  const [breed, setBreed] = useState('Goliath');
  const [initialCount, setInitialCount] = useState('500');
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

  function continueToRecap() {
    if (
      !code.trim() ||
      !breed.trim() ||
      Number(initialCount) <= 0 ||
      !hatchDate ||
      !arrivalDate
    ) {
      notify('Renseignez le code, la race, l’effectif et les dates.', 'error');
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
        hatchDate,
        arrivalDate,
        houseId: houseId || undefined,
        status: 'BROODING'
      });
      await queryClient.invalidateQueries({ queryKey: ['batches', farmId] });
      await queryClient.invalidateQueries({ queryKey: ['dashboard', farmId] });
      notify('Lot créé', 'success');
      navigate(`/batches/${batch.id}`);
    } catch (error) {
      notify(errorMessage(error), 'error');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <SubHeader title="Nouveau lot" subtitle={`Étape ${step} sur 2`} onBack={goBack} />
      <div className="step-progress">
        <span className="done" />
        <span className={step === 2 ? 'done' : ''} />
      </div>

      {step === 1 ? (
        <section className="form-card create-form">
          <SectionTitle eyebrow="Identification" title="Informations du lot" />
          <Field
            label="Code du lot"
            value={code}
            onChange={(event) => setCode(event.target.value)}
            placeholder="GOL-2026-02"
            help="Le code doit être unique dans cette ferme."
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
            label="Race"
            value={breed}
            onChange={(event) => setBreed(event.target.value)}
            required
          />
          <Field
            label="Effectif initial"
            value={initialCount}
            onChange={(event) => setInitialCount(event.target.value)}
            type="number"
            min={1}
            unit="sujets"
            required
          />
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
        </section>
      ) : (
        <section className="form-card">
          <SectionTitle eyebrow="Vérification" title="Récapitulatif" />
          <div className="recap-list">
            {[
              ['Code', code],
              ['Race', breed],
              ['Effectif initial', `${initialCount} sujets`],
              [
                'Bâtiment',
                houses.data?.find((house) => house.id === houseId)?.name ?? 'Aucun'
              ],
              ['Éclosion', formatDate(hatchDate)],
              ['Arrivée', formatDate(arrivalDate)]
            ].map(([label, value]) => (
              <div key={label}>
                <span>{label}</span>
                <strong>{value}</strong>
              </div>
            ))}
          </div>
          <div className="info-box">
            <Info size={20} />
            <span>Le calendrier de prophylaxie Goliath sera créé automatiquement.</span>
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
          {step === 1 ? 'Continuer' : 'Créer le lot'}
        </Button>
      </div>
    </>
  );
}
