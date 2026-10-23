import { Plus, type LucideIcon } from 'lucide-react';
import { Button } from './Button';

export function EmptyState({
  icon: Icon,
  title,
  text,
  onAction,
  actionLabel = 'Créer maintenant'
}: {
  icon: LucideIcon;
  title: string;
  text: string;
  onAction?: () => void;
  actionLabel?: string;
}) {
  return (
    <div className="empty-state">
      <div>
        <Icon size={30} />
      </div>
      <strong>{title}</strong>
      <span>{text}</span>
      {onAction ? (
        <Button icon={Plus} onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
