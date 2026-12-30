import { cn } from '@/lib/utils';

const variants = {
  primary: 'bg-accent text-on-accent hover:brightness-110',
  secondary: 'bg-raised text-foreground hover:bg-line',
  ghost: 'text-muted hover:bg-raised hover:text-foreground',
};

interface ButtonProps extends React.ComponentProps<'button'> {
  variant?: keyof typeof variants;
}

export function Button({ variant = 'primary', className, type = 'button', ...props }: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex h-11 items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 font-medium transition duration-200 active:scale-[0.97] disabled:opacity-50',
        variants[variant],
        className
      )}
      {...props}
    />
  );
}
