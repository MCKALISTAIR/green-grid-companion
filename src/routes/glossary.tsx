import { lazy } from 'react';
import { createFileRoute } from '@tanstack/react-router';

const Glossary = lazy(() => import('@/pages/Glossary'));

export const Route = createFileRoute('/glossary')({
  component: Glossary,
});
