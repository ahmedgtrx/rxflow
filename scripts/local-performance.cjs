const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const {readFile} = require('node:fs/promises');
const http = require('node:http');
const path = require('node:path');
const {setTimeout: delay} = require('node:timers/promises');

// Run from repository root with Playwright installed or PLAYWRIGHT_PATH pointing to it.
// Optional CHROMIUM_PATH and RUNS. BASELINE=89efbac alternates the two changed
// files against that revision while preserving all other local edits.
const baseline = new Map();
if (process.env.BASELINE) {
  const {execFileSync} = require('node:child_process');
  for (const file of ['library.html', 'js/practice/practice.js']) {
    baseline.set(file, execFileSync('git',['show',process.env.BASELINE+':'+file]));
  }
}
let variant = 'current';

function mockAccount() {
  window.calls = [];
  const user = {id:'fixture', semester:'402', migrated_at:'2025-01-01'};
  function query(name) {
    const chain = new Proxy({}, {get(_, key) {
      if (key === 'then') return resolve => {
        calls.push(name);
        const data = name === 'profiles' ? user : name.startsWith('is_') ? false : [];
        setTimeout(() => resolve({data, error:null}), 60);
      };
      return () => chain;
    }});
    return chain;
  }
  window.supabase = {createClient: () => ({
    auth:{getSession:async () => ({data:{session:{user}}})},
    from:query, rpc:query
  })};
}

const server = http.createServer(async (req,res) => {
  const file = decodeURIComponent(new URL(req.url,'http://localhost').pathname.slice(1));
  const type = {'.webp':'image/webp','.mp3':'audio/mpeg','.html':'text/html','.js':'text/javascript','.css':'text/css','.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon','.webmanifest':'application/manifest+json'}[path.extname(file)];
  await delay(40);
  try {
    if (!type || !/^(home.html|library.html|lecture.html|favicon.ico|manifest.webmanifest|(js|css|assets|content)\/.*)$/.test(file) || file.includes('..') || file.includes('\\')) throw Error();
    let data = variant === 'baseline' ? baseline.get(file) : undefined;
    data ??= file === 'js/mock-account.js' ? '('+mockAccount+')()' : await readFile(file);
    if (type === 'text/html') data = data.toString().replace(/https:\/\/cdn\.jsdelivr\.net[^"]+supabase\.js/,'js/mock-account.js');
    res.writeHead(200,{'Content-Type':type,'Cache-Control':'max-age=300','Content-Security-Policy':"default-src 'self' 'unsafe-inline' data: blob:"});
    res.end(data);
  } catch {res.writeHead(404); res.end();}
});

async function run(browser,mobile,iteration) {
  const context = await browser.newContext(mobile ? {viewport:{width:390,height:844},isMobile:true,hasTouch:true} : {});
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    if (mobile) await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate',{rate:3});
    await page.addInitScript(() => {
      window.readyTimes = {};
      new MutationObserver(() => {
        for (const selector of ['#calendar-body .day-column','#library-modules details','#mcq-button','.mcq-question']) {
          if (!readyTimes[selector] && document.querySelector(selector)) readyTimes[selector] = performance.now();
        }
      }).observe(document,{childList:true,subtree:true});
    });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => {if (!r.ok()) errors.push(r.url())});
    async function measure(label,url,selector) {
      if (url) await page.goto('http://127.0.0.1:'+server.address().port+'/'+url,{waitUntil:'commit'});
      else await page.evaluate(() => { window.startQuiz = performance.now(); document.querySelector('#mcq-button').click(); });
      await page.waitForSelector(selector);
      const result = await page.evaluate(([quiz,selector]) => {
        const start = quiz ? window.startQuiz : 0;
        const assets = performance.getEntriesByType('resource').filter(e=>e.startTime>=start);
        return {ms:Math.round(readyTimes[selector]-start),network:assets.filter(e=>e.transferSize).length,
          cached:assets.filter(e=>!e.transferSize).length,db:quiz ? [] : calls,
          content:assets.filter(e=>e.name.includes('/content/')).map(e=>e.name.split('/').pop()),
          questions:document.querySelectorAll('.mcq-question').length};
      },[!url,selector]);
      if (label === 'mcq' && result.questions !== 3) throw Error('Unexpected fixture question count');
      if (label !== 'mcq' && result.content.includes('mcqs.js')) throw Error('Unexpected eager bank load');
      console.log(JSON.stringify({variant,mobile,iteration,label,...result}));
    }
    try {
      await measure('home','home.html','#calendar-body .day-column');
      await measure('library','library.html','#library-modules details');
      await measure('lecture','lecture.html?id=402-med402-1-009','#mcq-button');
      await measure('mcq',null,'.mcq-question');
      await measure('return','library.html','#library-modules details');
    } catch(e) {console.error(errors,await page.locator('body').innerText().then(s=>s.slice(-300))); throw e;}
    if (errors.length) throw Error(errors.join(', '));
  } finally {await context.close();}
}

(async () => {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    server.listen(0,'127.0.0.1');
    await require('node:events').once(server,'listening');
    for (let i=0;i<Number(process.env.RUNS||5);i++) {
      const variants = baseline.size ? ['baseline','current'] : ['current'];
      if (i % 2) variants.reverse();
      for (const mobile of [false,true]) {
        for (variant of variants) await run(browser,mobile,i);
      }
    }
  } finally {server.close(); await browser.close();}
})();

