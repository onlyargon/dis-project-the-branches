'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, AlertDescription } from '#ui/components/alert.jsx';
import { Button } from '#ui/components/button.jsx';
import { Spinner } from '#ui/components/spinner.jsx';

export function RequestButton({ customerId, kind, target, disabled = false }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const [message, setMessage] = useState('');
  const key = `rental-request:${customerId}:${kind}:${target}`;
  const label = kind === 'reserve' ? 'Request reservation' : 'Request cancellation';

  async function submit() {
    setBusy(true);
    setMessage('');
    const savedId = sessionStorage.getItem(key);
    const id = savedId ?? crypto.randomUUID();
    sessionStorage.setItem(key, id);
    try {
      if (savedId) {
        const previous = await fetch('/api/requests?id=' + encodeURIComponent(id));
        if (previous.ok) {
          sessionStorage.removeItem(key);
          router.push('/requests/' + id);
          return;
        }
        if (previous.status !== 404 || disabled) {
          setUncertain(true);
          setMessage('Checking whether your request was saved. You can try checking again.');
          return;
        }
      }
      const response = await fetch('/api/requests', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id, kind, target }),
      });
      if (response.ok) {
        sessionStorage.removeItem(key);
        router.push('/requests/' + id);
        return;
      }
      const result = await response.json();
      setUncertain(false);
      setMessage(result.error ?? 'The request could not be sent.');
    } catch {
      setUncertain(true);
      setMessage('The connection was interrupted. Check this request to recover its status.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="flex flex-col items-start gap-2">
    <Button type="button" onClick={submit} disabled={busy || (disabled && !uncertain)}>
      {busy && <Spinner data-icon="inline-start" aria-hidden="true" />}
      {busy ? 'Checking…' : uncertain ? 'Check request' : label}
    </Button>
    {message && <Alert className="whitespace-normal" variant={uncertain ? 'warning' : 'destructive'} role={uncertain ? 'status' : 'alert'}>
      <AlertDescription>{message}</AlertDescription>
    </Alert>}
  </div>;
}
