import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode
} from 'react';
import { DailyEntrySheet } from '../components/entries/DailyEntrySheet';

interface DailyEntryContextValue {
  openEntry: (batchId?: string) => void;
}

const DailyEntryContext = createContext<DailyEntryContextValue | null>(null);

export function DailyEntryProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [batchId, setBatchId] = useState<string | undefined>();

  const openEntry = useCallback((id?: string) => {
    setBatchId(id);
    setOpen(true);
  }, []);

  const value = useMemo(() => ({ openEntry }), [openEntry]);

  return (
    <DailyEntryContext.Provider value={value}>
      {children}
      <DailyEntrySheet
        open={open}
        onClose={() => setOpen(false)}
        initialBatchId={batchId}
      />
    </DailyEntryContext.Provider>
  );
}

export function useDailyEntry(): DailyEntryContextValue {
  const context = useContext(DailyEntryContext);
  if (!context) {
    throw new Error('useDailyEntry doit être utilisé dans DailyEntryProvider');
  }
  return context;
}
