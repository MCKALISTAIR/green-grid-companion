import { lazy } from 'react';
import { createFileRoute } from '@tanstack/react-router';

const Changelog = lazy(() => import('@/pages/Changelog'));

export const Route = createFileRoute('/changelog')({
  component: Changelog,
});
