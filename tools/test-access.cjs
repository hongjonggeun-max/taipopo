const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const messages = require('./test-access-copy.json');
const { escapeHtml } = require('./privacy-page.cjs');
const testingUrl = 'https://play.google.com/apps/testing/com.workshield.app';
const root = path.resolve(__dirname, '..');
const accessBlock = /<div data-test-participation="[a-z]+" class="test-access">[\s\S]*?<\/div>/gu;
const status = /<p data-release-status="[a-z]+"(?: class="release-note")?>[\s\S]*?<\/p>/u;
function renderTestAccess(code) {
  const [release, label, instructions] = messages[code];
  return '<p data-release-status="' + code + '">' + escapeHtml(release) + '</p>' +
    '<div data-test-participation="' + code + '" class="test-access"><a class="button primary" href="' +
    testingUrl + '">' + escapeHtml(label) + '</a><p>' + escapeHtml(instructions) +
    ' <a class="test-access-email" href="mailto:taipopo.app@gmail.com">taipopo.app@gmail.com</a></p></div>';
}
function refreshTestAccess(html, code) {
  assert.ok(status.test(html), 'Missing release status: ' + code);
  return html.replace(accessBlock, '').replace(status, renderTestAccess(code));
}
if (require.main === module) {
  const copyPath=path.join(__dirname,'web-copy.json');
  let copy=fs.readFileSync(copyPath,'utf8');
  const copyData=JSON.parse(copy);
  for (const [code,[release]] of Object.entries(messages)) {
    const old=JSON.stringify(copyData[code].release);
    const next=JSON.stringify(release);
    assert.ok(copy.includes(old), code);
    copy=copy.replace(old,next);
  }
  fs.writeFileSync(copyPath,copy);
  for (const route of ['index.html',...Object.keys(messages).map(code => code+'/index.html')]) {
    const code=route==='index.html'?'ko':route.split('/')[0];
    const file=path.join(root,route);
    const original=fs.readFileSync(file,'utf8');
    const changed=refreshTestAccess(original,code);
    assert.equal(refreshTestAccess(changed,code),changed,route);
    assert.equal(changed.split(testingUrl).length,2,route);
    fs.writeFileSync(file,changed);
    console.log(route + ': updated');
  }
}
module.exports = {renderTestAccess, refreshTestAccess};
