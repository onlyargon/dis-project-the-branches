import { branchConfig } from '../../../lib/branch-db.js';

export const dynamic = 'force-dynamic';

export default function Home() {
  return <main><h1>Branch {branchConfig().id}</h1><a href="/api/health">Service health</a></main>;
}
