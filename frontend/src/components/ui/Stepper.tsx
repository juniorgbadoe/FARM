import { Minus, Plus } from 'lucide-react';

export function Stepper({
  label,
  value,
  setValue,
  unit
}: {
  label: string;
  value: number;
  setValue: (value: number) => void;
  unit?: string;
}) {
  return (
    <div className="stepper-wrap">
      <span className="field-label">{label}</span>
      <div className="stepper">
        <button
          type="button"
          aria-label={`Réduire ${label}`}
          onClick={() => setValue(Math.max(0, value - 1))}
        >
          <Minus size={20} />
        </button>
        <div>
          <strong>{value}</strong>
          {unit ? <span>{unit}</span> : null}
        </div>
        <button type="button" aria-label={`Augmenter ${label}`} onClick={() => setValue(value + 1)}>
          <Plus size={20} />
        </button>
      </div>
    </div>
  );
}
