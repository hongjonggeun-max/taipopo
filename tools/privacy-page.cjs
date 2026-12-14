const officialKoreanPolicyUrl =
  'https://taipopo.app/ko/privacy/';
const webDisclosures = require('./website-disclosures.json');
const { backupParagraphs, restoreParagraphs } = require('./backup-copy.cjs');
const firebase = require('./firebase-web-text.json');
const webCopy = require('./web-copy.json');
const { renderBuild17Access } = require('./build17-access.cjs');

function reviewedDisclosure(policy) {
  const review = webDisclosures.locales[policy.locale];
  if (!review) throw new Error(`Missing reviewed website disclosure: ${policy.locale}`);
  return review;
}

function renderWebDisclosure(policy, fields) {
  const review = reviewedDisclosure(policy);
  return `<section class="glass" data-web-review="${webDisclosures.reviewDate}"><h2>${escapeHtml(review.heading)} · ${webDisclosures.reviewDate}</h2>${renderLines(fields.map((field) => review[field]))}</section>`;
}

function escapeHtml(value) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function renderInline(value, preserveLinkText = false) {
  let html = escapeHtml(value);
  html = html.replaceAll('taipopo.app@gmail.com',
    '<a href="mailto:taipopo.app@gmail.com">taipopo.app@gmail.com</a>');
  const links = new Map([
    ['https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement', 'GitHub'],
    ['https://policies.google.com/privacy', 'Google'],
    ['https://www.edpb.europa.eu/about-edpb/our-members_en', 'EDPB'],
    ['https://support.google.com/drive/answer/6374270', 'Google Drive'],
    ['https://developers.google.com/terms', 'Google APIs'],
    ['https://firebase.google.com/support/privacy/dpo', 'Firebase Data Privacy Inquiries'],
    ['https://firebase.google.com/support/privacy', 'Firebase Privacy'],
    ['https://firebase.google.com/docs/projects/manage-installations', 'Firebase Installations'],
    ['https://firebase.google.com/terms/crashlytics', 'Crashlytics'],
    ['https://firebase.google.com/terms/data-processing-terms', 'Firebase Data Processing and Security Terms'],
    ['https://firebase.google.com/terms/subprocessors', 'Firebase Subprocessors'],
    ['https://cloud.google.com/terms/subprocessors', 'Google Cloud Subprocessors'],
  ]);
  html = html.replace(/https:\/\/[^\s<;·]+/gu,
    url => links.has(url) ? `<a href="${url}">${preserveLinkText === true ? url : links.get(url)}</a>` : url);
  return html;
}

function renderLines(lines, preserveLinkText = false) {
  let html = '';
  let listOpen = false;
  for (const line of lines) {
    if (!line) {
      if (listOpen) {
        html += '</ul>';
        listOpen = false;
      }
      continue;
    }
    if (line.startsWith('• ')) {
      if (!listOpen) {
        html += '<ul>';
        listOpen = true;
      }
      html += `<li>${renderInline(line.slice(2), preserveLinkText)}</li>`;
      continue;
    }
    if (listOpen) {
      html += '</ul>';
      listOpen = false;
    }
    html += `<p>${renderInline(line, preserveLinkText)}</p>`;
  }
  if (listOpen) html += '</ul>';
  return html;
}

function zipBackupScope(policy) {
  const version = 'TAIPOPO ' + policy.zipBackup.version;
  return policy.zipBackup.heading + ' · ' +
    (policy.locale === 'ar' ? '\u2066' + version + '\u2069' : version);
}

function firebaseTiming(locale) {
  const notice = firebase[locale];
  return [notice.withdrawal, notice.retention, notice.inactivity, notice.fidDeletion];
}

function documentSections(lines) {
  const sections = [{ heading: null, lines: [] }];
  for (const line of lines) {
    if (/^\d+\.\s/u.test(line)) {
      sections.push({ heading: line, lines: [] });
    } else {
      sections.at(-1).lines.push(line);
    }
  }
  return sections;
}

function renderApprovedSections(sections) {
  return sections.map(({ heading, lines }) =>
    '<section class="glass">' + (heading ? `<h2>${escapeHtml(heading)}</h2>` : '') +
    renderLines(lines, true) + '</section>').join('');
}

