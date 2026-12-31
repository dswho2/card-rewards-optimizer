import { cn } from '@/lib/utils';

interface SwitchProps {
  checked: boolean;
  onChange: () => void;
  label: string;
}

export default function Switch({ checked, onChange, label }: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className="grid h-11 w-14 shrink-0 place-items-center rounded-full"
    >
      <span
        className={cn(
          'flex h-7 w-12 items-center rounded-full border p-0.5 transition-colors duration-200',
          checked ? 'border-transparent bg-accent' : 'bg-raised'
        )}
      >
        <span
          className={cn(
            'size-5 rounded-full transition duration-200',
            checked ? 'translate-x-5 bg-on-accent' : 'bg-muted'
          )}
        />
      </span>
    </button>
  );
}
