import { createFileRoute } from '@tanstack/react-router';
import HistoryPage from '@/pages/History';

// Primary tabs are eager so dock/side-nav switches never suspend mid-slide.
export const Route = createFileRoute('/history')({
  component: HistoryPage,
});
