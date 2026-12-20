import { branchConfig } from '../../../lib/branch-db.js';
import { staffActor } from '../../../lib/branch-auth.js';
import { staffOperations } from '../../../lib/staff-operations.js';
import { SignIn } from '../../../ui/sign-in.jsx';
import { Header, Page, PageHeading } from '../../../ui/shell.jsx';
import { Operations } from './operations.jsx';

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
    <Page>
      <PageHeading title="Collection and return" description={`Branch ${actor.branch_id}`} />
      <Operations data={data} branch={actor.branch_id} reservation={reservation} rental={rental} />
    </Page>
  </>;
}
