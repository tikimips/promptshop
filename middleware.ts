import { NextResponse, NextRequest } from 'next/server';
import { verifyToken, PB_INTERNAL_HEADER, PB_INTERNAL_VALUE, PB_SITE_COOKIE } from './lib/pbauth';

const PASSWORD = process.env.SUPERHERO_PASSWORD || 'LA28';
const CINDY_PASSWORD = process.env.CINDY_PASSWORD || 'cindychu';
const COOKIE = 'superhero_auth';
const CINDY_COOKIE = 'cindy_auth';

// The upload booths and Cindy's gallery live behind their own password.
// The shared /api/* routes accept either login.
function realm(pathname: string): 'cindy' | 'main' | 'api' {
  if (pathname === '/cindy' || pathname.startsWith('/cindy/')) return 'cindy';
  if (pathname === '/cindy-gallery' || pathname.startsWith('/cindy-gallery/')) return 'cindy';
  if (/^\/(superhero|anime|sports|film)\/upload(\/|$)/.test(pathname)) return 'cindy';
  if (pathname.startsWith('/api/')) return 'api';
  return 'main';
}

const loginPage = (bad: boolean, title: string) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${title}</title>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  html,body { height:100%; background:#000; color:#fff;
    font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','San Francisco','Helvetica Neue',Arial,sans-serif;
    font-weight:500; }
  body { display:flex; flex-direction:column; align-items:center; justify-content:center; gap:1.8rem; padding:2rem; }
  h1 { font-size:clamp(1.05rem,3.15vw,1.61rem); font-weight:500; text-align:center; letter-spacing:.01em; }
  form { display:flex; gap:.7rem; flex-wrap:wrap; justify-content:center; }
  input { font-size:1.15rem; font-weight:500; padding:.85rem 1.1rem; border-radius:10px; border:1px solid #ffffff45;
    background:#000; color:#fff; text-align:center; letter-spacing:.18em; width:220px; outline:none;
    font-family:inherit; }
  input::placeholder { color:#ffffff80; letter-spacing:normal; }
  input:focus { border-color:#fff; }
  button { font-size:1.05rem; font-weight:500; padding:.85rem 1.9rem; border-radius:10px; border:none;
    cursor:pointer; background:#fff; color:#000; font-family:inherit; }
  .bad { color:#fff; font-weight:500; ${bad ? '' : 'display:none;'} }
  footer { position:fixed; bottom:1.6rem; left:0; right:0; text-align:center; color:#ffffffa8;
    font-size:.95rem; font-weight:500; padding:0 1rem; }
</style>
</head>
<body>
  <h1>${title}</h1>
  <p class="bad">Wrong password, try again.</p>
  <form method="GET">
    <input name="pw" type="password" placeholder="Password" autofocus autocomplete="off">
    <button type="submit">Enter</button>
  </form>
  <footer>Slack Mike Macadaan if anything breaks here</footer>
</body>
</html>`;

export async function middleware(req: NextRequest) {
  const { pathname, searchParams } = req.nextUrl;

  // Our own server-side template fetches carry this header
  if (req.headers.get(PB_INTERNAL_HEADER) === PB_INTERNAL_VALUE) {
    return NextResponse.next();
  }

  const zone = realm(pathname);

  const hasMain = req.cookies.get(COOKIE)?.value === PASSWORD;
  const hasCindy = req.cookies.get(CINDY_COOKIE)?.value === CINDY_PASSWORD;
  // Published photobooth sites carry a signed site cookie; their booths
  // share the /api/* generation routes.
  const siteSlug = zone === 'api' ? await verifyToken(req.cookies.get(PB_SITE_COOKIE)?.value) : null;

  const authorized =
    zone === 'api' ? hasMain || hasCindy || !!siteSlug : zone === 'cindy' ? hasCindy : hasMain;
  if (authorized) return NextResponse.next();

  const pw = searchParams.get('pw');
  const pwOk =
    zone === 'cindy' ? pw === CINDY_PASSWORD : pw === PASSWORD || pw === CINDY_PASSWORD;
  if (pw !== null && pwOk) {
    const url = req.nextUrl.clone();
    url.searchParams.delete('pw');
    const res = NextResponse.redirect(url);
    if (pw === CINDY_PASSWORD) {
      res.cookies.set(CINDY_COOKIE, CINDY_PASSWORD, {
        httpOnly: true,
        sameSite: 'lax',
        secure: true,
        maxAge: 60 * 60 * 24 * 30,
        path: '/',
      });
    } else {
      res.cookies.set(COOKIE, PASSWORD, {
        httpOnly: true,
        sameSite: 'lax',
        secure: true,
        maxAge: 60 * 60 * 24 * 30,
        path: '/',
      });
    }
    return res;
  }

  if (pathname.startsWith('/api/')) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }

  return new NextResponse(loginPage(pw !== null, zone === 'cindy' ? "Cindy's Photo Booth" : 'TVE + Growth GTM Ops Gallery'), {
    status: 401,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

export const config = {
  matcher: [
    '/superhero', '/superhero/:path*', '/api/superhero', '/api/superhero/:path*',
    '/anime', '/anime/:path*', '/api/anime', '/api/anime/:path*',
    '/cyberpunk', '/cyberpunk/:path*', '/api/cyberpunk', '/api/cyberpunk/:path*',
    '/sports', '/sports/:path*', '/api/sports', '/api/sports/:path*',
    '/film', '/film/:path*', '/api/film', '/api/film/:path*',
    '/architecture', '/architecture/:path*',
    '/tve-holiday26', '/tve-holiday26/:path*', '/api/holiday', '/api/holiday/:path*',
    '/growth-holiday26', '/growth-holiday26/:path*',
    '/growth_tve_holiday26', '/growth_tve_holiday26/:path*',
    '/tveggo-gallery-26', '/tveggo-gallery-26/:path*', '/api/gallery', '/api/gallery/:path*',
    '/cindy', '/cindy/:path*',
    '/cindy-gallery', '/cindy-gallery/:path*',
  ],
};
