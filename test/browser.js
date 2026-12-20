const {chromium}=require('playwright'), assert=require('node:assert/strict'), path=require('node:path');
const {doctor}=require('../app/checks');
const sample={hdmi:2,input:'Console',width:3840,height:2160,hz:60,hdr:'HDR10',chroma:'4:2:2',bits:10,allm:true,vrr:false,hdcp:'2.3',pictureMode:'Game',colorimetry:'BT.2020'};
function flags(s,p){return doctor.assess(s,p).filter(x=>x.target).map(x=>x.status)}
assert.deepEqual(flags({...sample,hz:119.88,vrr:true},'game'),['pass','pass','pass']);
assert.deepEqual(flags({...sample,hz:23.98},'film'),['pass','pass','pass']);
assert.deepEqual(flags({...sample,hz:59.94,chroma:'RGB'},'pc'),['pass','pass','pass']);
const lost={hdmi:2,input:'Recorder',width:null,height:null,hz:null,hdr:'SDR',vrr:true};
for (const profile of doctor.profiles) {
 for (const missing of [lost,{}, {...lost,width:0,height:0,hz:0}, {...lost,width:3840,hz:-1}]) {
  assert.deepEqual(doctor.assess(missing,profile),[]);
 }
}
assert.deepEqual(flags({...lost,hz:60,vrr:null},'game'),['unknown','check','unknown']);
assert.deepEqual(flags({...lost,width:3840,height:2160,vrr:null},'game'),['pass','unknown','unknown']);
assert.deepEqual(flags(sample,'game'),['pass','check','check']);
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
 const page=await browser.newPage({viewport:{width:1920,height:1080}});
 const errors=[];
 page.on('pageerror',e=>errors.push(e));
 let signal=sample, statsCalls=0;
 let stats={ok:true,app_id:'com.webos.app.hdmi2',picture:{mode:'Standard'}};
 await page.route('http://localhost:8080/api/**',r=>{
   assert.equal(r.request().method(),'GET');
   if(r.request().url().endsWith('/stats')){
     statsCalls++;
     return r.fulfill({headers:{'access-control-allow-origin':'*'},status:stats?200:503,json:stats||{}});
   }
   return r.fulfill({headers:{'access-control-allow-origin':'*'},json:r.request().url().endsWith('/signal')?{ok:true,signal}:{values:{profile:'game'}}});
 });
 await page.goto('file://'+path.resolve('app/index.html'));
 await page.waitForSelector('#rows button');
 const text=id=>page.locator('#'+id).textContent();
 assert.match(await text('summary'),/2 to check/);
 await page.locator('#panel').screenshot({path:'dist/preview.png'});
 for(let i=0;i<4;i++){
  for(let j=0;j<10;j++){
   await page.keyboard.press('ArrowDown');
   assert.ok(await page.evaluate(()=>document.querySelector('#tip').getBoundingClientRect().bottom<document.querySelector('footer').getBoundingClientRect().top),await text('tip'));
  }
  await page.keyboard.press('ArrowRight');
 }
 const modeValue=page.locator('#rows button').filter({hasText:'Picture mode'}).locator('span');
 assert.equal(await modeValue.textContent(),'Game');
 assert.equal(statsCalls,0);
 signal={...sample,hz:24,hdr:'SDR',pictureMode:null};
 async function refreshMode(expected){
   const previous=statsCalls;
   await page.keyboard.press('Enter');
   await page.waitForFunction(v=>Array.from(document.querySelectorAll('#rows button')).some(
     b=>b.textContent.includes('Picture mode') && b.querySelector('span').textContent===v),expected,{timeout:2000});
   assert.equal(statsCalls,previous+1);
 }
 await refreshMode('Standard');
 stats.app_id='com.webos.app.hdmi1';
 await refreshMode('Unknown');
 stats.app_id='com.webos.app.hdmi2';
 stats.picture.mode='Cinema';
 await refreshMode('Cinema');
 stats=null;
 await refreshMode('Unknown');
 const count=statsCalls;
 signal=lost;
 await page.keyboard.press('Enter');
 await page.waitForSelector('text=HDMI signal unverified',{timeout:2500});
 await page.locator('#panel').screenshot({path:'dist/unverified.png'});
 for(let i=0;i<4;i++){
   assert.equal(await page.locator('#rows button').count(),0);
   assert.doesNotMatch(await text('summary'),/matched/);
   await page.keyboard.press('ArrowRight');
 }
 signal={...sample,hz:119.88,vrr:true};
 await page.waitForSelector('text=3 matched',{timeout:8000});
 assert.equal(await page.locator('.pass').count(),3);
 assert.equal(statsCalls,count);
 signal={input:'Glasshouse Home',hdmi:null};
 await page.keyboard.press('Enter');await page.waitForSelector('#message');
 assert.match(await text('message'),/Choose/);
 assert.match(await text('body'),/Glasshouse dashboard.*Apps → Add-ons → HDMI Doctor.*Open.*remote shortcut/);
 assert.ok(await page.evaluate(()=>document.querySelector('#body').getBoundingClientRect().bottom<document.querySelector('aside').getBoundingClientRect().top));
 await page.locator('#panel').screenshot({path:'dist/dashboard.png'});
 signal=null;await page.keyboard.press('Enter');await page.waitForSelector('text=Signal unavailable');
 signal={hdmi:1};await page.evaluate(()=>{window.PalmSystem={launchParams:'{"action":"film"}'};document.dispatchEvent(new Event('webOSRelaunch'))});
 await page.waitForSelector('text=HDMI signal unverified');assert.match(await text('label'),/Film/);
 await page.evaluate(()=>{window.close=()=>window.closedTest=true;document.dispatchEvent(new KeyboardEvent('keydown',{keyCode:461}))});
 assert.equal(await page.evaluate(()=>window.closedTest),true);
 assert.deepEqual(errors,[]);
 console.log('Checks and browser scenarios passed');
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
