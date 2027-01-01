const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const locales=require('./home-locales.cjs');
const reviewed=require('./home-copy.json');
const ui=require('./rich-home-copy.json');
const {escapeHtml:e}=require('./privacy-page.cjs');
const root=path.resolve(__dirname,'..');
const startHero='<section class="hero wrap"';
const noticeStart='<section class="glass" id="record-tool-notice"';
const backupRe=/<p data-current-backup="[a-z]+">[\s\S]*?<\/p>/u;
const rootTemplate=()=>{
  const h=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const a=h.indexOf(startHero),b=h.indexOf(noticeStart);
  assert(a>=0&&b>a,'Missing root visual template');
  return h.slice(a,b).trim();
};
function renderRichHome(html,code){
  const t=locales[code], r=reviewed[code];
  const backup=html.match(backupRe)?.[0];
  assert(backup,'Missing preserved backup notice '+code);
  let fragment=rootTemplate().replace(backupRe,()=>backup);
  if(code!=='ko'){
    const [workplace,site,working,today,duration,clockIn,pause,clockOut,photo,amount,wage,allowance,claim,memo,todayPhoto,photoIntro,material,pending,received,separate,reports,work,settle,example,hours,earnings,pdf,restore,backupText,helpTitle,helpBody,light,dark]=ui[code];
    const groups=[
      ['<h1 id="hero-title">오늘의 기록을,<br><span>내일의 정산으로.</span></h1>','<h1 id="hero-title">'+e(t.title)+'</h1>'],
      ['<p class="hero-description">출퇴근, 현장 사진, 그리고 받아야 할 돈까지.<br>흩어져 있던 하루의 일을 타이포포에 모아보세요.</p>','<p class="hero-description">'+e(r.summary)+'</p>'],
      ['<h2 id="features-title">기록부터 정산까지,<br>따로 챙기지 않아도 되도록.</h2>','<h2 id="features-title">'+e(t.features)+'</h2>'],
      ['<p>현장에서 남긴 기록을<br>필요한 순간에 꺼내볼 수 있게.</p>','<p>'+e(r.summary)+'</p>'],
      ['<h3>일한 시간을<br>분명하게 남겨요.</h3>','<h3>'+e(t.records)+'</h3>'],
      ['<p>근무지별 출퇴근과 휴게시간을 기록하고,<br class="desktop-only"> 하루의 근무 내역을 확인하세요.</p>','<p>'+e(t.recordsText)+'</p>'],
      ['<h3>일하는 순간을<br>사진으로 기록.</h3>','<h3>'+e(t.photos)+'</h3>'],
      ['<p>작업 사진과 메모를 함께 보관하고,<br class="desktop-only"> 필요한 사진을 정산·리포트에 연결하세요.</p>','<p>'+e(t.photosText)+'</p>'],
      ['<h3>받아야 할 돈을<br>놓치지 않도록.</h3>','<h3>'+e(separate)+'</h3>'],
      ['<p>수입·수당과 별도 청구를 구분하고,<br class="desktop-only"> 청구한 돈의 수령 상태를 관리하세요.</p>','<p>'+e(r.settlement)+'</p>'],
      ['<h2 id="workflow-title">잘 남긴 기록은<br>다시 쓰기 쉬우니까.</h2>','<h2 id="workflow-title">'+e(t.settlements)+'</h2>'],
      ['<p>정산 내용을 리포트로 확인하고,<br>필요한 문서는 PDF로 저장하거나 공유하세요.<br>소중한 기록은 백업으로 한 번 더 챙기세요.</p>','<p>'+e(r.settlement)+' '+e(backupText)+'.</p>'],
      ['<p>사용 중 어려운 점부터 작은 개선 아이디어까지.<br>남겨주신 이야기를 차근차근 살펴보겠습니다.</p>','<p>'+e(helpBody)+'</p>'],
    ];
    for(const [from,to] of groups){assert(fragment.includes(from),from);fragment=fragment.replace(from,()=>to)}
    const map={
      '일하는 당신을 위한 기록 앱':t.records,
      'TAIPOPO의 기록과 사진은 사용자 기기에 저장됩니다. 개발자는 기록을 별도 서버에 보관하지 않습니다. 중요한 데이터는 정기적으로 백업해 주세요.':t.storage,
      '타이포포 살펴보기':t.features,'궁금한 점이 있나요?':t.help,
      '근무 기록':t.records,'근무 사진':t.photos,'정산 리포트':t.settlements,
      '하루를 담는, 나만의 작업 공간':t.title,'타이포포의 기능을 소개하는 예시 화면':example,
      '근무지':workplace,'오늘의 현장':site,'근무 중':working,'오늘의 근무':today,'실제 근무시간':duration,
      '출근':clockIn,'휴게':pause,'사진':photo,'퇴근':clockOut,'기록한 금액':amount,'급여':wage,'수당':allowance,'청구':claim,
      '오늘의 메모':memo,'현장 기록도, 놓치지 않게.':t.records,'오늘의 사진':todayPhoto,
      '근무 사진 기록 기능을 설명하는 일러스트':example,'작업 내용을 사진으로':photoIntro,
      '작업 기록 · 예시 이미지':example,'사진과 기록을 함께':t.photos,'촬영한 사진을 정산과 리포트에 연결하세요.':t.photosText,
      '별도 청구':separate,'급여와 별도로 받아야 할 돈':separate,'자재 구입비':material,'미수령':pending,'수령':received,
      '기록이 리포트로':reports,'근무 내역과 정산 내용을 한눈에 확인하세요.':t.settlements,'기능 예시 전환':t.features,
      '근무':work,'정산':settle,'기록은 간편하게.':t.records,'정산은 명확하게.':t.settlements,
      '기능 이해를 돕기 위한 예시 화면입니다.':example,'앱의 주요 영역':t.features,'근무시간':hours,'수입 · 수당':earnings,
      '리포트':reports,'하루의 흐름 그대로':t.records,'01 / RECORD':'01 / '+work,'근무 기록 예시':example,
      '02 / CAPTURE':'02 / '+photo,'오늘의 작업 기록':photoIntro,'03 / SETTLE':'03 / '+settle,'별도 청구 내역':separate,
      '청구 관리 예시':example,'다음 단계를 위한 정리':t.guide,'사용 흐름 알아보기':t.openGuide,'정산과 리포트':t.settlements,
      '근무 내역과 금액을 문서로 정리':r.settlement,'PDF 저장과 공유':pdf,'필요할 때 꺼내 쓰는 업무 기록':reports,
      '백업과 복구':restore,'기기 파일·SD 카드·USB 및 공유창으로 백업':backupText,
      '함께 더 나은 타이포포로':helpTitle,'고객지원':t.support
    };
    fragment=fragment.replace(/>([^<>]+)</gu,(m,txt)=>{
      const s=txt.trim();if(!Object.hasOwn(map,s))return m;
      return '>'+txt.replace(s,()=>e(map[s]))+'<';
    }).replace(/aria-label="([^"]+)"/gu,(m,k)=>Object.hasOwn(map,k)?'aria-label="'+e(map[k])+'"':m);
    assert(!/\p{Script=Hangul}/u.test(fragment),'Untranslated Korean '+code+': '+(fragment.match(/[^<>]*\p{Script=Hangul}[^<>]*/gu)||[]).join(' | '));
    // Localized language controls preserve their accessible label when toggled.
    if(!html.includes('class="theme-button"')){
      html=html.replace('</header>','<button class="theme-button" type="button" aria-label="'+e(dark)+'" data-theme-light="'+e(light)+'" data-theme-dark="'+e(dark)+'" aria-pressed="false"><span data-icon="moon"></span></button></header>');
    }
  }else if(!html.includes('class="theme-button"')){
    html=html.replace('</header>','<button class="theme-button" type="button" aria-label="다크 모드로 변경" aria-pressed="false"><span data-icon="moon"></span></button></header>');
  }
  fragment=fragment.replaceAll('href="guide/"','href="../guide/?lang='+code+'"');
  const a=html.includes(startHero)?html.indexOf(startHero):html.indexOf('<section class="page-intro">');
  const b=html.indexOf(noticeStart);
  assert(a>=0&&b>a,'Missing local content markers '+code);
  html=html.slice(0,a)+fragment+'\n'+html.slice(b);
  // The compact legacy header/footer were children of main.wrap. Use the
  // same full-width main shell as Korean and English without rewriting links.
  if(html.includes('<main class="wrap"><header')){
    html=html.replace('<main class="wrap"><header','<header').replace('</header>','</header><main id="main">');
    const footer=html.lastIndexOf('<footer'),end=html.lastIndexOf('</main>');
    assert(footer>0&&end>footer,code);
    html=html.slice(0,end)+html.slice(end+'</main>'.length);
    html=html.slice(0,footer)+'</main><footer class="wrap localized-home-footer"'+html.slice(footer+'<footer'.length);
  }
  html=html.replace(/class="glass test-access-panel"/gu,'class="glass test-access-panel wrap"');
  return html;
}
if(require.main===module){
  for(const code of Object.keys(locales)){
    if(code==='en')continue;
    const file=path.join(root,code,'index.html');
    const input=fs.readFileSync(file,'utf8');
    const output=renderRichHome(input,code);
    assert.equal(renderRichHome(output,code),output,'Idempotency '+code);
    fs.writeFileSync(file,output);
    console.log(code+' full visual homepage');
  }
}
module.exports={renderRichHome};
