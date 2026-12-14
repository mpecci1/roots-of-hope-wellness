/* Roots of Hope & Wellness, the one dynamic piece of the site.
   Every page is still a static file. This script only answers /api/journal:
   it reads Elyse's public Substack feed and returns the latest posts as JSON,
   so the Journal and Home pages pick up new essays without a deploy.
   If Substack is down the pages keep the posts that are written into the HTML. */

const PUBLICATION = 'https://withelysefearon.substack.com';
const FRESH = 1800;           // ask Substack at most every half hour per location
const KEEP = 60 * 60 * 24 * 30; // hold the last good answer for a month

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/journal') return journal(request, ctx);
    return env.ASSETS.fetch(request);
  },
};

/* Substack rate-limits requests that come from shared cloud addresses, so a
   refusal is normal. Only good answers are cached, and the last good one is
   served while Substack says no. */
async function journal(request, ctx) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json({ error: 'Method not allowed' }, 405);
  }
  const { origin } = new URL(request.url);
  const freshKey = new Request(`${origin}/api/journal?copy=fresh`);
  const lastKey = new Request(`${origin}/api/journal?copy=last-good`);
  const cache = caches.default;

  const fresh = await cache.match(freshKey);
  if (fresh) return json(await fresh.json(), 200, 300, 'cache');

  const tried = [];
  for (const source of [feedPosts, archivePosts]) {
    try {
      const posts = await source();
      if (!posts.length) { tried.push(`${source.name}:empty`); continue; }
      const body = { posts };
      ctx.waitUntil(Promise.all([
        cache.put(freshKey, json(body, 200, FRESH)),
        cache.put(lastKey, json(body, 200, KEEP)),
      ]));
      return json(body, 200, 300, source.name);
    } catch (error) {
      tried.push(`${source.name}:${error.message}`);
    }
  }
  const last = await cache.match(lastKey);
  if (last) return json(await last.json(), 200, 300, `last-good (${tried})`);
  return json({ error: 'Feed unavailable', posts: [] }, 502, 0, String(tried));
}

async function ask(path) {
  const res = await fetch(PUBLICATION + path, {
    headers: { 'User-Agent': 'RootsOfHopeSite/1.0 (+https://www.rootsofhopeandwellness.com)' },
  });
  if (!res.ok) throw new Error(res.status);
  return res;
}

async function feedPosts() {
  return parseFeed(await (await ask('/feed')).text());
}

async function archivePosts() {
  const data = await (await ask('/api/v1/archive?sort=new&limit=12')).json();
  return (Array.isArray(data) ? data : data.posts || []).map((post) => ({
    title: text(post.title || ''),
    subtitle: text(post.subtitle || ''),
    url: post.canonical_url || '',
    date: isoDate(post.post_date),
    image: post.cover_image || '',
  })).filter((post) => post.title && post.url.startsWith(`${PUBLICATION}/p/`));
}

export function parseFeed(xml) {
  // A post without a cover carries the author photo instead. Drop it so the
  // page can show its own artwork.
  const avatar = fileName(text(tag(tag(xml, 'image'), 'url')));
  const cover = (url) => (avatar && fileName(url) === avatar ? '' : url);
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 12).map(([, item]) => ({
    title: text(tag(item, 'title')),
    subtitle: text(tag(item, 'description')),
    url: text(tag(item, 'link')),
    date: isoDate(tag(item, 'pubDate')),
    image: cover(text((item.match(/<enclosure[^>]*\burl="([^"]+)"[^>]*\btype="image\//) || [])[1] || '')),
  })).filter((post) => post.title && post.url.startsWith(`${PUBLICATION}/p/`));
}

function tag(xml, name) {
  return (xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`)) || [])[1] || '';
}

function fileName(url) {
  try { return decodeURIComponent(url).split('/').pop(); } catch { return ''; }
}

function isoDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString();
}

function text(value) {
  const named = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return value
    .replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (whole, code) => {
      if (code[0] !== '#') return named[code.toLowerCase()] ?? whole;
      const point = /^#x/i.test(code) ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : whole;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

function json(body, status = 200, maxAge = 0, source = '') {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': maxAge ? `public, max-age=${maxAge}` : 'no-store',
      'X-Robots-Tag': 'noindex',
      ...(source && { 'X-Journal-Source': source }),
    },
  });
}
