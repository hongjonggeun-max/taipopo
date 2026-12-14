// Export in-app policy text; preserve separately reviewed website release notes.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const arbDir = path.resolve(
  process.argv[2] || path.join(root, '../workshield/lib/l10n'),
);
const termsVersion = process.argv[3];
const documentsOnly = process.argv.includes('--documents-only');
const effectiveDateOption = process.argv.find(arg => arg.startsWith('--terms-effective-date='));
const termsEffectiveDate = effectiveDateOption?.slice('--terms-effective-date='.length) ?? null;
if (!termsVersion || !/^[-a-z0-9]+$/u.test(termsVersion)) {
  throw new Error('Provide the approved terms version after the ARB directory.');
}
if (termsEffectiveDate !== null &&
    (!/^\d{4}-\d{2}-\d{2}$/u.test(termsEffectiveDate) ||
     new Date(`${termsEffectiveDate}T00:00:00Z`).toJSON()?.slice(0, 10) !== termsEffectiveDate)) {
  throw new Error('The Terms effective date must be a valid ISO calendar date.');
}
const codes = [
  'ar',
  'de',
  'en',
  'es',
  'fr',
  'hi',
  'id',
  'it',
  'ja',
  'ko',
  'pt',
  'ru',
  'th',
  'tr',
  'vi',
  'zh',
];
const policies = {};
const existingPolicies = require('./privacy-content.json');
const disclosures = require('./website-disclosures.json');
const zipBackupVersion = disclosures.zipBackupVersion;
const recordNotices = require('./record-tool-notices.json');

for (const code of codes) {
  const source = JSON.parse(
    fs.readFileSync(path.join(arbDir, `app_${code}.arb`), 'utf8'),
  );
  const body = source.privacyPolicyBody;
  const effectiveDate = source.privacyPolicyEffectiveDate;
  const revisionDate = body?.split('\n').slice(0, 8).join('\n').match(/\d{4}-\d{2}-\d{2}/u)?.[0];
  const revisionLine = body?.split('\n').find(line => line.includes(revisionDate));
  const controller = code === 'ko' ? '홍종근' : 'Jonggeun Hong';
  const placeholders = body?.match(/\{effectiveDate\}/g) ?? [];
  if (
    typeof body !== 'string' ||
    effectiveDate !== '2026-08-23' ||
    placeholders.length !== 1 ||
    !revisionDate ||
    !/^\d{4}-\d{2}-\d{2}$/u.test(source.privacyPolicyNoticeVersion) ||
    !source.privacyPolicyProcessingNotice?.includes('taipopo-site-theme') ||
    !source.termsOfUseBody?.includes('{documentMetadata}') ||
    !source.termsConsentVersion?.includes('{version}') ||
    !source.termsConsentEffectiveDate?.includes('{effectiveDate}') ||
    !source.privacyPolicyAdditionalNotice?.trim() ||
    !body.includes(controller) ||
    !body.includes('30') ||
    !body.includes('Firebase Crashlytics') ||
    !body.includes('taipopo.app@gmail.com')
  ) {
    throw new Error(`Incomplete privacy policy fields: ${code}`);
  }
  policies[code] = {
    locale: code,
    effectiveDate,
    revisionDate,
    body,
    noticeVersion: source.privacyPolicyNoticeVersion,
    processingNotice: source.privacyPolicyProcessingNotice,
    additionalNotice: source.privacyPolicyAdditionalNotice,
    zipBackup: {
      version: zipBackupVersion,
      heading: source.dataManagement,
      device: source.backupFileSaveSubtitle,
      share: source.backupFileShareSubtitle,
      restore: source.externalBackupRestoreActionSubtitle,
      privacy: source.backupZipPrivacy,
      restoreBehavior: source.backupMergeNotice,
    },
    deletion: {
      body: source.dataDeleteGuideBody,
      effectiveDate: source.policyEffectiveDate,
      notice: source.dataDeletePrivacyNotice,
      revisionLine: existingPolicies[code].deletion.revisionLine ??
        existingPolicies[code].body.split('\n').find(line => line.includes(existingPolicies[code].revisionDate)) ?? revisionLine,
      noticeVersion: existingPolicies[code].deletion.noticeVersion ?? existingPolicies[code].noticeVersion,
    },
    terms: {
      title: source.termsOfUse,
      body: source.termsOfUseBody,
      version: termsVersion,
      versionLine: source.termsConsentVersion.replace('{version}', termsVersion),
      effectiveDate: termsEffectiveDate,
      effectiveDateLine: source.termsConsentEffectiveDate.replace('{effectiveDate}', termsEffectiveDate ?? source.policyEffectiveDate),
    },
    supportNoticeVersion: existingPolicies[code].supportNoticeVersion ?? existingPolicies[code].noticeVersion,
  };
  if (Object.values(policies[code].zipBackup).some((value) => !value?.trim())) {
    throw new Error(`Incomplete ZIP backup guidance: ${code}`);
  }
  const [heading, ads, purchases, localStorage, risk] =
    source.privacyPolicyAdditionalNotice.split('\n\n');
  const websiteSales = existingPolicies[code].websiteNotice.paragraphs.at(-3);
  const paragraphs = [ads, purchases, websiteSales, localStorage, risk];
  if (!heading?.trim() || paragraphs.some((value) => !value?.trim())) {
    throw new Error(`Incomplete website notice: ${code}`);
  }
  policies[code].websiteNotice = { heading, paragraphs };
  if (documentsOnly) continue;
  disclosures.locales[code].localConfig = ads;
  for (const key of ['backupSharingNotice', 'backupMergeNotice', 'legacyDriveBackupNotice', 'backupGpsAddressNotice', 'recordProtectionNotice', 'manualAddressLookupChoice', 'manualPurposeWorkplaceGpsAddress']) {
    if (!source[key]?.trim()) throw new Error(`Missing current app copy: ${code}/${key}`);
  }
  // Public guidance uses the same localized semantics as the reviewed app.
  // Preserve dates and historical build-17 documents independently.
  disclosures.locales[code].backupSharing = source.backupSharingNotice;
  disclosures.locales[code].legacyDriveBackup = source.legacyDriveBackupNotice;
  disclosures.locales[code].gpsChoice = source.manualAddressLookupChoice;
  disclosures.locales[code].gpsCache = [source.backupGpsAddressNotice, source.manualPurposeWorkplaceGpsAddress].join('\n\n');
  const references = new Map([
    [source.backupMergeNotice, 'versionedRestore'],
    [source.backupSharingNotice, 'backupSharing'],
  ]);
  const recordParagraphs = source.recordProtectionNotice.split('\n\n');
  for (const [text, reference] of references) {
    if (recordParagraphs.filter(paragraph => paragraph === text).length !== 1) {
      throw new Error(`Expected one record notice paragraph for ${code}/${reference}`);
    }
  }
  recordNotices[code].paragraphs = recordParagraphs.map(paragraph =>
    references.has(paragraph) ? { source: references.get(paragraph) } : paragraph);
}

fs.writeFileSync(
  path.join(__dirname, 'privacy-content.json'),
  `${JSON.stringify(policies, null, 2)}\n`,
);
if (!documentsOnly) {
  disclosures.zipBackupVersion = zipBackupVersion;
  fs.writeFileSync(path.join(__dirname, 'website-disclosures.json'), `${JSON.stringify(disclosures, null, 2)}\n`);
  fs.writeFileSync(path.join(__dirname, 'record-tool-notices.json'), `${JSON.stringify(recordNotices, null, 2)}\n`);
}
console.log(`Exported ${codes.length} localized privacy policies.`);
