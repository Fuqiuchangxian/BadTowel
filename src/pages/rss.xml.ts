import type { APIRoute } from 'astro';
import MarkdownIt from 'markdown-it';
import { getPosts } from '../lib/blog';

const escapeXml = (value: string) => value.replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

// 阅读器没有网站的样式表或页面基址：显式保留诗行，并将相对链接转换为绝对地址。
function fullText(source: string, permalink: string) {
  const md = new MarkdownIt({ breaks: true, html: false });
  const normalize = md.normalizeLink;
  md.normalizeLink = href => {
    const url = normalize(href);
    return URL.canParse(url, permalink) ? new URL(url, permalink).href : url;
  };
  return escapeXml(md.render(source));
}

export const GET: APIRoute = async ({ site, url }) => {
  const base = site ?? (import.meta.env.DEV ? url.origin : 'https://www.badtowel.com');
  const absolute = (path: string) => escapeXml(new URL(path, base).href);
  const [blog, poetry] = await Promise.all([getPosts('blog'), getPosts('poetry')]);
  const items = [...blog, ...poetry]
    .filter(post => post.data.public)
    .sort((a, b) => b.data.date.localeCompare(a.data.date))
    .map(post => {
      const permalink = new URL(`/${post.collection}/${post.id}/`, base).href;
      const link = escapeXml(permalink);
      const category = post.collection === 'poetry' ? '诗歌' : post.data.category === 'study' ? '手记' : '随想';
      const date = new Date(`${post.data.date}T00:00:00+08:00`).toUTCString();
      const updated = post.data.modifiedAt ?? `${post.data.modified ?? post.data.date}T00:00:00+08:00`;
      const html = fullText(post.body ?? '', permalink);
      return `<item>
        <title>${escapeXml(post.data.title)}</title>
        <link>${link}</link><guid isPermaLink="true">${link}</guid>
        <category>${category}</category><pubDate>${date}</pubDate>
        <atom:updated>${new Date(updated).toISOString()}</atom:updated>
        <description>${html}</description>
        <content:encoded>${html}</content:encoded>
      </item>`;
    });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>毛巾坏 · BadTowel</title>
    <link>${absolute('/')}</link>
    <atom:link href="${absolute('/rss.xml')}" rel="self" type="application/rss+xml" />
    <description>随想、手记与诗歌</description>
    <language>zh-CN</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    ${items.join('\n    ')}
  </channel>
</rss>`;
  return new Response(xml, { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } });
};
