const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const { resolveManual } = require('./manual-content-export.cjs');
const { applyManualCopy } = require('./manual-copy.cjs');
const { restoreParagraphs } = require('./backup-copy.cjs');
const build21 = require('./manual-build21-labels.json');
const root = path.resolve(__dirname, '..');
const app = path.resolve(process.argv[2] || path.join(root, '../app-current'));
const data = require('../guide/manual.json');
const policies = require('./privacy-content.json');
const imagesOnly = process.argv.includes('--images-only');
const build21Flag = process.argv.indexOf('--build21-l10n');
const build21L10n = build21Flag === -1 ? null : path.resolve(process.argv[build21Flag + 1]);
const resolved = imagesOnly ? null : resolveManual(app);
const publicIcon = icon => icon && Object.fromEntries(['name', 'codePoint', 'color', 'colorDark', 'background', 'matchTextDirection'].map(key => [key, icon[key]]));
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const languageSource = fs.readFileSync(path.join(app, 'lib/settings/app_language_options.dart'), 'utf8');
const codes = [...languageSource.matchAll(/AppLanguageOption\(code: '([a-z]+)',/gu)].map(m => m[1]);
assert.deepEqual(data.localeOrder, codes); assert.equal(codes.length, 16);
const catalog = fs.readFileSync(path.join(app, 'lib/screens/settings/pages/manual/manual_overview_catalog.dart'), 'utf8');
const rows = [...catalog.matchAll(/ManualOverview\('([^']+)',\s*\(l\)\s*=>\s*l\.(\w+),\s*const\s*\[([\s\S]*?)\]\)/gu)];
assert.deepEqual(data.imageOrder, rows.map(r => r[1])); assert.equal(rows.length, 4);
const html = fs.readFileSync(path.join(root, 'guide/index.html'), 'utf8');
const ui = JSON.parse(html.match(/<script type="application\/json" id="manual-ui">([\s\S]*?)<\/script>/u)[1]);
// Exercise the exact browser admission gate, not just exporter output parity.
// The old 39-row settings guard rejected every valid current locale at runtime.
const runtime = fs.readFileSync(path.join(root, 'guide/manual.js'), 'utf8');
const validatorSource = runtime.slice(runtime.indexOf('function validateLocale('), runtime.indexOf('function makeIcon('));
assert.ok(validatorSource.startsWith('function validateLocale('));
const validateLocale = vm.runInNewContext(`${validatorSource}\nvalidateLocale`, { expectedOrder: data.imageOrder });
const footer = html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/u)?.[0];
assert.ok(footer?.includes('assets/symbol.svg') && footer.includes('TAIPOPO'));
assert.equal(data.schemaVersion, 4); assert.ok(html.includes(data.contentVersion));
assert.equal(sha(fs.readFileSync(path.join(root, 'guide', data.font.src))), data.font.sha256);
assert.ok(!html.includes('manual-topic') && !html.includes('manual-search'));
assert.ok(!/오프라인|offline|hors ligne|sin conexión|オフライン|离线|ऑफलाइन|ออฟไลน์|офлайн|çevrimdışı/iu.test(JSON.stringify(ui)));
let checked = 0, bytes = 0, excluded = 0, previews = 0;
for (const code of codes) {
  validateLocale(data, code);
  const locale = data.locales[code];
  const manifestBytes = fs.readFileSync(path.join(app, locale.sourceManifest));
  assert.equal(sha(manifestBytes), locale.sourceManifestSha256);
  const manifest = JSON.parse(manifestBytes);
  excluded += Object.keys(manifest).length - 4;
  const arb = JSON.parse(fs.readFileSync(path.join(app, `lib/l10n/app_${code}.arb`), 'utf8'));
  const { buttons, zipActions } = build21[code];
  const buttonKeys = ['backup', 'backupFileShare', 'restore'];
  assert.deepEqual([...zipActions.matchAll(/\{(\w+)\}/gu)].map(match => match[1]).sort(), buttonKeys, code);
  if (build21L10n) {
    const released = JSON.parse(fs.readFileSync(path.join(build21L10n, `app_${code}.arb`), 'utf8'));
    for (const key of buttonKeys) assert.equal(buttons[key], released[key], `Build 21 ${code}/${key}`);
  }
  assert.equal(policies[code].zipBackup.restoreBehavior, arb.backupMergeNotice);
  assert.equal(ui[code].safety, restoreParagraphs(code, policies[code].zipBackup).join('\n\n'));
  assert.equal(ui[code].title, arb.userGuideTitle); assert.equal(ui[code].intro, arb.manualIntro);
  assert.equal(ui[code].error, arb.manualImageError); assert.equal(ui[code].retry, arb.retry);
  assert.equal(locale.images.length, 4);
  if (!imagesOnly) assert.deepEqual(locale.chapters, applyManualCopy(code, resolved.locales[code].chapters.map(chapter => ({ id: chapter.id, title: chapter.title, screen: chapter.screen, icon: publicIcon(chapter.icon), features: chapter.features.map(feature => ({ id: feature.id, title: feature.title, body: feature.body, notice: feature.notice, icon: publicIcon(feature.icon) })) }))));
  assert.equal(locale.chapters.length, 6); assert.equal(locale.chapters.flatMap(c => c.features).length, 110);
  assert.equal(locale.chapters.flatMap(c => c.features).filter(f => f.notice).length, 4);
  assert.equal(ui[code].contents, arb.manualContentsHint);
  assert.deepEqual(fs.readdirSync(path.join(root, 'guide/images', code)).sort(), data.imageOrder.map(id => `${id}.webp`).sort());
  for (const [index, image] of locale.images.entries()) {
    const original = manifest[rows[index][1]];
    assert.equal(image.id, rows[index][1]); assert.equal(image.title, arb[rows[index][2]]);
    assert.equal(image.order, index + 1); assert.equal(image.src, `images/${code}/${image.id}.webp`);
    assert.equal(image.width, original.width); assert.equal(image.height, original.height);
    const source = fs.readFileSync(path.join(app, original.asset));
    const web = fs.readFileSync(path.join(root, 'guide', image.src));
    assert.ok(web.equals(source), `Changed original image: ${code}/${image.id}`);
    assert.equal(sha(web), original.assetSha256); assert.equal(sha(web), image.sha256);
    assert.equal(web.toString('ascii', 0, 4), 'RIFF'); assert.equal(web.toString('ascii', 8, 12), 'WEBP');
    const targetIds = [...rows[index][3].matchAll(/ManualOverviewCue\('([^']+)'\)/gu)].map(m => m[1]);
    assert.deepEqual(image.targets, targetIds.map(id => ({ id, ...original.targets[id] })));
    if (['guide-settlement', 'guide-report'].includes(image.id)) {
      const preview = image.preview;
      assert.equal(preview.sourceSha256, image.sha256);
      assert.equal(preview.src, `previews/${code}/${image.id}.webp`);
      assert.equal(preview.width, image.width);
      assert.equal(preview.height, image.id === 'guide-settlement' ? 1220 : 1000);
      assert.equal(sha(fs.readFileSync(path.join(root, 'guide', preview.src))), preview.sha256);
      assert.deepEqual(preview.targets, image.targets.map(r => ({ ...r, y: r.y * image.height / preview.height, height: r.height * image.height / preview.height })));
      previews++;
    } else assert.equal(image.preview, undefined);
    bytes += web.length; checked++;
  }
}
assert.equal(checked, 64); assert.equal(excluded, 1968); assert.equal(previews, 32);
if (build21L10n) console.log('PASS: 48 backup and restore button labels match the released Build 21 ARBs.');
console.log(`PASS: 16 locales × 6 chapters / 110 feature bodies / 4 notices; ${imagesOnly ? 'image provenance checked separately from the text import' : 'ARB/generated Dart source with reviewed web copy and original icon metadata'}; ${checked} byte-identical app WebPs (${bytes} bytes), ${previews} web-only previews; ${excluded} archives excluded.`);
