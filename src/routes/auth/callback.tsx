import { createFileRoute } from '@tanstack/react-router';
import AuthCallback from '@/pages/AuthCallback';

// Primary tabs are eager so dock/side-nav switches never suspend mid-slide.
export const Route = createFileRoute('/auth/callback')({
  component: AuthCallback,
});
