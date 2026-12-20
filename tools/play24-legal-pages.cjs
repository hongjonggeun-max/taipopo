const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const copy = require('./play24-legal-copy.json');
const noticeCopy = require('./play24-notice-copy.json');
const oldCopy = require('./play23-copy.json');
const deletionCopy = require('./deletion-web-copy.json');
const archivedDisclosures = require('./website-disclosures.json');
const { escapeHtml, renderInline } = require('./privacy-page.cjs');

const root = path.resolve(__dirname, '..');
const routes = Object.keys(copy.locales).map(locale => ({ locale, prefix: `${locale}/` }));
routes.push({ locale: 'ko', prefix: '' });

function publishedPage(route) {
  return execFileSync('git', ['show', `${copy.publishedBaseline}:${route}`], { cwd: root, encoding: 'utf8' });
}

function replaceOnce(html, pattern, replacement, locale) {
  if ([...html.matchAll(pattern)].length !== 1) throw new Error(`Expected one ${pattern} in ${locale}`);
  return html.replace(pattern, replacement);
}

function renderPlay24Terms(html, locale) {
  const approved = copy.locales[locale];
  const [title, ...lines] = approved.termsBody.replace('{documentMetadata}', '').split('\n');
  const version = escapeHtml(copy.termsVersion);
  const date = escapeHtml(copy.termsEffectiveDate);
  const isolate = text => `<bdi dir="ltr" style="white-space:nowrap">${text}</bdi>`;
  let clauses = '<section class="glass" data-terms-body="v1">';
  let clauseNo = 0;
  for (const line of lines.filter(Boolean)) {
    const heading = /^(\d+)\. /u.exec(line);
    if (heading) {
      if (Number(heading[1]) !== ++clauseNo) throw new Error(`Unexpected terms clause: ${locale}`);
      clauses += `</section><section class="glass" data-terms-body="v1"><h2>${escapeHtml(line)}</h2>`;
    } else {
      if (line.startsWith('• ')) throw new Error(`Review list rendering: ${locale}`);
      clauses += `<p>${renderInline(line)}</p>`;
    }
  }
  if (!title || clauseNo !== 11) throw new Error(`Incomplete approved terms: ${locale}`);
  clauses += '</section>';

  return replaceOnce(html,
    /(<div class="policy-content">)(<section class="glass policy-build-access"[^>]*><h2[^>]*>[^<]+<\/h2><p>[^<]+<\/p>)<p>[^<]+<\/p>(<p><a class="button"[^>]*>[^<]+<\/a><\/p><\/section>)<section class="glass policy-summary" data-review-version="2026-12-08"><p>[^<]+<\/p>([\s\S]*?)<\/section>[\s\S]*?(<\/div>)/gu,
    (_, start, archive, link, legacyNote, end) => `${start}${archive}${link}` +
      `<section class="glass policy-summary" data-terms-version="${version}" data-terms-effective-date="${date}">` +
      `<p>${escapeHtml(approved.versionLine).replace(version, isolate(version))}</p>` +
      `<p>${escapeHtml(approved.effectiveDateLine).replace(date, isolate(date))}</p>` +
      `<p>${escapeHtml(approved.termsScope)}</p>` +
      `<p data-crashlytics-disabled="22 23 24">${escapeHtml(noticeCopy[locale].diagnosticsDisabled)}</p>` +
      `${legacyNote}</section>${clauses}${end}`,
    locale);
}

