const officialKoreanPolicyUrl =
  'https://taipopo.app/ko/privacy/';
const webDisclosures = require('./website-disclosures.json');
const { backupParagraphs, restoreParagraphs } = require('./backup-copy.cjs');
const firebase = require('./firebase-web-text.json');
const deletionWebCopy = require('./deletion-web-copy.json');
const languageCopy = require('./play24-language-copy.json');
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

function renderInline(value) {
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
  html = html.replace(/https:\/\/[^\s<;·]+/gu, url => links.has(url) ? `<a href="${url}">${links.get(url)}</a>` : url);
  return html;
}

function renderLines(lines) {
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
      html += `<li>${renderInline(line.slice(2))}</li>`;
      continue;
    }
    if (listOpen) {
      html += '</ul>';
      listOpen = false;
    }
    html += `<p>${renderInline(line)}</p>`;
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

function currentDeletionTiming(locale) {
  const previous = firebase[locale];
  const current = languageCopy[locale];
  const inactivityEnd = locale === 'th'
    ? current.fidRetention.indexOf(' เมื่อรหัสถูกลบ')
    : [...new Intl.Segmenter(locale, { granularity: 'sentence' }).segment(current.fidRetention)][1]?.index ?? -1;
  const apiNoteStart = locale === 'th'
    ? previous.fidDeletion.indexOf('การถอนการติดตั้ง TAIPOPO')
    : [...new Intl.Segmenter(locale, { granularity: 'sentence' }).segment(previous.fidDeletion)].at(-2)?.index ?? -1;
  if (inactivityEnd < 1 || apiNoteStart < 1 || !previous.fidDeletion.slice(apiNoteStart).includes('TAIPOPO')) {
    throw new Error(`Unexpected FID deletion wording: ${locale}`);
  }
  return [
    current.crashRetention,
    current.fidRetention.slice(0, inactivityEnd).trimEnd(),
    `${current.fidRetention.slice(inactivityEnd).trimStart()} ${previous.fidDeletion.slice(apiNoteStart)}`,
  ];
}

function localizeCurrentDeletionWording(html, locale) {
  for (const [before, after] of languageCopy[locale].deletionWording ?? []) {
    html = html.replaceAll(escapeHtml(before), () => escapeHtml(after));
  }
  return html;
}

function updateFirebasePolicy(section, locale) {
  const blocks = section.lines.join('\n').trim().split(/\n\n+/u);
  if (blocks.length !== 9 || !blocks[3].includes('Google Asia Pacific Pte. Ltd.') ||
      !blocks[5].includes('90') || !blocks[6].includes('https://firebase.google.com/support/privacy')) {
    throw Error(`Review the upstream Crashlytics policy structure: ${locale}`);
  }
  const [collection, , localData, contracts, transfer, , , consent] = blocks;
  const notice = firebase[locale];
  section.lines = [
    collection, ...firebaseTiming(locale), localData, contracts.split('\n')[0],
    notice.contracts, transfer, notice.regions, consent,
    'https://firebase.google.com/support/privacy/dpo · https://developers.google.com/terms · https://firebase.google.com/terms/crashlytics · https://firebase.google.com/terms/data-processing-terms',
    'https://firebase.google.com/support/privacy · https://firebase.google.com/docs/projects/manage-installations · https://firebase.google.com/terms/subprocessors · https://cloud.google.com/terms/subprocessors',
  ].flatMap(block => block.split('\n'));
}

function currentAddressPermissionNotice(block, locale) {
  if (!block.startsWith('16. ')) return block;
  const sections = block.trim().split(/\n\n+/u);
  if (sections.length !== 3) throw Error(`Review the upstream permissions notice: ${locale}`);
  const prior = sections[2];
  const first = locale === 'th' ? 'คำชี้แจงนี้ใช้กับเวอร์ชันที่บล็อกการค้นหาที่อยู่อัตโนมัติ ' :
    new Intl.Segmenter(locale, { granularity: 'sentence' }).segment(prior)[Symbol.iterator]().next().value.segment;
  if (!prior.startsWith(first)) throw Error(`Missing address wording: ${locale}`);
  sections[2] = webCopy[locale].address + ' ' + prior.slice(first.length).trimStart();
  return sections.join('\n\n');
}

