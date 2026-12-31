import { createFileRoute, redirect } from '@tanstack/react-router';

export const Route = createFileRoute('/rank')({
  beforeLoad: () => {
    throw redirect({ to: '/regions' });
  },
});
