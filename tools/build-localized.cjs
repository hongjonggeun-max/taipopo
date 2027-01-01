const homeCopy = require('./home-copy.json');
// Build full visual homepages and localized support/privacy pages for the guide locales.
// The detailed product guide remains the source of truth for feature instructions.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const policies = require('./privacy-content.json');
const { homeBackupNotice, recordToolNotice } = require('./home-backup-notice.cjs');
const { brandImages } = require('./site-brand.cjs');
const {
  renderPolicy,
} = require('./privacy-page.cjs');
const locales = require('./home-locales.cjs');
const { renderRichHome } = require('./rich-home.cjs');
const changeLanguage = {ar:'تغيير اللغة',de:'Sprache ändern',en:'Change language',es:'Cambiar idioma',fr:'Changer de langue',hi:'भाषा बदलें',id:'Ganti bahasa',it:'Cambia lingua',ja:'言語を変更',ko:'언어 변경',pt:'Mudar idioma',ru:'Сменить язык',th:'เปลี่ยนภาษา',tr:'Dili değiştir',vi:'Đổi ngôn ngữ',zh:'切换语言'};

function esc(s) { return s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'); }
for (const [code, t] of Object.entries(locales)) {
  if (code === 'en') continue; // The established English pages are generated separately.
  const dir = path.join(root, code);
  const shell = (nested=false, page='home') => {
    const up = nested ? '../../' : '../';
    const root = nested ? '../' : './';
    const guide = `${up}guide/?lang=${code}`;
    const localePage = page === 'privacy' ? 'privacy/' : '';
    const choices = Object.entries(locales).map(([id, item]) => `<a href="${up}${id}/${localePage}" lang="${id}"${id===code?' aria-current="true"':''}>${esc(item.name)}</a>`).join('');
    const picker = `<details class="language-picker"><summary aria-label="${esc(changeLanguage[code])}"><svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"></circle><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"></path></svg><span>${esc(t.name)}</span></summary><div class="language-options">${choices}</div></details>`;
    const nav = `<header class="header wrap"><a class="brand" href="${root}">${brandImages(up)}</a><nav><a href="${root}">${esc(t.home)}</a><a href="${root}#features">${esc(t.features)}</a><a href="${root}support/">${esc(t.support)}</a><a href="${root}privacy/">${esc(t.privacy)}</a><a href="${guide}">${esc(t.guide)}</a></nav>${picker}</header>`;
    const pageName = page === 'support' ? t.support : page === 'privacy' ? renderPolicy(policies[code]).title : t.home;
    const description = page === 'support' ? t.help : page === 'privacy' ? renderPolicy(policies[code]).title : t.intro;
    const documentTitle = page === 'privacy' ? `${esc(pageName)} · TAIPOPO` : `TAIPOPO · ${esc(pageName)}`;
    return `<!doctype html><html lang="${code}" dir="${t.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${esc(description)}"><title>${documentTitle}</title><link rel="icon" href="${up}assets/symbol.svg"><link rel="stylesheet" href="${up}styles.css"><link rel="stylesheet" href="${up}language.css"><script src="${up}site.js" defer></script></head><body><main class="wrap">${nav}`;
  };
  const footer = `<footer><p>${esc(t.footer)}</p><small>TAIPOPO · ${esc(t.release)}</small></footer></main></body></html>`;
  const home = `${shell()}<section class="page-intro"><span class="eyebrow">TAIPOPO</span><h1>${esc(t.title)}</h1><p>${esc(t.intro)}</p><p>${esc(t.storage)}</p>${homeBackupNotice(code)}<a class="button primary" href="../guide/?lang=${code}">${esc(t.openGuide)}</a></section><section id="features" class="feature-grid"><article class="glass compact-card"><h2>${esc(t.records)}</h2><p>${esc(t.recordsText)}</p></article><article class="glass compact-card"><h2>${esc(t.photos)}</h2><p>${esc(t.photosText)}</p></article><article class="glass compact-card"><h2>${esc(t.settlements)}</h2><p>${esc(homeCopy[code].settlement)}</p></article></section><section class="glass compact-card compact-support"><h2>${esc(t.help)}</h2><a href="support/">${esc(t.support)}</a> · <a href="mailto:taipopo.app@gmail.com">${esc(t.contact)}</a></section>${recordToolNotice(code)}${footer}`;
  const support = `${shell(true,'support')}<section class="page-intro"><h1>${esc(t.support)}</h1><p>${esc(t.help)}</p><p><a href="mailto:taipopo.app@gmail.com">${esc(t.contact)}: taipopo.app@gmail.com</a></p><a class="button primary" href="../../guide/?lang=${code}">${esc(t.openGuide)}</a></section>${footer}`;
  const policy = renderPolicy(policies[code]);
  const privacy = `${shell(true,'privacy')}<section class="page-intro"><h1>${esc(policy.title)}</h1></section><div class="policy-content">${policy.html}</div>${footer}`;
  fs.mkdirSync(path.join(dir,'support'),{recursive:true}); fs.mkdirSync(path.join(dir,'privacy'),{recursive:true});
  fs.writeFileSync(path.join(dir,'index.html'),renderRichHome(home,code)+'\n'); fs.writeFileSync(path.join(dir,'support','index.html'),support+'\n'); fs.writeFileSync(path.join(dir,'privacy','index.html'),privacy+'\n');
}
console.log('Built 15 full visual localized website sets; English is generated separately.');
