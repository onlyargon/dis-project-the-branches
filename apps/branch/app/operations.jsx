'use client';

import { useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeftIcon, ChevronRightIcon, CircleAlertIcon, CircleCheckIcon, WifiIcon, WifiOffIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '#ui/components/alert.jsx';
import { Badge } from '#ui/components/badge.jsx';
import { Button } from '#ui/components/button.jsx';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '#ui/components/card.jsx';
import { Field, FieldLabel } from '#ui/components/field.jsx';
import { Input } from '#ui/components/input.jsx';
import { Spinner } from '#ui/components/spinner.jsx';
import { Refresh } from '../../../ui/refresh.jsx';
import { Details, Timestamp } from '../../../ui/shell.jsx';

const previewSize = 4;
const panels = {
  collect: {
    title: 'Active reservations',
    singular: 'reservation',
    param: 'reservation',
    status: 'Active reservation',
    action: 'Record collection',
    saved: 'Collection recorded',
    closed: 'This reservation is no longer active.',
  },
  return: {
    title: 'Open rentals',
    singular: 'rental',
    param: 'rental',
    status: 'Open rental',
    action: 'Record return',
    saved: 'Return recorded',
    closed: 'This rental is no longer open.',
  },
};

function operationsHref(reservation, rental) {
  const search = new URLSearchParams();
  if (reservation) search.set('reservation', reservation);
  if (rental) search.set('rental', rental);
  return search.size ? '/?' + search : '/';
}

function OperationQueue({ panel, records, hrefFor }) {
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const search = query.trim().toLowerCase();
  const matches = records.filter(({ id, item_id, name, display_name }) =>
    [id, item_id, name, display_name].some((value) => value.toLowerCase().includes(search)));
  const visible = showAll ? matches : matches.slice(0, previewSize);
  const queueName = panel.title.toLowerCase();

  return <>
    <Field>
      <FieldLabel htmlFor={panel.param}>Search {queueName}</FieldLabel>
      <div className="flex items-center gap-2">
        <Input id={panel.param} type="search" value={query} onChange={(event) => {
          setQuery(event.target.value);
          setShowAll(false);
        }} placeholder="Reference, customer or equipment" maxLength={120} />
        {query && <Button type="button" variant="ghost" aria-label={`Clear ${queueName} search`}
          onClick={() => setQuery('')}>Clear</Button>}
      </div>
    </Field>
    <p className="text-sm text-muted-foreground" role="status">
      {matches.length
        ? `${matches.length} ${search ? 'matching ' : ''}${matches.length === 1 ? panel.status.toLowerCase() : queueName}`
        : search ? `No matching ${queueName}. Try another reference, customer or item.`
          : `No ${queueName} at this branch.`}
    </p>
    {visible.length > 0 && <ul className="divide-y border-y" id={`${panel.param}-queue`}>
      {visible.map(({ id, name, display_name }) => <li key={id}>
        <Link prefetch={false} scroll={false} href={hrefFor(id)}
          className="flex min-h-12 items-center justify-between gap-3 px-2 py-2.5 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
          <span className="min-w-0">
            <span className="block font-medium">{name}</span>
            <span className="block text-xs text-muted-foreground"><span className="font-mono wrap-anywhere">{id}</span> · {display_name}</span>
          </span>
          <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Link>
      </li>)}
    </ul>}
    {matches.length > previewSize && <Button type="button" className="self-start" variant="outline"
      aria-expanded={showAll} aria-controls={`${panel.param}-queue`} onClick={() => setShowAll(!showAll)}>
      {showAll ? 'Show fewer' : `Show all ${matches.length} ${queueName}`}
    </Button>}
  </>;
}

function OperationPanel({ kind, reference, data, hrefFor, notice, onSave, working, saving }) {
  const panel = panels[kind];
  const { selected, records } = data;

  return <Card role="region" aria-labelledby={kind}>
    <CardHeader>
      {reference && <Button asChild size="sm" variant="outline" className="mb-2 w-fit">
        <Link prefetch={false} scroll={false} href={hrefFor('')}>
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" /> Back to {panel.title.toLowerCase()}
        </Link>
      </Button>}
      <CardTitle><h2 id={kind}>{reference ? `${panel.status} details` : panel.title}</h2></CardTitle>
    </CardHeader>
    <CardContent className="flex flex-col gap-3">
      {notice && <Alert variant={notice.error ? 'destructive' : 'success'} role={notice.error ? 'alert' : 'status'}>
        {notice.error ? <CircleAlertIcon aria-hidden="true" /> : <CircleCheckIcon aria-hidden="true" />}
        <AlertTitle>{notice.error ?? notice.message}</AlertTitle>
        {notice.reference && <AlertDescription>
          Rental <span className="font-mono wrap-anywhere">{notice.reference}</span>
          {kind === 'collect' && <Link className="block w-fit" prefetch={false} href={operationsHref('', notice.reference)}>
            Open rental details
          </Link>}
        </AlertDescription>}
      </Alert>}
      <div className={reference ? 'hidden' : 'flex flex-col gap-3'}>
        <OperationQueue panel={panel} records={records} hrefFor={hrefFor} />
      </div>
      {selected && <>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-lg font-semibold">{selected.name}</h3>
          <Badge variant="secondary">{panel.status}</Badge>
        </div>
        <Details>
          <div><dt>Customer</dt><dd>{selected.display_name}</dd></div>
          <div><dt>Equipment ID</dt><dd className="font-mono">{selected.item_id}</dd></div>
          <div><dt>Reference</dt><dd className="font-mono">{selected.id}</dd></div>
        </Details>
      </>}
      {reference && !selected && <p className="text-sm text-muted-foreground">
        No {panel.status.toLowerCase()} matches <span className="font-mono wrap-anywhere">{reference}</span> at this branch.
      </p>}
    </CardContent>
    {selected && <CardFooter>
      <Button type="button" onClick={() => onSave(kind, selected.id)} disabled={working}>
        {saving && <Spinner data-icon="inline-start" aria-hidden="true" />}
        {saving ? 'Saving…' : panel.action}
      </Button>
    </CardFooter>}
  </Card>;
}

export function Operations({ data, branch, reservation, rental }) {
  const router = useRouter();
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(null);
  const [isNavigating, startNavigation] = useTransition();
  const pendingCommand = useRef(null);
  const { health } = data;

  async function save(kind, target) {
    if (pendingCommand.current?.kind !== kind || pendingCommand.current?.target !== target) {
      pendingCommand.current = { id: crypto.randomUUID(), kind, target };
    }
    setSaving(kind);
    setNotice(null);
    try {
      const response = await fetch('/api/operations', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(pendingCommand.current),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'The branch could not save this operation.');
      pendingCommand.current = null;
      const panel = panels[kind];
      setNotice(result.status === 'confirmed'
        ? { kind, message: panel.saved, reference: result.reference }
        : { kind, error: panel.closed });
      startNavigation(() => {
        const current = new URLSearchParams(window.location.search);
        if (current.get(panel.param) === target) {
          current.delete(panel.param);
          router.replace(operationsHref(current.get('reservation'), current.get('rental')), { scroll: false });
        } else {
          router.refresh();
        }
      });
    } catch (error) {
      setNotice({ kind, error: error.message || 'The branch did not respond. Retry this operation.' });
    } finally {
      setSaving(null);
    }
  }

  return <div className="flex flex-col gap-5">
    <Refresh />
    <Alert variant={health.connected ? 'success' : 'warning'} role="region" aria-label="Connection status">
      {health.connected ? <WifiIcon aria-hidden="true" /> : <WifiOffIcon aria-hidden="true" />}
      <AlertTitle>{health.connected ? 'Connected to the centre' : `Branch ${branch} is offline`}</AlertTitle>
      <AlertDescription>
        <span>{health.connected ? 'Local changes sync automatically.' : 'You can continue working locally.'}</span>
        <dl className="mt-2 grid gap-2 sm:grid-cols-3">
          <div><dt>Waiting to sync</dt><dd className="font-medium tabular-nums">{health.pending}</dd></div>
          <div><dt>Last central contact</dt><dd className="font-medium"><Timestamp value={health.lastContactAt} /></dd></div>
          <div><dt>Last successful sync</dt><dd className="font-medium"><Timestamp value={health.lastSyncAt} /></dd></div>
        </dl>
      </AlertDescription>
    </Alert>
    <div className="grid items-start gap-4 md:grid-cols-2">
      <OperationPanel kind="collect" reference={reservation} hrefFor={(id) => operationsHref(id, rental)}
        data={data.reservations} notice={notice?.kind === 'collect' ? notice : null}
        onSave={save} working={Boolean(saving) || isNavigating} saving={saving === 'collect'} />
      <OperationPanel kind="return" reference={rental} hrefFor={(id) => operationsHref(reservation, id)}
        data={data.rentals} notice={notice?.kind === 'return' ? notice : null}
        onSave={save} working={Boolean(saving) || isNavigating} saving={saving === 'return'} />
    </div>
  </div>;
}
