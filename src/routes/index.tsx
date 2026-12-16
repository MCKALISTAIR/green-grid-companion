import { createFileRoute } from '@tanstack/react-router';
import Index from '@/pages/Index';

// Primary tabs are eager so dock/side-nav switches never suspend mid-slide.
export const Route = createFileRoute('/')({
  component: Index,
});