function renderPolicy(policy) {
  const review = reviewedDisclosure(policy);
  const copy = webCopy[policy.locale];
  const [title, ...lines] = policy.body.replace('{effectiveDate}', policy.effectiveDate).split('\n');
  const [metadata, ...sections] = documentSections(lines);
  const [additionalHeading, ...additionalLines] = policy.additionalNotice.split('\n');
  const [, ...processing] = documentSections(policy.processingNotice.split('\n'));
  if (!title || sections.length !== 12 || processing.length !== 5 || !additionalHeading) {
    throw new Error(`Incomplete approved privacy policy: ${policy.locale}`);
  }
  const html = [
    renderBuild17Access(policy.locale),
    `<section class="glass policy-summary" data-notice-version="${escapeHtml(policy.noticeVersion)}">${renderLines(metadata.lines, true)}</section>`,
    renderApprovedSections(sections),
    renderApprovedSections([{ heading: additionalHeading, lines: additionalLines }, ...processing]),
    `<section class="glass" data-web-review="${webDisclosures.reviewDate}"><h2>${escapeHtml(review.heading)} · ${webDisclosures.reviewDate}</h2>${renderLines([
      copy.release, zipBackupScope(policy), review.legacyDriveBackup, review.scope, review.qrLegacy, review.qrCandidate,
      review.crashDeletion, review.deletion,
    ].flatMap(text => text.split('\n')))}</section>`,
  ].join('');
  return { title, html };
}

function renderTerms(policy) {
  const terms = policy.terms;
  const copy = webCopy[policy.locale];
  const [title, ...lines] = terms.body.replace('{documentMetadata}', '').split('\n');
  const sections = documentSections(lines);
  if (sections.length !== 12) {
    throw new Error(`Expected all 11 clauses: ${policy.locale}`);
  }
  const version = escapeHtml(terms.version);
  const versionLine = renderInline(terms.versionLine).replace(version, `<bdi dir="ltr" style="white-space:nowrap">${version}</bdi>`);
  const date = terms.effectiveDate && escapeHtml(terms.effectiveDate);
  const dateLine = renderInline(terms.effectiveDateLine);
  const visibleDate = date ? dateLine.replace(date, `<bdi dir="ltr" style="white-space:nowrap">${date}</bdi>`) : dateLine;
  const status = renderLines([date ? null : copy.termsStatus]) +
    `<p>${versionLine}</p><p>${visibleDate}</p>` + renderLines([copy.play21TermsNotice]);
  const dateAttribute = date ? ` data-terms-effective-date="${date}"` : '';
  const html = renderBuild17Access(policy.locale) +
    `<section class="glass policy-summary" data-terms-version="${version}"${dateAttribute}>${status}</section>` +
    renderApprovedSections(sections);
  return { title, html };
}

function renderDeletion(policy) {
  const review = reviewedDisclosure(policy);
  // Publish the review date without inventing a new legal effective date.
  const body = policy.deletion.body
    .replace(policy.zipBackup.restoreBehavior, restoreParagraphs(policy.locale, policy.zipBackup).join('\n\n')).split('\n')
    .filter((line) => !line.includes('{effectiveDate}')).join('\n');
  const lines = body.split('\n');
  const title = lines.shift();
  const revisionLine = policy.deletion.revisionLine;
  if (!revisionLine) throw new Error('Missing localized revision date');
  lines.unshift(zipBackupScope(policy), revisionLine);
  const sections = [];
  let current = { heading: null, lines: [] };
  for (const line of lines) {
    if (/^\d+\. /u.test(line)) {
      sections.push(current);
      current = { heading: line, lines: [] };
    } else current.lines.push(line);
  }
  sections.push(current);
  for (const [number, paragraphs] of [[5, backupParagraphs(policy.locale, policy.zipBackup)], [7, [review.crashDeletion]]]) {
    const section = sections.find((entry) => entry.heading?.startsWith(`${number}. `));
    if (!section || paragraphs.some(paragraph => !paragraph?.trim())) throw new Error(`Missing reviewed deletion details: ${policy.locale}/${number}`);
    section.lines.push('', ...paragraphs);
    if (number === 7) {
      section.lines.push(...firebaseTiming(policy.locale),
        'https://firebase.google.com/support/privacy · https://firebase.google.com/docs/projects/manage-installations');
    }
    if (number === 5) section.lines.push(webCopy[policy.locale].splitBackup);
  }
  if (sections.filter((s) => s.heading).length < 6) throw new Error('Deletion source is incomplete.');
  const html = renderBuild17Access(policy.locale) + sections.map((section) => `<section class="glass">${section.heading ? `<h2>${escapeHtml(section.heading)}</h2>` : ''}${renderLines(section.lines)}</section>`).join('') +
    `<section class="glass" data-review-version="${escapeHtml(policy.deletion.noticeVersion)}">${renderLines(policy.deletion.notice.split('\n'))}</section>` +
    renderWebDisclosure(policy, ['deletion']);
  return { title, html };
}

function renderSupportProcessing(policy) {
  const block = policy.processingNotice.split(/\n\n(?=\d+\. )/u).find((part) => part.startsWith('14. '));
  if (!block) throw new Error('Missing received-email notice');
  const [heading, ...lines] = block.split('\n');
  return `<section class="glass" data-support-processing="${escapeHtml(policy.supportNoticeVersion)}"><h2>${escapeHtml(heading)}</h2>${renderLines(lines)}</section>` +
    renderWebDisclosure(policy, ['deletion']);
}

module.exports = { escapeHtml, renderInline, officialKoreanPolicyUrl, renderPolicy, renderTerms, renderDeletion, renderSupportProcessing };
