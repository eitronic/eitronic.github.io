// Run against a local static server. All GitHub responses in this test are simulated.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch();
  try {
    const p=await browser.newPage({viewport:{width:320,height:780},isMobile:true,hasTouch:true});
    p.setDefaultTimeout(4500);
    let state={schema_version:1,timezone:'America/New_York',updated_at:null,commitments:[],records:[]};
    let sha=1, writes=0,owner=false,allow=true;
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    await p.route('https://api.github.com/**',async route=>{
      const req=route.request();
      const response=json=>route.fulfill({json});
      if(req.url().endsWith('/user')) return response({id:owner?365788686:0,login:'eitronic'});
      assert.ok(req.url().includes('/repos/eitronic/accountability-data/contents/public.json'));
      if(req.method()==='GET') return response({sha:String(sha),encoding:'base64',content:Buffer.from(JSON.stringify(state)).toString('base64')});
      if(!allow) return route.fulfill({status:403});
      const body=req.postDataJSON();
      if(body.sha!==String(sha)) return route.fulfill({status:409});
      state=JSON.parse(Buffer.from(body.content,'base64'));
      assert.equal(body.branch,'main');
      assert(!JSON.stringify(body).includes('github_pat_'));
      writes++;
      return response({content:{sha:String(++sha)}});
    });
    const click=sel=>p.locator(sel).first().click();
    const wait=msg=>p.locator('#status').filter({hasText:msg}).waitFor();
    const save=async sel=>{await click(sel);await wait('Saved to GitHub')};
    const login=async()=>{
      await p.fill('#key','github_pat_simulated');
      await click('#sign');
    };
    await p.goto('http://127.0.0.1:8029/check-in/');
    await login();await wait('not the owner');
    assert.equal(await p.isVisible('#editor'),false);
    owner=true;
    await login();await wait('Signed in');
    await click('#add');await p.fill('#label','Reading 📚');
    await p.fill('#start','2025-01-01');
    await save('#publish');
    assert.equal(state.commitments[0].label,'Reading 📚');
    const box='.check input';
    await save(box);assert.equal(state.records[0].status,'done');
    await save(box);assert.equal(state.records.length,0);
    await click('#prev');await save('.check button');
    assert.equal(state.records[0].status,'missed');
    await save(box);assert.equal(state.records[0].status,'done');
    await click('#now');sha++;
    await click(box);await wait('file changed');
    assert.equal(await p.isChecked(box),false);
    await click('#reload');await wait('Signed in');
    allow=false;await click(box);await wait('Access denied');
    assert.equal(state.records.length,1);allow=true;
    for(const [type,target] of [['weekly_target',3],['monthly_target',19]]) {
      await click('.manage button');await p.selectOption('#type',type);
      await p.fill('#target',String(target));await save('#publish');
      assert.equal(state.commitments.at(-1).schedule.target,target);
      assert.equal(state.records.length,1);
    }
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert(await p.evaluate(()=>!localStorage.length&&!sessionStorage.length&&!document.cookie));
    p.once('dialog',d=>d.accept());await save('.manage button:last-child');
    assert.equal(await p.locator('.manage').count(),0);
    await click('#prev');await save(box);
    assert.equal(state.records.length,0);
    await click('#out');await wait('Signed out');
    assert.equal(await p.isVisible('#editor'),false);
    assert.equal(await p.inputValue('#key'),'');
    assert.deepEqual(errors,[]);
    console.log('Editor passed at 320px with simulated API,',writes,'successful writes, owner checks, conflict handling, retirement, correction and sign-out.');
  } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
