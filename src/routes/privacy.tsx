import { lazy } from 'react';
import { createFileRoute } from '@tanstack/react-router';

const PrivacyPolicy = lazy(() => import('@/pages/PrivacyPolicy'));

export const Route = createFileRoute('/privacy')({
  component: PrivacyPolicy,
});
