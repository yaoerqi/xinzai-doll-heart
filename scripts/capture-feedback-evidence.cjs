/* Controlled UI comparison with synthetic records; never presented as interview evidence. */
const {chromium}=require('playwright');
const fs=require('node:fs');
const path=require('node:path');
const stage=process.argv[2]||'after';
if(!['before','after'].includes(stage))throw Error('Use before or after');
const base=stage==='before'?'http://127.0.0.1:4183':'http://127.0.0.1:4173';
const out=path.resolve('output/feedback-upgrade/comparison');fs.mkdirSync(out,{recursive:true});
const records=[
 {id:'test-outing',dollId:'doll-test-a',title:'测试记录 · 一起散步',date:'2026-11-01',place:'湖边小路',city:'杭州',tag:'一起出门',note:'界面对照使用的演示记录。',image:'assets/doll-cafe.png',photos:['assets/doll-cafe.png'],mood:'开心',template:'cream'},
 {id:'test-home',dollId:'doll-test-a',title:'测试记录 · 午后阳光',date:'2026-10-31',place:'家里',city:'上海',tag:'日常碎片',note:'界面对照使用的演示记录。',image:'assets/doll-hero.png',photos:['assets/doll-hero.png'],mood:'平静',template:'cream'},
];
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'msedge'});
 try{
  const context=await browser.newContext({viewport:{width:390,height:844}}),page=await context.newPage();
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(base);
  await page.evaluate(memories=>{
   localStorage.setItem('xinzai-v1',JSON.stringify({name:'测试奶芙',activeDollId:'doll-test-a',dolls:[{id:'doll-test-a',name:'测试奶芙',birthday:'',personality:'温柔慢热',archived:false},{id:'doll-test-b',name:'测试栗子',birthday:'',personality:'好奇冒险',archived:false}],memories,quiet:true,hidePlace:true,onboarded:true}));
   localStorage.setItem('xinzai-language','zh-CN');
  },records);
  await page.reload();
  await page.locator('#navigation [data-page="profile"]').click();
  await page.screenshot({path:path.join(out,`${stage}-profile-mobile.png`),fullPage:true});
  await page.evaluate(()=>newMemory());
  await page.locator('#memory-form').waitFor();
  await page.screenshot({path:path.join(out,`${stage}-editor-mobile.png`)});
  await page.locator('[data-action="close"]').click();
  await page.locator('#navigation [data-page="memories"]').click();
  if(stage==='after')await page.locator('#memory-date').fill('2026-11-01');
  else await page.locator('#memory-search').fill('2026-11-01');
  await page.locator('#city-filter').selectOption('上海');
  await page.screenshot({path:path.join(out,`${stage}-filters-mobile.png`),fullPage:true});
  await page.setViewportSize({width:1280,height:900});
  await page.locator('#navigation [data-page="profile"]').click();
  await page.screenshot({path:path.join(out,`${stage}-profile-desktop.png`),fullPage:true});
  if(errors.length)throw Error(errors.join('\n'));
  fs.writeFileSync(path.join(out,`${stage}-capture.json`),JSON.stringify({stage,base,fixture:'Synthetic interface-comparison records, not interviews or real user data',method:'Same profile and editor; before date used existing search, after date uses explicit date filter',screenshots:4,pageErrors:errors},null,2));
  console.log(`${stage}: 4 screenshots, no page errors`);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
