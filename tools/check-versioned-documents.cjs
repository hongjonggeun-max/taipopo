'use strict';
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const { copy, escape, build17Path } = require('./build17-access.cjs');
const manifest = require('./build17-manifest.json');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');
const resolve = (file, link) => {
  let target = path.resolve(path.dirname(path.join(root, file)), link.split(/[?#]/u)[0]);
  if (!path.extname(target)) target = path.join(target, 'index.html');
  return target;
};
function localLinks(file) {
  const footer = read(file).match(/<footer\b[^>]*>[\s\S]*?<\/footer>/u)?.[0];
  assert.ok(footer?.includes('assets/symbol.svg') && footer.includes('assets/wordmark.svg'), `${file}: missing footer brand`);
  for (const [, link] of read(file).matchAll(/(?:href|src)="([^"]+)"/gu)) {
    if (/^(?:https?:|mailto:|tel:|data:|#)/u.test(link)) continue;
    assert.ok(!link.startsWith('/'), `${file}: root-absolute route breaks project hosting: ${link}`);
    assert.ok(fs.existsSync(resolve(file, link)), `${file}: missing ${link}`);
  }
}
assert.equal(manifest.buildNumber, 17);
assert.equal(manifest.documents.length, 64);
let entries = 0, originals = 0;
for (const [code, text] of Object.entries(copy)) {
  for (const prefix of code === 'ko' ? ['ko/', ''] : [`${code}/`]) {
    for (const route of ['privacy', 'terms', 'deletion']) {
      const file = `${prefix}${route}/index.html`, html = read(file);
      assert.equal((html.match(/class="glass policy-build-access"/gu) || []).length, 1, file);
      assert.ok(html.includes(escape(text.buildHelp)), `${file}: build number instructions missing`);
      const link = html.match(/<a class="button" href="([^"]+)">[^<]*<\/a><\/p><\/section>/u)?.[1];
      assert.ok(link, `${file}: missing build-17 entry`);
      assert.equal(resolve(file, link), path.join(root, code, 'documents/build-17/index.html'));
      if (route !== 'privacy') {
        const nav = html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/u)?.[0];
        assert.ok(nav?.includes('href="../privacy/"'), `${file}: privacy navigation wrong`);
      }
      localLinks(file); entries++;
    }
  }
  const hub = build17Path(code).slice(1) + 'index.html';
  localLinks(hub);
  for (const source of ['app', 'web']) for (const document of ['terms', 'privacy']) {
    const record = manifest.documents.find(item => item.locale === code && item.source === source && item.document === document);
    assert.ok(record, `${code}/${source}/${document}`);
    const raw = fs.readFileSync(path.join(root, record.textFile));
    assert.equal(crypto.createHash('sha256').update(raw).digest('hex'), record.sha256, record.textFile);
    const file = build17Path(code, source, document).slice(1) + 'index.html';
    const html = read(file);
    assert.ok(html.includes(`<div class="archived-original" lang="${code}">${escape(raw.toString('utf8'))}</div>`), file);
    assert.ok(html.includes('content="noindex,follow"'), file);
    assert.ok(html.includes(escape(text.datesNotice)), `${file}: historical date notice missing`);
    assert.ok(!html.includes('class="glass policy-build-access"'), `${file}: current draft inserted in archive`);
    localLinks(file); originals++;
  }
}
assert.ok(!read('sitemap.xml').includes('build-17'));
console.log(`PASS: ${entries} common legal entries; 16 language archive hubs; ${originals} hash-verified original app/web documents; exact historical bodies/dates, noindex and all local routes.`);
