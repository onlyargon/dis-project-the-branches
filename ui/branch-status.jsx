import { Timestamp } from './shell.jsx';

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
