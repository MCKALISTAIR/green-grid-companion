import { createFileRoute } from '@tanstack/react-router';
import Settings from '@/pages/Settings';

// Primary tabs are eager so dock/side-nav switches never suspend mid-slide.
export const Route = createFileRoute('/settings')({
  component: Settings,
});
