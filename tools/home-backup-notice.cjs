'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { locales } = require('./website-disclosures.json');
const { escapeHtml, renderInline } = require('./privacy-page.cjs');
const copy = require('./web-copy.json');
const homeCopy = require('./home-copy.json');
const policies = require('./privacy-content.json');
const notices = require('./record-tool-notices.json');
const { backupParagraphs, restoreParagraphs } = require('./backup-copy.cjs');

function homeBackupNotice(code) {
  const paragraphs = backupParagraphs(code, policies[code].zipBackup).map(renderInline);
  paragraphs.push(escapeHtml(copy[code].splitBackup));
  return `<p data-current-backup="${code}">${paragraphs.join('<br><br>')}</p>`;
}

function recordToolNotice(code) {
  const notice = notices[code];
  const shared = {
    versionedRestore: restoreParagraphs(code, policies[code].zipBackup),
    backupSharing: [locales[code].backupSharing],
  };
  const paragraphs = notice.paragraphs.flatMap((entry, index) => {
    if (typeof entry === 'string') {
      return [index === 2 ? homeCopy[code].financialNotice ?? entry : entry];
    }
    if (!Object.hasOwn(shared, entry.source)) {
      throw Error(`Unknown record notice source: ${code}/${entry.source}`);
    }
    return shared[entry.source];
  });
  return `<section class="glass" id="record-tool-notice"><h2>${escapeHtml(notice.title)}</h2>${paragraphs.map(text => `<p>${escapeHtml(text)}</p>`).join('')}</section>`;
}

function applyHomepageNotices(root = path.resolve(__dirname, '..')) {
  let count = 0;
  for (const code of Object.keys(locales)) {
    const files = [`${code}/index.html`, ...(code === 'ko' ? ['index.html'] : [])];
    for (const name of files) {
      const file = path.join(root, name);
      let html = fs.readFileSync(file, 'utf8');
      const notice = homeBackupNotice(code);
      const marker = /<p data-current-backup="[a-z]+">[\s\S]*?<\/p>/gu;
      const existing = [...html.matchAll(marker)];
      if (existing.length > 1) throw Error(`Duplicate backup notices: ${name}`);
      if (existing.length) {
        html = html.replace(marker, () => notice);
      } else {
        // Preserve the established homepage layouts and replace only the old
        // short KO/EN sentence, or add the same notice to a localized intro.
        const short = /<p>(?:백업 ZIP을 기기에서 만든 뒤 Android 공유창에서 받을 앱을 선택합니다\.|Create a backup ZIP on your device, then choose its receiving app in the Android share sheet\.)<\/p>/gu;
        const matches = [...html.matchAll(short)];
        if (matches.length === 1) html = html.replace(short, () => notice);
        else if (matches.length > 1) throw Error(`Ambiguous homepage backup text: ${name}`);
        else if (html.includes('<div class="workflow-copy">')) {
          html = html.replace(/(<div class="workflow-copy">[\s\S]*?<\/p>)/u, (_, workflow) => workflow + notice);
        } else {
          const intro = /(<section class="page-intro">[\s\S]*?)(<a class="button primary")/u;
          if (!intro.test(html)) throw Error(`Missing homepage intro: ${name}`);
          html = html.replace(intro, (_, before, link) => before + notice + link);
        }
      }
      if (!html.includes(notice)) throw Error(`Backup notice missing: ${name}`);
      const recordMarker = /<section\b[^>]*id="record-tool-notice"[^>]*>[\s\S]*?<\/section>/gu;
      if ([...html.matchAll(recordMarker)].length !== 1) throw Error(`Expected one record notice: ${name}`);
      html = html.replace(recordMarker, () => recordToolNotice(code));
      html = html.replace(/<p data-current-config="[a-z]+">[\s\S]*?<\/p>|<p>TAIPOPO 1\.0\.0\(17\):[^<]*<\/p>|<p>(?:검토 중인 앱 후보는|The app candidate under review)[^<]*<\/p>/gu, '');
      fs.writeFileSync(file, html);
      count++;
    }
  }
  return count;
}

module.exports = { homeBackupNotice, recordToolNotice, applyHomepageNotices };
if (require.main === module) console.log(`Generated both notices on ${applyHomepageNotices()} homepages.`);
