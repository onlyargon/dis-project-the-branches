'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, AlertDescription } from '#ui/components/alert.jsx';
import { Button } from '#ui/components/button.jsx';
import { Spinner } from '#ui/components/spinner.jsx';

export function RequestButton({ customerId, kind, target, disabled = false }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [navigating, startNavigation] = useTransition();
  const [uncertain, setUncertain] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState('');
  const pendingId = useRef(null);
  const key = `rental-request:${customerId}:${kind}:${target}`;
  const cancelling = kind === 'cancel';
  const label = cancelling ? 'Request cancellation' : 'Request reservation';

  useEffect(() => {
    try {
      pendingId.current = sessionStorage.getItem(key);
    } catch {
      pendingId.current = null;
    }
    setUncertain(Boolean(pendingId.current));
  }, [key]);

  function remember(id) {
    pendingId.current = id;
    try {
      if (id) sessionStorage.setItem(key, id);
      else sessionStorage.removeItem(key);
    } catch {
      // The pending ID is also kept in memory when browser storage is disabled.
    }
  }

  function showRequest(id) {
    remember(null);
    startNavigation(() => router.push('/requests/' + id));
  }

  async function submit() {
    if (cancelling && !confirming && !uncertain) {
      setConfirming(true);
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const savedId = pendingId.current;
      const id = savedId ?? crypto.randomUUID();
      remember(id);
      if (savedId) {
        const previous = await fetch('/api/requests?id=' + encodeURIComponent(id));
        if (previous.ok) {
          showRequest(id);
          return;
        }
        if (previous.status !== 404) {
          setUncertain(true);
          setMessage('We could not check the request status. Try again.');
          return;
        }
        if (disabled) {
          remember(null);
          setUncertain(false);
          setConfirming(false);
          setMessage('No request was saved. You can try again when this action is available.');
          return;
        }
      }
      const response = await fetch('/api/requests', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id, kind, target }),
      });
      if (response.ok) {
        showRequest(id);
        return;
      }
      const result = await response.json();
      const retryable = response.status >= 500;
      setUncertain(retryable);
      if (!retryable) remember(null);
      setMessage(result.error ?? 'The request could not be sent.');
    } catch {
      setUncertain(true);
      setMessage('The connection was interrupted. Check this request to recover its status.');
    } finally {
      setBusy(false);
    }
  }

  const working = busy || navigating;
  const needsConfirmation = confirming && !uncertain && !disabled;
  return <div className="flex flex-col items-start gap-2">
    {needsConfirmation && <p className="text-sm text-muted-foreground" role="status">
      The branch will release your booking when it confirms the cancellation.
    </p>}
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant={cancelling && !needsConfirmation ? 'outline' : 'default'}
        onClick={submit} disabled={working || (disabled && !uncertain)}>
        {working && <Spinner data-icon="inline-start" aria-hidden="true" />}
        {working ? uncertain ? 'Checking…' : 'Sending…'
          : uncertain ? 'Check request' : needsConfirmation ? 'Send cancellation request' : label}
      </Button>
      {needsConfirmation && <Button type="button" variant="ghost" disabled={working} onClick={() => {
        setConfirming(false);
        setMessage('');
      }}>Keep reservation</Button>}
    </div>
    {message && <Alert className="whitespace-normal" variant={uncertain ? 'warning' : 'destructive'} role={uncertain ? 'status' : 'alert'}>
      <AlertDescription>{message}</AlertDescription>
    </Alert>}
  </div>;
}
