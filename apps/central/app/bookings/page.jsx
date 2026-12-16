import { ownReservations } from '../../../../lib/catalog.js';
import { ownRequests } from '../../../../lib/central-requests.js';
import { Timestamp } from '../../../../ui/shell.jsx';
import { Refresh } from '../../../../ui/refresh.jsx';
import { CustomerHeader, customerActor, titleCase } from '../customer.jsx';
import { RequestButton } from '../request-button.jsx';

export default async function BookingsPage() {
  const actor = await customerActor();
  const [reservations, requests] = await Promise.all([ownReservations(actor), ownRequests(actor)]);
  return <>
    <CustomerHeader actor={actor} active="bookings" />
    <main>
      <Refresh />
      <div className="page-heading"><h1>My bookings</h1></div>
      <div className="stack">
        <h2>Reservations</h2>
        {reservations.length ? <div className="table-wrap" role="region" aria-label="Reservations" tabIndex={0}><table>
          <thead><tr>{['Equipment', 'Reservation', 'Branch', 'Status', 'Action'].map((title) => <th key={title} scope="col">{title}</th>)}</tr></thead>
          <tbody>{reservations.map((entry) => <tr key={entry.id}>
            <td>{entry.name ?? entry.item_id}<br /><span className="muted reference">{entry.item_id}</span></td>
            <td className="reference">{entry.id}</td>
            <td>{entry.branch_name}</td>
            <td>{titleCase(entry.status)}</td>
            <td>{entry.pending ? <a href={`/requests/${entry.pending}`}>Cancellation processing</a>
              : entry.status === 'active' ? entry.connected
                ? <RequestButton customerId={actor.id} kind="cancel" target={entry.id} />
                : <span className="badge warning">Branch offline</span> : '—'}</td>
          </tr>)}</tbody>
        </table></div> : <p className="notice">You have no reservations yet.</p>}
        <h2>Requests</h2>
        {requests.length ? <div className="table-wrap" role="region" aria-label="Booking requests" tabIndex={0}><table>
          <thead><tr>{['Request', 'Branch', 'Submitted', 'Status'].map((title) => <th key={title} scope="col">{title}</th>)}</tr></thead>
          <tbody>{requests.map((entry) => <tr key={entry.id}>
            <td><a href={`/requests/${entry.id}`}>{entry.kind === 'reserve' ? 'Reservation' : 'Cancellation'} <span className="reference">{entry.target_id}</span></a></td>
            <td>Branch {entry.branch_id}</td>
            <td><Timestamp value={entry.created_at} /></td>
            <td><span className={`badge ${entry.status === 'rejected' ? 'error' : entry.status === 'processing' ? 'warning' : ''}`}>{titleCase(entry.status)}</span></td>
          </tr>)}</tbody>
        </table></div> : <p className="notice">You have no booking requests yet.</p>}
      </div>
    </main>
  </>;
}
