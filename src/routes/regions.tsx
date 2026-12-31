import { createFileRoute } from '@tanstack/react-router';
import MapPage from '@/pages/Map';

// Primary tabs are eager so dock/side-nav switches never suspend mid-slide.
export const Route = createFileRoute('/regions')({
  component: MapPage,
});
