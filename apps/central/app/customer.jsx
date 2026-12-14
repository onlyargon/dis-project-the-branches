import { notFound, redirect } from 'next/navigation';
import { centralActor } from '../../../lib/central-auth.js';
import { Header, Timestamp } from '../../../ui/shell.jsx';

export async function customerActor() {
  const actor = await centralActor();
  if (!actor) redirect('/');
  if (actor.role !== 'customer') notFound();
  return actor;
}

export function CustomerHeader({ actor, active }) {
  return <Header name={actor.display_name} links={[
    { href: '/', label: 'Browse tools', active: active === 'browse' },
    { href: '/bookings', label: 'My bookings', active: active === 'bookings' },
  ]} />;
}

export function ConnectionBadge({ connected }) {
  return <span className={connected ? 'badge' : 'badge warning'}>{connected ? 'Online' : 'Offline'}</span>;
}

export function BranchNotice({ label, lastContact, message }) {
  return <div className="notice warning">
    <strong>{label} is offline</strong>
    <p>{message ?? 'You can browse its last known availability. New booking requests are unavailable.'}</p>
    <p>Last contact <Timestamp value={lastContact} /></p>
  </div>;
}

export const titleCase = (status) => status.charAt(0).toUpperCase() + status.slice(1);
