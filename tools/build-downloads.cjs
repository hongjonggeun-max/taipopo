const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { locales } = require('./website-disclosures.json');
const catalog = require('./downloads-catalog.json');
const translation = require('./downloads-copy.json');
const workHours = require('./work-hours-library.json');

const root = path.resolve(__dirname, '..');
const base = 'https://taipopo.app';
const languages = Object.keys(locales).sort();
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');
const cssVersion = (file) => sha256(read(file).replaceAll('\r\n', '\n')).slice(0, 12);
const escape = (s) => String(s).replace(/[&<>"']/gu, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);
const home = (code) => code === 'ko' ? '/' : `/${code}/`;
const room = (code) => `${home(code)}downloads/`;

function write(file, value) {
  const destination = path.join(root, file);
  fs.mkdirSync(path.dirname(destination), { recursive: true });
  if (!fs.existsSync(destination) || fs.readFileSync(destination, 'utf8') !== value) {
    fs.writeFileSync(destination, value);
  }
}

function relativeUrl(value, from, to) {
  if (/^(?:[a-z][a-z0-9+.-]*:|\/\/)/iu.test(value)) return value;
  const link = new URL(value.replaceAll('&amp;', '&'), base + from);
  let relative = path.posix.relative(to, link.pathname);
  if (link.pathname.endsWith('/')) relative = relative ? `${relative}/` : './';
  return escape(relative + link.search + link.hash);
}

function rebaseLinks(html, from, to) {
  return html.replace(/\b(href|src)="([^"]*)"/gu, (_, attribute, value) =>
    `${attribute}="${relativeUrl(value, from, to)}"`);
}

function requiredBlock(html, pattern, label) {
  const block = html.match(pattern)?.[0];
  if (!block) throw new Error(`Missing ${label} in home layout`);
  return block;
}

