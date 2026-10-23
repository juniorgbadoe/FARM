import { Wifi, WifiOff } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { useNetworkStatus } from '../../hooks/useNetworkStatus';

export function OfflineBadge() {
  const online = useNetworkStatus();

  return (
    <Badge tone={online ? 'success' : 'warning'}>
      {online ? <Wifi size={13} /> : <WifiOff size={13} />}
      {online ? 'En ligne' : 'Hors ligne'}
    </Badge>
  );
}
