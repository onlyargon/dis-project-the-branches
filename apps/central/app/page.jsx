import { redirect } from 'next/navigation';
import { Button } from '#ui/components/button.jsx';
import { Empty, EmptyHeader, EmptyTitle } from '#ui/components/empty.jsx';
import { Field, FieldGroup, FieldLabel } from '#ui/components/field.jsx';
import { NativeSelect, NativeSelectOption } from '#ui/components/native-select.jsx';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '#ui/components/table.jsx';
import { centralActor } from '../../../lib/central-auth.js';
import { catalog } from '../../../lib/catalog.js';
import { SignIn } from '../../../ui/sign-in.jsx';
import { Page, PageHeading, Timestamp } from '../../../ui/shell.jsx';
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
    <Page>
      <Refresh every={3500} />
      <PageHeading title="Find equipment" description="Reserve a tool for collection at its owning branch." />
      <form action="/" method="get">
        <FieldGroup className="gap-3 sm:grid sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
          <Field>
            <FieldLabel htmlFor="tool-type">Tool type</FieldLabel>
            <NativeSelect id="tool-type" name="tool" defaultValue={tool}>
              <NativeSelectOption value="">All tools</NativeSelectOption>
              {types.map(({ tool_type }) => <NativeSelectOption key={tool_type}>{tool_type}</NativeSelectOption>)}
            </NativeSelect>
          </Field>
          <Field>
            <FieldLabel htmlFor="catalog-branch">Branch</FieldLabel>
            <NativeSelect id="catalog-branch" name="branch" defaultValue={branch}>
              <NativeSelectOption value="">All branches</NativeSelectOption>
              {branches.map(({ id, name }) => <NativeSelectOption key={id} value={id}>{name}</NativeSelectOption>)}
            </NativeSelect>
          </Field>
          <Button type="submit" className="self-start sm:self-end">Search</Button>
        </FieldGroup>
      </form>
      {visibleBranches.filter((entry) => !entry.connected).map((entry) =>
        <BranchNotice key={entry.id} label={entry.name} lastContact={entry.last_contact_at} />)}
      {items.length > 0 ? <Table label="Equipment search results">
        <TableHeader><TableRow>{['Equipment', 'Branch', 'Availability', 'Data updated', 'Last contact', 'Action'].map((title) =>
          <TableHead key={title} scope="col">{title}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{items.map((item) => <TableRow key={item.id}>
          <TableCell><strong>{item.name}</strong><br /><span className="font-mono text-xs text-muted-foreground">{item.id}</span></TableCell>
          <TableCell><div className="flex flex-col items-start gap-1">{item.branch_name}<ConnectionBadge connected={item.connected} /></div></TableCell>
          <TableCell>{item.connected ? titleCase(item.status) : `Last known: ${item.status}`}</TableCell>
          <TableCell><Timestamp value={item.applied_at} /></TableCell>
          <TableCell><Timestamp value={item.last_contact_at} /></TableCell>
          <TableCell><Button asChild size="sm" variant="outline">
            <a href={`/equipment/${item.id}`} aria-label={`View ${item.name} ${item.id}`}>
              {item.connected ? 'View item' : 'View only'}
            </a>
          </Button></TableCell>
        </TableRow>)}</TableBody>
      </Table> : <Empty className="border"><EmptyHeader><EmptyTitle>No equipment matches these filters.</EmptyTitle></EmptyHeader></Empty>}
    </Page>
  </>;
}
