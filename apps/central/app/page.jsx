import { redirect } from 'next/navigation';
import { centralActor } from '../../../lib/central-auth.js';
import { catalog } from '../../../lib/catalog.js';
import { SignIn } from '../../../ui/sign-in.jsx';
import { Timestamp } from '../../../ui/shell.jsx';
import { Refresh } from '../../../ui/refresh.jsx';
import { BranchNotice, ConnectionBadge } from '../../../ui/branch-status.jsx';
import { CustomerHeader, titleCase } from './customer.jsx';

export default async function Home({ searchParams }) {
  const actor = await centralActor();
  const query = await searchParams;
  if (!actor) return <SignIn title="Equipment rental portal" failed={query.login === 'failed'} />;
  if (actor.role === 'manager') redirect('/reports');
  const branch = ['A', 'B'].includes(query.branch) ? query.branch : '';
  const tool = typeof query.tool === 'string' ? query.tool.slice(0, 120) : '';
  const { branches, items, types } = await catalog(actor, { branch, tool });
  const visibleBranches = branches.filter(({ id }) => !branch || branch === id);
  return <>
    <CustomerHeader actor={actor} active="browse" />
    <main>
      <Refresh every={3500} />
      <div className="page-heading"><h1>Find equipment</h1><p>Reserve a tool for collection at its owning branch.</p></div>
      <div className="stack">
        <form className="fields" action="/" method="get">
          <label>Tool type<select name="tool" defaultValue={tool}>
            <option value="">All tools</option>
            {types.map(({ tool_type }) => <option key={tool_type}>{tool_type}</option>)}
          </select></label>
          <label>Branch<select name="branch" defaultValue={branch}>
            <option value="">All branches</option>
            {branches.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select></label>
          <button>Search</button>
        </form>
        {visibleBranches.filter((entry) => !entry.connected).map((entry) =>
          <BranchNotice key={entry.id} label={entry.name} lastContact={entry.last_contact_at} />)}
        {items.length > 0 ? <div className="table-wrap" role="region" aria-label="Equipment search results" tabIndex={0}><table>
          <thead><tr>{['Equipment', 'Branch', 'Availability', 'Data updated', 'Last contact', 'Action'].map((title) =>
            <th key={title} scope="col">{title}</th>)}</tr></thead>
          <tbody>{items.map((item) => <tr key={item.id}>
            <td><strong>{item.name}</strong><br /><span className="reference muted">{item.id}</span></td>
            <td>{item.branch_name}<br /><ConnectionBadge connected={item.connected} /></td>
            <td>{item.connected ? titleCase(item.status) : `Last known: ${item.status}`}</td>
            <td><Timestamp value={item.applied_at} /></td>
            <td><Timestamp value={item.last_contact_at} /></td>
            <td><a className="button secondary" href={`/equipment/${item.id}`} aria-label={`View ${item.name} ${item.id}`}>
              {item.connected ? 'View item' : 'View only'}
            </a></td>
          </tr>)}</tbody>
        </table></div> : <p className="notice">No equipment matches these filters.</p>}
      </div>
    </main>
  </>;
}
