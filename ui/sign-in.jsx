import { Brand } from './brand.jsx';

export function SignIn({ title, failed }) {
  return <main className="sign-in">
    <div><Brand /><h1>{title}</h1></div>
    <form method="post" action="/api/login">
      {failed && <p role="alert">Check your username and password and try again.</p>}
      <label>Username<input name="username" autoComplete="username" required maxLength={120} /></label>
      <label>Password<input type="password" name="password" autoComplete="current-password" required maxLength={256} /></label>
      <button>Sign in</button>
    </form>
  </main>;
}

export function SignOut() {
  return <form action="/api/logout" method="post"><button className="secondary">Sign out</button></form>;
}
