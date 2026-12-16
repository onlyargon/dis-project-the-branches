'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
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
  return <section className="panel" aria-labelledby={kind}>
    <h2 className="panel-heading" id={kind}>{title}</h2>
    <div className="panel-body">
      <form className="fields" action="/" method="get">
        {otherValue && <input type="hidden" name={otherKey} value={otherValue} />}
        <label>{label}<input name={keyName} key={reference} defaultValue={reference} maxLength={83} required /></label>
        <button className="secondary">Find</button>
      </form>
      {data.selected ? <>
        <div>
          <h3>{data.selected.name}</h3>
          <p className="muted"><span className="reference">{data.selected.item_id}</span> · {data.selected.display_name}</p>
        </div>
        <span className="badge">{collecting ? 'Active reservation' : 'Open rental'}</span>
        <div><button onClick={() => onSave(kind, data.selected.id)} disabled={working}>
          {collecting ? 'Record collection' : 'Record return'}
        </button></div>
      </> : reference ? <p className="muted">{collecting ? 'No active reservation' : 'No open rental'} matches that reference at this branch.</p>
        : data.sample.length > 0 && <div>
          <p className="muted">{collecting ? 'Active reservations' : 'Open rentals'}</p>
          <ul className="local-references">
            {data.sample.map(({ id, name }) => <li key={id}><a href={searchHref(keyName, id, otherKey, otherValue)}>
              <span className="reference">{id}</span> · {name}
            </a></li>)}
          </ul>
        </div>}
    </div>
  </section>;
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

  return <div className="stack">
    <Refresh />
    <section className={health.connected ? 'notice sync-banner' : 'notice warning sync-banner'} aria-label="Connection status">
      <div>
        <strong>{health.connected ? 'Connected to the centre' : `Branch ${branch} is offline`}</strong>
        <p>{health.connected ? 'Local changes sync automatically.' : 'You can continue working locally.'}</p>
      </div>
      <dl>
        <div><dt>Waiting to sync</dt><dd>{health.pending}</dd></div>
        <div><dt>Last central contact</dt><dd><Timestamp value={health.lastContactAt} /></dd></div>
        <div><dt>Last successful sync</dt><dd><Timestamp value={health.lastSyncAt} /></dd></div>
      </dl>
    </section>
    {notice && <div className={notice.error ? 'notice error' : 'notice'} role={notice.error ? 'alert' : 'status'}>
      <strong>{notice.error ?? notice.message}</strong>
      {notice.kind === 'collect' && <p>Rental <a className="reference" href={searchHref('rental', notice.reference, 'reservation', reservation)}>{notice.reference}</a></p>}
    </div>}
    <div className="split">
      <OperationPanel kind="collect" keyName="reservation" reference={reservation} otherKey="rental" otherValue={rental}
        data={data.reservations} onSave={save} working={working} />
      <OperationPanel kind="return" keyName="rental" reference={rental} otherKey="reservation" otherValue={reservation}
        data={data.rentals} onSave={save} working={working} />
    </div>
  </div>;
}
