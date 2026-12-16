'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export function DemoConnectionControl({ branch, connected }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [refreshRequested, setRefreshRequested] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!refreshRequested) return;
    const timer = setTimeout(() => {
      router.refresh();
      setPending(false);
      setRefreshRequested(false);
    }, 7000);
    return () => clearTimeout(timer);
  }, [refreshRequested, router]);

  async function setConnection(online) {
    setPending(true);
    setMessage('');
    try {
      const response = await fetch('/api/demo/connection', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ branch, online }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Could not change the demo connection.');
      setMessage(online ? 'Reconnecting; status will update shortly.' : 'Disconnect requested; status will update shortly.');
      setRefreshRequested(true);
    } catch (error) {
      setMessage(error.message || 'Could not change the demo connection.');
      setPending(false);
    }
  }

  return <div className="demo-connection">
    <button className="secondary" type="button" disabled={pending} onClick={() => setConnection(!connected)}>
      {pending ? 'Updating…' : connected ? 'Disconnect' : 'Reconnect'}
    </button>
    {message && <span role="status">{message}</span>}
  </div>;
}
