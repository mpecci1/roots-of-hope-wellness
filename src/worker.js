/* Roots of Hope & Wellness, the one dynamic piece of the site.
   Every page is still a static file. This script only answers /api/journal:
   it reads Elyse's public Substack feed and returns the latest posts as JSON,
   so the Journal and Home pages pick up new essays without a deploy.
   If Substack is down the pages keep the posts that are written into the HTML. */

const PUBLICATION = 'https://withelysefearon.substack.com';
const CACHE_SECONDS = 1800;

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/journal') return journal(request);
    return env.ASSETS.fetch(request);
  },
};

async function journal(request) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json({ error: 'Method not allowed' }, 405);
  }
  try {
    const res = await fetch(`${PUBLICATION}/feed`, {
      headers: { 'User-Agent': 'RootsOfHopeSite/1.0 (+https://www.rootsofhopeandwellness.com)' },
      cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true },
    });
    if (!res.ok) return json({ error: `Feed returned ${res.status}`, posts: [] }, 502);
    return json({ posts: parseFeed(await res.text()) }, 200, 300);
  } catch {
    return json({ error: 'Feed unavailable', posts: [] }, 502);
  }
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

function json(body, status = 200, maxAge = 0) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': maxAge ? `public, max-age=${maxAge}` : 'no-store',
      'X-Robots-Tag': 'noindex',
    },
  });
}
