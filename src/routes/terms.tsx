import { lazy } from 'react';
import { createFileRoute } from '@tanstack/react-router';

const Terms = lazy(() => import('@/pages/Terms'));

export const Route = createFileRoute('/terms')({
  component: Terms,
});
