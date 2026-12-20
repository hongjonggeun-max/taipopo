const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const copy = require('./play24-legal-copy.json');
const historicalCopy = require('./privacy-content.json');
const { routes, publishedPage, renderPlay24Terms, renderPlay24Privacy, renderPlay24Deletion } = require('./play24-legal-pages.cjs');

const args = process.argv.slice(2);
const publicOnly = args.includes('--public');
const source = args.find(arg => arg !== '--public');
if (!source) throw new Error('Usage: node tools/check-play24-legal.cjs <Play 24 app source root> [--public]');
const arb = path.join(source, 'lib/l10n');
const consent = fs.readFileSync(path.join(source, 'lib/services/terms_consent_service.dart'), 'utf8');
const sha256 = text => crypto.createHash('sha256').update(text, 'utf8').digest('hex');
const root = path.resolve(__dirname, '..');
const normalize = text => text.replace(/\r\n/gu, '\n');
const publicOrigin = 'https://taipopo.app';

async function main() {
  assert.deepEqual(Object.keys(copy.locales), Object.keys(historicalCopy));
  const current = /static const (?:TermsRevision )?current\s*=\s*TermsRevision\(([\s\S]*?)\);/u.exec(consent)?.[1];
  assert.ok(current, 'Current terms configuration');
  for (const value of [
    `version: '${copy.termsVersion}'`, `requiredAcceptanceVersion: '${copy.termsVersion}'`,
    `effectiveDate: '${copy.termsEffectiveDate}'`, `privacyNoticeVersion: '${copy.privacyNoticeVersion}'`, 'isFinalized: true',
  ]) assert.ok(current.split('\n').some(line => line.trim() === `${value},`), value);

  for (const [locale, policy] of Object.entries(copy.locales)) {
    const app = JSON.parse(fs.readFileSync(path.join(arb, `app_${locale}.arb`), 'utf8'));
    const ltr = value => locale === 'ar' ? `\u2066${value}\u2069` : value;
    assert.equal(app.termsOfUseBody, policy.termsBody, `${locale}: approved Play 24 terms body`);
    assert.equal(app.termsConsentVersion.replace('{version}', copy.termsVersion), policy.versionLine, locale);
    assert.equal(app.termsConsentEffectiveDate.replace('{effectiveDate}', copy.termsEffectiveDate), policy.effectiveDateLine, locale);
    const metadata = `${app.termsConsentVersion.replace('{version}', ltr(copy.termsVersion))}\n${app.termsConsentEffectiveDate.replace('{effectiveDate}', ltr(copy.termsEffectiveDate))}`;
    assert.equal(sha256(app.termsOfUseBody.replace('{documentMetadata}', `\n${metadata}`)), policy.termsSha256, `${locale}: approved terms fingerprint`);
    assert.equal(app.privacyPolicyEffectiveDate, copy.privacyEffectiveDate, locale);
    assert.equal(app.privacyPolicyNoticeVersion, copy.privacyNoticeVersion, locale);
    const privacy = `${app.privacyPolicyBody.replace('{effectiveDate}', copy.privacyEffectiveDate)}\n\n${app.privacyPolicyAdditionalNotice}\n\n${app.privacyPolicyProcessingNotice}`;
    assert.equal(sha256(privacy), policy.privacySha256, `${locale}: approved privacy fingerprint`);
    assert.equal(app.dataDeleteGuideBody, historicalCopy[locale].deletion.body, locale);
    assert.equal(app.dataDeletePrivacyNotice, historicalCopy[locale].deletion.notice, locale);
  }

  const differences = [];
  for (const { locale, prefix } of routes) {
    for (const [name, render] of Object.entries({ terms: renderPlay24Terms, privacy: renderPlay24Privacy, deletion: renderPlay24Deletion })) {
      const route = `${prefix}${name}/`;
      const file = `${route}index.html`;
      let actual;
      if (publicOnly) {
        const url = `${publicOrigin}/${route}`;
        const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
        assert.equal(response.status, 200, url);
        assert.equal(response.url, url);
        actual = await response.text();
      } else {
        actual = fs.readFileSync(path.join(root, file), 'utf8');
      }
      const expected = render(publishedPage(file), locale);
      if (normalize(actual) !== expected) differences.push(`/${route}`);
    }
  }
  console.log('PASS: all 16 Play 24 terms and privacy fingerprints match the approved app documents.');
  if (differences.length) {
    console.error(`FAIL: ${differences.length} ${publicOnly ? 'public' : 'draft'} Play 24 legal routes differ: ${differences.join(', ')}`);
    process.exitCode = 1;
  } else {
    console.log(`PASS: 17 terms, 17 privacy and 17 deletion routes match the Play 24 ${publicOnly ? 'public' : 'draft'} requirements.`);
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
