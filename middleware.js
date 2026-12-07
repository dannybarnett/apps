// Vercel Routing Middleware: runs before the cache on the paths in `matcher` only.
// Puts HTTP Basic sign-in in front of apps that are not ready to be public.
//
// The user name and password come from two environment variables set in the
// Vercel project (never from this file):
//   DECONSTRUCT_USER
//   DECONSTRUCT_PASSWORD
// If either is missing, every request is refused, so the app stays closed
// rather than open by mistake.

export const config = {
  matcher: ['/deconstruct-reconstruct', '/deconstruct-reconstruct/:path*'],
};

const REALM = 'Deconstruct and Reconstruct';

function refuse(status, message) {
  const headers = { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' };
  if (status === 401) headers['WWW-Authenticate'] = `Basic realm="${REALM}", charset="UTF-8"`;
  return new Response(message, { status, headers });
}

// Compare digests so the time taken does not reveal how much of a guess was right.
async function same(a, b) {
  const enc = new TextEncoder();
  const [x, y] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const p = new Uint8Array(x), q = new Uint8Array(y);
  let diff = 0;
  for (let i = 0; i < p.length; i++) diff |= p[i] ^ q[i];
  return diff === 0;
}

export default async function middleware(request) {
  const user = process.env.DECONSTRUCT_USER;
  const password = process.env.DECONSTRUCT_PASSWORD;
  if (!user || !password) return refuse(503, 'This app is not open yet.');

  const header = request.headers.get('authorization') || '';
  if (header.slice(0, 6).toLowerCase() === 'basic ') {
    let given = '';
    try {
      const bytes = Uint8Array.from(atob(header.slice(6).trim()), (c) => c.charCodeAt(0));
      given = new TextDecoder().decode(bytes);
    } catch (e) { given = ''; }
    if (await same(given, `${user}:${password}`)) {
      // Signed in: let the request continue to the static page.
      return new Response(null, { headers: { 'x-middleware-next': '1' } });
    }
  }
  return refuse(401, 'Sign in to continue.');
}
