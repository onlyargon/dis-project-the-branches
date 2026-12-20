import { ArrowLeftIcon } from 'lucide-react';
import { Button } from '#ui/components/button.jsx';
import { Brand } from './brand.jsx';
import { SignOut } from './sign-in.jsx';

export function Header({ name, links }) {
  return <header className="border-b bg-card">
    <a className="sr-only text-link focus:not-sr-only focus:absolute focus:z-10 focus:m-2 focus:rounded-lg focus:bg-card focus:px-3 focus:py-2 focus:outline-2 focus:outline-ring"
      href="#main-content">Skip to content</a>
    <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6 lg:px-8">
      <Brand />
      <nav className="order-last flex w-full flex-wrap gap-1 sm:order-none sm:w-auto" aria-label="Main navigation">
        {links.map(({ href, label, active }) => <Button asChild key={href} variant={active ? 'secondary' : 'ghost'}>
          <a href={href} aria-current={active ? 'page' : undefined}>{label}</a>
        </Button>)}
      </nav>
      <div className="ml-auto flex items-center gap-3 text-sm">
        <span className="hidden text-muted-foreground sm:inline">{name}</span>
        <SignOut />
      </div>
    </div>
  </header>;
}

export function Page({ children }) {
  return <main id="main-content" tabIndex={-1} className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
    {children}
  </main>;
}

export function PageHeading({ title, description, back }) {
  return <div className="flex flex-col items-start gap-2">
    {back && <Button asChild variant="outline" size="sm" className="mb-1">
      <a href={back.href}><ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />{back.label}</a>
    </Button>}
    <h1 className="text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">{title}</h1>
    {description && <p className="text-muted-foreground">{description}</p>}
  </div>;
}

export function Details({ children }) {
  return <dl className="grid divide-y text-sm [&>div]:grid [&>div]:grid-cols-[minmax(6rem,0.65fr)_minmax(0,1fr)] [&>div]:gap-3 [&>div]:py-3 [&_dt]:text-muted-foreground [&_dd]:wrap-anywhere">
    {children}
  </dl>;
}

const timeFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Helsinki', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit',
});

export function Timestamp({ value }) {
  if (!value) return '—';
  const date = new Date(value);
  return <time dateTime={date.toISOString()} title="Helsinki time">{timeFormat.format(date)}</time>;
}
