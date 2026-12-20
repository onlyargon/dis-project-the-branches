import Link from 'next/link';
import { Badge } from '#ui/components/badge.jsx';
import { Button } from '#ui/components/button.jsx';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '#ui/components/empty.jsx';
import { ownReservations } from '../../../../lib/catalog.js';
import { ownRequests } from '../../../../lib/central-requests.js';
import { Page, PageHeading, Timestamp } from '../../../../ui/shell.jsx';
import { Refresh } from '../../../../ui/refresh.jsx';
import { CustomerHeader, customerActor, titleCase } from '../customer.jsx';
import { RequestButton } from '../request-button.jsx';

const requestVariants = { rejected: 'destructive', processing: 'warning', confirmed: 'secondary' };

function ReservationList({ reservations, customerId }) {
  return <ul className="divide-y rounded-xl border bg-card">
    {reservations.map((entry) => <li key={entry.id} className="flex flex-wrap items-start justify-between gap-3 p-4">
      <div className="min-w-0">
        <h3 className="font-semibold">{entry.name ?? entry.item_id}</h3>
        <p className="text-sm text-muted-foreground">{entry.branch_name} · <span className="font-mono text-xs wrap-anywhere">{entry.id}</span></p>
      </div>
      <div className="flex w-full min-w-0 flex-col items-start gap-2 sm:w-auto sm:max-w-xs sm:items-end">
        <Badge variant={entry.status === 'active' ? 'secondary' : 'outline'}>
          {entry.status === 'fulfilled' ? 'Collected' : titleCase(entry.status)}
        </Badge>
        {entry.pending ? <Link prefetch={false} className="text-sm text-link underline-offset-4 hover:underline"
          href={`/requests/${entry.pending}`}>View cancellation status</Link>
          : entry.status === 'active' && <>
            {!entry.connected && <span className="text-sm text-muted-foreground">Cancellation is unavailable while the branch is offline.</span>}
            <RequestButton customerId={customerId} kind="cancel" target={entry.id} disabled={!entry.connected} />
          </>}
      </div>
    </li>)}
  </ul>;
}

export default async function BookingsPage() {
  const actor = await customerActor();
  const [reservations, requests] = await Promise.all([ownReservations(actor), ownRequests(actor)]);
  const active = reservations.filter((entry) => entry.status === 'active');
  const past = reservations.filter((entry) => entry.status !== 'active');
  const orderedRequests = [
    ...requests.filter((entry) => entry.status === 'processing'),
    ...requests.filter((entry) => entry.status !== 'processing'),
  ];
  return <>
    <CustomerHeader actor={actor} active="bookings" />
    <Page>
      <Refresh />
      <PageHeading title="My bookings" />
      {orderedRequests[0]?.status === 'processing' && <Button asChild size="sm" variant="outline" className="self-start">
        <a href="#booking-requests">View processing requests</a>
      </Button>}
      <section className="flex min-w-0 flex-col gap-3" aria-labelledby="bookings-reservations">
        <h2 className="text-xl font-semibold tracking-tight" id="bookings-reservations">Active reservations</h2>
        {active.length ? <ReservationList reservations={active} customerId={actor.id} />
          : <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>You have no active reservations.</EmptyTitle>
              <EmptyDescription>Confirmed reservations appear here until collection or cancellation.</EmptyDescription>
            </EmptyHeader>
            <Button asChild variant="outline"><Link href="/">Browse equipment</Link></Button>
          </Empty>}
      </section>
      <section className="flex min-w-0 flex-col gap-3" aria-labelledby="booking-requests">
        <h2 className="text-xl font-semibold tracking-tight" id="booking-requests">Booking requests</h2>
        {orderedRequests.length ? <ul className="divide-y rounded-xl border bg-card">
          {orderedRequests.map((entry) => <li key={entry.id}>
            <Link prefetch={false} href={`/requests/${entry.id}`}
              className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
              <span className="min-w-0">
                <span className="block font-medium text-link">
                  {entry.kind === 'reserve' ? 'Reservation' : 'Cancellation'} <span className="font-mono text-xs wrap-anywhere">{entry.target_id}</span>
                </span>
                <span className="block text-sm text-muted-foreground">Branch {entry.branch_id} · <Timestamp value={entry.created_at} /></span>
              </span>
              <Badge variant={requestVariants[entry.status]}>{titleCase(entry.status)}</Badge>
            </Link>
          </li>)}
        </ul> : <Empty className="border"><EmptyHeader><EmptyTitle>You have no booking requests yet.</EmptyTitle></EmptyHeader></Empty>}
      </section>
      {past.length > 0 && <section className="flex min-w-0 flex-col gap-3" aria-labelledby="past-reservations">
        <h2 className="text-xl font-semibold tracking-tight" id="past-reservations">Past reservations</h2>
        <ReservationList reservations={past} customerId={actor.id} />
      </section>}
    </Page>
  </>;
}
