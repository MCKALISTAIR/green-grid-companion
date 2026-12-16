import { lazy } from 'react';
import { createFileRoute } from '@tanstack/react-router';

const Support = lazy(() => import('@/pages/Support'));

export const Route = createFileRoute('/support')({
  component: Support,
});
