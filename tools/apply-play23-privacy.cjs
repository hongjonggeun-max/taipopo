// Apply the approved copy to the current published policies, including the Korean default URL.
const fs = require('node:fs');
const path = require('node:path');
const translations = require('./play23-copy.json');
const { escapeHtml } = require('./privacy-page.cjs');

const root = path.resolve(__dirname, '..');
const paragraph = text => `<p>${escapeHtml(text)}</p>`;

function replaceOnce(html, pattern, transform, file) {
  if ([...html.matchAll(pattern)].length !== 1) {
    throw new Error(`Expected one policy passage in ${file}: ${pattern}`);
  }
  return html.replace(pattern, transform);
}

function renderPlay23Policy(html, copy, file) {
  // Update the reviewed revision date in the summary only. Keep the effective date.
  html = replaceOnce(html,
    /(<section class="glass policy-summary" data-notice-version="2026-12-11"><p>[^<]+<\/p><p>[^<]*?)2026-12-(?:11|15)(<\/p>)/gu,
    (_, label, close) => `${label}2026-12-15${close}`,
    file);
  html = replaceOnce(html,
    /<section class="glass" data-app-build="(?:22|22 23)"><h2><bdi>[^<]+<\/bdi><\/h2>(<p>[^<]+<\/p>)<p>[^<]+<\/p>/gu,
    (_, age) => `<section class="glass" data-app-build="22 23"><h2><bdi>TAIPOPO 1.0.0 (${escapeHtml(copy.builds)})</bdi></h2>${age}${paragraph(copy.diagnostics)}`,
    file);
  html = replaceOnce(html,
    /(<section class="glass"><h2>2\. [^<]+<\/h2><p>.*?<\/p>)(?:<p data-play23="accounts">.*?<\/p>)?(<ul>[\s\S]*?<\/ul>)(?:<p data-play23="gps">.*?<\/p>)?/gu,
    (_, opening, informationTypes) => opening +
      `<p data-play23="accounts">${escapeHtml(`${copy.account} ${copy.accountDetails}`)}</p>` +
      informationTypes + `<p data-play23="gps">${escapeHtml(copy.cameraGps)}</p>`,
    file);
  return replaceOnce(html,
    /(<section class="glass"><h2>5\. [^<]+<\/h2>(?:<p>.*?<\/p>){3})(?:<p data-play23="backup">.*?<\/p>)?/gu,
    (_, opening) => opening + `<p data-play23="backup">${escapeHtml(copy.operatorBackup)}</p>`,
    file);
}

if (require.main === module) {
  const sources = Object.entries(translations).map(([code, copy]) => [`${code}/privacy/index.html`, copy]);
  sources.push(['privacy/index.html', translations.ko]);
  const pages = sources.map(([file, copy]) => {
    const target = path.join(root, file);
    const html = fs.readFileSync(target, 'utf8');
    return [target, renderPlay23Policy(html, copy, file)];
  });
  for (const [target, html] of pages) fs.writeFileSync(target, html);
  console.log(`Updated ${pages.length} current privacy pages.`);
}

module.exports = { renderPlay23Policy };
