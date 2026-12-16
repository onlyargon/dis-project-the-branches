import { accessResponse, assertOrigin } from './access.js';
import { signIn, signOut } from './session.js';

export function authHandlers(resolveScope, authenticate) {
  return {
    async login(request) {
      try {
        assertOrigin(request);
        const form = await request.formData();
        const username = form.get('username');
        const password = form.get('password');
        const actor = typeof username === 'string' && username.length <= 120 &&
          typeof password === 'string' && password.length <= 256
          ? await authenticate(username.trim().toLowerCase(), password)
          : null;
        if (!actor) return new Response(null, { status: 303, headers: { Location: '/?login=failed' } });
        await signIn(resolveScope(), actor.id);
        return new Response(null, { status: 303, headers: { Location: '/' } });
      } catch (error) {
        return accessResponse(error);
      }
    },
    async logout(request) {
      try {
        assertOrigin(request);
        await signOut(resolveScope());
        return new Response(null, { status: 303, headers: { Location: '/' } });
      } catch (error) {
        return accessResponse(error);
      }
    },
  };
}
