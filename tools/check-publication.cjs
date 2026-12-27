const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '..');
const data = require('./privacy-content.json');
const review = require('./website-disclosures.json');
const { escapeHtml, renderInline, renderPolicy, renderDeletion, renderSupportProcessing, currentDeletionTiming, localizeCurrentDeletionWording } = require('./privacy-page.cjs');
const { backupParagraphs, restoreParagraphs } = require('./backup-copy.cjs');
const firebase = require('./firebase-web-text.json');
const copy = require('./web-copy.json');
const play23 = require('./play23-copy.json');
const { renderPlay23Policy } = require('./apply-play23-privacy.cjs');
const { publishedPage, renderPlay24Privacy } = require('./play24-legal-pages.cjs');
const approvedPlay22 = '8c3468fe213e65bff14603c2a64fcc3b9fb696dc';
assert.deepEqual(Object.keys(review.locales).sort(), Object.keys(data).sort());
assert.deepEqual(Object.keys(play23).sort(), Object.keys(data).sort());

function checkCurrentPrivacy(route, locale) {
  const html = fs.readFileSync(path.join(root, route), 'utf8').replace(/\r\n/gu, '\n');
  const approved = execFileSync('git', ['show', `${approvedPlay22}:${route}`], { cwd: root, encoding: 'utf8' });
  const play23Policy = renderPlay23Policy(approved, play23[locale], route);
  assert.ok(publishedPage(route) === play23Policy, `Published Play 23 privacy baseline differs: ${route}`);
  assert.ok(html === renderPlay24Privacy(play23Policy, locale), `Play 24 privacy candidate differs: ${route}`);
}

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
  assert.ok(policy.body.includes(policy.zipBackup.privacy) && policy.deletion.body.includes(policy.zipBackup.privacy), code);
  assert.ok(text.gpsCache.includes('GPS') && text.legacyDriveBackup.includes('appDataFolder') && text.crashDeletion.includes('FID'), code);
  const resetRoute = policy.deletion.body.split('\n').find((line) => line.split(' > ').length === 3);
  assert.ok(resetRoute, code);
  assert.ok(!policy.deletion.body.split('\n').some((line) => line.split(' > ').length > 3), code);
  checkCurrentPrivacy(`${code}/privacy/index.html`, code);
  const archivedPrivacy = fs.readFileSync(path.join(root, code, 'documents/build-18-21/privacy/index.html'), 'utf8');
  assert.ok(archivedPrivacy.includes(renderPolicy(policy).html), `Reviewed Play 18–21 policy missing: ${code}`);
  for (const value of [text.scope, text.qrLegacy, text.qrCandidate, text.deletion, copy[code].release,
    copy[code].address, copy[code].cameraAddress, copy[code].location, ...Object.values(firebase[code]),
    ...backupParagraphs(code, policy.zipBackup), ...text.crashDeletion.split('\n\n')]) {
    assert.ok(archivedPrivacy.includes(renderInline(value)), `Published Play 18–21 fact missing: ${code}/${value}`);
  }
  const support = fs.readFileSync(path.join(root, code, 'support/index.html'), 'utf8');
  assert.ok(support.includes(renderSupportProcessing(policy)), `Mail/deletion notice missing: ${code}`);
  assert.equal((support.match(/data-web-review=/gu) || []).length, 1, `Repeated support notice: ${code}`);
  const deletion = fs.readFileSync(path.join(root, code, 'deletion/index.html'), 'utf8');
  assert.ok(deletion.includes(renderDeletion(policy).html));
  for (const paragraph of [firebase[code].withdrawal, ...currentDeletionTiming(code)]) {
    assert.ok(deletion.includes(localizeCurrentDeletionWording(renderInline(paragraph), code)), `Deletion fact missing: ${code}/${paragraph}`);
  }
  for (const route of ['', 'support/', 'privacy/', 'deletion/', 'terms/']) {
    const html = fs.readFileSync(path.join(root, code, route, 'index.html'), 'utf8');
    if (!route) checkHomeRestore(html, code, `/${code}/`, policy.zipBackup);
    assert.equal((html.match(/rel="canonical"/gu) || []).length, 1, `${code}/${route}: canonical`);
    // This policy publication does not revise the existing terms or unrelated home pages.
    if (['privacy/', 'deletion/', 'support/'].includes(route)) {
      assert.ok(html.includes(`content="${review.reviewDate}"`), `${code}/${route}: version`);
    } else {
      assert.match(html, /<meta name="taipopo-web-review" content="\d{4}-\d{2}-\d{2}">/u);
    }
    if (route === 'terms/') {
      assert.ok(html.includes('content="noindex,follow"'));
      const reviewedTerms = publishedPage(`${code}/terms/index.html`);
      assert.ok(reviewedTerms.includes(renderInline(copy[code].address)) && reviewedTerms.includes(renderInline(copy[code].location)),
        `Missing current address instructions: ${code}/${route}`);
      assert.ok(!reviewedTerms.includes(renderInline(text.gpsChoice)), `Superseded address wording: ${code}/${route}`);
    }
    else {
      assert.equal((html.match(/hreflang=/gu) || []).length, 17, `${code}/${route}: alternates`);
      assert.ok(!html.includes('content="noindex'), `${code}/${route}: crawlable`);
    }
    count++;
  }
}
checkCurrentPrivacy('privacy/index.html', 'ko');
const home = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
checkHomeRestore(home, 'ko', '/', data.ko.zipBackup);
assert.ok(home.includes('<title>TAIPOPO(타이포포)'));
const schema = JSON.parse(home.match(/<script type="application\/ld\+json">([^<]+)<\/script>/u)[1]);
assert.equal(schema['@type'], 'WebSite'); assert.equal(schema.name, 'TAIPOPO(타이포포)');
assert.ok(schema.alternateName.includes('타이포포')); assert.equal(schema.url, 'https://taipopo.app/');
const sitemap = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8');
const urls = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/gu)].map(m => m[1]);
const downloads = Object.keys(data).map(code => `https://taipopo.app/${code === 'ko' ? '' : code + '/'}downloads/`);
const workHours = require('./work-hours-library.json');
const workHoursUrls = [workHours.hub, ...workHours.calculators].map(route => `https://taipopo.app${route}`);
assert.equal(urls.length, 65 + downloads.length + workHoursUrls.length);
assert.equal(new Set(urls).size, urls.length);
for (const url of [...downloads, ...workHoursUrls]) assert.ok(urls.includes(url), `Missing download sitemap URL: ${url}`);
for (const url of urls) {
  assert.ok(url.startsWith('https://taipopo.app/')); assert.ok(!url.includes('/terms/'));
  const file = path.join(root, new URL(url).pathname, 'index.html');
  const html = fs.readFileSync(file, 'utf8');
  assert.ok(html.includes(`rel="canonical" href="${url}"`), `Noncanonical sitemap URL: ${url}`);
}
assert.ok(fs.readFileSync(path.join(root, 'robots.txt'), 'utf8').includes('Sitemap: https://taipopo.app/sitemap.xml'));
console.log(`PASS: ${count} locale pages, 17 current and 16 archived privacy policies, matching build-specific restore copy in both locations on 17 home routes, version-qualified processing, deletion/mail notices, canonical/hreflang, Korean brand schema and ${urls.length} sitemap URLs.`);
