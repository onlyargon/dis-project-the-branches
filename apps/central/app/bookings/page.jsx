import { Badge } from '#ui/components/badge.jsx';
import { Empty, EmptyHeader, EmptyTitle } from '#ui/components/empty.jsx';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '#ui/components/table.jsx';
import { ownReservations } from '../../../../lib/catalog.js';
import { ownRequests } from '../../../../lib/central-requests.js';
import { Page, PageHeading, Timestamp } from '../../../../ui/shell.jsx';
import { Refresh } from '../../../../ui/refresh.jsx';
import { CustomerHeader, customerActor, titleCase } from '../customer.jsx';
import { RequestButton } from '../request-button.jsx';

const requestVariants = { rejected: 'destructive', processing: 'warning', confirmed: 'secondary' };

export default async function BookingsPage() {
  const actor = await customerActor();
  const [reservations, requests] = await Promise.all([ownReservations(actor), ownRequests(actor)]);
  return <>
    <CustomerHeader actor={actor} active="bookings" />
    <Page>
      <Refresh />
      <PageHeading title="My bookings" />
      <section className="min-w-0 flex flex-col gap-3" aria-labelledby="bookings-reservations">
        <h2 className="text-xl font-semibold tracking-tight" id="bookings-reservations">Reservations</h2>
        {reservations.length ? <Table label="Reservations">
          <TableHeader><TableRow>{['Equipment', 'Reservation', 'Branch', 'Status', 'Action'].map((title) =>
            <TableHead key={title} scope="col">{title}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{reservations.map((entry) => <TableRow key={entry.id}>
            <TableCell>{entry.name ?? entry.item_id}<br /><span className="font-mono text-xs text-muted-foreground">{entry.item_id}</span></TableCell>
            <TableCell className="font-mono text-xs">{entry.id}</TableCell>
            <TableCell>{entry.branch_name}</TableCell>
            <TableCell><Badge variant={entry.status === 'active' ? 'secondary' : 'outline'}>{titleCase(entry.status)}</Badge></TableCell>
            <TableCell>{entry.pending ? <a className="text-link underline-offset-4 hover:underline" href={`/requests/${entry.pending}`}>Cancellation processing</a>
              : entry.status === 'active' ? entry.connected
                ? <RequestButton customerId={actor.id} kind="cancel" target={entry.id} />
                : <Badge variant="warning">Branch offline</Badge> : '—'}</TableCell>
          </TableRow>)}</TableBody>
        </Table> : <Empty className="border"><EmptyHeader><EmptyTitle>You have no reservations yet.</EmptyTitle></EmptyHeader></Empty>}
      </section>
      <section className="min-w-0 flex flex-col gap-3" aria-labelledby="booking-requests">
        <h2 className="text-xl font-semibold tracking-tight" id="booking-requests">Requests</h2>
        {requests.length ? <Table label="Booking requests">
          <TableHeader><TableRow>{['Request', 'Branch', 'Submitted', 'Status'].map((title) =>
            <TableHead key={title} scope="col">{title}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{requests.map((entry) => <TableRow key={entry.id}>
            <TableCell><a className="text-link underline-offset-4 hover:underline" href={`/requests/${entry.id}`}>
              {entry.kind === 'reserve' ? 'Reservation' : 'Cancellation'} <span className="font-mono text-xs">{entry.target_id}</span>
            </a></TableCell>
            <TableCell>Branch {entry.branch_id}</TableCell>
            <TableCell><Timestamp value={entry.created_at} /></TableCell>
            <TableCell><Badge variant={requestVariants[entry.status]}>{titleCase(entry.status)}</Badge></TableCell>
          </TableRow>)}</TableBody>
        </Table> : <Empty className="border"><EmptyHeader><EmptyTitle>You have no booking requests yet.</EmptyTitle></EmptyHeader></Empty>}
      </section>
    </Page>
  </>;
}
