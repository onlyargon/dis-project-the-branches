import { SignOut } from './sign-in.jsx';

import { Brand } from './brand.jsx';

export function Header({ name, links }) {
  return <header className="topbar"><div className="topbar-inner">
    <Brand />
    <nav aria-label="Main navigation">
      {links.map(({ href, label, active }) => <a key={href} href={href} aria-current={active ? 'page' : undefined}>{label}</a>)}
    </nav>
    <div className="account"><span>{name}</span><SignOut /></div>
  </div></header>;
}

const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Helsinki', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit',
});

export function Timestamp({ value }) {
  if (!value) return '—';
  const date = new Date(value);
  return <time dateTime={date.toISOString()} title="Helsinki time">{timeFormat.format(date)}</time>;
}
