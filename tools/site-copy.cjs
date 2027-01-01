const copy = require('./web-copy.json');
const home = require('./home-copy.json');
const { escapeHtml } = require('./privacy-page.cjs');
const { renderTestAccess } = require('./test-access.cjs');

function localizeShell(html, code, route) {
  const reviewed = home[code];
  if (code === 'th') html = html.replace(/ติดต่อช่วยเหลือ|ฝ่ายช่วยเหลือ/gu, reviewed.support);
  if (route === 'support/index.html') {
    html = html.replace(/<details class="language-picker">[\s\S]*?<\/details>/u, picker =>
      picker.replace(/(href="(?:\.\.\/)+[a-z]+\/)(?:support\/)?(" lang=)/gu, '$1support/$2'));
  }
  html = html.replace(/(<small>(?:© <span data-year>\d+<\/span> )?TAIPOPO · )[^<]+(<\/small>)/u,
    (_, label, close) => label + escapeHtml(reviewed.release) + close);
  if (route !== 'index.html') return html;

  const summary = escapeHtml(reviewed.summary);
  html = html.replace(/(<meta name="description" content=")[^"]*(")/u, `$1${summary}$2`)
    .replace(/(<meta property="og:description" content=")[^"]*(")/u, `$1${summary}$2`);
  html = html.replace(/(<section class="page-intro">[\s\S]*?<\/h1><p>)[^<]*(<\/p>)/u, `$1${summary}$2`);
  html = html.replace(/(<section id="features" class="feature-grid">[\s\S]*?<article[^>]*>[\s\S]*?<\/article>[\s\S]*?<article[^>]*>[\s\S]*?<\/article>[\s\S]*?<article[^>]*><h2>[^<]*<\/h2><p>)[^<]*(<\/p>)/u,
    `$1${escapeHtml(reviewed.settlement)}$2`);
  html = html.replace(/<div data-test-participation="[a-z]+" class="test-access">[\s\S]*?<\/div>/gu, '');
  const release = renderTestAccess(code);
  const status = /<p data-release-status="[a-z]+"(?: class="release-note")?>[\s\S]*?<\/p>/u;
  if (status.test(html)) {
    html = html.replace(status, release);
  } else if (html.includes('<p class="release-note">')) {
    html = html.replace(/<p class="release-note">[\s\S]*?<\/p>/u, release);
  } else {
    html = html.replace(/(<section class="page-intro">[\s\S]*?)(<a class="button primary")/u,
      (_, intro, link) => intro + release + link);
  }
  if (code === 'en') {
    html = html.replaceAll('Reimbursement ledger', 'Separate claims ledger')
      .replaceAll('Reimbursements', 'Separate claims')
      .replaceAll('Separate wages and allowances from reimbursements.', 'Record amounts owed separately from wages and allowances, including charges for extra work.')
      .replaceAll('Track whether your claims have been paid.', 'Track whether you have requested or received payment.')
      .replaceAll('Coming to Android', reviewed.release);
  }
  return html;
}

module.exports = { localizeShell };
