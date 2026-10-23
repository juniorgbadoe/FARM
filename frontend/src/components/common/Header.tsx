import { Bell, ChevronDown } from 'lucide-react';
import { useSelectedFarm } from '../../hooks/useSelectedFarm';

export function Header({ onFarm, onNotify }: { onFarm?: () => void; onNotify?: () => void }) {
  const { selectedFarm } = useSelectedFarm();

  return (
    <header className="app-header">
      <button type="button" className="farm-select" onClick={onFarm}>
        <span className="brand-mark small">MP</span>
        <span>
          <small>Ferme active</small>
          <strong>{selectedFarm?.name ?? 'Ma Ferme Ma Passion'}</strong>
        </span>
        <ChevronDown size={18} />
      </button>
      <button
        type="button"
        className="icon-btn notification"
        aria-label="Notifications"
        onClick={onNotify}
      >
        <Bell size={21} />
        <span />
      </button>
    </header>
  );
}
