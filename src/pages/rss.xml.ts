import type { APIRoute } from 'astro';
import { getPosts } from '../lib/blog';

const escapeXml = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export const GET: APIRoute = async ({ site, url }) => {
  const base = site ?? (import.meta.env.DEV ? url.origin : 'https://www.badtowel.com');
  const absolute = (path: string) => escapeXml(new URL(path, base).href);
  const [blog, poetry] = await Promise.all([getPosts('blog'), getPosts('poetry')]);
  const items = [...blog, ...poetry]
    .filter(post => post.data.public)
    .sort((a, b) => b.data.date.localeCompare(a.data.date))
    .map(post => {
      const link = absolute(`/${post.collection}/${post.id}/`);
      const category = post.collection === 'poetry' ? '诗歌' : post.data.category === 'study' ? '手记' : '随想';
      const date = new Date(`${post.data.date}T00:00:00+08:00`).toUTCString();
      const text = (post.body ?? '').replace(/^\s*[>#]+\s*/gm, '').replace(/\*\*|`/g, '').trim();
      const summary = Array.from(text).slice(0, 150).join('');
      // RSS description 是嵌在 XML 里的 HTML，正文先按纯文本转义。
      const description = escapeXml(summary + (summary.length < text.length ? '…' : '')).replaceAll('\n', '<br>');
      return `<item>
        <title>${escapeXml(post.data.title)}</title>
        <link>${link}</link><guid isPermaLink="true">${link}</guid>
        <category>${category}</category><pubDate>${date}</pubDate>
        <description>${escapeXml(description)}</description>
      </item>`;
    });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>毛巾坏 · BadTowel</title>
    <link>${absolute('/')}</link>
    <atom:link href="${absolute('/rss.xml')}" rel="self" type="application/rss+xml" />
    <description>随想、手记与诗歌</description>
    <language>zh-CN</language>
    ${items.join('\n    ')}
  </channel>
</rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
