import { createFileRoute } from '@tanstack/react-router';
import Planner from '@/pages/Planner';

// Primary tabs are eager so dock/side-nav switches never suspend mid-slide.
export const Route = createFileRoute('/planner')({
  component: Planner,
});
