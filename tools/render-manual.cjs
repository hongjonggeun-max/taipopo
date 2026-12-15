// Render published manual data without re-importing unreleased app changes.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { applyManualCopy } = require('./manual-copy.cjs');
const policies = require('./privacy-content.json');
const webText = require('./manual-web-text.json');
const play23 = require('./play23-copy.json');
const { restoreParagraphs } = require('./backup-copy.cjs');
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
const esc = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
function renderManual(root, input, ui) {
const data = structuredClone(input); delete data.contentVersion; data.schemaVersion = 4;
const languages = data.localeOrder.map(code => ({ code, name: data.locales[code].name }));
const locales = data.locales;
ui = structuredClone(ui);
for (const { code } of languages) {
  applyManualCopy(code, locales[code].chapters);
  if (!webText[code]?.dataError) throw Error(`Missing manual data error copy: ${code}`);
  ui[code].dataError = webText[code].dataError;
  const account = play23[code].account;
  if (!ui[code].intro.startsWith(account)) ui[code].intro = `${account} ${ui[code].intro}`;
  ui[code].safety = restoreParagraphs(code, policies[code].zipBackup).join('\n\n');
}
const previewFile = path.join(root, 'guide/previews.json');
const previews = fs.existsSync(previewFile) ? JSON.parse(fs.readFileSync(previewFile, 'utf8')).previews : {};
for (const { code } of languages) for (const image of locales[code].images) {
  delete image.preview;
  const preview = previews[code]?.[image.id];
  if (!preview) continue;
  if (preview.sourceSha256 !== image.sha256 || preview.width !== image.width || preview.height >= image.height || preview.src !== `previews/${code}/${image.id}.webp` || digest(fs.readFileSync(path.join(root, 'guide', preview.src))) !== preview.sha256) throw Error(`Stale or invalid manual preview: ${code}/${image.id}`);
  image.preview = preview;
}
const version = digest(JSON.stringify({ data, ui, view: ['tools/manual-template.html', 'guide/manual.js', 'guide/manual.css', 'language.css'].map(relative => fs.readFileSync(path.join(root, relative), 'utf8').replaceAll('\r\n', '\n')) })).slice(0, 16);
data.contentVersion = version;
const picker = languages.map(l => `<a href="./?lang=${l.code}" lang="${l.code}">${esc(l.name)}</a>`).join('');
// The same static chapter markup serves no-JavaScript visitors and failed data requests.
const originals = languages.map(({ code, name }) => {
  const { chapters, images } = locales[code];
  const sections = chapters.map((chapter, index) => {
    const image = images.find(item => item.id === chapter.screen);
    const original = image
      ? `<p><a class="manual-nojs-original" data-screen-id="${image.id}" href="${image.src}?v=${image.sha256.slice(0, 12)}" target="_blank" rel="noopener">${esc(ui[code].original)}: ${esc(image.title)}</a></p>`
      : '';
    const features = chapter.features.map(feature => {
      const notice = feature.notice ? `<p class="manual-feature-notice">${esc(feature.notice)}</p>` : '';
      return `<article class="manual-feature" data-feature-id="${esc(feature.id)}"><div class="manual-feature-copy"><h3>${esc(feature.title)}</h3><p class="manual-feature-body">${esc(feature.body)}</p>${notice}</div></article>`;
    }).join('');
    return `<section data-chapter-id="${esc(chapter.id)}"><h2>${index + 1}. ${esc(chapter.title)}</h2>${original}<div class="manual-feature-list">${features}</div></section>`;
  }).join('');
  return `<details class="manual-nojs-locale" lang="${code}" dir="${code === 'ar' ? 'rtl' : 'ltr'}"><summary>${esc(name)}</summary><p class="manual-nojs-intro">${esc(ui[code].intro)}</p>${sections}</details>`;
}).join('');
let html = fs.readFileSync(path.join(root, 'tools/manual-template.html'), 'utf8')
  .replaceAll('__MANUAL_VERSION__', version)
  .replaceAll('__HEADER_VERSION__', digest(fs.readFileSync(path.join(root, 'language.css'), 'utf8').replaceAll('\r\n', '\n')).slice(0, 12))
  .replace('<!--PICKER-->', picker)
  .replace('<!--MANUAL_UI-->', JSON.stringify(ui).replaceAll('<', '\\u003c'))
  .replace('<!--ORIGINALS-->', originals);
if (/<!--(?:LANGUAGES|PICKER|MANUAL_UI|ORIGINALS)-->/u.test(html)) throw Error('Unresolved manual template');
return { data, html };
}
function writeManual(root, rendered) {
  const page = path.join(root, 'guide/index.html');
  const seo = fs.existsSync(page)
    ? fs.readFileSync(page, 'utf8').match(/<!-- SEO:START -->[\s\S]*?<!-- SEO:END -->/u)?.[0]
    : undefined;
  const html = seo && !rendered.html.includes('<!-- SEO:START -->')
    ? rendered.html.replace('</head>', '\n' + seo + '\n</head>')
    : rendered.html;
  fs.writeFileSync(page, html);
  fs.writeFileSync(path.join(root, 'guide/manual.json'), `${JSON.stringify(rendered.data, null, 2)}\n`);
}
module.exports = { renderManual, writeManual };
