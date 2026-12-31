import { redirect } from 'next/navigation';

// Coverage by category is now part of My cards
export default function VisualizePage() {
  redirect('/cards');
}
