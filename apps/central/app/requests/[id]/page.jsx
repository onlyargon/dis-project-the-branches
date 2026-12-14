import { notFound } from 'next/navigation';
import { AccessError } from '../../../../../lib/access.js';
import { ownRequests } from '../../../../../lib/central-requests.js';
import { Timestamp } from '../../../../../ui/shell.jsx';
import { Refresh } from '../../../../../ui/refresh.jsx';
import { CustomerHeader, customerActor, titleCase } from '../../customer.jsx';

const rejection = {
  unavailable: 'The item was unavailable when the branch checked.',
  not_active: 'The reservation was no longer active when the branch checked.',
  not_found: 'The branch could not find this reservation.',
  unknown_customer: 'The branch could not verify this customer reference.',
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
  return <>
    <CustomerHeader actor={actor} active="bookings" />
    <main>
      {processing && <Refresh />}
      <div className="page-heading"><a className="detail-back" href="/bookings">← My bookings</a><h1>{reserve ? 'Reservation request' : 'Cancellation request'}</h1></div>
      <section className="panel centered-panel">
        <div className="panel-body" aria-live="polite">
          <div className={request.status === 'rejected' ? 'notice error' : 'notice'}>
            <h2>{titleCase(request.status)}</h2>
            {processing && <p>Waiting for Branch {request.branch_id}. Your request will stay here while the branch reconnects.</p>}
            {request.status === 'confirmed' && <p>{reserve ? 'The branch confirmed your reservation.' : 'The branch cancelled your reservation.'}</p>}
            {request.status === 'rejected' && <p>{rejection[request.outcome?.reason] ?? 'The branch rejected this request.'}</p>}
          </div>
          <dl className="details">
            <div><dt>Request</dt><dd className="reference">{request.id}</dd></div>
            <div><dt>Branch</dt><dd>Branch {request.branch_id}</dd></div>
            <div><dt>{reserve ? 'Equipment' : 'Reservation'}</dt><dd className="reference">{request.target_id}</dd></div>
            <div><dt>Submitted</dt><dd><Timestamp value={request.created_at} /></dd></div>
            {request.outcome?.reference && <div><dt>Confirmed reference</dt><dd className="reference">{request.outcome.reference}</dd></div>}
          </dl>
        </div>
      </section>
    </main>
  </>;
}
