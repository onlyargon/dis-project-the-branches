import { notFound, redirect } from 'next/navigation';
import { Button } from '#ui/components/button.jsx';
import { Card, CardContent } from '#ui/components/card.jsx';
import { Field, FieldGroup, FieldLabel } from '#ui/components/field.jsx';
import { NativeSelect, NativeSelectOption } from '#ui/components/native-select.jsx';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '#ui/components/table.jsx';
import { centralActor } from '../../../../lib/central-auth.js';
import { companyReport } from '../../../../lib/reports.js';
import { BranchNotice, ConnectionBadge } from '../../../../ui/branch-status.jsx';
import { Header, Page, PageHeading, Timestamp } from '../../../../ui/shell.jsx';

export default async function Reports({ searchParams }) {
  const actor = await centralActor();
  if (!actor) redirect('/');
  if (actor.role !== 'manager') notFound();
  const query = await searchParams;
  const branch = ['A', 'B'].includes(query.branch) ? query.branch : '';
  const report = await companyReport(actor, branch);
  return <>
    <Header name={actor.display_name} links={[{ href: '/reports', label: 'Reports', active: true }]} />
    <Page>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeading title="Company reports" description={<>Central snapshot <Timestamp value={report.snapshotAt} /></>} />
        <form className="w-full sm:w-96" action="/reports" method="get">
          <FieldGroup className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
            <Field>
              <FieldLabel htmlFor="report-branch">Branch</FieldLabel>
              <NativeSelect id="report-branch" name="branch" defaultValue={branch}>
                <NativeSelectOption value="">All branches</NativeSelectOption>
                <NativeSelectOption value="A">Branch A</NativeSelectOption>
                <NativeSelectOption value="B">Branch B</NativeSelectOption>
              </NativeSelect>
            </Field>
            <Button type="submit">Refresh reports</Button>
          </FieldGroup>
        </form>
      </div>
      <section className="grid grid-cols-3 gap-2 sm:gap-4" aria-label="Rental totals">
        {[
          ['Available items', report.totals.available],
          ['Active reservations', report.totals.active_reservations],
          ['Open rentals', report.totals.open_rentals],
        ].map(([label, total]) => <Card key={label} size="sm">
          <CardContent>
            <dl className="flex flex-col gap-1">
              <dt className="text-xs text-muted-foreground sm:text-sm">{label}</dt>
              <dd className="text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">{total}</dd>
            </dl>
          </CardContent>
        </Card>)}
      </section>
      <section className="min-w-0 flex flex-col gap-3" aria-labelledby="branch-availability">
        <h2 className="text-xl font-semibold tracking-tight" id="branch-availability">Availability by branch</h2>
        <Table label="Availability by branch">
          <TableHeader><TableRow>{['Branch', 'Available', 'Reserved', 'Rented', 'Active reservations', 'Open rentals', 'Last contact', 'Data updated'].map((title) =>
            <TableHead key={title} scope="col">{title}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{report.branches.map((entry) => <TableRow key={entry.id}>
            <TableHead scope="row"><div className="flex flex-col items-start gap-1">{entry.name}<ConnectionBadge connected={entry.connected} /></div></TableHead>
            <TableCell>{entry.available}</TableCell><TableCell>{entry.reserved}</TableCell><TableCell>{entry.rented}</TableCell>
            <TableCell>{entry.active_reservations}</TableCell><TableCell>{entry.open_rentals}</TableCell>
            <TableCell><Timestamp value={entry.last_contact_at} /></TableCell>
            <TableCell><Timestamp value={entry.last_applied_at} /></TableCell>
          </TableRow>)}</TableBody>
        </Table>
        {report.branches.filter((entry) => !entry.connected).map((entry) => <BranchNotice key={entry.id}
          label={entry.name} lastContact={entry.last_contact_at} message="These figures use the last records the centre received." />)}
        <p className="text-sm text-muted-foreground">{report.totals.total} equipment items · Refresh loads the latest central copy.</p>
      </section>
    </Page>
  </>;
}
