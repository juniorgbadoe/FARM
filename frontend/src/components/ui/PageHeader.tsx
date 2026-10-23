import type { ReactNode } from 'react';
import { ArrowLeft, Menu } from 'lucide-react';

export function PageHeader({
  title,
  subtitle,
  action
}: {
  title: string;
  subtitle: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </header>
  );
}

export function SubHeader({
  title,
  subtitle,
  onBack,
  action
}: {
  title: string;
  subtitle: string;
  onBack: () => void;
  action?: ReactNode;
}) {
  return (
    <header className="sub-header">
      <button type="button" className="icon-btn" onClick={onBack} aria-label="Retour">
        <ArrowLeft size={22} />
      </button>
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action ?? (
        <button type="button" className="icon-btn" aria-label="Options">
          <Menu size={21} />
        </button>
      )}
    </header>
  );
}
