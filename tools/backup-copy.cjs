const { locales } = require('./website-disclosures.json');
const webCopy = require('./web-copy.json');

function restoreParagraphs(code, zip) {
  const version = 'TAIPOPO ' + zip.version;
  const versionLabel = code === 'ar' ? '\u2066' + version + '\u2069' : version;
  return [
    locales[code].restoreConfirmationPlay18 + ' ' + webCopy[code].restore18,
    versionLabel + ' · ' + zip.restoreBehavior,
  ];
}

function backupParagraphs(code, zip) {
  const { backupSharing, legacyDriveBackup } = locales[code];
  return [backupSharing, ...restoreParagraphs(code, zip), legacyDriveBackup];
}

module.exports = { restoreParagraphs, backupParagraphs };
