import { branchConfig } from '../../../lib/branch-db.js';
import { staffActor } from '../../../lib/branch-auth.js';
import { SignIn, SignOut } from '../../../ui/sign-in.jsx';

export const dynamic = "force-dynamic";


export default async function Home({ searchParams }) {
  const actor = await staffActor();
  const title = `Branch ${branchConfig().id} staff sign-in`;
  if (!actor) return <SignIn title={title} failed={(await searchParams).login === 'failed'} />;
  return <main><h1>Branch {actor.branch_id}</h1><p>{actor.display_name}</p><SignOut /></main>;
}
