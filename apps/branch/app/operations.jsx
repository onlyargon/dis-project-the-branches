'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CircleAlertIcon, CircleCheckIcon, WifiIcon, WifiOffIcon } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '#ui/components/alert.jsx';
import { Badge } from '#ui/components/badge.jsx';
import { Button } from '#ui/components/button.jsx';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '#ui/components/card.jsx';
import { Empty, EmptyHeader, EmptyTitle } from '#ui/components/empty.jsx';
import { Field, FieldGroup, FieldLabel } from '#ui/components/field.jsx';
import { Input } from '#ui/components/input.jsx';
import { Separator } from '#ui/components/separator.jsx';
import { Refresh } from '../../../ui/refresh.jsx';
import { Timestamp } from '../../../ui/shell.jsx';

function searchHref(key, value, other, otherValue) {
  const search = new URLSearchParams({ [key]: value });
  if (otherValue) search.set(other, otherValue);
  return '/?' + search;
}

function OperationPanel({ kind, keyName, reference, otherKey, otherValue, data, onSave, working }) {
  const collecting = kind === 'collect';
  const title = collecting ? 'Collect a reserved item' : 'Return a rented item';
  const label = collecting ? 'Reservation reference' : 'Rental reference';
  return <Card role="region" aria-labelledby={kind}>
    <CardHeader><CardTitle><h2 id={kind}>{title}</h2></CardTitle></CardHeader>
    <CardContent className="flex flex-col gap-4">
      <form action="/" method="get">
        {otherValue && <input type="hidden" name={otherKey} value={otherValue} />}
        <FieldGroup className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
          <Field>
            <FieldLabel htmlFor={keyName}>{label}</FieldLabel>
            <Input id={keyName} name={keyName} key={reference} defaultValue={reference} maxLength={83} required />
          </Field>
          <Button type="submit" variant="outline">Find</Button>
        </FieldGroup>
      </form>
      {data.selected ? <>
        <Separator />
        <div>
          <h3 className="font-medium">{data.selected.name}</h3>
          <p className="text-muted-foreground"><span className="font-mono">{data.selected.item_id}</span> · {data.selected.display_name}</p>
        </div>
        <Badge variant="secondary">{collecting ? 'Active reservation' : 'Open rental'}</Badge>
      </> : reference ? <Empty className="p-3 sm:p-4"><EmptyHeader>
        <EmptyTitle>{collecting ? 'No active reservation' : 'No open rental'} matches that reference at this branch.</EmptyTitle>
      </EmptyHeader></Empty> : data.sample.length > 0 && <div>
        <p className="text-sm text-muted-foreground">{collecting ? 'Active reservations' : 'Open rentals'}</p>
        <ul className="mt-1 flex flex-col gap-2">
          {data.sample.map(({ id, name }) => <li key={id}><a className="text-link underline-offset-4 hover:underline"
            href={searchHref(keyName, id, otherKey, otherValue)}>
            <span className="font-mono text-xs wrap-anywhere">{id}</span> · {name}
          </a></li>)}
        </ul>
      </div>}
    </CardContent>
    {data.selected && <CardFooter>
      <Button type="button" onClick={() => onSave(kind, data.selected.id)} disabled={working}>
        {collecting ? 'Record collection' : 'Record return'}
      </Button>
    </CardFooter>}
  </Card>;
}

export function Operations({ data, branch, reservation, rental }) {
  const router = useRouter();
  const [notice, setNotice] = useState(null);
  const [working, setWorking] = useState(false);
  const pendingCommand = useRef(null);
  const { health } = data;

  async function save(kind, target) {
    if (pendingCommand.current?.kind !== kind || pendingCommand.current?.target !== target) {
      pendingCommand.current = { id: crypto.randomUUID(), kind, target };
    }
    setWorking(true);
    setNotice(null);
    try {
      const response = await fetch('/api/operations', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(pendingCommand.current),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'The branch could not save this operation.');
      pendingCommand.current = null;
      if (result.status === 'confirmed') {
        setNotice({ message: kind === 'collect' ? 'Collection recorded' : 'Return recorded', reference: result.reference, kind });
      } else {
        setNotice({ error: kind === 'collect' ? 'This reservation is no longer active.' : 'This rental is no longer open.' });
      }
      router.refresh();
    } catch (error) {
      setNotice({ error: error.message || 'The branch did not respond. Retry this operation.' });
    } finally {
      setWorking(false);
    }
  }

  return <div className="flex flex-col gap-4">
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
    {notice && <Alert variant={notice.error ? 'destructive' : 'success'} role={notice.error ? 'alert' : 'status'}>
      {notice.error ? <CircleAlertIcon aria-hidden="true" /> : <CircleCheckIcon aria-hidden="true" />}
      <AlertTitle>{notice.error ?? notice.message}</AlertTitle>
      {notice.kind === 'collect' && <AlertDescription>
        <span>Rental <a className="font-mono wrap-anywhere" href={searchHref('rental', notice.reference, 'reservation', reservation)}>{notice.reference}</a></span>
      </AlertDescription>}
    </Alert>}
    <div className="grid items-start gap-4 md:grid-cols-2">
      <OperationPanel kind="collect" keyName="reservation" reference={reservation} otherKey="rental" otherValue={rental}
        data={data.reservations} onSave={save} working={working} />
      <OperationPanel kind="return" keyName="rental" reference={rental} otherKey="reservation" otherValue={reservation}
        data={data.rentals} onSave={save} working={working} />
    </div>
  </div>;
}
