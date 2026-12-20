import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ChevronRightIcon } from 'lucide-react';
import { Badge } from '#ui/components/badge.jsx';
import { Button } from '#ui/components/button.jsx';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '#ui/components/empty.jsx';
import { Field, FieldLabel } from '#ui/components/field.jsx';
import { NativeSelect, NativeSelectOption } from '#ui/components/native-select.jsx';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '#ui/components/table.jsx';
import { centralActor } from '../../../lib/central-auth.js';
import { catalog } from '../../../lib/catalog.js';
import { SignIn } from '../../../ui/sign-in.jsx';
import { Page, PageHeading } from '../../../ui/shell.jsx';
import { Refresh } from '../../../ui/refresh.jsx';
import { BranchNotice } from '../../../ui/branch-status.jsx';
import { catalogFilters, catalogHref, canRequest } from './catalog-filters.js';
import { CustomerHeader, titleCase } from './customer.jsx';

export default async function Home({ searchParams }) {
  const actor = await centralActor();
  const query = await searchParams;
  if (!actor) return <SignIn title="Equipment rental portal" failed={query.login === 'failed'} />;
  if (actor.role === 'manager') redirect('/reports');
  const filters = catalogFilters(query);
  const { branch, tool, available } = filters;
  const { branches, items, types } = await catalog(actor, filters);
  const results = available ? items.filter(canRequest) : items;
  const visibleBranches = branches.filter(({ id }) => !branch || branch === id);
  const filtered = Boolean(branch || tool || available);
  return <>
    <CustomerHeader actor={actor} active="browse" browseHref={catalogHref('/', filters)} />
    <Page>
      <Refresh every={3500} />
      <PageHeading title="Find equipment" description="Reserve equipment online and collect it at the branch." />
      <form action="/" method="get" className="grid gap-3 rounded-xl border bg-card p-4 sm:grid-cols-2 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto] lg:items-end">
        <Field>
          <FieldLabel htmlFor="tool-type">Tool type</FieldLabel>
          <NativeSelect id="tool-type" name="tool" defaultValue={tool} className="w-full">
            <NativeSelectOption value="">All tools</NativeSelectOption>
            {types.map(({ tool_type }) => <NativeSelectOption key={tool_type}>{tool_type}</NativeSelectOption>)}
          </NativeSelect>
        </Field>
        <Field>
          <FieldLabel htmlFor="catalog-branch">Branch</FieldLabel>
          <NativeSelect id="catalog-branch" name="branch" defaultValue={branch} className="w-full">
            <NativeSelectOption value="">All branches</NativeSelectOption>
            {branches.map(({ id, name }) => <NativeSelectOption key={id} value={id}>{name}</NativeSelectOption>)}
          </NativeSelect>
        </Field>
        <label className="flex min-h-8 w-fit items-center gap-2 text-sm font-medium">
          <input type="checkbox" name="available" value="1" defaultChecked={available} className="size-4 accent-primary" />
          Available to reserve only
        </label>
        <div className="flex items-center gap-2">
          <Button type="submit">Search</Button>
          {filtered && <Button asChild variant="ghost"><a href="/">Clear filters</a></Button>}
        </div>
      </form>
      {visibleBranches.filter((entry) => !entry.connected).map((entry) =>
        <BranchNotice key={entry.id} label={entry.name} lastContact={entry.last_contact_at} />)}
      {results.length > 0 ? <section className="flex min-w-0 flex-col gap-3" aria-labelledby="catalog-results">
        <h2 id="catalog-results" className="text-base font-semibold">{results.length} {results.length === 1 ? 'result' : 'results'}</h2>
        <Table label="Equipment search results">
          <TableHeader><TableRow>{['Equipment', 'Branch', 'Availability'].map((title) =>
            <TableHead key={title} scope="col">{title}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{results.map((item) => <TableRow key={item.id}>
            <TableCell className="whitespace-normal">
              <Link prefetch={false} href={catalogHref(`/equipment/${encodeURIComponent(item.id)}`, filters)}
                aria-label={`View ${item.name} ${item.id}`}
                className="inline-flex min-h-10 items-center gap-1 font-semibold text-link underline-offset-4 hover:underline">
                <span>{item.name}<span className="block font-mono text-xs font-normal text-muted-foreground wrap-anywhere">{item.id}</span></span>
                <ChevronRightIcon className="size-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </TableCell>
            <TableCell className="whitespace-normal">{item.branch_name}</TableCell>
            <TableCell className="whitespace-normal">
              <Badge variant={item.connected ? item.status === 'available' ? 'secondary' : 'outline' : 'warning'}>
                {item.connected ? titleCase(item.status) : 'Offline'}
              </Badge>
              {!item.connected && <span className="mt-1 block text-xs text-muted-foreground">Last known {item.status}</span>}
            </TableCell>
          </TableRow>)}</TableBody>
        </Table>
      </section> : <Empty className="border">
        <EmptyHeader>
          <EmptyTitle>{filtered ? 'No equipment matches these filters.' : 'No equipment to browse yet.'}</EmptyTitle>
          {filtered && <EmptyDescription>Choose another branch or tool type, or clear the filters.</EmptyDescription>}
        </EmptyHeader>
        {filtered && <Button asChild variant="outline"><a href="/">Browse all equipment</a></Button>}
      </Empty>}
    </Page>
  </>;
}
