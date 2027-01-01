const assert=require('node:assert/strict');
const fs=require('node:fs');const path=require('node:path');const http=require('node:http');
const p=require(path.join(require('os').homedir(),'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules','playwright'));
const data=require('./test-access-copy.json');
const details=require('./test-access-details.json');
const {refreshTestAccess}=require('./test-access.cjs');
const root=path.resolve(__dirname,'..'), url='https://play.google.com/apps/testing/com.workshield.app';
const routes=['',...Object.keys(data).map(x=>x+'/')];
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403);return res.end()}try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res)}catch{res.writeHead(404);res.end()}});
(async()=>{
  for(const route of routes){
    const code=route?route.replace('/',''):'ko';
    const file=path.join(root,route,'index.html'), original=fs.readFileSync(file,'utf8');
    assert.equal(refreshTestAccess(original,code),original);
    assert.equal(original.split(url).length,2);
    assert.equal(require('./web-copy.json')[code].release,data[code][0]);
  }
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+server.address().port+'/';
  const browser=await p.chromium.launch({channel:'chrome',headless:true});
  try {
    const page=await browser.newPage();
    let count=0;
    for(const width of [320,390,1440]){
      await page.setViewportSize({width,height:900});
      for(const route of routes){
        const code=route?route.replace('/',''):'ko';
        await page.goto(base+route,{waitUntil:'load'});
        await page.evaluate(()=>document.fonts.ready);
        const block=page.locator('[data-test-participation]');
        assert.equal(await block.count(),1,route);
        assert(await block.evaluate(el=>{
          const panel=el.closest('[data-test-panel]');
          const notice=document.getElementById('record-tool-notice');
          const footer=document.querySelector('footer');
          return panel && notice && footer &&
            !!(notice.compareDocumentPosition(panel)&Node.DOCUMENT_POSITION_FOLLOWING) &&
            !!(panel.compareDocumentPosition(footer)&Node.DOCUMENT_POSITION_FOLLOWING) &&
            !document.querySelector('.hero [data-test-participation], .page-intro [data-test-participation]');
        }),route+' test block must follow content and precede footer');

        assert.equal(await block.getAttribute('data-test-participation'),code,route);
        const button=block.locator('a.button');
        assert.equal(await button.getAttribute('href'),url,route);
        assert.equal(await button.innerText(),details[code][16],route);
        assert.equal(await block.locator(".test-access-steps > li").count(),4,route);
        assert.equal(await block.locator(".test-access-note").count(),2,route);
        assert.equal(await block.locator(".test-access-title").count(),0,route);
        assert.equal(await block.locator("xpath=..").locator(".test-access-title").innerText(),details[code][0],route);
        assert.equal(await block.locator('a.test-access-email').getAttribute('href'),'mailto:taipopo.app@gmail.com');
        assert(await button.isVisible(),route);
        const rect=await button.boundingBox();
        assert(rect.x>=0&&rect.x+rect.width<=width+1,route+' '+width+' button overflow');
        assert(await block.evaluate(el=>el.scrollWidth<=el.clientWidth+1),route+' '+width+' block overflow');
        count++;
      }
    }
    await page.route(url,r=>r.fulfill({body:'test destination'}));
    await page.goto(base,{waitUntil:'load'});
    await page.locator('[data-test-participation] a.button').click();
    await page.waitForURL(url);
    console.log('PASS: '+count+' viewports, 17 pages/16 languages, exact link and email, local link navigation, idempotent generator.');
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
