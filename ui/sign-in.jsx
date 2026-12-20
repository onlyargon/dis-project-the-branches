import { CircleAlertIcon } from 'lucide-react';
import { Alert, AlertDescription } from '#ui/components/alert.jsx';
import { Button } from '#ui/components/button.jsx';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '#ui/components/card.jsx';
import { Field, FieldGroup, FieldLabel } from '#ui/components/field.jsx';
import { Input } from '#ui/components/input.jsx';
import { Brand } from './brand.jsx';

export function SignIn({ title, failed }) {
  return <main className="mx-auto flex w-full max-w-md flex-col gap-5 px-4 pt-12 pb-8 sm:pt-24">
    <Brand />
    <form method="post" action="/api/login">
      <Card>
        <CardHeader>
          <CardTitle><h1>{title}</h1></CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            {failed && <Alert variant="destructive" id="login-error">
              <CircleAlertIcon aria-hidden="true" />
              <AlertDescription>Check your username and password and try again.</AlertDescription>
            </Alert>}
            <Field data-invalid={failed || undefined}>
              <FieldLabel htmlFor="username">Username</FieldLabel>
              <Input id="username" name="username" autoComplete="username" required maxLength={120}
                aria-invalid={failed || undefined} aria-describedby={failed ? 'login-error' : undefined} />
            </Field>
            <Field data-invalid={failed || undefined}>
              <FieldLabel htmlFor="password">Password</FieldLabel>
              <Input id="password" type="password" name="password" autoComplete="current-password" required maxLength={256}
                aria-invalid={failed || undefined} aria-describedby={failed ? 'login-error' : undefined} />
            </Field>
          </FieldGroup>
        </CardContent>
        <CardFooter>
          <Button type="submit" className="w-full">Sign in</Button>
        </CardFooter>
      </Card>
    </form>
  </main>;
}

export function SignOut() {
  return <form action="/api/logout" method="post"><Button type="submit" variant="outline">Sign out</Button></form>;
}
