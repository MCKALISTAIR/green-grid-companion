import { lazy } from 'react';
import { createFileRoute } from '@tanstack/react-router';

const Achievements = lazy(() => import('@/pages/Achievements'));

export const Route = createFileRoute('/achievements')({
  component: Achievements,
});
