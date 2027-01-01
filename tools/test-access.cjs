const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const messages = require('./test-access-copy.json');
const details = require('./test-access-details.json');
const { escapeHtml } = require('./privacy-page.cjs');
const testingUrl = 'https://play.google.com/apps/testing/com.workshield.app';
const root = path.resolve(__dirname, '..');
const accessBlock = /<div data-test-participation="[a-z]+" class="test-access">[\s\S]*?<\/div>/gu;
const status = /<p data-release-status="[a-z]+"(?: class="release-note")?>[\s\S]*?<\/p>/u;
function renderTestAccess(code) {
  const [release] = messages[code];
  const [title, eligibility, how, ...content] = details[code];
  const e = escapeHtml;
  const steps = Array.from({length:4},(_,i) => {
    const extra=i===0?'<a class="test-access-email" href="mailto:taipopo.app@gmail.com">'+e(content[12])+'<span>taipopo.app@gmail.com</span></a>':'';
    return '<li><span class="test-step-number" aria-hidden="true">'+(i+1)+'</span><div><strong>'+e(content[2*i])+'</strong><p>'+e(content[2*i+1])+'</p>'+extra+'</div></li>';
  }).join('');
  const notes=[8,10].map(i=>'<div class="test-access-note"><h3>'+e(content[i])+'</h3><p>'+e(content[i+1])+'</p></div>').join('');
  return '<h2 class="test-access-title">'+e(title)+'</h2><p class="test-access-eligibility">'+e(eligibility)+'</p>'+
    '<p data-release-status="'+code+'">'+e(release)+'</p>'+
    '<div data-test-participation="'+code+'" class="test-access"><h3 class="test-access-how">'+e(how)+'</h3><ol class="test-access-steps">'+steps+
    '</ol><div class="test-access-notes">'+notes+'</div><div class="test-access-action"><a class="button primary" href="'+testingUrl+'">'+e(content[13])+'</a></div></div>';
}
const panelBlock = /<section data-test-panel="[a-z]+" class="glass test-access-panel(?: wrap)?">[\s\S]*?<\/section>/gu;
function refreshTestAccess(html, code) {
  // Remove the former hero placement or a previously generated footer panel.
  html = html.replace(panelBlock, '').replace(accessBlock, '').replace(status, '')
    .replace(/<p class="release-note"><\/p>/u,'').replace(/^[\t ]+\r?\n/gmu,'');
  const footer = html.lastIndexOf('<footer');
  const mainEnd = html.lastIndexOf('</main>');
  assert.ok(mainEnd >= 0 && footer >= 0, 'Missing main/footer: ' + code);
  const insertAt = Math.min(footer, mainEnd);
  const wrap = mainEnd < footer ? ' wrap' : '';
  const panel = '<section data-test-panel="' + code + '" class="glass test-access-panel' + wrap + '">' +
    renderTestAccess(code) + '</section>';
  return html.slice(0,insertAt) + panel + html.slice(insertAt);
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
