import type { InputHTMLAttributes } from 'react';
import { ChevronDown, type LucideIcon } from 'lucide-react';
import { cn } from '../../utils/cn';

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  unit?: string;
  error?: string;
  help?: string;
  icon?: LucideIcon;
}

export function Field({
  label,
  unit,
  error,
  help,
  icon: Icon,
  className,
  id,
  ...props
}: FieldProps) {
  const inputId = id ?? `field-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

  return (
    <label className={cn('field', error && 'field-error', className)} htmlFor={inputId}>
      <span className="field-label">{label}</span>
      <span className="field-control">
        {Icon ? <Icon size={18} /> : null}
        <input id={inputId} aria-invalid={Boolean(error)} {...props} />
        {unit ? <span className="field-unit">{unit}</span> : null}
      </span>
      {error ? (
        <span className="field-message error" role="alert">
          {error}
        </span>
      ) : null}
      {help ? <span className="field-message">{help}</span> : null}
    </label>
  );
}

interface SelectFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
  icon?: LucideIcon;
  error?: string;
  help?: string;
  disabled?: boolean;
}

export function SelectField({
  label,
  value,
  onChange,
  options,
  placeholder,
  icon: Icon,
  error,
  help,
  disabled
}: SelectFieldProps) {
  return (
    <label className={cn('field', error && 'field-error')}>
      <span className="field-label">{label}</span>
      <span className="field-control select-control">
        {Icon ? <Icon size={18} /> : null}
        <select
          value={value}
          aria-invalid={Boolean(error)}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          {placeholder ? <option value="">{placeholder}</option> : null}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown size={18} />
      </span>
      {error ? (
        <span className="field-message error" role="alert">
          {error}
        </span>
      ) : null}
      {help ? <span className="field-message">{help}</span> : null}
    </label>
  );
}