function renderPlay24Privacy(html, locale) {
  const approved = copy.locales[locale];
  html = replaceOnce(html,
    /(<section class="glass policy-summary" data-notice-version="2026-12-11"><p>[^<]+<\/p><p>[^<]*?)2026-12-15(<\/p>)/gu,
    (_, label, end) => `${label}${copy.privacyRevisionDate}${end}`, locale);
  html = replaceOnce(html,
    /(<section class="glass" data-app-build=")22 23("><h2><bdi>TAIPOPO 1\.0\.0 \()[^<]+(\)<\/bdi><\/h2><p>[^<]+<\/p>)<p>([^<]+)<\/p>/gu,
    (_, start, heading, age, diagnostics) => {
      if (diagnostics !== escapeHtml(oldCopy[locale].diagnostics)) throw new Error(`Play 23 diagnostic text changed: ${locale}`);
      return `${start}22 23 24${heading}${escapeHtml(approved.builds)}${age}` +
        `<p>${renderInline(deletionCopy.locales[locale].diagnosticVersions)}</p>`;
    }, locale);
  html = replaceOnce(html, /(<p data-play23="gps">)([^<]+)(<\/p>)/gu, (_, start, gps, end) => {
    if (gps !== escapeHtml(oldCopy[locale].cameraGps)) throw new Error(`Play 23 GPS text changed: ${locale}`);
    return `${start}${escapeHtml(approved.cameraGps)}${end}`;
  }, locale);
  const notice = noticeCopy[locale];
  html = replaceOnce(html, /(<h2>6\. [^<]+<\/h2>)<p>[^<]+<\/p>/gu, (_, heading) =>
    `${heading}<p data-crashlytics-disabled="22 23 24">${escapeHtml(notice.diagnosticsDisabled)} ${escapeHtml(notice.diagnosticsConsent)}</p>` +
    `<h3 data-legacy-crashlytics>${escapeHtml(notice.legacyDiagnostics)}</h3>`, locale);
  html = replaceOnce(html,
    /(<section class="glass" data-web-review=")(2026-12-08)"><h2>[^<]+<\/h2>/gu,
    (_, start, date) => `${start}${date}"><h2 data-legacy-release>${escapeHtml(notice.legacyRelease)} · ${date}</h2>`, locale);
  html = replaceOnce(html,
    /(<h2>7\. [^<]+<\/h2><p>[^<]+<\/p><p>[^<]+<\/p>)(<\/section>)/gu,
    (_, start, end) => `${start}<p data-mlkit-queue>${escapeHtml(notice.queueStatus)}</p>${end}`, locale);

  const legacyQr = archivedDisclosures.locales[locale].qrCandidate;
  const paragraphs = [...new Intl.Segmenter(locale, { granularity: 'sentence' }).segment(legacyQr)];
  // Thai separates these sentences with spaces. Keep the two original disclosures.
  const lastSentence = locale === 'th' ? 'ข้อมูลการวินิจฉัยที่เหลืออาจถูกส่งแยกต่างหาก' : paragraphs[2]?.segment;
  if ((locale !== 'th' && paragraphs.length !== 3) || !lastSentence || !legacyQr.endsWith(lastSentence)) {
    throw new Error(`Unexpected historical QR notice: ${locale}`);
  }
  const legacyQrParagraph = `<p>${renderInline(legacyQr)}</p>`;
  if (!html.includes(legacyQrParagraph) || html.indexOf(legacyQrParagraph) !== html.lastIndexOf(legacyQrParagraph)) {
    throw new Error(`Missing unique historical QR notice: ${locale}`);
  }
  const retainedLegacyQr = legacyQr.slice(0, -lastSentence.length).trimEnd();
  return html.replace(legacyQrParagraph, () =>
    `<p data-mlkit-legacy-qr>${renderInline(retainedLegacyQr)}</p>` +
    `<p data-mlkit-legacy-note>${escapeHtml(notice.queueStatus)}</p>`);
}

if (require.main === module) {
  const documents = routes.flatMap(({ locale, prefix }) =>
    Object.entries({ terms: renderPlay24Terms, privacy: renderPlay24Privacy }).map(([name, render]) => {
      const route = `${prefix}${name}/index.html`;
      return [route, render(publishedPage(route), locale)];
    }));
  for (const [route, html] of documents) fs.writeFileSync(path.join(root, route), html);
  console.log(`Generated ${documents.length} Play 24 legal pages.`);
}

module.exports = { routes, publishedPage, renderPlay24Terms, renderPlay24Privacy };
