import { lazy } from 'react';
import { createFileRoute } from '@tanstack/react-router';

const GuideDetail = lazy(() => import('@/pages/GuideDetail'));

export const Route = createFileRoute('/guides/$id')({
  component: GuideDetail,
});
