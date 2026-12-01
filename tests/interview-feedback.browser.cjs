/* Simulated-feedback acceptance: exercises real browser UI, not a claim of user interviews. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');

(async()=>{
  const base=process.env.XINZAI_TEST_URL||'http://127.0.0.1:4173';
  const out=path.resolve('output/feedback-upgrade/qa');
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:'msedge',headless:true});
  const context=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
  const page=await context.newPage();
  page.setDefaultTimeout(7000);
  const errors=[],checks=[];
  page.on('pageerror',error=>errors.push(error.message));
  const read=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('xinzai-v1')));
  const check=(name,actual,expected)=>{assert.deepEqual(actual,expected,name);checks.push(name);};
  async function close(){if(await page.locator('#modal').evaluate(el=>el.open))await page.locator('#modal [data-action="close"]').first().click();}
  async function navigate(name){await close();await page.locator(`#navigation [data-page="${name}"]`).click();}
  async function noOverflow(name){
    check(name,await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
  }
  const a='TEST-doll-A',b='TEST-doll-B';
  const hardwareTrack={id:'TEST-hardware-track',title:'TEST设备路线',source:'hardware',deviceId:'TEST-device',coordinateSystem:'WGS84',status:'finished',
    points:[{lat:0,lon:0,time:Date.UTC(2026,10,2,1),segment:0},{lat:.001,lon:.002,time:Date.UTC(2026,10,2,1,1),segment:0}]};
  const seed={name:'测试奶芙',onboarded:true,activeDollId:a,quiet:true,hidePlace:true,
    dolls:[{id:a,name:'测试奶芙',birthday:'',personality:'温柔慢热',archived:false},{id:b,name:'测试团团',birthday:'',personality:'好奇冒险',archived:false}],
    memories:[
      {id:'TEST-hangzhou',dollId:a,title:'TEST杭州旧回忆',date:'2026-11-01',place:'TEST杭州公园',city:'杭州',tag:'日常碎片',mood:'开心',note:'TEST筛选样本',photos:[],image:'',template:'cream'},
      {id:'TEST-shanghai',dollId:a,title:'TEST硬件历史',date:'2026-11-02',place:'TEST人工命名的上海散步',city:'上海',tag:'一起出门',mood:'平静',note:'TEST模拟硬件来源样本，非实测',photos:['assets/doll-cafe.png','assets/doll-hero.png'],image:'assets/doll-cafe.png',template:'cream',track:hardwareTrack},
      {id:'TEST-B-only',dollId:b,title:'TEST团团独有',date:'2026-11-03',place:'TEST书店',city:'苏州',tag:'日常碎片',mood:'被治愈',note:'TEST另一只娃的样本',photos:['assets/doll-hero.png'],image:'assets/doll-hero.png',template:'cream'}],trash:[]};
  try{
    assert.equal((await page.goto(base)).status(),200);
    await page.evaluate(value=>{
      localStorage.clear();
      localStorage.setItem('xinzai-v1',JSON.stringify(value));
    },seed);
    await page.reload();
    await page.waitForFunction(()=>window.MemoryEditor&&window.Library);
    await navigate('profile');
    check('profile has photo entry',await page.locator('[data-library="profile-photo"]').count(),1);
    check('profile has trip entry',await page.locator('[data-library="profile-trip"]').count(),1);
    check('current doll profile is A',await page.locator('.doll-passport h2').innerText(),'测试奶芙');
    check('A profile only includes A memories',await page.locator('.doll-profile-memories .memory-card').count(),2);

    // A real management-list action opens B's own profile, not merely its editor.
    await page.locator('[data-library="manage"]').click();
    await page.locator(`[data-library="view"][data-id="${b}"]`).click();
    check('management opens B profile',(await read()).activeDollId,b);
    check('B name is visible',await page.locator('.doll-passport h2').innerText(),'测试团团');
    check('B scoped profile gallery',await page.locator('.doll-profile-memories .memory-card').count(),1);
    assert.match(await page.locator('.doll-profile-memories').innerText(),/TEST团团独有/);
    await page.screenshot({path:path.join(out,'profile-mobile.png'),fullPage:true});

    // Opening a journey from a doll profile retains that doll and does not start tracking.
    await page.locator('[data-library="profile-trip"]').click();
    await page.locator('#trip-form').waitFor();
    check('trip entry keeps the selected doll',(await read()).activeDollId,b);
    check('opening a trip does not start recording',(await read()).trip||null,null);
    assert.match(await page.locator('#modal').innerText(),/不会获取真实GPS|不会获取真实位置|不.*采集/);
    await navigate('profile');

    // The profile photo entry invokes the browser's real multiple-file chooser once.
    const chooser=page.waitForEvent('filechooser');
    await page.locator('[data-library="profile-photo"]').click();
    await(await chooser).setFiles(['assets/doll-cafe.png','assets/doll-hero.png']);
    await page.waitForFunction(()=>document.querySelectorAll('.photo-editor-tile').length===2&&!MemoryEditor.busy());
    check('profile entry defaults to B',await page.locator('#memory-form [name="dollId"]').inputValue(),b);
    assert.match(await page.locator('#editor-companion').innerText(),/测试团团/);
    check('composer companion avatar retained',await page.locator('#editor-companion img').count(),1);
    check('photo input supports batches',await page.locator('#photo-input').getAttribute('multiple'),'');
    check('title is optional',await page.locator('[name="title"]').evaluate(el=>el.required),false);
    assert.match(await page.locator('[name="title"]').locator('..').innerText(),/标题.*选填/);
    await page.locator('[name="place"]').fill('TEST手填咖啡店');
    await page.locator('[name="city"]').fill('成都');
    await page.locator('[name="note"]').fill('TEST新回忆，两张照片一次选完');
    assert.match(await page.locator('#memory-place-origin').innerText(),/手填|手动/);
    await page.locator('[data-experience="suggest-title"]').click();
    assert.ok((await page.locator('[name="title"]').inputValue()).trim().length>0,'local suggestion creates a title');
    check('title suggestion preserves note',await page.locator('[name="note"]').inputValue(),'TEST新回忆，两张照片一次选完');
    await page.locator('[name="title"]').fill('');
    await page.locator('[name="dollId"]').selectOption(a);
    assert.match(await page.locator('#editor-companion').innerText(),/测试奶芙/);
    await page.screenshot({path:path.join(out,'editor-mobile.png'),fullPage:true});
    await noOverflow('mobile composer does not overflow');
    await page.locator('#memory-form [type="submit"]').click();
    await page.locator('.album-owner').waitFor();
    const created=(await read()).memories.find(m=>m.note==='TEST新回忆，两张照片一次选完');
    assert.ok(created,'saved memory is persisted');
    check('manual doll choice is saved',created.dollId,a);
    check('both photos saved once',created.photos.length,2);
    assert.ok(created.title.trim(),'blank title receives an automatic default');
    check('active doll follows saved memory',(await read()).activeDollId,a);
    assert.match(await page.locator('.album-owner').innerText(),/测试奶芙/);
    check('new memory photos are immediately visible',await page.locator('.album-thumbnails button').count(),2);
    assert.match(await page.locator('#memory-location-source').innerText(),/手填|手动/);
    assert.match(await page.locator('#memory-location-source').innerText(),/TEST手填咖啡店/);
    await page.screenshot({path:path.join(out,'saved-memory-mobile.png'),fullPage:true});

    // Continue writing retains the saved doll; a changed doll survives draft and reload.
    await page.locator('[data-experience="another-memory"]').click();
    check('continue writing retains A',await page.locator('[name="dollId"]').inputValue(),a);
    await page.locator('[name="note"]').fill('TEST重开后保留选娃');
    await page.locator('[name="dollId"]').selectOption(b);
    await close();
    await page.reload();
    await navigate('memories');
    await page.locator('[data-action="new"]').first().click();
    await page.locator('[data-experience="resume-draft"]').click();
    check('draft restores selected doll B',await page.locator('[name="dollId"]').inputValue(),b);
    assert.match(await page.locator('#editor-companion').innerText(),/测试团团/);
    check('draft retains typed note',await page.locator('[name="note"]').inputValue(),'TEST重开后保留选娃');
    await page.locator('#memory-form [type="submit"]').click();
    await page.locator('.album-owner').waitFor();
    assert.match(await page.locator('.album-owner').innerText(),/测试团团/);
    await close();
    await page.locator('#active-doll').selectOption(a);
    await navigate('memories');

    // Combine date and city, then remove just date without losing city.
    await page.locator('#memory-date').fill('2026-11-01');
    await page.locator('#city-filter').selectOption('上海');
    check('crossed city/date produce no results',await page.locator('#memory-results .memory-card').count(),0);
    assert.match(await page.locator('#active-filters').innerText(),/2026-11-01/);
    assert.match(await page.locator('#active-filters').innerText(),/上海/);
    assert.match(await page.locator('#memory-results').innerText(),/日期|条件|筛选/);
    await page.screenshot({path:path.join(out,'active-filters-mobile.png'),fullPage:true});
    await page.locator('#active-filters [data-experience="clear-date"]').click();
    check('clear date retains city',await page.locator('#city-filter').inputValue(),'上海');
    check('clear date exposes matching city memory',await page.locator('#memory-results .memory-card').count(),1);
    check('date control cleared',await page.locator('#memory-date').inputValue(),'');
    await page.locator('#mood-filter').selectOption('平静');
    await page.locator('#memory-search').fill('TEST硬件');
    await page.locator('[data-filter="out"]').click();
    const chips=await page.locator('#active-filters').innerText();
    assert.match(chips,/上海/);assert.match(chips,/平静/);assert.match(chips,/TEST硬件/);
    await page.locator('[data-experience="clear-filters"]').first().click();
    check('clear all resets city',await page.locator('#city-filter').inputValue(),'');
    check('clear all resets mood',await page.locator('#mood-filter').inputValue(),'');
    check('clear all resets search',await page.locator('#memory-search').inputValue(),'');
    check('clear all resets date',await page.locator('#memory-date').inputValue(),'');
    check('clear all reveals all A memories',await page.locator('#memory-results .memory-card').count(),3);

    // Editing a legacy memory never replaces or reclassifies its route/photos.
    await page.locator('[data-action="memory"][data-id="TEST-shanghai"]').click();
    assert.match(await page.locator('#memory-location-source').innerText(),/糖心|设备|卫星/);
    assert.match(await page.locator('#memory-location-source').innerText(),/手填|手动/);
    const before=(await read()).memories.find(m=>m.id==='TEST-shanghai');
    await page.locator('[data-action="edit"]').click();
    await page.locator('[name="title"]').fill('TEST编辑后硬件历史');
    await page.locator('[name="place"]').fill('TEST改名后的手填地点');
    await page.locator('#memory-form [type="submit"]').click();
    await page.locator('.album-owner').waitFor();
    const after=(await read()).memories.find(m=>m.id==='TEST-shanghai');
    check('editing preserves historical photos',after.photos,before.photos);
    check('editing preserves hardware track',after.track,before.track);
    check('editing keeps memory owner',after.dollId,before.dollId);
    assert.match(await page.locator('#memory-location-source').innerText(),/糖心|设备|卫星/);

    // A failed persistence attempt must not display a misleading success detail.
    await navigate('memories');
    await page.locator('[data-action="new"]').first().click();
    await page.locator('[name="note"]').fill('TEST模拟存储失败');
    const countBefore=(await read()).memories.length;
    await page.evaluate(()=>{window.__originalTestSet=XinZaiStorage.setItem;XinZaiStorage.setItem=()=>{throw Error('TEST quota');};});
    await page.locator('#memory-form [type="submit"]').click();
    check('failed save leaves editor open',await page.locator('#memory-form').count(),1);
    check('failed save does not append memory',(await read()).memories.length,countBefore);
    await page.evaluate(()=>{XinZaiStorage.setItem=window.__originalTestSet;delete window.__originalTestSet;});
    await page.locator('#memory-form [type="submit"]').click();
    await page.locator('.album-owner').waitFor();

    // A genuinely empty record stays in the editor, but a place is enough to save.
    await navigate('memories');
    await page.locator('[data-action="new"]').first().click();
    check('fresh composer has no title',await page.locator('[name="title"]').inputValue(),'');
    check('fresh composer has no note',await page.locator('[name="note"]').inputValue(),'');
    check('fresh composer has no photos',await page.locator('.photo-editor-tile').count(),0);
    const blankCount=(await read()).memories.length;
    await page.locator('#memory-form [type="submit"]').click();
    check('completely blank submission keeps editor',await page.locator('#memory-form').count(),1);
    check('completely blank submission adds no record',(await read()).memories.length,blankCount);
    await page.locator('[name="place"]').fill('TEST仅写地点也能保存');
    await page.locator('#memory-form [type="submit"]').click();
    await page.locator('#saved-memory-status').waitFor();
    const placeOnly=(await read()).memories.find(m=>m.place==='TEST仅写地点也能保存');
    assert.ok(placeOnly,'place-only submission is persisted');
    check('place-only submission appends exactly one record',(await read()).memories.length,blankCount+1);
    check('place-only submission has no photos',placeOnly.photos,[]);
    check('place-only submission has no invented note',placeOnly.note,'');
    check('place-only submission keeps selected doll',placeOnly.dollId,a);
    assert.ok(placeOnly.title.trim(),'place-only submission receives an automatic title');
    assert.match(await page.locator('#memory-location-source').innerText(),/TEST仅写地点也能保存/);

    await navigate('profile');
    await noOverflow('390px profile has no horizontal overflow');
    await page.setViewportSize({width:320,height:780});
    await noOverflow('320px profile has no horizontal overflow');
    await page.screenshot({path:path.join(out,'profile-320.png'),fullPage:true});
    await page.setViewportSize({width:1280,height:900});
    await navigate('memories');
    await noOverflow('desktop memory list has no horizontal overflow');
    await page.screenshot({path:path.join(out,'memories-desktop.png'),fullPage:true});
    check('no browser exceptions',errors,[]);
    fs.writeFileSync(path.join(out,'acceptance-results.json'),JSON.stringify({status:'passed',checks:checks.length,names:checks,
      method:'Real browser interaction with explicitly synthetic TEST fixtures; not user interviews or hardware measurements.',screenshots:fs.readdirSync(out).filter(n=>n.endsWith('.png')),errors},null,2));
    console.log(`PASS: ${checks.length} acceptance assertions plus content invariants; profile-to-multi-photo flow, optional/local title, saved detail, draft doll restoration, visible intersecting filters, selective date clearing, route/photo preservation, failed-save rollback, blank-record rejection and place-only saving.`);
  }catch(error){
    await page.screenshot({path:path.join(out,'failure.png'),fullPage:true}).catch(()=>{});
    fs.writeFileSync(path.join(out,'acceptance-results.json'),JSON.stringify({status:'failed',passed_checks:checks,error:String(error),browser_errors:errors},null,2));
    throw error;
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exit(1);});