function renderPolicy(policy) {
  const review = reviewedDisclosure(policy);
  let resolvedBody = policy.body.replaceAll(
    '{effectiveDate}',
    policy.effectiveDate,
  );
  const qrSection = /(\n7\. [^\n]+\n)[\s\S]*?(?=\n\n8\. )/u;
  if (!qrSection.test(resolvedBody)) throw new Error('Missing versioned QR policy section');
  resolvedBody = resolvedBody.replace(qrSection, (_, heading) =>
    `${heading}${review.qrLegacy}\n\n${review.qrCandidate}`);
  const lines = resolvedBody.split('\n');
  const title = lines.shift();
  while (lines[0] === '') lines.shift();

  const metadata = [];
  while (lines.length && !/^\d+\.\s/u.test(lines[0])) {
    metadata.push(lines.shift());
  }

  const sections = [];
  let current = null;
  for (const line of lines) {
    if (/^\d+\.\s/u.test(line)) {
      if (current) sections.push(current);
      current = { heading: line, lines: [] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  if (current) sections.push(current);
  updateFirebasePolicy(sections.find(section => section.heading.startsWith('6. ')), policy.locale);

  const copy = webCopy[policy.locale];
  const location = sections.find(section => section.heading.startsWith('2. '));
  const locationBlocks = location.lines.join('\n').trim().split(/\n\n+/u);
  if (locationBlocks.length !== 6) throw Error(`Review the upstream location policy structure: ${policy.locale}`);
  const [device, gps, , , exif, locationServices] = locationBlocks;
  const serviceLines = locationServices.split('\n');
  const service = serviceLines[0];
  const legacyEnd = policy.locale === 'th' ? ' การค้นหาที่อยู่อัตโนมัติยังคงถูกปิดกั้น' :
    [...new Intl.Segmenter(policy.locale, { granularity: 'sentence' }).segment(service)].at(-1).segment;
  serviceLines[0] = service.slice(0, -legacyEnd.length).trimEnd();
  location.lines = [device, gps, copy.address, copy.cameraAddress, exif, ...serviceLines, copy.location].flatMap(line => line.split('\n'));

  for (const [number, paragraphs] of [[5, backupParagraphs(policy.locale, policy.zipBackup)], [6, [review.crashDeletion]]]) {
    const section = sections.find((entry) => entry.heading.startsWith(`${number}. `));
    if (!section || paragraphs.some(paragraph => !paragraph?.trim())) {
      throw new Error(`Missing reviewed privacy details: ${policy.locale}/${number}`);
    }
    section.lines.push('', ...paragraphs, '');
    if (number === 5) section.lines.push(copy.splitBackup);
  }

  const revisionIndex = metadata.findIndex((line) => line.includes(policy.revisionDate));
  if (!title || metadata.length < 3 || sections.length < 8 || revisionIndex < 0) {
    throw new Error('Privacy policy source is incomplete.');
  }
  metadata[revisionIndex] = metadata[revisionIndex].replace(policy.revisionDate, webDisclosures.privacyRevisionDate);

  const html = [
    renderBuild17Access(policy.locale, copy.privacyStatus),
    `<section class="glass policy-summary">${renderLines([...metadata, zipBackupScope(policy), review.scope])}</section>`,
    ...sections.map(
      (section) =>
        `<section class="glass"><h2>${escapeHtml(section.heading)}</h2>${renderLines(section.lines)}</section>`,
    ),
    ...(policy.websiteNotice
      ? [`<section class="glass"><h2>${escapeHtml(policy.websiteNotice.heading)}</h2>${renderLines([copy.release, ...policy.websiteNotice.paragraphs.slice(2)])}</section>`]
      : []),
    ...(policy.processingNotice
      ? policy.processingNotice.split(/\n\n(?=\d+\. )/u).map((block) => {
          const [heading, ...body] = currentAddressPermissionNotice(block, policy.locale).split('\n');
          return `<section class="glass" data-notice-version="${escapeHtml(policy.noticeVersion)}"><h2>${escapeHtml(heading)}</h2>${renderLines(body)}</section>`;
        })
      : []),
    renderWebDisclosure(policy, ['deletion']),
  ].join('');
  return { title, html };
}

function renderTerms(policy) {
  const terms = policy.terms;
  const copy = webCopy[policy.locale];
  const { quoted, description } = copy.termsAcceptance;
  if (!terms.body.includes(quoted)) throw new Error(`Review the Terms acceptance wording: ${policy.locale}`);
  const lines = terms.body.replace(quoted, description)
    .replace(policy.zipBackup.restoreBehavior, restoreParagraphs(policy.locale, policy.zipBackup).join('\n\n'))
    .replace(reviewedDisclosure(policy).gpsChoice, `${copy.address}\n\n${copy.location}`)
    .replaceAll('{effectiveDate}', terms.effectiveDate).split('\n');
  const title = lines.shift();
  const sections = [];
  let current = { heading: null, lines: [] };
  for (const line of lines) {
    if (/^\d+\. /u.test(line)) {
      sections.push(current);
      current = { heading: line, lines: [] };
    } else current.lines.push(line);
  }
  sections.push(current);
  if (sections.filter((s) => s.heading).length !== 11) {
    throw new Error('Terms source must retain all 11 sections.');
  }
  const status = [copy.termsReview];
  if (copy.play21TermsNotice) status.push(copy.play21TermsNotice);
  const html = renderBuild17Access(policy.locale, copy.termsStatus) + `<section class="glass policy-summary" data-review-version="${webDisclosures.reviewDate}">${renderLines(status)}</section>` +
    sections.map((section) => `<section class="glass">${section.heading ? `<h2>${escapeHtml(section.heading)}</h2>` : ''}${renderLines(section.lines)}</section>`).join('');
  return { title, html };
}

function renderDeletion(policy) {
  const review = reviewedDisclosure(policy);
  const copy = deletionWebCopy.locales[policy.locale];
  if (!copy) throw new Error(`Missing website deletion copy: ${policy.locale}`);
  // Publish the review date without inventing a new legal effective date.
  const body = policy.deletion.body
    .replace(policy.zipBackup.restoreBehavior, restoreParagraphs(policy.locale, policy.zipBackup).join('\n\n')).split('\n')
    .filter((line) => !line.includes('{effectiveDate}')).join('\n');
  const lines = body.split('\n');
  const title = lines.shift();
  const revisionLine = policy.body.split('\n').find((line) => line.includes(policy.revisionDate));
  if (!revisionLine) throw new Error('Missing localized revision date');
  lines.unshift(revisionLine.replace(policy.revisionDate, deletionWebCopy.reviewDate));
  const sections = [];
  let current = { heading: null, lines: [] };
  for (const line of lines) {
    if (/^\d+\. /u.test(line)) {
      sections.push(current);
      current = { heading: line, lines: [] };
    } else current.lines.push(line);
  }
  sections.push(current);
  const localRecords = sections.find(section => section.heading?.startsWith('3. '));
  const externalCopies = sections.find(section => section.heading?.startsWith('6. '));
  const contact = sections.find(section => section.heading?.startsWith('9. '));
  if (!localRecords?.lines.some(Boolean) || !externalCopies?.lines.some(Boolean) ||
      !contact?.lines.some(line => line.includes('taipopo.app@gmail.com'))) {
    throw new Error(`Missing deletion sections: ${policy.locale}`);
  }
  localRecords.lines[localRecords.lines.findIndex(Boolean)] = copy.localRecords;
  externalCopies.lines[externalCopies.lines.findIndex(Boolean)] = copy.externalCopies;
  const [, , retention, request] = receivedEmailLines(policy).filter(Boolean);
  if (!retention || !request?.includes('taipopo.app@gmail.com')) {
    throw new Error(`Missing inquiry retention or deletion request: ${policy.locale}`);
  }
  contact.lines = contact.lines.filter(line => !line.includes('taipopo.app@gmail.com'));
  contact.lines.push(retention, request);
  for (const [number, paragraphs] of [[5, backupParagraphs(policy.locale, policy.zipBackup)], [7, [review.crashDeletion]]]) {
    const section = sections.find((entry) => entry.heading?.startsWith(`${number}. `));
    if (!section || paragraphs.some(paragraph => !paragraph?.trim())) throw new Error(`Missing reviewed deletion details: ${policy.locale}/${number}`);
    section.lines.push('', ...paragraphs);
    if (number === 7) {
      const { withdrawal } = firebase[policy.locale];
      section.lines.unshift(copy.diagnosticVersions);
      section.lines.push(`${copy.legacyWithdrawal} ${withdrawal}`, ...currentDeletionTiming(policy.locale),
        'https://firebase.google.com/support/privacy · https://firebase.google.com/docs/projects/manage-installations');
    }
    if (number === 5) section.lines.push(webCopy[policy.locale].splitBackup);
  }
  if (sections.filter((s) => s.heading).length < 6) throw new Error('Deletion source is incomplete.');
  const [, ...notice] = policy.deletion.notice.split('\n');
  const html = renderBuild17Access(policy.locale) + sections.map((section) => `<section class="glass">${section.heading ? `<h2>${escapeHtml(section.heading)}</h2>` : ''}${renderLines(section.lines)}</section>`).join('') +
    `<section class="glass" data-review-version="${escapeHtml(policy.noticeVersion)}">${renderLines([languageCopy[policy.locale].deletionHeading, copy.legacyWithdrawal, ...notice])}</section>` +
    renderWebDisclosure(policy, ['deletion']);
  return { title, html: localizeCurrentDeletionWording(html, policy.locale) };
}

function receivedEmailLines(policy) {
  const block = policy.processingNotice.split(/\n\n(?=\d+\. )/u).find((part) => part.startsWith('14. '));
  if (!block) throw new Error('Missing received-email notice');
  return block.split('\n');
}

function renderSupportProcessing(policy) {
  const [heading, ...lines] = receivedEmailLines(policy);
  return `<section class="glass" data-support-processing="${escapeHtml(policy.noticeVersion)}"><h2>${escapeHtml(heading)}</h2>${renderLines(lines)}</section>` +
    renderWebDisclosure(policy, ['deletion']);
}

module.exports = { escapeHtml, renderInline, officialKoreanPolicyUrl, renderPolicy, renderTerms, renderDeletion, renderSupportProcessing, currentDeletionTiming, localizeCurrentDeletionWording };
