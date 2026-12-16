import { lazy } from 'react';
import { createFileRoute } from '@tanstack/react-router';

const FeatureGuides = lazy(() => import('@/pages/FeatureGuides'));

export const Route = createFileRoute('/feature-guides')({
  component: FeatureGuides,
});
