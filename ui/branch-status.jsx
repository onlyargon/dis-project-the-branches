import { WifiOffIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '#ui/components/alert.jsx';
import { Badge } from '#ui/components/badge.jsx';
import { Timestamp } from './shell.jsx';

export function ConnectionBadge({ connected }) {
  return <Badge variant={connected ? 'secondary' : 'warning'}>{connected ? 'Online' : 'Offline'}</Badge>;
}

export function BranchNotice({ label, lastContact, message }) {
  return <Alert variant="warning">
    <WifiOffIcon aria-hidden="true" />
    <AlertTitle>{label} is offline</AlertTitle>
    <AlertDescription>
      <span>{message ?? 'You can browse its last known availability. New booking requests are unavailable.'}</span>
      <span className="block">Last contact <Timestamp value={lastContact} /></span>
    </AlertDescription>
  </Alert>;
}
