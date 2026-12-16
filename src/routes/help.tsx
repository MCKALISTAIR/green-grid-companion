import { lazy } from 'react';
import { createFileRoute } from '@tanstack/react-router';

const Help = lazy(() => import('@/pages/Help'));

export const Route = createFileRoute('/help')({
  component: Help,
});
