import { notFound } from 'next/navigation';
import { ClockIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '#ui/components/alert.jsx';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '#ui/components/card.jsx';
import { itemDetails } from '../../../../../lib/catalog.js';
import { Details, Page, PageHeading, Timestamp } from '../../../../../ui/shell.jsx';
import { Refresh } from '../../../../../ui/refresh.jsx';
import { BranchNotice } from '../../../../../ui/branch-status.jsx';
import { catalogFilters, catalogHref, canRequest } from '../../catalog-filters.js';
import { CustomerHeader, customerActor, titleCase } from '../../customer.jsx';
import { RequestButton } from '../../request-button.jsx';

export default async function ItemPage({ params, searchParams }) {
  const actor = await customerActor();
  const { item, pending } = await itemDetails(actor, (await params).id);
  if (!item) notFound();
  const browseHref = catalogHref('/', catalogFilters(await searchParams));
  return <>
    <CustomerHeader actor={actor} active="browse" browseHref={browseHref} />
    <Page>
      <Refresh />
      <PageHeading title={item.name} description={<span className="font-mono">{item.id}</span>}
        back={{ href: browseHref, label: 'Back to search results' }} />
      {!item.connected && <BranchNotice label={item.branch_name} lastContact={item.last_contact_at} />}
      <div className="grid items-start gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle><h2>Equipment details</h2></CardTitle>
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
          <CardHeader>
            <CardTitle><h2>Reservation request</h2></CardTitle>
            <CardDescription>Collection at {item.branch_name}</CardDescription>
          </CardHeader>
          <CardContent>
            {pending ? <Alert variant="warning" role="status">
              <ClockIcon aria-hidden="true" />
              <AlertTitle>Processing</AlertTitle>
              <AlertDescription>
                <span>Waiting for {item.branch_name} to confirm availability.</span>
                <a className="block" href={`/requests/${pending.id}`}>View request status</a>
              </AlertDescription>
            </Alert> : <p>
              {canRequest(item) ? 'Wait for the branch to confirm your reservation before going to collect this item.'
                : item.connected ? 'This item is currently unavailable to reserve.'
                  : 'You can request a reservation when the branch reconnects.'}
            </p>}
          </CardContent>
          {!pending && <CardFooter>
            <RequestButton customerId={actor.id} kind="reserve" target={item.id} disabled={!canRequest(item)} />
          </CardFooter>}
        </Card>
      </div>
    </Page>
  </>;
}
