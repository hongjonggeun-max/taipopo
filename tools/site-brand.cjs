// Shared static header assets; preserve each page's existing home link and label.
function brandImages(up) {
  return `<img src="${up}assets/symbol.svg" alt="" width="35" height="35"><img class="wordmark" src="${up}assets/wordmark.svg" alt="TAIPOPO" width="132" height="28">`;
}
function footerBrand(html, assets, home) {
  return html.replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/u, footer => {
    const existing = /(<a\b[^>]*class="brand"[^>]*>)[\s\S]*?(<\/a>)/u;
    if (existing.test(footer)) return footer.replace(existing, (_, open, close) => open + brandImages(assets) + close);
    return footer.replace(/(<p class="legal-links">[\s\S]*?<\/p>)/u, `$1<a class="brand" href="${home}">${brandImages(assets)}</a>`);
  });
}
module.exports = { brandImages, footerBrand };
