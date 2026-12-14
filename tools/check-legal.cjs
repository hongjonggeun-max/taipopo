const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const arbDir = path.resolve(process.argv[2] || path.join(root, '../workshield/lib/l10n'));
const policies = require('./privacy-content.json');
const expectedDate = process.argv[3] ?? null;
const { renderTerms, renderDeletion, renderSupportProcessing } = require('./privacy-page.cjs');
let checked = 0;
for (const [code, policy] of Object.entries(policies)) {
  const app = JSON.parse(fs.readFileSync(path.join(arbDir, `app_${code}.arb`), 'utf8'));
  if (policy.noticeVersion !== app.privacyPolicyNoticeVersion || policy.processingNotice !== app.privacyPolicyProcessingNotice ||
      policy.terms.body !== app.termsOfUseBody || policy.terms.effectiveDate !== expectedDate ||
      policy.terms.versionLine !== app.termsConsentVersion.replace('{version}', policy.terms.version) ||
      policy.terms.effectiveDateLine !== app.termsConsentEffectiveDate.replace('{effectiveDate}', expectedDate ?? app.policyEffectiveDate) ||
      policy.effectiveDate !== '2026-08-23') {
    throw new Error(`App/web legal body, date or review version drift: ${code}`);
  }
  if (policy.deletion.body !== app.dataDeleteGuideBody || policy.deletion.notice !== app.dataDeletePrivacyNotice || policy.deletion.effectiveDate !== app.policyEffectiveDate) throw new Error(`App/web deletion mismatch: ${code}`);
  const deletion = fs.readFileSync(path.join(root, code, 'deletion/index.html'), 'utf8');
  if (!deletion.includes(renderDeletion(policy).html) || deletion.includes('{effectiveDate}')) throw new Error(`Deletion draft mismatch: ${code}`);
  for (const other of Object.keys(policies)) {
    if (!deletion.includes(`href="../../${other}/deletion/"`)) throw new Error(`Deletion language route missing: ${code} -> ${other}`);
  }
  const support = fs.readFileSync(path.join(root, code, 'support/index.html'), 'utf8');
  if (!support.includes(renderSupportProcessing(policy))) throw new Error(`Received-email notice missing: ${code}`);
  const terms = fs.readFileSync(path.join(root, code, 'terms/index.html'), 'utf8');
  for (const html of [terms, deletion]) {
    const nav = html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/u)?.[0];
    if (!nav?.includes('href="../privacy/"') || /href="\.\/" aria-current="page"/u.test(nav)) throw new Error(`Wrong top privacy route: ${code}`);
  }
  if (!terms.includes(renderTerms(policy).html) || /\{(?:effectiveDate|documentMetadata)\}/u.test(terms) ||
      !terms.includes(`lang="${code}" dir="${code === 'ar' ? 'rtl' : 'ltr'}"`)) {
    throw new Error(`Incomplete terms draft: ${code}`);
  }
  for (const other of Object.keys(policies)) {
    if (!terms.includes(`href="../../${other}/terms/"`)) throw new Error(`Terms language route missing: ${code} -> ${other}`);
  }
  const privacy = fs.readFileSync(path.join(root, code, 'privacy/index.html'), 'utf8');
  for (const marker of ['GitHub Pages', 'taipopo-site-theme', 'Gmail', `data-notice-version="${policy.noticeVersion}"`]) {
    if (!privacy.includes(marker)) throw new Error(`Missing shared disclosure ${marker}: ${code}`);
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
console.log(`PASS: ${checked} localized legal/support/home pages; common notices, unchanged effective dates, draft versions and all local links.`);
