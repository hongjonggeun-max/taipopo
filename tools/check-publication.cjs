const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const data = require('./privacy-content.json');
const review = require('./website-disclosures.json');
const { escapeHtml, renderInline, renderPolicy, renderDeletion, renderSupportProcessing } = require('./privacy-page.cjs');
const { backupParagraphs, restoreParagraphs } = require('./backup-copy.cjs');
const firebase = require('./firebase-web-text.json');
const copy = require('./web-copy.json');
assert.deepEqual(Object.keys(review.locales).sort(), Object.keys(data).sort());

function checkHomeRestore(html, code, route, zip) {
  const backup = [...html.matchAll(/<p data-current-backup="([a-z]+)">([\s\S]*?)<\/p>/gu)];
  const notices = [...html.matchAll(/<section\b[^>]*id="record-tool-notice"[^>]*>([\s\S]*?)<\/section>/gu)];
  assert.equal(backup.length, 1, `${route}: backup feature notice`);
  assert.equal(notices.length, 1, `${route}: before-use notice`);
  assert.equal(backup[0][1], code, route);
  assert.ok(backup[0].index < notices[0].index, route);
  assert.deepEqual(backup[0][2].split('<br><br>'),
    [...backupParagraphs(code, zip).map(renderInline), escapeHtml(copy[code].splitBackup)], route);
  for (const paragraph of restoreParagraphs(code, zip)) {
    const text = escapeHtml(paragraph);
    assert.equal(notices[0][1].split(`<p>${text}</p>`).length - 1, 1, `${route}: ${paragraph}`);
    assert.equal(html.split(text).length - 1, 2, `${route}: ${paragraph}`);
  }
}

let count = 0;
for (const [code, policy] of Object.entries(data)) {
  assert.equal(policy.locale, code);
  const text = review.locales[code];
  for (const key of ['heading', 'scope', 'qrLegacy', 'qrCandidate', 'international', 'otherInternational', 'deletion', 'accountScope', 'localConfig', 'gpsChoice', 'gpsCache', 'backupSharing', 'legacyDriveBackup', 'crashDeletion']) assert.ok(text[key]?.trim(), `${code}: ${key}`);
  assert.ok(!text.scope.includes('1.0.0+21') && !text.qrCandidate.includes('1.0.0+21'), code);
  assert.ok(text.qrLegacy.includes('ML Kit') && text.qrCandidate.includes('ZXing'), code);
  assert.ok(policy.body.includes(policy.revisionDate), code);
  assert.equal(policy.zipBackup.version, review.zipBackupVersion, code);
  assert.equal(review.zipBackupVersion, '1.0.0 (19–21)');
  for (const value of [text.restoreConfirmationPlay18, copy[code].restore18, policy.zipBackup.restoreBehavior]) {
    assert.ok(value?.trim(), code);
  }
  assert.ok(policy.deletion.body.includes(policy.zipBackup.privacy), code);
  assert.ok(text.gpsCache.includes('GPS') && text.legacyDriveBackup.includes('appDataFolder') && text.crashDeletion.includes('FID'), code);
  const resetRoute = policy.deletion.body.split('\n').find((line) => line.split(' > ').length === 3);
  assert.ok(resetRoute, code);
  assert.ok(!policy.deletion.body.split('\n').some((line) => line.split(' > ').length > 3), code);
  const privacy = fs.readFileSync(path.join(root, code, 'privacy/index.html'), 'utf8');
  assert.ok(privacy.includes(renderPolicy(policy).html), `Reviewed policy missing: ${code}`);
  for (const value of [text.scope, text.qrLegacy, text.qrCandidate, text.deletion, copy[code].release,
    ...text.crashDeletion.split('\n').filter(Boolean)]) {
    assert.ok(privacy.includes(renderInline(value)), `Published fact missing: ${code}/${value}`);
  }
  const support = fs.readFileSync(path.join(root, code, 'support/index.html'), 'utf8');
  assert.ok(support.includes(renderSupportProcessing(policy)), `Mail/deletion notice missing: ${code}`);
  assert.equal((support.match(/data-web-review=/gu) || []).length, 1, `Repeated support notice: ${code}`);
  const deletion = fs.readFileSync(path.join(root, code, 'deletion/index.html'), 'utf8');
  assert.ok(deletion.includes(renderDeletion(policy).html));
  for (const field of ['withdrawal', 'retention', 'inactivity', 'fidDeletion']) {
    assert.ok(deletion.includes(renderInline(firebase[code][field])), `Deletion fact missing: ${code}/${field}`);
  }
  for (const route of ['', 'support/', 'privacy/', 'deletion/', 'terms/']) {
    const html = fs.readFileSync(path.join(root, code, route, 'index.html'), 'utf8');
    if (!route) checkHomeRestore(html, code, `/${code}/`, policy.zipBackup);
    assert.equal((html.match(/rel="canonical"/gu) || []).length, 1, `${code}/${route}: canonical`);
    // The web review date is distinct from the approved terms and notice versions.
    if (['privacy/', 'deletion/', 'support/'].includes(route)) {
      assert.ok(html.includes(`content="${review.reviewDate}"`), `${code}/${route}: version`);
    } else {
      assert.match(html, /<meta name="taipopo-web-review" content="\d{4}-\d{2}-\d{2}">/u);
    }
    if (route === 'terms/') {
      assert.ok(html.includes('content="noindex,follow"'));
      assert.ok(html.includes(`data-terms-version="${policy.terms.version}"`) &&
        (policy.terms.effectiveDate
          ? html.includes(`data-terms-effective-date="${policy.terms.effectiveDate}"`) &&
            html.includes(renderInline(policy.terms.effectiveDateLine).replace(policy.terms.effectiveDate,
              `<bdi dir="ltr" style="white-space:nowrap">${policy.terms.effectiveDate}</bdi>`))
          : html.includes(renderInline(policy.terms.effectiveDateLine))),
        `Missing terms version or effective date: ${code}/${route}`);
    }
    else {
      assert.equal((html.match(/hreflang=/gu) || []).length, 17, `${code}/${route}: alternates`);
      assert.ok(!html.includes('content="noindex'), `${code}/${route}: crawlable`);
    }
    count++;
  }
}
const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
checkHomeRestore(home, 'ko', '/', data.ko.zipBackup);
assert.ok(home.includes('<title>TAIPOPO(타이포포)'));
const schema = JSON.parse(home.match(/<script type="application\/ld\+json">([^<]+)<\/script>/u)[1]);
assert.equal(schema['@type'], 'WebSite'); assert.equal(schema.name, 'TAIPOPO(타이포포)');
assert.ok(schema.alternateName.includes('타이포포')); assert.equal(schema.url, 'https://taipopo.app/');
const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/gu)].map(m => m[1]);
assert.equal(urls.length, 65); assert.equal(new Set(urls).size, 65);
for (const url of urls) {
  assert.ok(url.startsWith('https://taipopo.app/')); assert.ok(!url.includes('/terms/'));
  const file = path.join(root, new URL(url).pathname, 'index.html');
  const html = fs.readFileSync(file, 'utf8');
  assert.ok(html.includes(`rel="canonical" href="${url}"`), `Noncanonical sitemap URL: ${url}`);
}
assert.ok(fs.readFileSync(path.join(root, 'robots.txt'), 'utf8').includes('Sitemap: https://taipopo.app/sitemap.xml'));
console.log(`PASS: ${count} locale pages, matching build-specific restore copy in both locations on 17 home routes, version-qualified processing, deletion/mail notices, canonical/hreflang, Korean brand schema and 65 sitemap URLs.`);
