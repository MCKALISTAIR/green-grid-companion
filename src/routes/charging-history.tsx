import { lazy } from 'react';
import { createFileRoute } from '@tanstack/react-router';

const ChargingHistory = lazy(() => import('@/pages/ChargingHistory'));

export const Route = createFileRoute('/charging-history')({
  component: ChargingHistory,
});
