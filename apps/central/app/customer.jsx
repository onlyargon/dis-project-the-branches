import { notFound, redirect } from 'next/navigation';
import { centralActor } from '../../../lib/central-auth.js';
import { Header } from '../../../ui/shell.jsx';

export async function customerActor() {
  const actor = await centralActor();
  if (!actor) redirect('/');
  if (actor.role !== 'customer') notFound();
  return actor;
}

export function CustomerHeader({ actor, active, browseHref = '/' }) {
  return <Header name={actor.display_name} links={[
    { href: browseHref, label: 'Browse tools', active: active === 'browse' },
    { href: '/bookings', label: 'My bookings', active: active === 'bookings' },
  ]} />;
}

export const titleCase = (status) => status.charAt(0).toUpperCase() + status.slice(1);
