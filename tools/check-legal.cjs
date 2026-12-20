const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const arbDir = path.resolve(process.argv[2] || path.join(root, '../workshield/lib/l10n'));
const policies = require('./privacy-content.json');
const play23 = require('./play23-copy.json');
const { publishedPage } = require('./play24-legal-pages.cjs');
const { renderInline, renderTerms, renderDeletion, renderSupportProcessing } = require('./privacy-page.cjs');
const sourceDifferences = [];
let checked = 0;
for (const [code, policy] of Object.entries(policies)) {
  const app = JSON.parse(fs.readFileSync(path.join(arbDir, `app_${code}.arb`), 'utf8'));
  const imports = [
    ['privacyPolicyNoticeVersion', policy.noticeVersion],
    ['privacyPolicyProcessingNotice', policy.processingNotice],
    ['termsOfUseBody', policy.terms.body],
    ['policyEffectiveDate', policy.terms.effectiveDate],
    ['termsOfUseReviewNotice', policy.terms.reviewNotice],
    ['dataDeleteGuideBody', policy.deletion.body],
    ['dataDeletePrivacyNotice', policy.deletion.notice],
  ];
  const differences = imports.filter(([field, expected]) => expected !== app[field]).map(([field]) => field);
  if (policy.deletion.effectiveDate !== app.policyEffectiveDate) differences.push('deletion effective date');
  if (differences.length) {
    sourceDifferences.push(`${code}: ${differences.join(', ')}`);
  }
  if (policy.effectiveDate !== '2026-08-23') throw new Error(`Privacy effective date changed: ${code}`);
  const deletion = fs.readFileSync(path.join(root, code, 'deletion/index.html'), 'utf8');
  if (!deletion.includes(renderDeletion(policy).html) || deletion.includes('{effectiveDate}')) throw new Error(`Deletion draft mismatch: ${code}`);
  for (const other of Object.keys(policies)) {
    if (!deletion.includes(`href="../../${other}/deletion/"`)) throw new Error(`Deletion language route missing: ${code} -> ${other}`);
  }
  const support = fs.readFileSync(path.join(root, code, 'support/index.html'), 'utf8');
  if (!support.includes(renderSupportProcessing(policy))) throw new Error(`Received-email notice missing: ${code}`);
  const terms = publishedPage(`${code}/terms/index.html`);
  for (const html of [terms, deletion]) {
    const nav = html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/u)?.[0];
    if (!nav?.includes('href="../privacy/"') || /href="\.\/" aria-current="page"/u.test(nav)) throw new Error(`Wrong top privacy route: ${code}`);
  }
  if (!terms.includes(renderTerms(policy).html) || terms.includes('{effectiveDate}') ||
      !terms.includes(`lang="${code}" dir="${code === 'ar' ? 'rtl' : 'ltr'}"`)) {
    throw new Error(`Incomplete terms draft: ${code}`);
  }
  for (const other of Object.keys(policies)) {
    if (!terms.includes(`href="../../${other}/terms/"`)) throw new Error(`Terms language route missing: ${code} -> ${other}`);
  }
  const privacy = fs.readFileSync(path.join(root, code, 'privacy/index.html'), 'utf8');
  for (const marker of ['GitHub Pages', 'taipopo-site-theme', 'Gmail', renderInline(play23[code].operatorBackup), 'data-notice-version="2026-12-11"']) {
    if (!privacy.includes(marker)) throw new Error(`Missing shared disclosure ${marker}: ${code}`);
  }
  const archivedPrivacy = fs.readFileSync(path.join(root, code, 'documents/build-18-21/privacy/index.html'), 'utf8');
  for (const marker of [policy.zipBackup.privacy, `data-notice-version="${policy.noticeVersion}"`]) {
    if (!archivedPrivacy.includes(marker)) throw new Error(`Missing Play 18–21 disclosure ${marker}: ${code}`);
  }
  for (const relative of ['index.html', 'support/index.html', 'privacy/index.html', 'terms/index.html', 'deletion/index.html']) {
    const file = path.join(root, code, relative);
    const html = fs.readFileSync(file, 'utf8');
    const footer = html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/u)?.[0];
    if (!footer?.includes('TAIPOPO')) throw new Error(`Missing footer brand: ${code}/${relative}`);
    if (!html.includes('class="legal-links"')) throw new Error(`Missing legal navigation: ${code}/${relative}`);
    for (const [, raw] of html.matchAll(/(?:href|src)="([^"]+)"/gu)) {
      if (/^(?:https?:|mailto:|#|data:)/u.test(raw)) continue;
      const decoded = decodeURIComponent(raw.split(/[?#]/u, 1)[0]);
      let target = path.resolve(path.dirname(file), decoded || '.');
      if (!path.extname(target)) target = path.join(target, 'index.html');
      if (!fs.existsSync(target)) throw new Error(`Broken local link ${raw}: ${code}/${relative}`);
    }
    checked++;
  }
}
for (const relative of ['index.html', 'support/index.html', 'privacy/index.html', 'terms/index.html', 'deletion/index.html']) {
  const html = fs.readFileSync(path.join(root, relative), 'utf8');
  if (!html.includes('class="legal-links"')) throw new Error(`Root legal navigation missing: ${relative}`);
}
if (sourceDifferences.length) {
  throw new Error(`App ARBs differ from the website legal import (${arbDir}):\n${sourceDifferences.join('\n')}`);
}
console.log(`PASS: ${checked} localized legal/support/home pages; common notices, unchanged effective dates, draft versions and all local links.`);
