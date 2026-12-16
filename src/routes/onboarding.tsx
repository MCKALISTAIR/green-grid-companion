import { lazy } from 'react';
import { createFileRoute } from '@tanstack/react-router';

const Onboarding = lazy(() => import('@/pages/Onboarding'));

export const Route = createFileRoute('/onboarding')({
  component: Onboarding,
});
