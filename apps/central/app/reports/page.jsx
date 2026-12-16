import { notFound, redirect } from 'next/navigation';
import { centralActor } from '../../../../lib/central-auth.js';
import { companyReport } from '../../../../lib/reports.js';
import { BranchNotice, ConnectionBadge } from '../../../../ui/branch-status.jsx';
import { Header, Timestamp } from '../../../../ui/shell.jsx';
import { DemoConnectionControl } from './demo-connection-control.jsx';
import './reports.css';

export default async function Reports({ searchParams }) {
  const actor = await centralActor();
  if (!actor) redirect('/');
  if (actor.role !== 'manager') notFound();
  const query = await searchParams;
  const branch = ['A', 'B'].includes(query.branch) ? query.branch : '';
  const report = await companyReport(actor, branch);
  const demoControls = process.env.DEMO_CONNECTION_CONTROL === 'true';
  return <>
    <Header name={actor.display_name} links={[{ href: '/reports', label: 'Reports', active: true }]} />
    <main>
      <div className="report-heading">
        <div className="page-heading"><h1>Company reports</h1><p>Central snapshot <Timestamp value={report.snapshotAt} /></p></div>
        <form className="fields" action="/reports" method="get">
          <label>Branch<select name="branch" defaultValue={branch}>
            <option value="">All branches</option><option value="A">Branch A</option><option value="B">Branch B</option>
          </select></label>
          <button>Refresh reports</button>
        </form>
      </div>
      <div className="stack">
        <dl className="report-summary" aria-label="Rental totals">
          <div className="panel"><dt>Available items</dt><dd>{report.totals.available}</dd></div>
          <div className="panel"><dt>Active reservations</dt><dd>{report.totals.active_reservations}</dd></div>
          <div className="panel"><dt>Open rentals</dt><dd>{report.totals.open_rentals}</dd></div>
        </dl>
        <h2>Availability by branch</h2>
        {demoControls && <p className="muted">Demo controls pause or resume each local branch worker.</p>}
        <div className="table-wrap" role="region" aria-label="Availability by branch" tabIndex={0}><table>
          <thead><tr>{['Branch', 'Available', 'Reserved', 'Rented', 'Active reservations', 'Open rentals', 'Last contact', 'Data updated', ...(demoControls ? ['Demo connection'] : [])].map((title) =>
            <th key={title} scope="col">{title}</th>)}</tr></thead>
          <tbody>{report.branches.map((entry) => <tr key={entry.id}>
            <th scope="row">{entry.name}<br /><ConnectionBadge connected={entry.connected} /></th>
            <td>{entry.available}</td><td>{entry.reserved}</td><td>{entry.rented}</td>
            <td>{entry.active_reservations}</td><td>{entry.open_rentals}</td>
            <td><Timestamp value={entry.last_contact_at} /></td>
            <td><Timestamp value={entry.last_applied_at} /></td>
            {demoControls && <td><DemoConnectionControl branch={entry.id} connected={entry.connected} /></td>}
          </tr>)}</tbody>
        </table></div>
        {report.branches.filter((entry) => !entry.connected).map((entry) => <BranchNotice key={entry.id}
          label={entry.name} lastContact={entry.last_contact_at} message="These figures use the last records the centre received." />)}
        <p className="muted">{report.totals.total} equipment items · Refresh loads the latest central copy.</p>
      </div>
    </main>
  </>;
}
