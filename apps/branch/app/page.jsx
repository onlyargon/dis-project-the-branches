import { branchConfig } from '../../../lib/branch-db.js';
import { staffActor } from '../../../lib/branch-auth.js';
import { staffOperations } from '../../../lib/staff-operations.js';
import { SignIn } from '../../../ui/sign-in.jsx';
import { Header } from '../../../ui/shell.jsx';
import { Operations } from './operations.jsx';
import './operations.css';

export const dynamic = 'force-dynamic';

const reference = (value) => typeof value === 'string' ? value.trim().slice(0, 83) : '';

export default async function Home({ searchParams }) {
  const actor = await staffActor();
  const query = await searchParams;
  if (!actor) return <SignIn title={`Branch ${branchConfig().id} staff sign-in`} failed={query.login === 'failed'} />;
  const reservation = reference(query.reservation);
  const rental = reference(query.rental);
  const data = staffOperations(actor, reservation, rental);
  return <>
    <Header name={actor.display_name} links={[{ href: '/', label: 'Operations', active: true }]} />
    <main>
      <div className="page-heading"><h1>Collection and return</h1><p>Branch {actor.branch_id}</p></div>
      <Operations data={data} branch={actor.branch_id} reservation={reservation} rental={rental} />
    </main>
  </>;
}
