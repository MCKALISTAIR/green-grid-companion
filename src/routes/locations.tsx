import { lazy } from 'react';
import { createFileRoute } from '@tanstack/react-router';

const ManageLocations = lazy(() => import('@/pages/ManageLocations'));

export const Route = createFileRoute('/locations')({
  component: ManageLocations,
});
