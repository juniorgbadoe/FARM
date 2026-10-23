import { useEffect, useState } from 'react';
import { useAuth } from './useAuth';

const STORAGE_KEY = 'goliath_farm_id';

export function useSelectedFarm() {
  const { user } = useAuth();
  const farms = user?.farms ?? [];
  const [farmId, setFarmIdState] = useState<string>(() => localStorage.getItem(STORAGE_KEY) ?? '');

  useEffect(() => {
    if (farms.length === 0) {
      if (farmId) setFarmIdState('');
      return;
    }
    const stillExists = farms.some((farm) => farm.id === farmId);
    if (!stillExists) setFarmIdState(farms[0]!.id);
  }, [farms, farmId]);

  useEffect(() => {
    if (farmId) localStorage.setItem(STORAGE_KEY, farmId);
  }, [farmId]);

  const setFarmId = (id: string) => setFarmIdState(id);

  return {
    farms,
    farmId,
    selectedFarm: farms.find((farm) => farm.id === farmId) ?? null,
    setFarmId
  };
}
