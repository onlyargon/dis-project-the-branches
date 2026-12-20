import { notFound } from 'next/navigation';
import { CircleAlertIcon, CircleCheckIcon, ClockIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '#ui/components/alert.jsx';
import { Card, CardContent, CardHeader } from '#ui/components/card.jsx';
import { AccessError } from '../../../../../lib/access.js';
import { ownRequests } from '../../../../../lib/central-requests.js';
import { Details, Page, PageHeading, Timestamp } from '../../../../../ui/shell.jsx';
import { Refresh } from '../../../../../ui/refresh.jsx';
import { CustomerHeader, customerActor, titleCase } from '../../customer.jsx';

const rejection = {
  unavailable: 'The item was unavailable when the branch checked.',
  not_active: 'The reservation was no longer active when the branch checked.',
  not_found: 'The branch could not find this reservation.',
  unknown_customer: 'The branch could not verify this customer reference.',
};

const outcome = {
  processing: { variant: 'warning', Icon: ClockIcon },
  confirmed: { variant: 'success', Icon: CircleCheckIcon },
  rejected: { variant: 'destructive', Icon: CircleAlertIcon },
};

export default async function RequestPage({ params }) {
  const actor = await customerActor();
  let request;
  try {
    request = await ownRequests(actor, (await params).id);
  } catch (error) {
    if (error instanceof AccessError && error.status === 404) notFound();
    throw error;
  }
  const reserve = request.kind === 'reserve';
  const processing = request.status === 'processing';
  const { variant, Icon } = outcome[request.status];
  return <>
    <CustomerHeader actor={actor} active="bookings" />
    <Page>
      {processing && <Refresh />}
      <PageHeading title={reserve ? 'Reservation request' : 'Cancellation request'} back={{ href: '/bookings', label: 'My bookings' }} />
      <Card className="max-w-2xl">
        <CardHeader>
          <Alert variant={variant} role="status">
            <Icon aria-hidden="true" />
            <AlertTitle><h2>{titleCase(request.status)}</h2></AlertTitle>
            <AlertDescription>
              {processing && <p>Waiting for Branch {request.branch_id} to respond. This status updates automatically.</p>}
              {request.status === 'confirmed' && <p>{reserve
                ? `Show your reservation reference when you collect the equipment at Branch ${request.branch_id}.`
                : 'The branch cancelled your reservation.'}</p>}
              {request.status === 'rejected' && <p>{rejection[request.outcome?.reason] ?? 'The branch rejected this request.'}</p>}
            </AlertDescription>
          </Alert>
        </CardHeader>
        <CardContent>
          <Details>
            {request.outcome?.reference && <div>
              <dt>Reservation reference</dt><dd className="font-mono font-semibold">{request.outcome.reference}</dd>
            </div>}
            <div><dt>Branch</dt><dd>Branch {request.branch_id}</dd></div>
            {reserve && <div><dt>Equipment ID</dt><dd className="font-mono">{request.target_id}</dd></div>}
            {!reserve && !request.outcome?.reference && <div><dt>Reservation reference</dt><dd className="font-mono">{request.target_id}</dd></div>}
            <div><dt>Submitted</dt><dd><Timestamp value={request.created_at} /></dd></div>
            <div><dt>Request ID</dt><dd className="font-mono">{request.id}</dd></div>
          </Details>
        </CardContent>
      </Card>
    </Page>
  </>;
}
