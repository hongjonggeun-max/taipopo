const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const pw=require(path.join(require('os').homedir(),'.cache','codex-runtimes','codex-primary-runtime','dependencies','node','node_modules','playwright'));
const locales=require('./home-locales.cjs'), root=path.resolve(__dirname,'..');
const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml','.woff2':'font/woff2','.webp':'image/webp'};
const server=http.createServer((req,res)=>{let file=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(file!==root&&!file.startsWith(root+path.sep)){res.writeHead(403);return res.end()}try{if(fs.statSync(file).isDirectory())file=path.join(file,'index.html');res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res)}catch{res.writeHead(404);res.end()}});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port+'/';
 const browser=await pw.chromium.launch({channel:'chrome',headless:true});
 try {
  const page=await browser.newPage();let checks=0, failures=[];
  fs.mkdirSync(path.join(root,'test-results'),{recursive:true});
  for(const width of [320,390,1440]){
    await page.setViewportSize({width,height:900});
    for(const route of ['',...Object.keys(locales).map(c=>c+'/')]){
      const code=route?route.split('/')[0]:'ko';let errors=[];const listener=e=>errors.push(e.message);page.on('pageerror',listener);
      try{
        const response=await page.goto(base+route,{waitUntil:'load'});assert.equal(response.status(),200);
        await page.evaluate(()=>document.fonts.ready);
        assert.equal(await page.locator('.hero .product-stage .phone').count(),1);
        assert.equal(await page.locator('.feature-card').count(),3);
        assert.equal(await page.locator('.workflow-list>div').count(),3);
        assert(await page.locator('.phone').isVisible());
        assert(await page.locator('.feature-grid .photo-stack').isVisible());
        assert(await page.locator('.phone').evaluate(e=>e.scrollWidth<=e.clientWidth+2),'phone overflow');
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'page overflow');
        assert(await page.locator('img').evaluateAll(imgs=>imgs.every(i=>i.complete&&i.naturalWidth>0)),'broken images');
        for(const tab of await page.locator('.demo-tabs button').all()){
          await tab.click();const id=await tab.getAttribute('aria-controls');assert(await page.locator('#'+id).isVisible());assert.equal(await tab.getAttribute('aria-selected'),'true');
        }
        await page.locator('#tab-work').click();
        assert(await page.locator('[data-test-panel]').evaluate(p=>document.getElementById('record-tool-notice').compareDocumentPosition(p)&Node.DOCUMENT_POSITION_FOLLOWING));
        assert.equal(await page.locator('[data-test-panel] .test-access-steps > li').count(),4);
        const theme=page.locator('.theme-button');await theme.click();assert.equal(await theme.getAttribute('aria-pressed'),'true');await theme.click();
        if(width===390&&['th','ar','de','ko'].includes(code)&&route)await page.locator('.hero').screenshot({path:path.join(root,'test-results','rich-'+code+'-'+width+'.png')});
        assert.equal(errors.length,0);checks++;
      }catch(e){failures.push({route,width,error:e.message,dimensions:await page.evaluate(()=>({w:document.documentElement.scrollWidth,inner:innerWidth,phone:document.querySelector('.phone')?.scrollWidth,phoneClient:document.querySelector('.phone')?.clientWidth}))})}
      finally{page.off('pageerror',listener)}
    }
  }
  await page.goto(base);
  for(const code of ['th','ar','en','ko']){
    await page.locator('.language-picker summary').click();
    await page.locator('.language-picker a[lang="'+code+'"]').click();
    assert.equal(await page.locator('html').getAttribute('lang'),code);
    assert(await page.locator('.phone').isVisible());
  }
  console.log(JSON.stringify({checks,failures,languageSwitch:'PASS'}));assert.equal(failures.length,0);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
