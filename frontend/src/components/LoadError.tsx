import { Button } from './ui/button';

interface LoadErrorProps {
  message: string;
  onRetry: () => void;
}

export default function LoadError({ message, onRetry }: LoadErrorProps) {
  return (
    <div role="alert" className="rounded-3xl border bg-surface p-8 text-center">
      <p className="text-muted">{message}</p>
      <Button variant="secondary" onClick={onRetry} className="mt-5">Try again</Button>
    </div>
  );
}
