import { notFound } from 'next/navigation';
import { ClockIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '#ui/components/alert.jsx';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '#ui/components/card.jsx';
import { itemDetails } from '../../../../../lib/catalog.js';
import { Details, Page, PageHeading, Timestamp } from '../../../../../ui/shell.jsx';
import { Refresh } from '../../../../../ui/refresh.jsx';
import { BranchNotice } from '../../../../../ui/branch-status.jsx';
import { CustomerHeader, customerActor, titleCase } from '../../customer.jsx';
import { RequestButton } from '../../request-button.jsx';

export default async function ItemPage({ params }) {
  const actor = await customerActor();
  const { item, pending } = await itemDetails(actor, (await params).id);
  if (!item) notFound();
  return <>
    <CustomerHeader actor={actor} active="browse" />
    <Page>
      <Refresh />
      <PageHeading title="Reserve equipment" back={{ href: '/', label: 'Back to search' }} />
      {!item.connected && <BranchNotice label={item.branch_name} lastContact={item.last_contact_at} />}
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle><h2>{item.name}</h2></CardTitle>
            <CardDescription className="font-mono">{item.id}</CardDescription>
          </CardHeader>
          <CardContent>
            <Details>
              <div><dt>Collection branch</dt><dd>{item.branch_name}</dd></div>
              <div><dt>{item.connected ? 'Availability' : 'Last known availability'}</dt><dd>{titleCase(item.status)}</dd></div>
              <div><dt>Data updated</dt><dd><Timestamp value={item.applied_at} /></dd></div>
              <div><dt>Last branch contact</dt><dd><Timestamp value={item.last_contact_at} /></dd></div>
            </Details>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle><h2>Reservation request</h2></CardTitle></CardHeader>
          <CardContent>
            <Details>
              <div><dt>Customer</dt><dd>{actor.display_name}</dd></div>
              <div><dt>Collection branch</dt><dd>{item.branch_name}</dd></div>
            </Details>
            {pending ? <Alert variant="warning" role="status">
              <ClockIcon aria-hidden="true" />
              <AlertTitle>Processing</AlertTitle>
              <AlertDescription>
                <span>Waiting for {item.branch_name} to confirm availability.</span>
                <a className="block" href={`/requests/${pending.id}`}>View request status</a>
              </AlertDescription>
            </Alert> : <>
              <p>The owning branch checks availability when it receives your request.</p>
              {item.status !== 'available' && <p className="mt-1 text-muted-foreground">This item is currently unavailable.</p>}
            </>}
          </CardContent>
          {!pending && <CardFooter>
            <RequestButton customerId={actor.id} kind="reserve" target={item.id} disabled={!item.connected || item.status !== 'available'} />
          </CardFooter>}
        </Card>
      </div>
    </Page>
  </>;
}
