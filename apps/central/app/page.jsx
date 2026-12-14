import { centralActor } from '../../../lib/central-auth.js';
import { SignIn, SignOut } from '../../../ui/sign-in.jsx';

export default async function Home({ searchParams }) {
  const actor = await centralActor();
  if (!actor) return <SignIn title="Equipment rental portal" failed={(await searchParams).login === 'failed'} />;
  return <main><h1>Equipment rental portal</h1><p>{actor.display_name} · {actor.role}</p><SignOut /></main>;
}