function homeLinks(code, file) {
  const from = file === 'index.html' ? '/' : `/${file.split('/')[0]}/`;
  const before = read(file);
  const link = `<a href="${relativeUrl(room(code), '/', from)}" data-downloads-link>${escape(translation[code].nav)}</a>`;
  const headerBlock = requiredBlock(before, /<header\b[^>]*>[\s\S]*?<\/header>/u, 'header');
  const footerBlock = requiredBlock(before, /<footer\b[^>]*>[\s\S]*?<\/footer>/u, 'footer');
  const prior = /<a\b[^>]*\bdata-downloads-link(?:="[^"]*")?[^>]*>[\s\S]*?<\/a>/gu;
  const header = headerBlock.replace(prior, '').replace('</nav>', `${link}</nav>`);
  const footer = footerBlock
    .replace(/ · <a\b[^>]*\bdata-downloads-link(?:="[^"]*")?[^>]*>[\s\S]*?<\/a>/gu, '')
    .replace(/(<p class="legal-links">[\s\S]*?)(<\/p>)/u, `$1 · ${link}$2`);
  write(file, before.replace(headerBlock, () => header).replace(footerBlock, () => footer));
  return { header, footer };
}

function pageHeader(raw, code, names) {
  let header = rebaseLinks(raw, home(code), room(code));
  const label = translation[code];
  header = header
    .replace(/<nav(?: aria-label="[^"]*")?>/u, `<nav aria-label="${escape(label.navLabel)}">`)
    .replace(' data-downloads-link>', ' data-downloads-link aria-current="page">');
  const picker = requiredBlock(header, /<details class="language-picker">[\s\S]*?<\/details>/u, 'language picker');
  const choices = languages.map((lang) => `<a href="${relativeUrl(room(lang), '/', room(code))}" lang="${lang}"${lang === code ? ' aria-current="true"' : ''}>${names[lang]}</a>`).join('');
  const localized = picker
    .replace(/(<summary aria-label=")[^"]*/u, (_, start) => start + escape(label.languageLabel))
    .replace(/(<\/svg><span>)[^<]*/u, (_, start) => start + names[code])
    .replace(/(<div class="language-options">)[\s\S]*?(<\/div>)/u, (_, start, end) => start + choices + end);
  return header.replace(picker, () => localized);
}

function card(item, label, code) {
  const text = label.resources[item.id];
  if (!text || !Array.isArray(text.features) || !text.features.length) {
    throw new Error(`Missing ${code} content for ${item.id}`);
  }
  const href = (file) => relativeUrl(`/${file}`, '/', room(code));
  const image = (data, alt) => `<img src="${href(data.path)}" width="${data.width}" height="${data.height}" alt="${escape(alt)}">`;
  const size = `${new Intl.NumberFormat(code, { maximumFractionDigits: 1 }).format(item.size / 1024)} KiB`;
  const date = new Intl.DateTimeFormat(code, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(item.updated));
  const info = [
    [label.formatLabel, `<bdi>${escape(item.format)}</bdi>`],
    [label.versionLabel, `<bdi>${escape(item.version)}</bdi>`],
    [label.sizeLabel, `<bdi>${escape(size)}</bdi>`],
    [label.dateLabel, `<time datetime="${escape(item.updated)}">${escape(date)}</time>`],
  ].map(([term, value]) => `<div><dt>${escape(term)}</dt><dd>${value}</dd></div>`).join('');
  const example = item.example
    ? `<details class="downloads-example"><summary>${escape(label.exampleTitle)}</summary>${image(item.example, text.exampleAlt)}</details>`
    : '';
  return `<article class="downloads-card glass" aria-labelledby="${item.id}-title">
        <div class="downloads-copy">
          <div class="downloads-tags"><span class="downloads-tag">${escape(label.free)}</span><span id="${item.id}-language" class="downloads-tag">${escape(text.language || label.korean)}</span></div>
          <h2 id="${item.id}-title">${escape(text.title)}</h2>
          <p>${escape(text.description)}</p>
          <div class="downloads-action">
            <a class="button primary downloads-button" href="${href(item.file)}" download="${escape(item.filename)}" aria-describedby="${item.id}-language ${item.id}-filename">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12m-4-4 4 4 4-4M5 16v4h14v-4"/></svg>
              ${escape(text.download || label.download)}
            </a>
            <small id="${item.id}-filename" class="downloads-filename"><bdi>${escape(item.filename)}</bdi></small>
          </div>
          <ul class="downloads-features">${text.features.map((f) => `<li>${escape(f)}</li>`).join('')}</ul>
          <dl class="downloads-specs">${info}</dl>
        </div>
        <div class="downloads-media">
          <figure class="downloads-cover">${image(item.cover, text.coverAlt)}</figure>
          ${example}
        </div>
      </article>`;
}

function buildDownloads() {
  const homePicker = requiredBlock(read('index.html'), /<details class="language-picker">[\s\S]*?<\/details>/u, 'Korean language picker');
  const names = Object.fromEntries([...homePicker.matchAll(/<a\b[^>]*\blang="([^"]+)"[^>]*>([^<]+)<\/a>/gu)]
    .map(([, lang, name]) => [lang, name]));
  if (JSON.stringify(languages) !== JSON.stringify(Object.keys(translation).sort()) ||
      languages.some((code) => !names[code])) {
    throw new Error('The downloads languages must match the 16 official languages');
  }

  for (const item of catalog) {
    const data = fs.readFileSync(path.join(root, item.file));
    if (data.length !== item.size || sha256(data) !== item.sha256) {
      throw new Error(`Release file size or SHA-256 mismatch: ${item.file}`);
    }
    for (const image of [item.cover, item.example].filter(Boolean)) {
      fs.accessSync(path.join(root, image.path), fs.constants.R_OK);
    }
  }

  const template = read('tools/downloads-template.html');
  const versions = {
    styleVersion: cssVersion('styles.css'),
    languageVersion: cssVersion('language.css'),
    downloadsVersion: cssVersion('downloads/downloads.css'),
  };
  const alternates = [...languages, 'x-default']
    .map((lang) => `<link rel="alternate" hreflang="${lang}" href="${base + room(lang === 'x-default' ? 'ko' : lang)}">`)
    .join('\n  ');
  homeLinks('ko', 'ko/index.html');
  for (const code of languages) {
    const label = translation[code];
    const { header, footer } = homeLinks(code, `${home(code).slice(1)}index.html`);
    const cover = catalog[0].cover;
    const replacement = {
      ...Object.fromEntries(Object.entries(label).filter(([, value]) => typeof value === 'string')
        .map(([key, value]) => [key, escape(value)])),
      ...versions,
      lang: code,
      dir: code === 'ar' ? 'rtl' : 'ltr',
      prefix: `${path.posix.relative(room(code), '/')}/`,
      canonical: base + room(code),
      alternates,
      shareImage: `${base}/${cover.path}`,
      shareAlt: escape(label.resources[catalog[0].id].coverAlt),
      shareWidth: cover.width,
      shareHeight: cover.height,
      header: pageHeader(header, code, names),
      footer: rebaseLinks(footer, home(code), room(code)).replace(/^<footer>/u, '<footer class="wrap">'),
      featuresUrl: relativeUrl(`${home(code)}#features`, '/', room(code)),
      workHoursLink: workHours.labels[code] ? `\n      <p><a class="button" href="${relativeUrl(workHours.calculatorByLocale?.[code] ?? workHours.hub, '/', room(code))}">${escape(workHours.labels[code])}</a></p>` : '',
      cards: catalog.map((item) => card(item, label, code)).join('\n      '),
    };
    const html = template.replace(/\{\{(\w+)\}\}/gu, (_, key) => {
      if (!Object.hasOwn(replacement, key)) throw new Error(`Missing template field: ${code}.${key}`);
      return replacement[key];
    });
    write(`${room(code).slice(1)}index.html`, html);
  }

  const date = catalog.map((item) => item.updated).sort().at(-1);
  const workHoursUrls = [workHours.hub, ...workHours.calculators].map((route) => base + route);
  const urls = new Set([...languages.map((code) => base + room(code)), ...workHoursUrls]);
  const existing = read('sitemap.xml').split(/\r?\n/u).filter((line) => {
    const match = line.match(/<loc>([^<]+)<\/loc>/u);
    return !match || !urls.has(match[1]);
  }).join('\n');
  const additions = [...urls].sort().map((url) => {
    const updated = workHoursUrls.includes(url) ? workHours.updated : date;
    return `  <url><loc>${url}</loc><lastmod>${updated}</lastmod></url>\n`;
  });
  write('sitemap.xml', existing.replace('</urlset>', () => additions.join('') + '</urlset>'));
  console.log(`Built ${languages.length} localized resource library pages`);
}

module.exports = buildDownloads;
if (require.main === module) buildDownloads();
