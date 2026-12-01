/* Run against npm start with Playwright available through NODE_PATH. */
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{
 const out='tmp/language-qa';fs.mkdirSync(out,{recursive:true});
 const browser=await chromium.launch({channel:'msedge',headless:true});
 const p=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
 const errors=[],failures=[],audit={};p.on('pageerror',e=>errors.push(e.message));p.on('response',r=>{if(r.status()>=400)failures.push([r.status(),r.url()]);});
 async function auditPage(name){await p.waitForTimeout(100);audit[name]=await p.evaluate(()=>{const result=[];const walker=document.createTreeWalker(document.querySelector('#view'),NodeFilter.SHOW_TEXT);while(walker.nextNode()){const n=walker.currentNode;if(/[\u3400-\u9fff]/.test(n.data)&&n.parentElement.getBoundingClientRect().height)result.push({text:n.data.trim(),element:n.parentElement.outerHTML.slice(0,190)});}return result;});}
 try{
  assert.equal((await p.goto('http://127.0.0.1:4173')).status(),200);
  await p.evaluate(()=>{const d=JSON.parse(localStorage.getItem('xinzai-v1'));d.onboarded=true;d.name='回忆';d.dolls[0].name='回忆';d.memories[0].title='设置';d.memories[0].note='日历，开心，语言都是我的原文';d.memories[0].city='开心';localStorage.setItem('xinzai-v1',JSON.stringify(d));});
  await p.reload();await p.locator('#navigation [data-page="profile"]').click();
  assert.equal(await p.locator('#language-settings h3').innerText(),'设置');
  await p.locator('[data-language-open]').click();
  await p.locator('[data-language-option="en"]').click();
  await p.waitForFunction(()=>document.documentElement.lang==='en');
  assert.equal(await p.locator('#modal-title').innerText(),'Language settings');
  assert.equal(await p.locator('[data-language-option="en"]').getAttribute('aria-pressed'),'true');
  await p.screenshot({path:out+'/language-picker.png'});
  await p.locator('#modal [data-action="close"]').last().click();
  await p.evaluate(()=>{const badge=document.createElement('div');badge.dataset.shangmaBranding='free';badge.style.cssText='position:fixed;bottom:12px;right:12px;width:130px;height:62px;background:#222;color:white;z-index:2147483647';badge.textContent='Hosting badge';document.body.append(badge);});
  assert.equal(await p.locator('.sidebar').evaluate(el=>getComputedStyle(el).bottom),'80px');
  assert.equal(await p.locator('#language-settings h3').innerText(),'Settings');
  assert.equal(await p.locator('.doll-passport h2').innerText(),'回忆');
  await auditPage('profile');
  await p.screenshot({path:out+'/english-settings.png',fullPage:true});
  for(const name of ['home','journey','memories']){
   await p.locator('#navigation [data-page="'+name+'"]').click();
   await auditPage(name);assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' mobile overflow');
   if(name==='home'){await p.waitForTimeout(400);await p.screenshot({path:out+'/english-home.png',fullPage:true});}
  }
  assert.equal(await p.locator('.memory-info h3').filter({hasText:'设置'}).count(),1);
  assert.equal(await p.locator('#city-filter option').filter({hasText:'开心'}).count(),1);
  await p.locator('[data-action="new"]').first().click();
  await p.locator('[name="title"]').fill('设置');await p.locator('[name="note"]').fill('语言切换不能改动草稿');
  assert.ok((await p.locator('#memory-form').innerText()).includes('Title · Optional'));
  assert.ok((await p.locator('#memory-form').innerText()).includes('Which day?'));
  assert.ok((await p.locator('#memory-form').innerText()).includes('Passport stamp'));
  const before=await p.locator('#memory-form').evaluate(f=>({data:Object.fromEntries(new FormData(f)),tags:[...f.elements.tag.options].map(o=>o.value)}));
  await p.evaluate(()=>I18n.setLanguage('zh-CN'));
  await p.evaluate(()=>I18n.setLanguage('en'));
  const after=await p.locator('#memory-form').evaluate(f=>({data:Object.fromEntries(new FormData(f)),tags:[...f.elements.tag.options].map(o=>o.value)}));
  assert.deepEqual(after,before,'language must preserve form values and tag keys');
  assert.ok(after.tags.includes('一起出门'));
  await auditPage('editor-view');audit.editor=await p.locator('#modal').innerText();
  await p.screenshot({path:out+'/english-editor.png',fullPage:true});
  await p.locator('#memory-form [type="submit"]').click();await p.locator('#saved-memory-status').waitFor();
  assert.ok((await p.locator('.album-owner').innerText()).includes('回忆'));
  await p.locator('#modal [data-action="close"]').first().click();
  const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('xinzai-v1')).memories.find(m=>m.note==='语言切换不能改动草稿'));
  assert.equal(saved.title,'设置');assert.equal(saved.tag,'日常碎片');
  await p.reload();await p.waitForFunction(()=>document.documentElement.lang==='en');
  await p.locator('#navigation [data-page="profile"]').click();assert.equal(await p.locator('[data-language-open]').innerText(),'English');
  await p.locator('[data-library="manage"]').click();audit.dolls=await p.locator('#modal').innerText();
  await p.locator('[data-library="edit"]').first().click();audit.dollEditor=await p.locator('#modal').innerText();
  assert.equal(await p.locator('#doll-form [name="name"]').inputValue(),'回忆');
  assert.ok((await p.locator('#doll-form').innerText()).includes('Name'));
  assert.equal(await p.locator('#doll-form [name="personality"]').inputValue(),'温柔慢热');
  await p.locator('#modal [data-action="close"]').first().click();
  await p.locator('[data-cloud="open"]').click();audit.cloud=await p.locator('#modal').innerText();
  assert.ok(audit.cloud.includes('Service address'));await p.locator('#modal [data-action="close"]').first().click();
  await p.locator('[data-mobile="passport"]').click();audit.passport=await p.locator('#modal').innerText();
  assert.ok(audit.passport.includes("回忆's travel passport"));await p.locator('#modal [data-action="close"]').first().click();
  await p.locator('[data-mobile="identity"]').click();audit.identity=await p.locator('#modal').innerText();
  assert.ok(audit.identity.includes("Your doll's name"));await p.locator('#modal [data-action="close"]').first().click();
  await p.locator('#navigation [data-page="home"]').click();await p.locator('[data-action="inbox"]').first().click();audit.letter=await p.locator('#modal').innerText();
  assert.ok(audit.letter.includes('设置'));await p.locator('#modal [data-action="close"]').first().click();
  await p.locator('#navigation [data-page="profile"]').click();
  await p.locator('[data-language-open]').click();await p.locator('[data-language-option="zh-CN"]').click();await p.locator('#modal [data-action="close"]').last().click();
  assert.equal(await p.locator('#language-settings h3').innerText(),'设置');
  await p.reload();assert.equal(await p.evaluate(()=>document.documentElement.lang),'zh-CN');
  assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
  fs.writeFileSync(out+'/audit.json',JSON.stringify(audit,null,2));
  console.log(JSON.stringify({status:'passed',checks:['settings switch','English UI','remember choice after reload','Chinese round trip','mobile width','personal names and memories unchanged','draft preserved','canonical select values unchanged','memory saved in English UI'],errors,failures}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
