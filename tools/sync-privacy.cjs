// Export in-app policy text; preserve separately reviewed website release notes.
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const arbDir = path.resolve(
  process.argv[2] || path.join(root, '../workshield/lib/l10n'),
);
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
const webCopy = require('./web-copy.json');
const zipBackupVersion = disclosures.zipBackupVersion;
const recordNotices = require('./record-tool-notices.json');
const oldKoreanRecord = [...recordNotices.ko.paragraphs];
const oldKoreanBackup = disclosures.locales.ko.currentBackup;

for (const code of codes) {
  const source = JSON.parse(
    fs.readFileSync(path.join(arbDir, `app_${code}.arb`), 'utf8'),
  );
  const body = source.privacyPolicyBody;
  const effectiveDate = source.privacyPolicyEffectiveDate;
  const revisionDate = body?.split('\n').slice(0, 8).join('\n').match(/\d{4}-\d{2}-\d{2}/u)?.[0];
  const controller = code === 'ko' ? '홍종근' : 'Jonggeun Hong';
  const placeholders = body?.match(/\{effectiveDate\}/g) ?? [];
  if (
    typeof body !== 'string' ||
    effectiveDate !== '2026-08-23' ||
    placeholders.length !== 1 ||
    !revisionDate ||
    !/^\d{4}-\d{2}-\d{2}$/u.test(source.privacyPolicyNoticeVersion) ||
    !source.privacyPolicyProcessingNotice?.includes('taipopo-site-theme') ||
    !source.termsOfUseReviewNotice?.trim() ||
    !body.includes(controller) ||
    !body.includes('30') ||
    !body.includes(source.backupZipPrivacy) ||
    !body.includes('Firebase Crashlytics') ||
    !body.includes('taipopo.app@gmail.com')
  ) {
    throw new Error(`Incomplete privacy policy fields: ${code}`);
  }
  const play18Confirmation = disclosures.locales[code].restoreConfirmationPlay18;
  if (!play18Confirmation?.trim() || !source.backupMergeNotice?.trim()) {
    throw new Error('Missing restore version guidance: ' + code);
  }
  const appVersion = 'TAIPOPO ' + zipBackupVersion;
  const currentVersion = code === 'ar' ? '\u2066' + appVersion + '\u2069' : appVersion;
  const versionedRestore = play18Confirmation + ' ' + webCopy[code].restore18 + '\n\n' + currentVersion + ' · ' + source.backupMergeNotice;
  policies[code] = {
    locale: code,
    effectiveDate,
    revisionDate,
    body,
    noticeVersion: source.privacyPolicyNoticeVersion,
    processingNotice: source.privacyPolicyProcessingNotice,
    zipBackup: {
      version: zipBackupVersion,
      heading: source.dataManagement,
      device: source.backupFileSaveSubtitle,
      share: source.backupFileShareSubtitle,
      restore: source.externalBackupRestoreActionSubtitle,
      privacy: source.backupZipPrivacy,
      restoreBehavior: source.backupMergeNotice,
      versionedRestore,
    },
    deletion: {
      body: source.dataDeleteGuideBody,
      effectiveDate: source.policyEffectiveDate,
      notice: source.dataDeletePrivacyNotice,
    },
    terms: {
      title: source.termsOfUse,
      body: source.termsOfUseBody,
      effectiveDate: source.policyEffectiveDate,
      reviewNotice: source.termsOfUseReviewNotice,
    },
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
  disclosures.locales[code].localConfig = ads;
  for (const key of ['backupSharingNotice', 'backupMergeNotice', 'backupGpsAddressNotice', 'recordProtectionNotice', 'manualAddressLookupChoice', 'manualPurposeWorkplaceGpsAddress']) {
    if (!source[key]?.trim()) throw new Error(`Missing current app copy: ${code}/${key}`);
  }
  // Public guidance uses the same localized semantics as the reviewed app.
  // Preserve dates and historical build-17 documents independently.
  disclosures.locales[code].currentBackup = [source.backupSharingNotice, versionedRestore, source.legacyDriveBackupNotice].join('\n\n');
  disclosures.locales[code].gpsChoice = source.manualAddressLookupChoice;
  disclosures.locales[code].gpsCache = [source.backupGpsAddressNotice, source.manualPurposeWorkplaceGpsAddress].join('\n\n');
  recordNotices[code].paragraphs = source.recordProtectionNotice.split('\n\n').map(
    (paragraph) => paragraph === source.backupMergeNotice ? versionedRestore : paragraph,
  );
}

fs.writeFileSync(
  path.join(__dirname, 'privacy-content.json'),
  `${JSON.stringify(policies, null, 2)}\n`,
);
disclosures.zipBackupVersion = zipBackupVersion;
fs.writeFileSync(path.join(__dirname, 'website-disclosures.json'), `${JSON.stringify(disclosures, null, 2)}\n`);
fs.writeFileSync(path.join(__dirname, 'record-tool-notices.json'), `${JSON.stringify(recordNotices, null, 2)}\n`);
const english = require('./english-text.json');
for (const text of [...oldKoreanRecord, oldKoreanBackup]) delete english[text];
recordNotices.ko.paragraphs.forEach((text, index) => { english[text] = recordNotices.en.paragraphs[index]; });
english[disclosures.locales.ko.currentBackup] = disclosures.locales.en.currentBackup;
fs.writeFileSync(path.join(__dirname, 'english-text.json'), `${JSON.stringify(english, null, 2)}\n`);
console.log(`Exported ${codes.length} localized privacy policies.`);
