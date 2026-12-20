import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { RotateCwIcon } from 'lucide-react';
import { Button } from '#ui/components/button.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '#ui/components/card.jsx';
import { centralActor } from '../../../../lib/central-auth.js';
import { companyReport } from '../../../../lib/reports.js';
import { BranchNotice, ConnectionBadge } from '../../../../ui/branch-status.jsx';
import { Details, Header, Page, PageHeading, Timestamp } from '../../../../ui/shell.jsx';

const branchOptions = [
  { id: '', label: 'All branches' },
  { id: 'A', label: 'Branch A' },
  { id: 'B', label: 'Branch B' },
];
const totals = [
  ['Available items', 'available'],
  ['Active reservations', 'active_reservations'],
  ['Open rentals', 'open_rentals'],
];

function BranchReport({ entry }) {
  return <Card role="region" aria-labelledby={`report-${entry.id}`}>
    <CardHeader>
      <div className="flex items-center justify-between gap-2">
        <CardTitle><h3 id={`report-${entry.id}`}>{entry.name}</h3></CardTitle>
        <ConnectionBadge connected={entry.connected} />
      </div>
    </CardHeader>
    <CardContent>
      <Details>
        <div><dt>Available items</dt><dd className="tabular-nums">{entry.available}</dd></div>
        <div><dt>Reserved items</dt><dd className="tabular-nums">{entry.reserved}</dd></div>
        <div><dt>Rented items</dt><dd className="tabular-nums">{entry.rented}</dd></div>
        <div><dt>Active reservations</dt><dd className="tabular-nums">{entry.active_reservations}</dd></div>
        <div><dt>Open rentals</dt><dd className="tabular-nums">{entry.open_rentals}</dd></div>
        <div><dt>Last contact</dt><dd><Timestamp value={entry.last_contact_at} /></dd></div>
        <div><dt>Data last received</dt><dd><Timestamp value={entry.last_applied_at} /></dd></div>
      </Details>
    </CardContent>
  </Card>;
}

export default async function Reports({ searchParams }) {
  const actor = await centralActor();
  if (!actor) redirect('/');
  if (actor.role !== 'manager') notFound();
  const query = await searchParams;
  const scope = branchOptions.find(({ id }) => id === query.branch) ?? branchOptions[0];
  const report = await companyReport(actor, scope.id);
  return <>
    <Header name={actor.display_name} links={[{ href: '/reports', label: 'Reports', active: true }]} />
    <Page>
      <PageHeading title="Company reports" description={<>Report loaded <Timestamp value={report.snapshotAt} /></>} />
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <nav className="flex flex-wrap gap-1" aria-label="Report branch">
          {branchOptions.map(({ id, label }) => <Button asChild key={id} variant={id === scope.id ? 'secondary' : 'ghost'}>
            <Link prefetch={false} href={id ? `/reports?branch=${id}` : '/reports'}
              aria-current={id === scope.id ? 'page' : undefined}>{label}</Link>
          </Button>)}
        </nav>
        <form action="/reports" method="get">
          {scope.id && <input type="hidden" name="branch" value={scope.id} />}
          <Button type="submit" variant="outline"><RotateCwIcon data-icon="inline-start" aria-hidden="true" />Refresh report</Button>
        </form>
      </div>
      {report.branches.filter((entry) => !entry.connected).map((entry) => <BranchNotice key={entry.id}
        label={entry.name} lastContact={entry.last_contact_at} message="The report uses the latest records the centre received from this branch." />)}
      {report.branches.length > 0 ? <>
        <section className="flex flex-col gap-3" aria-labelledby="report-totals">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 className="text-xl font-semibold tracking-tight" id="report-totals">{scope.label} totals</h2>
            <p className="text-sm text-muted-foreground">{report.totals.total} equipment items</p>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:gap-4">
            {totals.map(([label, key]) => <Card key={key} size="sm">
              <CardContent>
                <dl className="flex flex-col gap-1">
                  <dt className="text-xs text-muted-foreground sm:text-sm">{label}</dt>
                  <dd className="text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{report.totals[key]}</dd>
                </dl>
              </CardContent>
            </Card>)}
          </div>
        </section>
        <section className="flex min-w-0 flex-col gap-3" aria-labelledby="branch-availability">
          <h2 className="text-xl font-semibold tracking-tight" id="branch-availability">Branch details</h2>
          <div className="grid items-start gap-4 md:grid-cols-2">
            {report.branches.map((entry) => <BranchReport key={entry.id} entry={entry} />)}
          </div>
        </section>
      </> : <p className="text-muted-foreground">No branch data is available yet.</p>}
    </Page>
  </>;
}
