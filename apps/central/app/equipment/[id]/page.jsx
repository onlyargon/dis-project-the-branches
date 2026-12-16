import { notFound } from 'next/navigation';
import { itemDetails } from '../../../../../lib/catalog.js';
import { Timestamp } from '../../../../../ui/shell.jsx';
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
    <main>
      <Refresh />
      <div className="page-heading"><a className="detail-back" href="/">← Back to search</a><h1>Reserve equipment</h1></div>
      <div className="stack">
        {!item.connected && <BranchNotice label={item.branch_name} lastContact={item.last_contact_at} />}
        <div className="split">
          <section className="panel" aria-labelledby="item-name">
            <div className="panel-heading"><h2 id="item-name">{item.name}</h2><p className="reference muted">{item.id}</p></div>
            <div className="panel-body"><dl className="details">
              <div><dt>Collection branch</dt><dd>{item.branch_name}</dd></div>
              <div><dt>{item.connected ? 'Availability' : 'Last known availability'}</dt><dd>{titleCase(item.status)}</dd></div>
              <div><dt>Data updated</dt><dd><Timestamp value={item.applied_at} /></dd></div>
              <div><dt>Last branch contact</dt><dd><Timestamp value={item.last_contact_at} /></dd></div>
            </dl></div>
          </section>
          <section className="panel" aria-labelledby="request-heading">
            <h2 className="panel-heading" id="request-heading">Reservation request</h2>
            <div className="panel-body">
              <dl className="details">
                <div><dt>Customer</dt><dd>{actor.display_name}</dd></div>
                <div><dt>Collection branch</dt><dd>{item.branch_name}</dd></div>
              </dl>
              {pending ? <div className="notice">
                <strong>Processing</strong>
                <p>Waiting for {item.branch_name} to confirm availability.</p>
                <a href={`/requests/${pending.id}`}>View request status</a>
              </div> : <>
                <p>The owning branch checks availability when it receives your request.</p>
                {item.status !== 'available' && <p className="muted">This item is currently unavailable.</p>}
                <RequestButton customerId={actor.id} kind="reserve" target={item.id} disabled={!item.connected || item.status !== 'available'} />
              </>}
            </div>
          </section>
        </div>
      </div>
    </main>
  </>;
}
