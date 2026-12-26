// Testy hry: spuštění `node tests/bum.spec.js` (potřebuje Playwright a Chromium).
// Hra je jeden soubor index.html, testy ji otevírají přes file:// a sahají do jejích globálních proměnných.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');

let pass = 0, fail = 0;
function check(name, cond) {
  if (cond) { pass++; console.log('ok   ' + name); }
  else { fail++; console.log('FAIL ' + name); }
}

async function launch() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 420, height: 760 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(URL);
  await page.waitForTimeout(300);
  return { browser, page, errors };
}

// Otevře režim Bum; pokud se zobrazí úvodní obrazovka, klepne na Hrát.
async function openBum(page) {
  await page.click('#mFree');
  if (await page.isVisible('#go')) await page.click('#go');
  await page.waitForTimeout(150);
}

// Balonek postavený ručně (nezávisle na makeBalloon), stojí na místě.
const MK = `(o)=>({x:o.x,dx:o.x,y:o.y,r:30,rx:30,ry:30,i:o.i,sk:!!o.sk,jk:!!o.jk,bm:!!o.bm,zp:!!o.zp,ar:!!o.ar,fr:!!o.fr,ch:!!o.ch,sh:'round',vy:0,ph:0,sw:0})`;

// Skutečné kliknutí myší na střed balonku v plátně.
async function clickAt(page, x, y) {
  const r = await page.evaluate(() => { const b = cv.getBoundingClientRect(); return { x: b.left, y: b.top }; });
  await page.mouse.click(r.x + x, r.y + y);
  await page.waitForTimeout(60);
}

async function praskaniRegrese() {
  const { browser, page, errors } = await launch();
  await page.click('#mPop');
  await page.click('#go');
  await page.evaluate(() => { pauseT = 0; spawnT = 1e9; forced = 0; $('modal').classList.remove('show'); });
  check('praskani: spusteno', await page.evaluate(() => mode === 'pop' && state === 'play'));

  const setup = (list, sc) => page.evaluate(([list, sc, MK]) => {
    const mk = eval(MK); balloons = list.map(mk); score = sc; target = 0; limit = 8;
  }, [list, sc, MK]);

  await setup([{ x: 210, y: 300, i: 0 }], 5);
  await clickAt(page, 210, 300);
  check('praskani: spravna barva +1', await page.evaluate(() => score === 6 && balloons.length === 0));

  await setup([{ x: 210, y: 300, i: 1 }], 5);
  await clickAt(page, 210, 300);
  check('praskani: spatna barva -1', await page.evaluate(() => score === 4 && balloons.length === 0));

  await setup([{ x: 210, y: 300, i: 7, sk: true }], 5);
  await clickAt(page, 210, 300);
  check('praskani: lebka pulí skore (5 -> 2)', await page.evaluate(() => score === 2));

  await setup([{ x: 100, y: 200, i: 0 }, { x: 200, y: 200, i: 0 }, { x: 300, y: 200, i: 0 }, { x: 210, y: 400, i: 7, jk: true }], 5);
  await clickAt(page, 210, 400);
  check('praskani: ruzovy znici tri spravne barvy (+3)', await page.evaluate(() => score === 8 && balloons.length === 0));

  await setup([{ x: 210, y: 300, i: 1 }], 0);
  await clickAt(page, 210, 300);
  check('praskani: pod nulu = konec hry', await page.evaluate(() => state === 'over'));

  const sp = await page.evaluate(() => { balloons = []; spawn(); const b = balloons[0]; return { n: balloons.length, ok: b && b.r > 0 && b.y > H && b.rx > 0 && b.ry > 0 && b.vy > 0 && typeof b.i === 'number' }; });
  check('praskani: spawn() vytvori jeden balonek pod spodnim okrajem', sp.n === 1 && sp.ok);

  check('praskani: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

async function spolecneFunkce() {
  const { browser, page, errors } = await launch();
  check('spolecne: makeBalloon existuje', await page.evaluate(() => typeof makeBalloon === 'function'));
  check('spolecne: hitBalloon existuje', await page.evaluate(() => typeof hitBalloon === 'function'));
  const r = await page.evaluate(() => {
    const a = makeBalloon({ i: 2, sh: 'round', x: 100, y: 100 });
    const s = makeBalloon({ i: 0, sh: 'oval', x: 1, y: 1, scale: .5 });
    return { roundRx: a.rx === a.r, rPositive: a.r > 0, smallFlag: s.small === true, normalSmall: !a.small, sx: a.x, sy: a.y };
  });
  check('spolecne: kulaty balonek ma rx===r', r.roundRx && r.rPositive);
  check('spolecne: scale<1 oznaci small', r.smallFlag && r.normalSmall);
  check('spolecne: makeBalloon bere x a y', r.sx === 100 && r.sy === 100);
  const h = await page.evaluate(() => {
    balloons = [makeBalloon({ i: 0, sh: 'round', x: 200, y: 300 }), makeBalloon({ i: 1, sh: 'round', x: 200, y: 300 })];
    balloons.forEach(b => { b.dx = b.x; b.vy = 0; b.sw = 0; });
    return { top: hitBalloon(200, 300), none: hitBalloon(-999, -999) };
  });
  check('spolecne: hitBalloon vraci nejvyssi balonek', h.top === 1);
  check('spolecne: hitBalloon mimo = -1', h.none === -1);
  check('spolecne: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Postaví balonky na místa (stojí), vypne běžné vytváření nových a vrátí je.
const putBalloons = (page, list) => page.evaluate(([list, MK]) => {
  const mk = eval(MK); balloons = list.map(mk); spawnT = 1e9;
}, [list, MK]);

async function bumMenuAPocitadlo() {
  const { browser, page, errors } = await launch();
  const has = await page.$('#mFree');
  check('bum: tlacitko #mFree existuje', !!has);
  if (!has) { await browser.close(); return; }
  const info = await page.evaluate(() => {
    const t = $('mFree').textContent;
    const pos = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    return { emoji: t.includes('💥'), name: t.includes('Bum'), order: pos($('mInf'), $('mFree')) && pos($('mFree'), $('gear')) };
  });
  check('bum: tlacitko ma 💥 a text Bum', info.emoji && info.name);
  check('bum: tlacitko je mezi Foukanim a Nastavenim', info.order);

  await page.evaluate(() => localStorage.setItem('balonky-bestFree', '12'));
  await openBum(page);
  await page.waitForTimeout(200);
  const st = await page.evaluate(() => ({
    mode, state, cls: document.body.className,
    hud: getComputedStyle($('hud')).display, fc: getComputedStyle($('fcount')).display,
    fcText: $('fcount').textContent, fbText: $('fbest').textContent,
    home: getComputedStyle($('home')).display
  }));
  check('bum: po startu mode=free a state=play', st.mode === 'free' && st.state === 'play' && st.cls === 'free');
  check('bum: pravidla Praskani (#hud) jsou skryta', st.hud === 'none');
  check('bum: pocitadlo viditelne s textem 🎈 0', st.fc !== 'none' && st.fcText === '🎈 0');
  check('bum: rekord se nacte z ulozene hodnoty', st.fbText === '🏆 12');
  check('bum: tlacitko domu je videt', st.home !== 'none');

  await putBalloons(page, [{ x: 100, y: 300, i: 0 }, { x: 210, y: 300, i: 1 }, { x: 320, y: 300, i: 2 }]);
  await clickAt(page, 100, 300); await clickAt(page, 210, 300); await clickAt(page, 320, 300);
  const c3 = await page.evaluate(() => ({ n: freeCount, t: $('fcount').textContent, left: balloons.length }));
  check('bum: 3 prasknute balonky = pocitadlo 3', c3.n === 3 && c3.t === '🎈 3' && c3.left === 0);

  await putBalloons(page, [{ x: 210, y: 300, i: 3 }]);
  await page.evaluate(() => { freeCount = 49; lastCelebrate = 0; parts = []; });
  await clickAt(page, 210, 300);
  const m = await page.evaluate(() => ({ last: lastCelebrate, parts: parts.length }));
  check('bum: oslava na 50. balonku (konfety)', m.last === 50 && m.parts >= 30);

  // rekord se ulozi a pamatuje po navratu domu
  await page.evaluate(() => { freeCount = 0; lastCelebrate = 0; freeBest = 0; });
  for (let k = 0; k < 7; k++) {
    await putBalloons(page, [{ x: 210, y: 300, i: k % 7 }]);
    await clickAt(page, 210, 300);
  }
  await Promise.all([page.waitForEvent('load'), page.click('#home')]);
  await page.waitForTimeout(200);
  check('bum: rekord 7 ulozen po navratu domu', (await page.evaluate(() => localStorage.getItem('balonky-bestFree'))) === '7');
  check('bum: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

async function bumBezUlozeni() {
  const { browser, page, errors } = await launch();
  if (!(await page.$('#mFree'))) { check('bum: bez ulozeni - tlacitko chybi', false); await browser.close(); return; }
  await openBum(page);
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('localStorage vypnut'); }; });
  await putBalloons(page, [{ x: 210, y: 300, i: 0 }]);
  await clickAt(page, 210, 300);
  await Promise.all([page.waitForEvent('load'), page.click('#home')]);
  await page.waitForTimeout(200);
  check('bum: vypnute ukladani nehodi chybu (prasknuti ani navrat domu)', errors.length === 0);
  await browser.close();
}

async function bumSpecialy() {
  const { browser, page, errors } = await launch();
  if (!(await page.$('#mFree'))) { check('specialy: tlacitko chybi', false); await browser.close(); return; }
  await openBum(page);
  await page.waitForTimeout(150);
  await page.evaluate(() => { spawnT = 1e9; balloons = []; });
  check('specialy: spawnSpecial existuje', await page.evaluate(() => typeof spawnSpecial === 'function' && typeof specialOnScreen === 'function'));
  const flags = { bomb: 'bm', pink: 'jk', bolt: 'zp', skull: 'sk', arrow: 'ar', fire: 'fr', chestnut: 'ch', magnet: 'mg', freeze: 'fz', wind: 'wd', rocket: 'rk', boot: 'bt', rainbow: 'rb', octopus: 'oc' };
  for (const kind of Object.keys(flags)) {
    const r = await page.evaluate(([kind, flag]) => {
      balloons = []; spawnSpecial(kind);
      return { n: balloons.length, f: !!balloons[0][flag], on: specialOnScreen() };
    }, [kind, flags[kind]]);
    check(`specialy: ${kind} = jeden balonek s priznakem ${flags[kind]}`, r.n === 1 && r.f && r.on);
  }
  check('specialy: na prazdnem poli neni zadny special', await page.evaluate(() => { balloons = []; return specialOnScreen() === false; }));

  const interval = await page.evaluate(() => {
    balloons = []; freeSince = 0; nextSpecial = 12; freeSpecials = 0;
    const kinds = new Set();
    for (let k = 0; k < 1000; k++) {
      spawnFree();
      balloons.forEach(b => { if (b.bm) kinds.add('bm'); if (b.jk) kinds.add('jk'); if (b.zp) kinds.add('zp'); if (b.sk) kinds.add('sk'); if (b.ar) kinds.add('ar'); if (b.fr) kinds.add('fr'); if (b.ch) kinds.add('ch'); if (b.mg) kinds.add('mg'); if (b.fz) kinds.add('fz'); if (b.wd) kinds.add('wd'); if (b.rk) kinds.add('rk'); if (b.bt) kinds.add('bt'); if (b.rb) kinds.add('rb'); if (b.oc) kinds.add('oc'); });
      balloons = [];
    }
    return { n: freeSpecials, kinds: kinds.size };
  });
  check('specialy: za 1000 balonku je 71 az 100 specialnich (interval 10 az 14)', interval.n >= 71 && interval.n <= 100);
  check('specialy: objevi se vsech 14 druhu', interval.kinds === 14);

  const never = await page.evaluate(() => {
    balloons = []; freeSince = 0; nextSpecial = 10; let max = 0;
    for (let k = 0; k < 200; k++) { spawnFree(); max = Math.max(max, balloons.filter(b => b.bm || b.jk || b.zp || b.sk || b.ar || b.fr || b.ch || b.mg || b.fz || b.wd || b.rk || b.bt || b.rb || b.oc).length); }
    return max;
  });
  check('specialy: nikdy dva specialni najednou', never <= 1);

  // vykreslení všech čtyř bez chyby
  await page.evaluate(() => {
    balloons = []; ['bomb', 'pink', 'bolt', 'skull', 'arrow', 'fire', 'chestnut', 'magnet', 'freeze', 'wind', 'rocket', 'boot', 'rainbow', 'octopus'].forEach((k, n) => { spawnSpecial(k); const b = balloons[n]; b.x = 18 + n * 28; b.y = 300; b.vy = 0; });
  });
  await page.waitForTimeout(300);
  check('specialy: vykresleni vsech deviti bez chyby', errors.length === 0);
  await browser.close();
}

async function bumEfekty() {
  const { browser, page, errors } = await launch();
  if (!(await page.$('#mFree'))) { check('efekty: tlacitko chybi', false); await browser.close(); return; }
  await openBum(page);
  await page.waitForTimeout(150);
  const scene = (list) => page.evaluate(([list, MK]) => {
    const mk = eval(MK); spawnT = 1e9; freeCount = 0; lastCelebrate = 0; chainQ = []; flashes = []; rings = []; shake = 0; poison = []; arrows = []; fires = []; waves = []; chestnuts = []; parts = [];
    balloons = list.map(o => Object.assign(mk(o), o.small ? { small: true } : {})); return { W, H };
  }, [list, MK]);
  const idx = (pred) => page.evaluate((p) => balloons.findIndex(eval(p)), pred);

  check('efekty: funkce existuji', await page.evaluate(() => ['bombBlast', 'bombRadius', 'chainPink', 'boltStrike', 'arrowBurst', 'arrowStep', 'fireStart', 'fireStep', 'burnStep', 'waveStep', 'waveFront', 'waveDraw', 'chestnutStart', 'chestnutStep', 'skullCloud', 'poisonStep', 'zapSnd', 'popPlain'].every(n => typeof window[n] === 'function')));

  // --- bomba
  let d = await scene([]);
  const R = await page.evaluate(() => bombRadius()), cxm = Math.round(d.W / 2), cym = Math.round(d.H / 2);
  check('bomba: dosah je aspon 35 % kratsi strany obrazovky (zasahne vic balonku)', R >= .35 * Math.min(d.W, d.H));
  // rázová vlna se šíří od bomby ven; balonky zanikají, když k nim vlna dorazí (blízké dřív než vzdálené)
  await scene([{ x: cxm, y: cym, i: 0, bm: true }, { x: Math.round(cxm + .5 * R), y: cym, i: 1 }, { x: Math.round(cxm + .9 * R), y: cym, i: 2 }, { x: Math.round(cxm - 1.5 * R), y: cym, i: 3 }]);
  const wave = await page.evaluate(() => {
    popFree(0);
    const snap = { waves: waves.length, R: waves[0] && waves[0].R, left: balloons.length };
    return new Promise(res => {
      const near = balloons.find(b => b.i === 1), far = balloons.find(b => b.i === 2);
      let tn = null, tf = null; const t0 = performance.now();
      const tick = () => {
        const t = performance.now() - t0;
        if (tn === null && !balloons.includes(near)) tn = t;
        if (tf === null && !balloons.includes(far)) tf = t;
        if ((tn !== null && tf !== null) || t > 3000) res({ snap, tn, tf }); else requestAnimationFrame(tick);
      };
      tick();
    });
  });
  check('bomba: vznikne jedna razova vlna s dosahem bombRadius()', wave.snap.waves === 1 && wave.snap.R === R);
  check('bomba: hned po vybuchu balonky jeste stoji (vlna se teprve sisi)', wave.snap.left === 3);
  check('bomba: vlna dorazi nejdriv k blizkemu balonku, pozdeji ke vzdalenejsimu', wave.tn !== null && wave.tf !== null && wave.tn < wave.tf);
  check('bomba: vlna dobehne do 1,5 s', wave.tf !== null && wave.tf <= 1500);
  await page.waitForFunction(() => waves.length === 0, null, { timeout: 5000 });
  let r = await page.evaluate(() => ({ left: balloons.map(b => b.i), n: freeCount }));
  check('bomba: mimo dosah vlny balonek zustal', r.left.length === 1 && r.left[0] === 3);
  check('bomba: pocita bombu a dva zasazene (3)', r.n === 3);

  // vlna se kreslí jako prstenec na čele vlny a nepřesahuje dosah
  const wd = await page.evaluate(() => {
    balloons = []; waves = [{ x: 200, y: 300, R: 100, age: .25, L: .5, eligible: [] }];
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
    const f = waveFront(waves[0]);
    waveDraw();
    const a = (x, y) => cx.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data[3];
    const out = { f, ring: a(200 + f, 300) > 0, beyond: a(200 + 130, 300) === 0, ahead: f > 50 && f < 100 };
    waves = []; cx.clearRect(0, 0, W, H);
    return out;
  });
  check('bomba: prstenec vlny je nakresleny na cele vlny', wd.ring && wd.ahead);
  check('bomba: za dosahem vlny nic nepresahuje', wd.beyond);

  // bomba částečně mimo obrazovku nezničí balonek úplně mimo plochu
  await scene([{ x: 210, y: -15, i: 0, bm: true }, { x: 210, y: 20, i: 1 }, { x: 210, y: -75, i: 2 }]);
  await page.evaluate(() => popFree(0));
  await page.waitForFunction(() => waves.length === 0, null, { timeout: 5000 });
  r = await page.evaluate(() => ({ n: freeCount, left: balloons.map(b => b.i) }));
  check('bomba u okraje: viditelny soused zničen, balonek mimo plochu zustal a nepocita se', r.n === 2 && r.left.length === 1 && r.left[0] === 2);

  // --- ruzovy
  d = await scene([{ x: 210, y: 300, i: 0, jk: true }, { x: 80, y: 200, i: 1 }, { x: 340, y: 200, i: 2 }, { x: 80, y: 420, i: 3 }, { x: 340, y: 420, i: 4 }, { x: 210, y: -60, i: 5 }]);
  await page.evaluate(() => { window.__cg = 0; const o = congrats; window.congrats = function () { window.__cg++; return o.apply(this, arguments); }; });
  await page.evaluate(() => popFree(0));
  await page.waitForFunction(() => chainQ.length === 0, null, { timeout: 8000 });
  r = await page.evaluate(() => ({ left: balloons.map(b => b.i), n: freeCount, cg: window.__cg }));
  check('ruzovy: zustal jen balonek mimo plochu', r.left.length === 1 && r.left[0] === 5);
  check('ruzovy: pocita ruzovy a 4 viditelne (5)', r.n === 5);
  check('ruzovy: fanfara zahrana jednou', r.cg === 1);

  // --- blesk: svisle i vodorovne
  await scene([{ x: 210, y: 300, i: 0, zp: true }, { x: 80, y: 300, i: 1 }, { x: 340, y: 300, i: 2 }, { x: 210, y: 500, i: 3 }, { x: 210, y: 120, i: 4 }, { x: 100, y: 450, i: 5 }]);
  await page.evaluate(() => popFree(0));
  r = await page.evaluate(() => ({ left: balloons.map(b => b.i), n: freeCount, fl: flashes.length, v: !!(flashes[0] && flashes[0].pts2) }));
  check('blesk: zniceni jsou ve vodorovnem i svislem pruhu, mimo kriz zustal', r.left.length === 1 && r.left[0] === 5);
  check('blesk: pocita blesk a 4 zasazene (5)', r.n === 5);
  check('blesk: zablesk je vodorovny i svisly', r.fl >= 1 && r.v);

  // --- šipky: osm směrů, propíchnou vše v cestě
  await scene([{ x: 210, y: 350, i: 0, ar: true },
    { x: 270, y: 350, i: 1 }, { x: 370, y: 350, i: 2 }, { x: 90, y: 350, i: 3 }, { x: 210, y: 200, i: 4 }, { x: 210, y: 500, i: 5 },
    { x: 300, y: 260, i: 6 }, { x: 120, y: 440, i: 7 }, { x: 330, y: 170, i: 0 }, { x: 210, y: -60, i: 1 }]);
  await page.evaluate(() => popFree(0));
  r = await page.evaluate(() => ({ arrows: arrows.length, n: freeCount }));
  check('sipky: osm sipek vystreli', r.arrows === 8);
  await page.waitForTimeout(1400);
  r = await page.evaluate(() => ({ left: balloons.map(b => Math.round(b.x) + ',' + Math.round(b.y)).sort(), n: freeCount, arrows: arrows.length }));
  check('sipky: propichnou vsech 7 balonku na paprscich (i dva v rade), mimo drahu a mimo plochu zustanou', JSON.stringify(r.left) === JSON.stringify(['210,-60', '330,170']));
  check('sipky: pocita sipkovy balonek a 7 zasazenych (8)', r.n === 8);
  check('sipky: po opusteni obrazovky sipky zmizi', r.arrows === 0);

  // --- oheň: plamínek stoupá jen nahoru a zapaluje
  await scene([{ x: 210, y: 500, i: 0, fr: true }]);
  await page.evaluate(() => popFree(0));
  r = await page.evaluate(() => ({ n: fires.length, c: freeCount, near: fires[0] && Math.hypot(fires[0].x - 210, fires[0].y - 500) < 30, vx: fires[0] && fires[0].vx, vy: fires[0] && fires[0].vy, L: fires[0] && fires[0].L }));
  check('ohen: po prasknuti vznikne jeden plaminek na miste balonku', r.n === 1 && r.near && r.c === 1);
  const dirs = await page.evaluate(() => {
    const out = [];
    for (let k = 0; k < 40; k++) { fires = []; balloons = []; spawnSpecial('fire'); popFree(balloons.findIndex(b => b.fr)); out.push([fires[0].vx, fires[0].vy]); }
    fires = [];
    return out;
  });
  const deg = ([vx, vy]) => Math.abs(Math.atan2(vx, -vy)) * 180 / Math.PI;
  check('ohen: plaminek vzdy leti nahoru (40 vystrelu) a rychle (aspon 340 px/s celkove)', dirs.every(d => d[1] < 0 && Math.hypot(d[0], d[1]) >= 340));
  check('ohen: odchylka od svislice je nejvyse 81 stupnu', dirs.every(d => deg(d) <= 81));
  check('ohen: letí vyrazne do stran (prumerna vodorovna rychlost aspon 130 px/s)', dirs.reduce((a, d) => a + Math.abs(d[0]), 0) / dirs.length >= 130);
  check('ohen: leti i sikmo do stran (doleva i doprava)', Math.min(...dirs.map(d => d[0])) < -100 && Math.max(...dirs.map(d => d[0])) > 100);
  check('ohen: plaminek ma omezeny zivot (2 az 5 s)', r.L >= 2 && r.L <= 5);
  await scene([{ x: 210, y: 500, i: 0, fr: true }]);
  await page.evaluate(() => popFree(0));
  const moved = await page.evaluate(() => new Promise(res => {
    const f = fires[0]; const y0 = f.y, x0 = f.x;
    setTimeout(() => res({ dy: y0 - f.y, dist: Math.hypot(f.x - x0, f.y - y0) }), 300);
  }));
  check('ohen: za 0,3 s preleti aspon 70 px a stoupa', moved.dist >= 70 && moved.dy > 0);
  const dirChange = await page.evaluate(() => {
    fires = [{ x: 200, y: 400, vx: 0, vy: -560, r: 22, age: 0, L: 5, tt: 0 }];
    fireStep(.016);
    const f = fires[0], sp = Math.hypot(f.vx, f.vy);
    let always = true;
    fires = [{ x: 200, y: 600, vx: 100, vy: -500, r: 22, age: 0, L: 5, tt: .1 }];
    for (let k = 0; k < 150; k++) { fireStep(.016); if (!fires.length) break; if (fires[0].vy >= 0) always = false; }
    return { timer: f.tt > 0, sp, up: f.vy < 0 && Math.abs(Math.atan2(f.vx, -f.vy)) * 180 / Math.PI <= 81, always };
  });
  check('ohen: po uplynuti casovace zmeni smer, zustane nahoru a rychly', dirChange.timer && dirChange.up && dirChange.sp >= 340);
  check('ohen: behem 150 kroku nikdy neleti dolu', dirChange.always);
  const sideBounce = await page.evaluate(() => { balloons = []; fires = [{ x: 5, y: 300, vx: -250, vy: -400, r: 22, age: 0, L: 5, tt: 99 }]; fireStep(.016); return fires[0].vx > 0 && fires[0].vy < 0; });
  check('ohen: odrazi se od bocni steny a stoupa dal', sideBounce);

  // plamen zapálí dost balonků: průměr z 400 pokusů při 10 náhodně rozmístěných balonkách (dřívější nastavení dávalo asi 2,4)
  const coverage = await page.evaluate(() => {
    spawnT = 1e9; let sum = 0; const T = 400;
    for (let t = 0; t < T; t++) {
      balloons = []; parts = []; fires = [];
      for (let k = 0; k < 10; k++) { const o = makeBalloon({ i: 0, sh: 'round', x: 35 + Math.random() * (W - 70), y: 60 + Math.random() * (H - 120) }); o.r = o.rx = o.ry = 30; o.vy = 0; o.sw = 0; o.dx = o.x; balloons.push(o); }
      fireStart({ dx: 60 + Math.random() * (W - 120), y: H * (.5 + Math.random() * .45) });
      let n = 0; while (fires.length && n < 900) { fireStep(.016); n++; }
      sum += balloons.filter(b => b.burn !== undefined).length;
    }
    balloons = []; parts = []; fires = [];
    return sum / T;
  });
  check(`ohen: plamen zapali v prumeru aspon 2,9 z 10 balonku (naměřeno ${coverage.toFixed(2)})`, coverage >= 2.9);

  // dotčený balonek se zapálí (chvíli hoří), pak praskne a započítá se; vzdálený přežije bez ohně
  await scene([{ x: 230, y: 300, i: 1 }, { x: 330, y: 560, i: 2 }]);
  await page.evaluate(() => { fires = [{ x: 200, y: 300, vx: 0, vy: 0, r: 22, age: 0, L: 5 }]; });
  await page.waitForTimeout(80);
  r = await page.evaluate(() => ({ n: balloons.length, burning: balloons.filter(b => b.burn > 0).map(b => b.i), c: freeCount }));
  check('ohen: dotceny balonek se zapali (hori, jeste nepraskl, zatim nepocita)', r.n === 2 && r.burning.length === 1 && r.burning[0] === 1 && r.c === 0);
  await page.waitForTimeout(600);
  r = await page.evaluate(() => ({ left: balloons.map(b => b.i), c: freeCount }));
  check('ohen: po dohoreni balonek praskne a pocita se, vzdaleny zustal', r.left.length === 1 && r.left[0] === 2 && r.c === 1);

  // dva plamínky na jednom balonku = zapáleno a započteno jednou
  await scene([{ x: 200, y: 300, i: 1 }]);
  await page.evaluate(() => { fires = [{ x: 190, y: 300, vx: 0, vy: 0, r: 22, age: 0, L: 5 }, { x: 215, y: 300, vx: 0, vy: 0, r: 22, age: 0, L: 5 }]; });
  await page.waitForTimeout(700);
  check('ohen: dva plaminky na jednom balonku = zapocteno jednou', await page.evaluate(() => freeCount === 1 && balloons.length === 0));

  // hořící balonek, který hráč klepne, se nezapočítá dvakrát
  await scene([{ x: 200, y: 300, i: 1 }]);
  await page.evaluate(() => { fires = [{ x: 200, y: 300, vx: 0, vy: 0, r: 22, age: 0, L: 5 }]; });
  await page.waitForTimeout(80);
  await page.evaluate(() => popFree(0));
  await page.waitForTimeout(600);
  check('ohen: horici balonek klepnuty hracem se nezapocte dvakrat', await page.evaluate(() => freeCount === 1 && balloons.length === 0));

  // plamínek mizí nahoře za okrajem a po skončení života; strop 3 plamínků
  const phys = await page.evaluate(() => {
    balloons = []; spawnT = 1e9;
    fires = [{ x: 200, y: 10, vx: 0, vy: -560, r: 22, age: 0, L: 5 }];
    fireStep(.1);
    const topGone = fires.length === 0;
    fires = [{ x: 200, y: 300, vx: 0, vy: 0, r: 22, age: 0, L: .01 }];
    fireStep(.05);
    const lifeGone = fires.length === 0;
    fires = []; let max = 0;
    for (let k = 0; k < 6; k++) { balloons = []; spawnSpecial('fire'); popFree(balloons.findIndex(b => b.fr)); max = Math.max(max, fires.length); }
    return { topGone, lifeGone, max };
  });
  check('ohen: plaminek zmizi nahore za okrajem obrazovky', phys.topGone);
  check('ohen: po skonceni zivota zmizi', phys.lifeGone);
  check('ohen: najednou nejvyse 3 plaminky', phys.max === 3);

  // --- kaštan: balistická křivka, odrazy od stěn, ničí vše, čeho se dotkne
  await scene([{ x: 210, y: 500, i: 0, ch: true }]);
  r = await page.evaluate(() => (popFree(0), { n: chestnuts.length, c: freeCount, vy: chestnuts[0] && chestnuts[0].vy, sp: chestnuts[0] && Math.hypot(chestnuts[0].vx, chestnuts[0].vy), near: chestnuts[0] && Math.hypot(chestnuts[0].x - 210, chestnuts[0].y - 500) < 40 }));
  check('kastan: po prasknuti vznikne jeden kastan na miste balonku', r.n === 1 && r.c === 1 && r.near);
  check('kastan: je vystrelen nahoru (vy < 0) rychlosti 600 az 800 px/s', r.vy < 0 && r.sp >= 600 && r.sp <= 800);
  const ball = await page.evaluate(() => {
    balloons = []; const ys = []; let signChange = false, prevVy = null;
    chestnuts = [{ x: 200, y: 400, vx: 0, vy: -500, r: 20, age: 0, L: 9, rot: 0 }];
    const c = chestnuts[0]; const y0 = c.y;
    chestnutStep(.016);
    const dvy = c.vy - (-500), dx = c.x - 200;
    let minY = c.y, risen = false, fell = false;
    for (let k = 0; k < 120; k++) { chestnutStep(.016); if (c.y < y0 - 20) risen = true; if (risen && c.vy > 0) fell = true; minY = Math.min(minY, c.y); }
    return { dvy, dx, apex: minY < y0 - 90, risen, fell };
  });
  check('kastan: gravitace zrychluje dolu (asi 1200 px/s2)', ball.dvy > 15 && ball.dvy < 24);
  check('kastan: letí po parabole (stoupne, vrchol a pak padá)', ball.apex && ball.risen && ball.fell);
  const walls = await page.evaluate(() => {
    balloons = []; const out = {};
    chestnuts = [{ x: 5, y: 300, vx: -400, vy: 0, r: 20, age: 0, L: 9, rot: 0 }]; chestnutStep(.016); out.left = chestnuts[0].vx > 0;
    chestnuts = [{ x: W - 5, y: 300, vx: 400, vy: 0, r: 20, age: 0, L: 9, rot: 0 }]; chestnutStep(.016); out.right = chestnuts[0].vx < 0;
    chestnuts = [{ x: 200, y: H - 5, vx: 0, vy: 600, r: 20, age: 0, L: 9, rot: 0 }]; chestnutStep(.016); out.floor = chestnuts[0].vy < 0 && Math.abs(chestnuts[0].vy) < 600;
    chestnuts = [{ x: 200, y: 5, vx: 0, vy: -600, r: 20, age: 0, L: 9, rot: 0 }]; chestnutStep(.016); out.ceil = chestnuts[0].vy > 0;
    // dlouhá simulace: nikdy neopustí obrazovku
    chestnuts = [{ x: 200, y: 400, vx: 500, vy: -700, r: 20, age: 0, L: 99, rot: 0 }]; let inside = true;
    for (let k = 0; k < 800; k++) { chestnutStep(.016); const c = chestnuts[0]; if (!c) break; if (c.x < 19 || c.x > W - 19 || c.y < 19 || c.y > H - 19) inside = false; }
    out.inside = inside;
    return out;
  });
  check('kastan: odrazi se od leve a prave steny', walls.left && walls.right);
  check('kastan: odrazi se od podlahy (slabeji) a od stropu', walls.floor && walls.ceil);
  check('kastan: za 800 kroku nikdy neopusti obrazovku', walls.inside);

  await scene([{ x: 230, y: 300, i: 1 }, { x: 330, y: 560, i: 2 }]);
  await page.evaluate(() => { chestnuts = [{ x: 200, y: 300, vx: 0, vy: 0, r: 22, age: 0, L: 5, rot: 0 }]; });
  await page.waitForTimeout(150);
  r = await page.evaluate(() => ({ left: balloons.map(b => b.i), n: freeCount }));
  check('kastan: dotceny balonek praskne a pocita se, vzdaleny zustal', r.left.length === 1 && r.left[0] === 2 && r.n === 1);
  await scene([{ x: 200, y: 300, i: 1 }]);
  await page.evaluate(() => { chestnuts = [{ x: 190, y: 300, vx: 0, vy: 0, r: 22, age: 0, L: 5, rot: 0 }, { x: 215, y: 300, vx: 0, vy: 0, r: 22, age: 0, L: 5, rot: 0 }]; });
  await page.waitForTimeout(150);
  check('kastan: dva kastany na jednom balonku = zapocteno jednou', await page.evaluate(() => freeCount === 1 && balloons.length === 0));
  const life = await page.evaluate(() => {
    balloons = []; chestnuts = [{ x: 200, y: 300, vx: 0, vy: 0, r: 22, age: 0, L: .01, rot: 0 }]; chestnutStep(.05); const gone = chestnuts.length === 0;
    chestnuts = []; let max = 0;
    for (let k = 0; k < 6; k++) { balloons = []; spawnSpecial('chestnut'); popFree(balloons.findIndex(b => b.ch)); max = Math.max(max, chestnuts.length); }
    chestnuts = [];
    return { gone, max };
  });
  check('kastan: po skonceni zivota zmizi', life.gone);
  check('kastan: najednou nejvyse 3 kastany', life.max === 3);

  // --- lebka: jedovaté obláčky
  await scene([{ x: 210, y: 300, i: 7, sk: true }]);
  await page.evaluate(() => popFree(0));
  r = await page.evaluate(() => ({ clouds: poison.length, n2: freeCount, sh: shake, balloons: balloons.length, okR: poison.every(c => c.r > 0 && c.L > 3), small: poison.every(c => c.r <= .05 * Math.min(W, H) + 5) }));
  check('lebka: vypusti 5 jedovatych oblacku', r.clouds === 5 && r.okR);
  check('lebka: mracky jsou mensi (polomer nejvyse 5 % kratsi strany + 5 px)', r.small);
  check('lebka: pocita jen lebku (1) a nepridava balonky', r.n2 === 1 && r.balloons === 0);
  check('lebka: zatreseni nastaveno', r.sh > 0);

  // obláček zničí balonek, který se ho dotkne, vzdálený přežije; zničené se počítají
  await scene([{ x: 200, y: 300, i: 0 }, { x: 330, y: 500, i: 1 }]);
  await page.evaluate(() => { poison = [{ x: 140, y: 300, vx: 0, vy: 0, r: 40, age: 1, L: 4, ph: 0 }]; });
  await page.waitForTimeout(250);
  r = await page.evaluate(() => ({ left: balloons.map(b => b.i), n: freeCount }));
  check('lebka: obláček zničí dotčený balonek a ten se počítá', r.left.length === 1 && r.left[0] === 1 && r.n === 1);

  // obláček časem zmizí
  await page.evaluate(() => { poison = [{ x: 50, y: 50, vx: 0, vy: 0, r: 30, age: 0, L: .3, ph: 0 }]; });
  await page.waitForTimeout(600);
  check('lebka: obláček po skončení života zmizí', await page.evaluate(() => poison.length === 0));

  // strop počtu obláčků a žádný dvojitý zápočet při více obláčcích na jednom balonku
  const cap = await page.evaluate(() => {
    poison = []; balloons = []; let max = 0;
    for (let k = 0; k < 5; k++) { spawnSpecial('skull'); popFree(balloons.findIndex(b => b.sk)); max = Math.max(max, poison.length); }
    return max;
  });
  check('lebka: opakovane vypousteni nepresahne 12 oblacku', cap === 12);
  await scene([{ x: 200, y: 300, i: 0 }]);
  await page.evaluate(() => { poison = [{ x: 190, y: 300, vx: 0, vy: 0, r: 40, age: 1, L: 4, ph: 0 }, { x: 215, y: 300, vx: 0, vy: 0, r: 40, age: 1, L: 4, ph: 0 }]; });
  await page.waitForTimeout(250);
  check('lebka: dva obláčky na jednom balonku = zapocten jednou', await page.evaluate(() => freeCount === 1 && balloons.length === 0));

  // --- rychla dvojita akce bez dvojiho zapoctu
  await scene([{ x: 210, y: 300, i: 0, jk: true }, { x: 250, y: 420, i: 1 }, { x: 330, y: 200, i: 2 }, { x: 210, y: 420, i: 3, bm: true }]);
  await page.evaluate(() => { popFree(balloons.findIndex(b => b.jk)); popFree(balloons.findIndex(b => b.bm)); });
  await page.waitForFunction(() => chainQ.length === 0 && waves.length === 0, null, { timeout: 8000 });
  r = await page.evaluate(() => ({ n: freeCount, left: balloons.length }));
  check('efekty: ruzovy a bomba po sobe = kazdy balonek prave jednou (4)', r.n === 4 && r.left === 0);

  check('efekty: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Regrese: fxDraw musí kreslit všechny druhy efektů (sníh, kapky, kruhy, obláčky, třpytky, pusinky, srdíčka).
async function fxKresleni() {
  const { browser, page, errors } = await launch();
  const r = await page.evaluate(() => {
    const px = (x, y) => cx.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data[3] > 0;
    const out = {};
    const clear = () => { cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); flakes = []; drops = []; rings = []; puffs = []; lvSparks = []; lvKisses = []; lvHearts = []; };
    clear(); flakes.push({ x: 100, y: 100, vx: 0, vy: 0, r: 5, ph: 0, age: .5, L: 6, burst: false }); fxDraw(); out.flake = px(100, 100);
    clear(); drops.push({ x: 200, y: 100, vx: 0, vy: 10, r: 6, age: .5, L: 3 }); fxDraw(); out.drop = px(200, 100);
    clear(); rings.push({ x: 200, y: 300, rx: 50, ry: 50, age: 0, L: .8, col: '#f00' }); fxDraw(); out.ring = px(250, 300);
    clear(); puffs.push({ x: 100, y: 200, vx: 0, vy: 0, r: 15, gr: 0, age: .5, L: 2, c: '#f00' }); fxDraw(); out.puff = px(100, 200);
    clear(); lvHearts.push({ x: 300, y: 200, vx: 0, vy: 0, r: 20, age: 1, L: 3, ph: 0, c: '#f00' }); fxDraw(); out.heart = px(300, 200);
    clear(); lvKisses.push({ x: 300, y: 400, vx: 0, vy: 0, rot: 0, vr: 0, s: 20, age: .5, L: 1.6 }); fxDraw(); out.kiss = px(300, 400);
    clear(); lvSparks.push({ x: 100, y: 400, vx: 0, vy: 0, r: 10, age: .5, L: 2, ph: 0 }); fxDraw(); out.spark = px(100, 400);
    clear();
    return out;
  });
  check('fx: vlocka se nakresli', r.flake);
  check('fx: kapka vody se nakresli', r.drop);
  check('fx: kruh na hladine se nakresli', r.ring);
  check('fx: obláček se nakresli', r.puff);
  check('fx: srdicko se nakresli', r.heart);
  check('fx: rtenkovy otisk se nakresli', r.kiss);
  check('fx: trpytka se nakresli', r.spark);
  check('fx: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

async function ostatniRezimy() {
  // Foukání: všech 9 běžných konců po sobě bez chyby; Nastavení se otevře podržením.
  const { browser, page, errors } = await launch();
  await page.click('#mInf');
  await page.waitForTimeout(300);
  await page.click('#go');
  await page.waitForTimeout(300);
  const n = await page.evaluate(() => endsNow().length);
  check('foukani: bezi 13 beznych konců', n === 13);
  let okAll = true;
  for (let idx = 0; idx < n; idx++) {
    await page.evaluate(() => { inf.size = .95; inf.end = undefined; });
    await page.waitForTimeout(120);
    const e = await page.evaluate(([v, n]) => {
      const r = Math.random; let first = true;
      Math.random = () => { if (first) { first = false; Math.random = r; return v; } return r(); };
      finish(); Math.random = r; return inf.end;
    }, [(idx + .5) / n, n]);
    try { await page.waitForFunction(() => inf.wait <= 0, null, { timeout: 15000 }); } catch (err) { okAll = false; }
    if (!e) okAll = false;
  }
  check('foukani: vsech 13 konců probehlo do konce', okAll);
  check('foukani: bez chyb v konzoli', errors.length === 0);
  await browser.close();

  const g = await launch();
  const box = await (await g.page.$('#gear')).boundingBox();
  await g.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await g.page.mouse.down(); await g.page.waitForTimeout(400); await g.page.mouse.up();
  check('nastaveni: kratke klepnuti neotevre', await g.page.evaluate(() => $('settings').classList.contains('hide')));
  await g.page.mouse.down(); await g.page.waitForTimeout(1800); await g.page.mouse.up();
  check('nastaveni: podrzeni otevre', await g.page.evaluate(() => !$('settings').classList.contains('hide')));
  check('nastaveni: bez chyb v konzoli', g.errors.length === 0);
  await g.browser.close();
}

async function verzeAUzkyTelefon() {
  const { browser, page, errors } = await launch();
  check('verze: VERSION je 1.10.0', await page.evaluate(() => VERSION) === '1.10.0');
  check('verze: v menu je napsano verze 1.10.0', (await page.evaluate(() => $('ver').textContent)) === 'verze 1.10.0');
  await page.setViewportSize({ width: 360, height: 640 });
  await page.waitForTimeout(300);
  const fit = await page.evaluate(() => {
    const vis = id => { const r = $(id).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth; };
    return { pop: vis('mPop'), inf: vis('mInf'), free: vis('mFree'), gear: vis('gear') };
  });
  check('uzky telefon 360x640: vsechna tlacitka menu se vejdou', fit.pop && fit.inf && fit.free && fit.gear);
  await openBum(page); await page.waitForTimeout(200);
  const hud = await page.evaluate(() => { const c = $('fcount').getBoundingClientRect(), h = $('home').getBoundingClientRect(); return c.left > h.right && c.right <= innerWidth; });
  check('uzky telefon: pocitadlo a domu se nepřekryvaji', hud);
  check('uzky telefon: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Regrese z revize: rekord se ukládá průběžně, nejen tlačítkem domů (dítě telefon zavře nebo ho systém ukončí).
async function bumRekordPrubezne() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  await page.waitForTimeout(150);
  for (let k = 0; k < 3; k++) {
    await putBalloons(page, [{ x: 210, y: 300, i: k }]);
    await clickAt(page, 210, 300);
  }
  await page.reload();
  await page.waitForTimeout(250);
  check('bum: rekord je ulozen i bez navratu domu (po zavreni hry)', (await page.evaluate(() => localStorage.getItem('balonky-bestFree'))) === '3');
  // nižší výsledek nepřepíše vyšší rekord
  await openBum(page);
  await page.waitForTimeout(150);
  await putBalloons(page, [{ x: 210, y: 300, i: 0 }]);
  await clickAt(page, 210, 300);
  await page.reload();
  await page.waitForTimeout(250);
  check('bum: nizsi vysledek neprepise vyssi rekord', (await page.evaluate(() => localStorage.getItem('balonky-bestFree'))) === '3');
  check('bum: bez chyb v konzoli (rekord)', errors.length === 0);
  await browser.close();
}

// Jedovaté obláčky z lebky vypadají jako nadýchané mráčky (širší než vysoké, zvlněný horní okraj), ne jako kulaté kuličky.
async function bumMracnaLebky() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  await page.waitForTimeout(150);
  const r = await page.evaluate(() => {
    spawnT = 1e9; balloons = [];
    poison = [{ x: 200, y: 300, vx: 0, vy: 0, r: 35, age: 1, L: 4, ph: 0 }];
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
    poisonDraw();
    const img = cx.getImageData(0, 0, Math.round(W * dpr), Math.round(H * dpr)), w = img.width;
    let minX = 1e9, maxX = -1, minY = 1e9, maxY = -1;
    for (let y = 0; y < img.height; y += 1) for (let x = 0; x < w; x += 1) if (img.data[(y * w + x) * 4 + 3] > 60) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    // horní okraj: nejvyšší neprůhledný bod v každém sloupci
    const tops = [];
    for (let x = minX; x <= maxX; x += 4) { let t = -1; for (let y = minY; y <= maxY; y++) if (img.data[(y * w + x) * 4 + 3] > 60) { t = y; break; } if (t >= 0) tops.push(t); }
    const cxp = Math.round(200 * dpr), cyp = Math.round(300 * dpr), c = img.data.slice((cyp * w + cxp) * 4, (cyp * w + cxp) * 4 + 4);
    return { wd: (maxX - minX) / dpr, ht: (maxY - minY) / dpr, bump: (Math.max(...tops) - Math.min(...tops)) / dpr, green: c[1] > c[0] && c[1] > c[2] && c[3] > 100 };
  });
  check('mracek: je sirsi nez vysoky (pomer aspon 1,3)', r.wd / r.ht >= 1.3);
  check('mracek: horni okraj je zvlneny (lalocky aspon 8 px)', r.bump >= 8);
  check('mracek: uprostred je zeleny', r.green);
  check('mracek: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Úvodní obrazovka Bumu (jako u Praskání): nadpis, vysvětlení, přehled sedmi speciálních balonků s obrázky a tlačítko Hrát.
async function bumUvod() {
  const { browser, page, errors } = await launch();
  await page.click('#mFree');
  await page.waitForTimeout(250);
  const u = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#legend .lg')];
    const info = rows.map(r => {
      const c = r.querySelector('canvas'); let n = 0, sr = 0, sg = 0, sb = 0;
      if (c) { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { n++; sr += d[i]; sg += d[i + 1]; sb += d[i + 2]; } }
      return { text: r.textContent.trim(), n, col: n ? [sr / n, sg / n, sb / n] : null };
    });
    return {
      overlay: !$('overlay').classList.contains('hide'), state, mode, title: $('ot').textContent, intro: $('om').textContent, go: $('go').textContent.trim(),
      rows: info, counter: getComputedStyle($('fcount')).display
    };
  });
  check('uvod bum: zobrazi se uvodni obrazovka a hra jeste nebezi', u.overlay && u.mode === 'free' && u.state !== 'play');
  check('uvod bum: nadpis obsahuje Bum', u.title.includes('Bum'));
  check('uvod bum: vysvetleni je napsano (aspon 40 znaku)', u.intro.length >= 40);
  check('uvod bum: tlacitko Hrat', u.go === 'Hrát');
  check('uvod bum: v uvodu neni veta Specialni balonky', !/Speciální balonky/.test(u.intro) && u.intro.includes('Praskej všechno'));
  check('uvod bum: prehled ma 14 specialnich balonku s popisem', u.rows.length === 14 && u.rows.every(r => r.text.length >= 15));
  check('uvod bum: kazdy radek ma nakreslenou ikonu balonku', u.rows.every(r => r.n > 300));
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  let minD = 1e9; for (let i = 0; i < u.rows.length; i++) for (let j = i + 1; j < u.rows.length; j++) minD = Math.min(minD, dist(u.rows[i].col, u.rows[j].col));
  check(`uvod bum: ikony jsou navzajem ruzne (nejmensi rozdil barev ${Math.round(minD)} > 25)`, minD > 25);
  // ikony stojí vlevo vedle svého textu (ne slepené v rohu stránky)
  const lay = await page.evaluate(() => [...document.querySelectorAll('#legend .lg')].map(r => {
    const c = r.querySelector('canvas').getBoundingClientRect(), t = r.querySelector('span').getBoundingClientRect(), card = $('card').getBoundingClientRect();
    return { left: c.right <= t.left + 1 && c.left >= card.left, sameRow: Math.abs((c.top + c.bottom) / 2 - (t.top + t.bottom) / 2) < 40, size: c.width >= 30 && c.height >= 38 };
  }));
  check('uvod bum: ikony jsou vlevo vedle sveho textu uvnitr karty (ne v rohu)', lay.length === 14 && lay.every(l => l.left));
  check('uvod bum: ikona je ve stejne vysce jako jeji text', lay.every(l => l.sameRow));
  check('uvod bum: ikona ma velikost aspon 30 x 38', lay.every(l => l.size));
  // na úzkém telefonu je tlačítko Hrát vidět hned (bez rolování) a stojí nad přehledem
  await page.setViewportSize({ width: 360, height: 640 });
  await page.waitForTimeout(250);
  const vis = await page.evaluate(() => { const g = $('go').getBoundingClientRect(), l = $('legend').getBoundingClientRect(); return { inView: g.top >= 0 && g.bottom <= innerHeight, aboveLegend: g.bottom <= l.top + 1 }; });
  check('uvod bum: tlacitko Hrat je na telefonu 360x640 videt bez rolovani', vis.inView);
  check('uvod bum: tlacitko Hrat je nad prehledem balonku', vis.aboveLegend);
  const sc = await page.evaluate(() => { const c = $('card'), l = $('legend'), cr = c.getBoundingClientRect(), lr = l.getBoundingClientRect(), g = $('go').getBoundingClientRect(), ov = getComputedStyle(l).overflowY;
    return { card: c.scrollHeight <= c.clientHeight + 1, inside: cr.top >= 0 && cr.bottom <= innerHeight, legScroll: ov === 'auto' || ov === 'scroll', legShown: lr.height >= 5 * 38, goTop: g.bottom <= lr.top + 1, more: l.classList.contains('more') }; });
  check('uvod bum: karta se vejde na telefon 360x640 a sama se neroluje', sc.card && sc.inside);
  check('uvod bum: prehled pod tlacitkem Hrat se da odrolovat a ukazuje aspon 5 radku', sc.legScroll && sc.legShown && sc.goTop);
  check('uvod bum: kdyz je v prehledu dalsi obsah dole, je to naznaceno (trida more)', sc.more);
  const endMore = await page.evaluate(async () => { const l = $('legend'); l.scrollTop = l.scrollHeight; l.dispatchEvent(new Event('scroll')); await new Promise(r => setTimeout(r, 50)); return l.classList.contains('more'); });
  check('uvod bum: po dorolovani na konec naznak zmizi', !endMore);
  await page.setViewportSize({ width: 420, height: 760 });
  await page.waitForTimeout(250);
  // před Hrát se klepnutím na balonek nic nepočítá
  await putBalloons(page, [{ x: 210, y: 300, i: 0 }]);
  await page.evaluate(() => { const r = cv.getBoundingClientRect(); cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + 210, clientY: r.top + 300, bubbles: true })); });
  check('uvod bum: pred Hrat se klepnuti na balonek nepocita', await page.evaluate(() => freeCount === 0 && balloons.length === 1));
  await page.click('#go');
  await page.waitForTimeout(200);
  const g = await page.evaluate(() => ({ overlay: !$('overlay').classList.contains('hide'), state, count: $('fcount').textContent, balloons: balloons.length }));
  check('uvod bum: po Hrat zmizi uvod, hra bezi a pocitadlo je na 0', !g.overlay && g.state === 'play' && g.count === '🎈 0');
  check('uvod bum: ikony neznecistily hru (po startu zadne zbytkove balonky z nahledu)', g.balloons <= 2);
  check('uvod bum: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Tlačítko Hrát má před nápisem obrázek (ikonu přehrání), aby ho poznaly i děti, které nečtou. Platí na obou úvodních obrazovkách.
async function tlacitkoHrat() {
  for (const [nazev, sel] of [['praskani', '#mPop'], ['bum', '#mFree'], ['foukani', '#mInf']]) {
    const { browser, page, errors } = await launch();
    await page.click(sel);
    await page.waitForTimeout(250);
    const g = await page.evaluate(() => {
      const go = $('go'), svg = go.querySelector('svg'), sr = svg ? svg.getBoundingClientRect() : null, gr = go.getBoundingClientRect();
      let textLeft = null; const w = document.createTreeWalker(go, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) if (n.textContent.includes('Hrát')) { const rg = document.createRange(); rg.selectNodeContents(n); textLeft = rg.getBoundingClientRect().left; }
      return { has: !!svg, first: go.firstElementChild === svg, w: sr && sr.width, h: sr && sr.height, vis: svg && getComputedStyle(svg).display !== 'none', before: sr && textLeft !== null && sr.right <= textLeft + 1, inside: sr && sr.left >= gr.left && sr.right <= gr.right, text: go.textContent.trim(), hidden: svg && svg.getAttribute('aria-hidden') === 'true', play: svg && !!svg.querySelector('path') };
    });
    check(`hrat (${nazev}): pred napisem je obrazek (ikona prehrani)`, g.has && g.first && g.play);
    check(`hrat (${nazev}): ikona je dost velka (aspon 20 px) a viditelna`, g.w >= 20 && g.h >= 20 && g.vis);
    check(`hrat (${nazev}): ikona je vlevo pred napisem a uvnitr tlacitka`, g.before && g.inside);
    check(`hrat (${nazev}): napis zustava Hrat a ikona je pro ctecky skryta`, g.text === 'Hrát' && g.hidden);
    check(`hrat (${nazev}): bez chyb v konzoli`, errors.length === 0);
    await browser.close();
  }
}

// Úvodní karty Praskání a Bumu jsou jednotné: stejné pořadí (nadpis, text, Hrát, domů, přehled), stejné písmo, ikony a okraje.
async function uvodJednotny() {
  const res = {};
  for (const [nazev, sel] of [['praskani', '#mPop'], ['bum', '#mFree'], ['foukani', '#mInf']]) {
    const { browser, page, errors } = await launch();
    await page.setViewportSize({ width: 360, height: 640 });
    await page.waitForTimeout(250);
    await page.click(sel);
    await page.waitForTimeout(300);
    res[nazev] = await page.evaluate(() => {
      const r = e => e.getBoundingClientRect(), g = r($('go')), l = r($('legend')), t = r($('om')), hb = r($('home')), hs = getComputedStyle($('home')), title = r($('ot'));
      const row = document.querySelector('#legend .lg'), ic = row.querySelector('svg,canvas'), cs = getComputedStyle(row);
      return {
        order: title.bottom <= t.top + 1 && t.bottom <= g.top + 1 && g.bottom <= l.top + 1 && !$('toMenu'),
        homeTop: hb.width > 0 && hs.display !== 'none' && hs.visibility !== 'hidden',
        inView: g.bottom <= innerHeight,
        font: cs.fontSize, lh: cs.lineHeight, margin: cs.marginTop, iw: Math.round(r(ic).width), ih: Math.round(r(ic).height),
        pad: getComputedStyle($('card')).padding, titleSize: getComputedStyle($('ot')).fontSize, textSize: getComputedStyle($('om')).fontSize
      };
    });
    res[nazev].errors = errors.length;
    await browser.close();
  }
  const a = res.praskani, b = res.bum, f = res.foukani;
  check('uvod jednotny: u Praskani je poradi nadpis, text, Hrat, prehled (bez tlacitka domu v karte)', a.order);
  check('uvod jednotny: u Bumu je stejne poradi', b.order);
  check('uvod jednotny: domu vlevo nahore je videt u Praskani i Bumu', a.homeTop && b.homeTop);
  check('uvod jednotny: tlacitko Hrat je u Praskani videt bez rolovani', a.inView);
  check(`uvod jednotny: stejna velikost pisma v prehledu (${a.font} a ${b.font})`, a.font === b.font && a.lh === b.lh);
  check('uvod jednotny: stejne mezery mezi radky prehledu', a.margin === b.margin);
  check(`uvod jednotny: stejna velikost ikon (${a.iw}x${a.ih} a ${b.iw}x${b.ih})`, a.iw === b.iw && a.ih === b.ih);
  check('uvod jednotny: stejne okraje karty a velikost nadpisu i textu', a.pad === b.pad && a.titleSize === b.titleSize && a.textSize === b.textSize);
  check('uvod jednotny: u Foukani je stejne poradi a Hrat je videt bez rolovani', f.order && f.inView && f.homeTop);
  check('uvod jednotny: Foukani ma stejne pismo, ikony, okraje i nadpis', f.font === a.font && f.lh === a.lh && f.margin === a.margin && f.iw === a.iw && f.ih === a.ih && f.pad === a.pad && f.titleSize === a.titleSize && f.textSize === a.textSize);
  check('uvod jednotny: bez chyb v konzoli', a.errors === 0 && b.errors === 0 && f.errors === 0);
}

// Foukání má úvodní kartu: hra začne až po Hrát, pumpa před tím nic nenafoukne a nadpis je jako u ostatních her.
async function uvodFoukani() {
  const { browser, page, errors } = await launch();
  await page.click('#mInf');
  await page.waitForTimeout(300);
  const a = await page.evaluate(() => ({
    shown: !$('overlay').classList.contains('hide'), title: $('ot').textContent, text: $('om').textContent.length > 20,
    rows: document.querySelectorAll('#legend .lg').length, noBalloon: !inf.b && balloons.length === 0,
    go: $('go').textContent.trim(), mode
  }));
  check('foukani uvod: po klepnuti se ukaze uvodni karta s nadpisem Foukani', a.shown && a.title.includes('Foukání') && a.text);
  check('foukani uvod: karta ma prehled (aspon 2 radky) a Hrat', a.rows >= 2 && a.go === 'Hrát');
  check('foukani uvod: pred Hrat neni zadny balonek', a.noBalloon);
  check('foukani uvod: pumpa neni pod kartou videt', await page.evaluate(() => getComputedStyle($('pump')).display === 'none'));
  await page.evaluate(() => pump());
  const k = await page.evaluate(() => inf.size);
  check('foukani uvod: pumpa pred Hrat nic nenafoukne', k === 0 || k === undefined);
  await page.click('#go');
  await page.waitForTimeout(300);
  const b = await page.evaluate(() => ({ hidden: $('overlay').classList.contains('hide'), balloon: !!inf.b && balloons.length === 1, mode }));
  check('foukani uvod: po Hrat karta zmizi a objevi se balonek', b.hidden && b.balloon && b.mode === 'inflate');
  await page.click('#pump');
  const c = await page.evaluate(() => inf.size);
  check('foukani uvod: po Hrat pumpa nafukuje', c > 0);
  check('foukani uvod: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Slupka kaštanu: hodně trnů různé délky a rozestupů a mírně elipsovitý tvar (ne pravidelná hvězda jako slunce).
async function bumTvarSlupky() {
  const { browser, page, errors } = await launch();
  const info = await page.evaluate(() => {
    if (typeof CHESTNUT === 'undefined') return null;
    const sp = CHESTNUT.spikes, lens = sp.map(k => k.len), mean = lens.reduce((a, b) => a + b, 0) / lens.length;
    const sd = Math.sqrt(lens.reduce((a, b) => a + (b - mean) * (b - mean), 0) / lens.length);
    const ang = sp.map(k => ((k.a % 6.283185) + 6.283185) % 6.283185).sort((a, b) => a - b);
    const gaps = ang.map((a, i) => (i ? a - ang[i - 1] : a + 6.283185 - ang[ang.length - 1]));
    const gm = gaps.reduce((a, b) => a + b, 0) / gaps.length, gs = Math.sqrt(gaps.reduce((a, b) => a + (b - gm) * (b - gm), 0) / gaps.length);
    return { n: sp.length, cvLen: sd / mean, cvGap: gs / gm, ellipse: CHESTNUT.rx / CHESTNUT.ry };
  });
  check('slupka: existuje definice tvaru (CHESTNUT)', !!info);
  if (info) {
    check('slupka: aspon 30 trnu (hustá, ne jen par paprsku)', info.n >= 30);
    check('slupka: delka trnu je ruzna (variacni koeficient aspon 0,25)', info.cvLen >= .25);
    check('slupka: rozestupy trnu jsou nepravidelne (variacni koeficient aspon 0,25)', info.cvGap >= .25);
    check('slupka: telo je elipsovite (pomer os aspon 1,15)', info.ellipse >= 1.15);
  }
  // silueta se po otočení o 22,5° nepřekrývá sama se sebou (pravidelná 16cípá hvězda by se překryla úplně)
  const iou = await page.evaluate(() => {
    const dprs = dpr, S = Math.round(300 * dprs);
    const mask = rot => {
      cx.setTransform(dprs, 0, 0, dprs, 0, 0); cx.clearRect(0, 0, W, H);
      spikyBall(150, 150, 60, rot);
      const d = cx.getImageData(0, 0, S, S).data, m = new Uint8Array(S * S);
      for (let i = 0; i < S * S; i++) m[i] = d[i * 4 + 3] > 60 ? 1 : 0;
      cx.clearRect(0, 0, W, H); return m;
    };
    const a = mask(0), b = mask(Math.PI / 8); let inter = 0, uni = 0;
    for (let i = 0; i < a.length; i++) { if (a[i] && b[i]) inter++; if (a[i] || b[i]) uni++; }
    return inter / uni;
  });
  check(`slupka: silueta po otoceni o 22,5° se neshoduje (IoU ${iou.toFixed(3)} < 0,93)`, iou < .93);
  check('slupka: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Kaštan: obrázek trnité slupky je celý uvnitř tmavě zeleného balonku.
async function bumVzhledKastanu() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  await page.waitForTimeout(150);
  const r = await page.evaluate(() => {
    spawnT = 1e9; balloons = [];
    spawnSpecial('chestnut');
    const b = balloons[0];
    b.x = b.dx = 200; b.y = 300; b.r = b.rx = b.ry = 30; b.vy = 0; b.sw = 0;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
    const a = (x, y) => cx.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data;
    let above = 0;
    for (let y = 235; y <= 267; y += 2) for (let x = 170; x <= 230; x += 2) if (a(x, y)[3] > 0) above++;
    const c = a(200, 300 + 1.2);
    return { above, light: c[3] > 200 && c[1] > 130 && c[1] > c[0] && c[0] > 70, rim: a(200 + 26, 300)[3] > 200 };
  });
  check('kastan: nad balonkem nic neprecnivá', r.above === 0);
  check('kastan: uprostred je svetle zelena slupka', r.light);
  check('kastan: balonek kolem obrazku je tmave zeleny a plny', r.rim);
  check('kastan: vykresleni bez chyby', errors.length === 0);
  await browser.close();
}

// Speciální balonky mají vlastní originální barvy: blesk zlatá, bomba sytě rudá, šipky tmavě hnědé.
async function bumBarvySpecialu() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  await page.waitForTimeout(150);
  const want = { bolt: [0xd4, 0xa2, 0x1a], bomb: [0xb3, 0x00, 0x1b], arrow: [0x5a, 0x34, 0x18], fire: [0xff, 0x55, 0x00], chestnut: [0x1d, 0x5c, 0x2a] };
  const r = await page.evaluate((want) => {
    const out = {};
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    for (const kind of Object.keys(want)) {
      spawnT = 1e9; balloons = []; spawnSpecial(kind);
      const b = balloons[0]; b.x = b.dx = 200; b.y = 300; b.r = b.rx = b.ry = 30; b.vy = 0; b.sw = 0;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); draw();
      const d = cx.getImageData(Math.round((200 - 25) * dpr), Math.round(300 * dpr), 1, 1).data;
      const got = [d[0], d[1], d[2]];
      out[kind] = { got, off: dist(got, want[kind]), minNormal: Math.min(...COLORS.map(c => dist(want[kind], hex(c.c)))) };
    }
    return out;
  }, want);
  for (const kind of Object.keys(want)) {
    check(`barva: ${kind} ma svou barvu (odchylka ${Math.round(r[kind].off)})`, r[kind].off < 14);
    check(`barva: ${kind} se lisi od vsech beznych barev (vzdalenost ${Math.round(r[kind].minNormal)})`, r[kind].minNormal > 45);
  }
  check('barva: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Bomba: obrázek bomby s knotem je celý uvnitř balonku (nad balonkem nic nepřečnívá).
async function bumVzhledBomby() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  await page.waitForTimeout(150);
  const r = await page.evaluate(() => {
    spawnT = 1e9; balloons = [];
    spawnSpecial('bomb');
    const b = balloons[0];
    b.x = b.dx = 200; b.y = 300; b.r = b.rx = b.ry = 30; b.vy = 0; b.sw = 0;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
    const a = (x, y) => cx.getImageData(Math.round(x * dpr), Math.round(y * dpr), 1, 1).data;
    // pás nad balonkem (pod horním okrajem 270 je tělo, nad ním má být prázdno)
    let above = 0;
    for (let y = 235; y <= 267; y += 2) for (let x = 170; x <= 230; x += 2) if (a(x, y)[3] > 0) above++;
    // uvnitř tělesa bomby (tmavá koule) a těleso balonku kolem (barevné)
    const core = a(200 - 1.5, 300 + 3.6);
    const dark = core[3] > 200 && core[0] < 90 && core[1] < 90 && core[2] < 110;
    const ring = a(200 + 25, 300);
    return { above, dark, ringAlpha: ring[3] };
  });
  check('bomba: nad balonkem nic neprecnivá (zadny knot nahore)', r.above === 0);
  check('bomba: uvnitr balonku je tmava koule bomby', r.dark);
  check('bomba: balonek kolem obrazku je barevny (ne tmavy)', r.ringAlpha > 200);
  check('bomba: vykresleni bez chyby', errors.length === 0);
  await browser.close();
}

// Počítadlo uprostřed nahoře, rekord vpravo nahoře, domů vlevo; nic se nepřekrývá ani na úzkém telefonu.
async function bumRozlozeniHUD() {
  for (const [w, h] of [[360, 640], [420, 760], [820, 1100]]) {
    const { browser, page, errors } = await launch();
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(250);
    await openBum(page);
    await page.waitForTimeout(200);
    const L = await page.evaluate(() => {
      const f = $('fcount').getBoundingClientRect(), b = $('fbest').getBoundingClientRect(), m = $('home').getBoundingClientRect();
      return { fc: (f.left + f.right) / 2, W: innerWidth, fcL: f.left, fcR: f.right, fcT: f.top, bL: b.left, bR: b.right, bT: b.top, mR: m.right };
    });
    check(`hud ${w}px: pocitadlo je uprostred`, Math.abs(L.fc - L.W / 2) <= 3);
    check(`hud ${w}px: rekord je vpravo nahore ve stejne rade`, L.bR >= L.W - 20 && L.bR <= L.W && Math.abs(L.bT - L.fcT) <= 20);
    check(`hud ${w}px: nic se nepřekryva (domu < pocitadlo < rekord)`, L.mR < L.fcL && L.fcR + 4 <= L.bL);
    check(`hud ${w}px: bez chyb v konzoli`, errors.length === 0);
    await browser.close();
  }
}

// Speciály se střídají: zamíchaný balíček všech druhů, nikdy stejný druh dvakrát po sobě.
async function bumStridani() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  const r = await page.evaluate(() => {
    const seq = []; for (let k = 0; k < 800; k++) seq.push(nextSpecialKind());
    let dup = 0; for (let k = 1; k < seq.length; k++) if (seq[k] === seq[k - 1]) dup++;
    const K = SPECIAL_KINDS.length; let bags = 0, okBags = 0; for (let k = 0; k + K <= seq.length; k += K) { bags++; if (new Set(seq.slice(k, k + K)).size === K) okBags++; }
    // skutecne spawnovani pres spawnFree
    balloons = []; freeSince = 0; nextSpecial = 10; const real = [];
    const flagKind = b => b.bm ? 'bomb' : b.jk ? 'pink' : b.zp ? 'bolt' : b.sk ? 'skull' : b.ar ? 'arrow' : b.fr ? 'fire' : b.ch ? 'chestnut' : b.mg ? 'magnet' : b.fz ? 'freeze' : b.wd ? 'wind' : b.rk ? 'rocket' : b.bt ? 'boot' : b.rb ? 'rainbow' : b.oc ? 'octopus' : null;
    for (let k = 0; k < 600; k++) { spawnFree(); const s = balloons.find(flagKind); if (s) real.push(flagKind(s)); balloons = []; }
    let dupReal = 0; for (let k = 1; k < real.length; k++) if (real[k] === real[k - 1]) dupReal++;
    return { dup, bags, okBags, K, kinds: new Set(seq).size, real: real.length, dupReal };
  });
  check(`stridani: za 800 vyberu nikdy dva stejne po sobe (${r.dup})`, r.dup === 0);
  check(`stridani: kazdy balicek obsahuje vsech ${r.K} druhu (${r.okBags}/${r.bags})`, r.okBags === r.bags);
  check('stridani: objevi se vsech 14 druhu', r.kinds === 14 && r.K === 14);
  check(`stridani: ani pri skutecnem spawnu nejde stejny dvakrat po sobe (${r.real} specialu, ${r.dupReal} shod)`, r.real > 40 && r.dupReal === 0);
  check('stridani: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Dva nové konce Foukání: roj malých balonků a shoření na popel.
async function foukaniNoveKonce() {
  const { browser, page, errors } = await launch();
  await page.click('#mInf'); await page.waitForTimeout(200); await page.click('#go'); await page.waitForTimeout(300);
  const force = (name) => page.evaluate((name) => {
    inf.size = .95; inf.end = undefined; inf.wait = 0;
    const list = endsNow(), idx = list.indexOf(name), v = (idx + .5) / list.length, r = Math.random; let first = true;
    Math.random = () => { if (first) { first = false; Math.random = r; return v; } return r(); };
    finish(); Math.random = r; return inf.end;
  }, name);
  check('nove konce: roj i shoreni jsou mezi zakladnimi konci', await page.evaluate(() => endsNow().includes('swarm') && endsNow().includes('burn') && !SCARY_LIST.includes('swarm') && !SCARY_LIST.includes('burn')));

  // Roj: balonek praskne a vyleti hromada malych balonku ruznych barev, ktere se rozletí a nakonec zmizi.
  const e1 = await force('swarm');
  const a = await page.evaluate(() => ({ n: minis.length, cols: new Set(minis.map(m => m.i)).size, gone: balloons.length === 0, count: inf.count }));
  check('roj: konec se vybere', e1 === 'swarm');
  check(`roj: vyleti hromada malych balonku (${a.n} >= 12) ruznych barev (${a.cols} >= 4)`, a.n >= 12 && a.cols >= 4);
  check('roj: puvodni balonek praskl', a.gone);
  await page.waitForTimeout(500);
  const b = await page.evaluate(() => { const cxm = W / 2, cym = H * .37; return { far: minis.filter(m => Math.hypot(m.x - cxm, m.y - cym) > 80).length, n: minis.length }; });
  check(`roj: balonky se rozletí do stran (${b.far} z ${b.n})`, b.far >= b.n * .6);
  await page.waitForFunction(() => inf.wait <= 0, null, { timeout: 8000 });
  await page.waitForTimeout(200);
  const c = await page.evaluate(() => ({ n: minis.length, next: !!inf.b && balloons.length === 1 }));
  check('roj: na konci zmizi vsechny mali a objevi se dalsi balonek', c.n === 0 && c.next);

  // Shoření (samovznícení): nejdřív pár malých plamínků, ty se rozrostou do celého balonku, teprve potom černá, scvrkne se a zbyde popel.
  await page.evaluate(() => { inf.size = .99; });
  await page.waitForTimeout(200);
  await page.evaluate(() => { inf.b.i = 0; inf.b.sh = 'star'; });
  await page.waitForTimeout(150);
  const orange = () => page.evaluate(() => {
    const bb = inf.b; if (!bb) return -1;
    const x0 = Math.max(0, Math.floor((bb.dx - bb.rx * 1.2) * dpr)), y0 = Math.max(0, Math.floor((bb.y - bb.ry * 1.6) * dpr)), w = Math.floor(bb.rx * 2.4 * dpr), h = Math.floor(bb.ry * 3 * dpr);
    const d = cx.getImageData(x0, y0, w, h).data; let n = 0;
    for (let k = 0; k < d.length; k += 4) if (d[k] > 235 && d[k + 1] > 110 && d[k + 1] < 215 && d[k + 2] < 80) n++;
    return n / (dpr * dpr);
  });
  const e2 = await force('burn');
  const at = (tt) => page.waitForFunction(x => inf.t >= x, tt, { timeout: 8000 });
  const snap = () => page.evaluate(() => ({ t: inf.t, fl: inf.b.flame, big: inf.b.big, sc: inf.b.scx, col: inf.b.col, base: COLORS[inf.b.i].c }));
  // body na obvodu obalkove elipsy, ktere jsou mimo tvar balonku (hvezda) a tedy pruhledne
  const ring = () => page.evaluate(() => {
    const bb = inf.b, out = [];
    for (let k = 0; k < 72; k++) { const an = k / 72 * 6.283, d = cx.getImageData(Math.round((bb.dx + Math.cos(an) * bb.rx * .98) * dpr), Math.round((bb.y + Math.sin(an) * bb.ry * .98) * dpr), 1, 1).data; out.push(d[3]); }
    return out;
  });
  await at(.06); const ring0 = await ring();
  await at(.35); const s1 = await snap(); const o1 = await orange();
  await at(1.25); const ring1 = await ring();
  const empty0 = ring0.filter(v => v < 10).length, filled = ring0.filter((v, k) => v < 10 && ring1[k] > 40).length;
  check(`shoreni: bez plocheho oranzoveho kruhu kolem balonku (mimo tvar hvezdy bylo ${empty0} prazdnych bodu, zaplnilo se ${filled})`, empty0 >= 20 && filled <= Math.ceil(empty0 * .12));
  await at(1.9); const s2 = await snap(); const o2 = await orange();
  await at(3.0); const s3 = await snap(); const o3 = await orange();
  check('shoreni: konec se vybere', e2 === 'burn');
  check(`shoreni: na zacatku jen male plaminky (${s1.fl && s1.fl.toFixed(2)} < .35), zadny velky plamen, balonek cely`, s1.fl < .35 && s1.big === 0 && s1.sc === 1);
  check(`shoreni: potom se plaminky slevaji ve velky plamen (${s2.big && s2.big.toFixed(2)} mezi .3 a .95), balonek je jeste cely`, s2.big > .3 && s2.big < .95 && s2.sc === 1);
  check(`shoreni: velky plamen balonek pohlti (velikost ${s3.big}, oranzovych pixelu ${Math.round(o1)} -> ${Math.round(o3)}, aspon 5x)`, s3.big === 1 && o3 > o1 * 5 && o3 > 3000);
  check('shoreni: v plamenech balonek cerna a zmensuje se', s3.sc < .97 && s3.col !== s3.base);
  await page.waitForFunction(() => balloons.length === 0, null, { timeout: 8000 });
  const g = await page.evaluate(() => ({ ash: parts.filter(q => q.ash).length, left: parts.length }));
  check(`shoreni: po shoreni zustane padajici popel (${g.ash} castic)`, g.ash >= 20);
  await page.waitForFunction(() => inf.wait <= 0, null, { timeout: 8000 });
  await page.waitForTimeout(200);
  check('shoreni: pak se objevi dalsi balonek a pocet se zvysil o 2', await page.evaluate(() => !!inf.b && balloons.length === 1 && inf.count === 2));
  check('nove konce: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Konec Foukání „kaštan": nafouknutý balonek zezelená, vyrostou mu bodliny, praskne a vypadne z něj hnědý kaštan
// s veselým obličejem, který dopadne, párkrát povyskočí a zahihňá se.
async function foukaniKastan() {
  const { browser, page, errors } = await launch();
  await page.click('#mInf'); await page.waitForTimeout(200); await page.click('#go'); await page.waitForTimeout(300);
  await page.evaluate(() => { inf.b.sh = 'heart'; inf.size = .99; }); await page.waitForTimeout(200);
  const e = await page.evaluate(() => {
    window.boings = 0; const ob = nutBoingSnd; nutBoingSnd = (...a) => { window.boings++; ob(...a); };
    window.gig = []; const og = giggle; giggle = (...a) => { window.gig.push(a[0]); og(...a); };
    inf.size = .95; inf.end = undefined; inf.wait = 0;
    const list = endsNow(), idx = list.indexOf('nut'), v = (idx + .5) / list.length, r = Math.random; let first = true;
    Math.random = () => { if (first) { first = false; Math.random = r; return v; } return r(); };
    finish(); Math.random = r; return { end: inf.end, base: BASE_ENDS.includes('nut'), scary: SCARY_LIST.includes('nut'), col: COLORS[inf.b.i].c };
  });
  check('kastan: je mezi zakladnimi (ne strasidelnymi) konci a vybere se', e.end === 'nut' && e.base && !e.scary);
  const at = (x) => page.waitForFunction(x => inf.t >= x, x, { timeout: 8000 });
  await at(.5);
  const a = await page.evaluate(() => { const c = inf.b.col || ''; const m = c.match(/\d+/g) || [0, 0, 0]; return { g: +m[1] > +m[0] && +m[1] > +m[2], ns: inf.ns && inf.ns.spike, there: balloons.length === 1 }; });
  check('kastan: balonek nejdriv zezelena (porad cely)', a.g && a.there);
  await at(1.15);
  const b = await page.evaluate(() => { const o = inf.ns.out || [], ds = o.map(p => p.d); return { spike: inf.ns.spike, husk: inf.ns.husk, sh: inf.b.sh, shown: balloons.length === 1 && !inf.b.hide, n: o.length, ratio: ds.length ? Math.max(...ds) / Math.min(...ds) : 0 }; });
  check(`kastan: vyrostou bodliny (${b.spike && b.spike.toFixed(2)} > .8)`, b.husk && b.spike > .8);
  check('kastan: balonek si zachova svuj tvar (srdicko zustane srdickem a je videt)', b.sh === 'heart' && b.shown);
  check(`kastan: bodliny rostou z obrysu balonku, ne z kruhu (${b.n} bodlin, pomer vzdalenosti ${b.ratio.toFixed(2)} > 1.15)`, b.n >= 30 && b.ratio > 1.15);
  await page.waitForFunction(() => inf.ns && inf.ns.nut, null, { timeout: 4000 });
  const c = await page.evaluate(() => ({ gone: balloons.length === 0, shards: parts.filter(q => q.tri).length, y: inf.ns.nut.y, face: !!inf.ns.nut.face }));
  check(`kastan: slupka praskne na zelene kousky (${c.shards}) a vypadne kastan`, c.gone && c.shards >= 12);
  check('kastan: kastan ma vesely oblicej', c.face);
  let bounces = 0, lastVy = 0, maxY = 0;
  for (let k = 0; k < 80; k++) { await page.waitForTimeout(25); const n = await page.evaluate(() => inf.ns && inf.ns.nut ? { vy: inf.ns.nut.vy, y: inf.ns.nut.y, H } : null); if (!n) break; if (lastVy > 50 && n.vy < 0) bounces++; lastVy = n.vy; maxY = Math.max(maxY, n.y / n.H); }
  check(`kastan: kastan dopadne a aspon dvakrat povyskoci (${bounces})`, bounces >= 2);
  const snd = await page.evaluate(() => ({ boings: window.boings, gig: window.gig }));
  check(`kastan: kazdy dopad ma vlastni vyrazny zvuk boing (${snd.boings})`, snd.boings >= 2);
  check(`kastan: smich kastanu je zesileny (${snd.gig})`, snd.gig.length === 1 && snd.gig[0] >= .6);
  check(`kastan: dopadne nad pumpicku, ne pod ni (${maxY.toFixed(2)} < .8)`, maxY < .8 && maxY > .45);
  await page.waitForFunction(() => inf.wait <= 0, null, { timeout: 8000 }); await page.waitForTimeout(200);
  check('kastan: pak se objevi dalsi balonek a kastan zmizi', await page.evaluate(() => !!inf.b && balloons.length === 1 && !(inf.ns && inf.ns.nut)));
  check('kastan: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Ve Foukání se balonek nedá prasknout klepnutím na něj (jen nafouknout pumpičkou).
async function foukaniBezKlepnuti() {
  const { browser, page, errors } = await launch();
  await page.click('#mInf'); await page.waitForTimeout(200); await page.click('#go'); await page.waitForTimeout(300);
  for (let k = 0; k < 4; k++) { await page.click('#pump'); await page.waitForTimeout(80); }
  const before = await page.evaluate(() => ({ size: inf.size, count: inf.count, n: balloons.length }));
  const r = await page.evaluate(() => {
    const b = inf.b, rc = cv.getBoundingClientRect();
    for (let k = 0; k < 3; k++) cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: rc.left + b.dx, clientY: rc.top + b.y, bubbles: true }));
    return { still: balloons.includes(b) && inf.b === b, size: inf.size, count: inf.count, parts: parts.length, txt: texts.length };
  });
  check('foukani: klepnuti na nafukovany balonek ho neprascne', before.n === 1 && r.still);
  check('foukani: klepnuti nezmeni velikost ani pocitadlo', r.size === before.size && r.count === before.count && r.txt === 0);
  check('foukani bez klepnuti: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Konec Foukání „kuřátko": balonek (ve svém tvaru) zbělá do vajíčka, ťuká a praská, vrchní skořápka odletí
// a vykoukne žluté kuřátko, které zapípá a mává křidélky.
async function foukaniKuratko() {
  const { browser, page, errors } = await launch();
  await page.click('#mInf'); await page.waitForTimeout(200); await page.click('#go'); await page.waitForTimeout(300);
  await page.evaluate(() => { inf.b.sh = 'heart'; inf.size = .99; }); await page.waitForTimeout(200);
  const e = await page.evaluate(() => {
    window.chirps = 0; const oc = chirpSnd; chirpSnd = (...a) => { window.chirps++; oc(...a); };
    window.knocks = 0; const ok = knockSnd; knockSnd = (...a) => { window.knocks++; ok(...a); };
    inf.size = .95; inf.end = undefined; inf.wait = 0;
    const list = endsNow(), idx = list.indexOf('chick'), v = (idx + .5) / list.length, r = Math.random; let first = true;
    Math.random = () => { if (first) { first = false; Math.random = r; return v; } return r(); };
    finish(); Math.random = r; return { end: inf.end, base: BASE_ENDS.includes('chick'), scary: SCARY_LIST.includes('chick') };
  });
  check('kuratko: je mezi zakladnimi konci a vybere se', e.end === 'chick' && e.base && !e.scary);
  const at = (x) => page.waitForFunction(x => inf.t >= x, x, { timeout: 8000 });
  await at(.55);
  const a = await page.evaluate(() => { const m = (inf.b.col || '').match(/\d+/g) || [0, 0, 0]; return { egg: m.every(v => +v > 190) && +m[0] >= +m[2], sh: inf.b.sh, shown: balloons.length === 1 }; });
  check('kuratko: balonek zbela do barvy vajicka a zustane srdickem', a.egg && a.sh === 'heart' && a.shown);
  await at(1.3);
  const b = await page.evaluate(() => ({ crack: inf.cs.crack, knocks: window.knocks }));
  check(`kuratko: po balonku se rozbehne prasklina (${b.crack && b.crack.toFixed(2)} > .8)`, b.crack > .8);
  check(`kuratko: ozve se tukani (${b.knocks} >= 2)`, b.knocks >= 2);
  await page.waitForFunction(() => inf.cs && inf.cs.chick, null, { timeout: 4000 });
  const c1 = await page.evaluate(() => ({ y: inf.cs.chick.y, top: !!inf.cs.top, hidden: balloons.length === 0 || inf.b.hide }));
  await page.waitForTimeout(450);
  const c2 = await page.evaluate(() => ({ y: inf.cs.chick.y, topY: inf.cs.top.y, top0: inf.cs.top.y0, flap: inf.cs.chick.flap }));
  check('kuratko: vrchni skorapka odleti', c1.top && Math.abs(c2.topY - c2.top0) > 20);
  check(`kuratko: kuratko vykoukne ze skorapky (vyjede nahoru o ${Math.round(c1.y - c2.y)} px)`, c2.y < c1.y - 15);
  await page.waitForTimeout(900);
  const d = await page.evaluate(() => ({ chirps: window.chirps, flapMoved: inf.cs && inf.cs.chick && inf.cs.chick.flapMax > .3 }));
  check(`kuratko: zapipa (${d.chirps} >= 2) a mava kridelky`, d.chirps >= 2 && d.flapMoved);
  await page.waitForFunction(() => inf.wait <= 0, null, { timeout: 8000 }); await page.waitForTimeout(200);
  check('kuratko: pak se objevi dalsi balonek', await page.evaluate(() => !!inf.b && balloons.length === 1 && !inf.b.hide && !inf.cs));
  check('kuratko: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Špendlík má ostrou špičku (zužuje se do bodu), ne zakulacenou.
async function bumSpendlikHrot() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  const r = await page.evaluate(() => {
    balloons = []; pulls = []; spawnT = 1e9;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H);
    pulls.push({ x: 200, y: 300, age: 5, list: [], pinY: 200, pin: true });
    pullDraw();
    const w = dy => { const row = cx.getImageData(0, Math.round((200 + dy) * dpr), Math.round(W * dpr), 1).data; let n = 0; for (let k = 3; k < row.length; k += 4) if (row[k] > 40) n++; return n / dpr; };
    const top = (() => { for (let y = 150; y < 260; y++) if (w(y - 200) > 0) return y - 200; return null; })();
    return { top, w2: w(top + 2), w6: w(top + 6), w20: w(top + 20), w60: w(top + 60) };
  });
  check(`spendlik: hrot je ostry (sirka 2 px pod spickou ${r.w2} <= 3)`, r.w2 <= 3);
  check(`spendlik: hrot se rovnomerne rozsiruje (${r.w2} <= ${r.w6} < ${r.w20})`, r.w2 <= r.w6 && r.w6 < r.w20);
  check(`spendlik: dal je telo uzke jehly (${r.w60} px, 3 az 9)`, r.w60 >= 3 && r.w60 <= 9);
  check('spendlik: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Bomba zničí všechno, přes co rázová vlna viditelně přejde: i balonek, který do kruhu zasahuje jen tělem,
// i balonek, který do kruhu vletí během šíření vlny. Balonek daleko mimo kruh zůstane.
async function bumBombaDosah() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  const r = await page.evaluate(async (MKs) => {
    const mk = eval(MKs), wait = ms => new Promise(r => setTimeout(r, ms));
    spawnT = 1e9; balloons = []; waves = []; parts = [];
    const R = bombRadius(), X = W / 2, Y = H / 2;
    balloons.push(Object.assign(mk({ x: X, y: Y, i: 0 }), { bm: true }));
    const edge = mk({ x: X + R + 30 * .6, y: Y, i: 1 });          // střed kousek za okrajem, tělo (r=30) zasahuje do kruhu
    const enter = Object.assign(mk({ x: X, y: Y + R + 60, i: 2 }), { vy: 400 }); // pod kruhem, rychle stoupá dovnitř
    const far = mk({ x: X - 1.6 * R, y: Y, i: 3 });
    balloons.push(edge, enter, far);
    popFree(0);
    await wait(1200);
    return { edge: !balloons.includes(edge), enter: !balloons.includes(enter), far: balloons.includes(far), waves: waves.length };
  }, MK);
  check('bomba dosah: praskne i balonek, ktery do kruhu zasahuje jen telem', r.edge);
  check('bomba dosah: praskne i balonek, ktery do kruhu vleti behem vlny', r.enter);
  check('bomba dosah: balonek daleko mimo kruh zustane', r.far);
  check('bomba dosah: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Řetězová reakce: speciál, který zničí efekt jiného speciálu, spustí i svůj vlastní efekt (ne jen tiché prasknutí).
async function bumRetez() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  const r = await page.evaluate(async (MKs) => {
    const mk = eval(MKs), wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
    const reset = () => { spawnT = 1e9; balloons = []; waves = []; arrows = []; fires = []; chestnuts = []; poison = []; chainQ = []; flashes = []; pulls = []; frosts = []; gusts = []; rockets = []; parts = []; };
    const X = W / 2, Y = H / 2;
    // šipky trefí bombu -> bomba vybuchne (vznikne rázová vlna)
    reset();
    balloons.push(Object.assign(mk({ x: X, y: Y, i: 0 }), { ar: true }));
    const bomb = Object.assign(mk({ x: X + 120, y: Y, i: 1 }), { bm: true });
    balloons.push(bomb);
    popFree(0); await wait(400);
    out.bombGone = !balloons.includes(bomb); out.wave = waves.length > 0 || out.waveSeen;
    // vlna bomby zasáhne šipkový balonek -> vystřelí šipky
    reset();
    balloons.push(Object.assign(mk({ x: X, y: Y, i: 0 }), { bm: true }));
    const arr = Object.assign(mk({ x: X + 80, y: Y, i: 2 }), { ar: true });
    balloons.push(arr);
    popFree(0); let shot = 0;
    for (let k = 0; k < 30; k++) { await wait(25); shot = Math.max(shot, arrows.length); }
    out.arrGone = !balloons.includes(arr); out.arrows = shot;
    // bomba v dosahu vlny jiné bomby taky vybuchne (dvě vlny)
    reset();
    balloons.push(Object.assign(mk({ x: X, y: Y, i: 0 }), { bm: true }));
    balloons.push(Object.assign(mk({ x: X + 90, y: Y + 40, i: 3 }), { bm: true }));
    popFree(0); let maxW = 0;
    for (let k = 0; k < 30; k++) { await wait(25); maxW = Math.max(maxW, waves.length); }
    out.twoWaves = maxW;
    reset();
    return out;
  }, MK);
  check('retez: sipky trefi bombu a ta vybuchne (rázová vlna)', r.bombGone && r.wave);
  check(`retez: vlna bomby zasahne sipkovy balonek a ten vystreli sipky (${r.arrows})`, r.arrGone && r.arrows === 8);
  check(`retez: bomba v dosahu jine bomby taky vybuchne (${r.twoWaves} vlny)`, r.twoWaves === 2);
  check('retez: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Bum pro dva: v úvodu Bumu je pod Hrát tlačítko se dvěma postavičkami. Létají jen červené a modré balonky (a speciály),
// každé prasknutí se připíše majiteli barvy, kdo má první 50, vyhrává: vítězný balonek s korunkou, fanfára a tlačítko Znovu.
async function bumDvaHraci() {
  const { browser, page, errors } = await launch();
  await page.evaluate(() => localStorage.setItem('balonky-bestFree', '30'));
  await page.reload(); await page.waitForTimeout(300);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.click('#mFree'); await page.waitForTimeout(300);
  const a = await page.evaluate(() => {
    const g = $('go').getBoundingClientRect(), d = $('go2').getBoundingClientRect(), l = $('legend').getBoundingClientRect(), st = getComputedStyle($('go2'));
    return { vis: st.display !== 'none' && d.height > 30, svg: !!$('go2').querySelector('svg'), below: d.top >= g.bottom - 1 && d.bottom <= l.top + 1, inView: d.bottom <= innerHeight, label: $('go2').getAttribute('aria-label') };
  });
  check('dva hraci: v uvodu Bumu je pod Hrat tlacitko se dvema postavickami', a.vis && a.svg && a.below && a.inView && /dva/i.test(a.label || ''));
  await page.click('#go2'); await page.waitForTimeout(250);
  const b = await page.evaluate(() => {
    const vis = id => getComputedStyle($(id)).display !== 'none';
    return { duo, mode, state, overlay: $('overlay').classList.contains('hide'), r: vis('dR'), bl: vis('dB'), fc: vis('fcount'), fb: vis('fbest'), tr: $('dR').textContent, tb: $('dB').textContent };
  });
  check('dva hraci: tlacitko spusti hru pro dva', b.duo === true && b.mode === 'free' && b.state === 'play' && b.overlay);
  check(`dva hraci: nahore jsou dve pocitadla (${b.tr} / ${b.tb}), bez pocitadla a rekordu Bumu`, b.r && b.bl && !b.fc && !b.fb && b.tr.includes('0') && b.tb.includes('0'));
  const c = await page.evaluate(() => { spawnT = 1e9; const cols = new Set(); for (let k = 0; k < 400; k++) { balloons = []; spawnFree(); balloons.filter(o => !isSpecial(o)).forEach(o => cols.add(o.i)); } balloons = []; return { got: [...cols].sort().join(','), want: duoCols.slice().sort().join(',') }; });
  check(`dva hraci: letaji jen balonky dvou barev hracu (barvy ${c.got})`, c.got === c.want);
  const bal = await page.evaluate(() => {
    spawnT = 1e9; freeSince = 0; nextSpecial = 1e9; const keepN = duoNext; duoNext = [1e9, 1e9]; balloons = []; duoColBag = [];
    const cnt = [0, 0]; let maxDiff = 0, same = 0, last = -1;
    for (let k = 0; k < 400; k++) { const n = balloons.length; spawnFree(); const c = duoCols.indexOf(balloons[n].i); cnt[c]++; maxDiff = Math.max(maxDiff, Math.abs(cnt[0] - cnt[1])); if (c === last) same++; last = c; }
    balloons = []; duoNext = keepN; return { cnt, maxDiff, same };
  });
  check(`dva hraci: obe barvy chodi rovnomerne (${bal.cnt.join(':')}, nejvetsi rozdil ${bal.maxDiff})`, bal.maxDiff <= 2 && Math.abs(bal.cnt[0] - bal.cnt[1]) <= 2);
  check(`dva hraci: poradi barev je porad nahodne, ne jen stridani (${bal.same}x stejna po sobe)`, bal.same > 40);
  const pr = await page.evaluate(() => {
    const seen = new Set(); let bad = 0; const BAD = ['0,4', '4,6', '0,6', '2,4'];
    for (let k = 0; k < 300; k++) { const p = duoPick(); if (p[0] === p[1] || p.includes(7) || BAD.includes(p.slice().sort().join(','))) bad++; seen.add(p.slice().sort().join(',')); }
    const dot = getComputedStyle($('dR').querySelector('.dot')).backgroundColor, col = COLORS[duoCols[0]].c, h = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16)).join(', ');
    return { pairs: seen.size, bad, hud: dot === 'rgb(' + h(col) + ')' };
  });
  check(`dva hraci: dvojice barev se losuje (${pr.pairs} ruznych dvojic), vzdy dobre rozlisitelna`, pr.pairs >= 6 && pr.bad === 0);
  check('dva hraci: pocitadlo ukazuje barvu hrace', pr.hud);
  const d = await page.evaluate(async (MKs) => {
    const mk = eval(MKs), wait = ms => new Promise(r => setTimeout(r, ms)), rc = cv.getBoundingClientRect();
    const tap = o => cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: rc.left + o.dx, clientY: rc.top + o.y, bubbles: true }));
    const A = duoCols[0], B = duoCols[1];
    balloons = []; const r1 = mk({ x: 80, y: 300, i: A }), b1 = mk({ x: 250, y: 300, i: B }); balloons.push(r1, b1);
    tap(r1); tap(b1);
    const s1 = duoScore.slice();
    balloons = [];
    balloons.push(Object.assign(mk({ x: 180, y: 320, i: 0 }), { bm: true }), mk({ x: 120, y: 320, i: A }), mk({ x: 240, y: 330, i: A }), mk({ x: 180, y: 260, i: B }));
    tap(balloons[0]); await wait(900);
    return { s1, s2: duoScore.slice(), free: freeCount, best: localStorage.getItem('balonky-bestFree') };
  }, MK);
  check(`dva hraci: prasknuti balonku barvy hrace da bod tomu hraci (${d.s1})`, d.s1[0] === 1 && d.s1[1] === 1);
  check(`dva hraci: co znici specialni balonek, pripise se podle barev (${d.s2})`, d.s2[0] === 3 && d.s2[1] === 2);
  check('dva hraci: rekord Bumu se nemeni', d.free === 0 && d.best === '30');
  const e = await page.evaluate(async (MKs) => {
    const mk = eval(MKs), wait = ms => new Promise(r => setTimeout(r, ms)), rc = cv.getBoundingClientRect();
    window.fan = 0; const oc = congrats; congrats = (...x) => { window.fan++; oc(...x); };
    duoScore = [49, 12]; duoHud(); balloons = [];
    const r1 = mk({ x: 100, y: 300, i: duoCols[0] }), other = mk({ x: 260, y: 200, i: duoCols[1] }); balloons.push(r1, other);
    cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: rc.left + r1.dx, clientY: rc.top + r1.y, bubbles: true }));
    const out = { state, winner: duoWinner, fan: window.fan, big: duoWinB && duoWinB.i === duoCols[0] && duoWinB.r > 50, cleared: !balloons.includes(other) };
    cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: rc.left + 260, clientY: rc.top + 200, bubbles: true }));
    out.frozen = duoScore[1] === 12;
    await wait(400); out.rising = duoWinB.y < H; await wait(2800);
    out.card = !$('overlay').classList.contains('hide'); out.title = $('ot').textContent; out.msg = $('om').textContent; out.go = $('go').textContent.trim(); out.go2 = getComputedStyle($('go2')).display;
    return out;
  }, MK);
  check('dva hraci: kdo prvni dosahne 50, vyhraje (hra skonci)', e.state === 'over' && e.winner === 0);
  check('dva hraci: zazni fanfara a objevi se velky vitezny balonek barvy viteze', e.fan >= 1 && e.big && e.rising);
  check('dva hraci: ostatni balonky zmizi a po konci se uz nic nepocita', e.cleared && e.frozen);
  check(`dva hraci: pak se ukaze vysledek (${e.title} | ${e.msg}) a tlacitko Znovu`, e.card && /Vyhrál/.test(e.title) && e.msg.includes('50') && e.msg.includes('12') && e.go === 'Znovu' && e.go2 === 'none');
  await page.click('#go'); await page.waitForTimeout(250);
  check('dva hraci: Znovu spusti novou hru pro dva od nuly', await page.evaluate(() => duo && state === 'play' && duoScore[0] === 0 && duoScore[1] === 0 && $('overlay').classList.contains('hide') && !duoWinB));
  await page.click('#home'); await page.waitForTimeout(500);
  await page.click('#mFree'); await page.waitForTimeout(300); await page.click('#go'); await page.waitForTimeout(200);
  await page.click('#home'); await page.waitForTimeout(500);
  await page.evaluate(() => openSettings()); await page.waitForTimeout(150);
  const g = await page.evaluate(() => ({ opts: [...document.querySelectorAll('#duoGoal button')].map(b => b.textContent.trim()).join(','), on: (document.querySelector('#duoGoal button.on') || {}).textContent, fit: $('settings').querySelector('.box').getBoundingClientRect().bottom <= innerHeight }));
  check(`nastaveni: hra pro dva do ${g.opts}, vychozi ${g.on}`, g.opts === '20,30,50,100' && g.on === '50');
  check('nastaveni: s volbou cile se Nastaveni porad vejde na telefon', g.fit);
  await page.click('#duoGoal button:has-text("20")');
  check('nastaveni: zvoleny cil se ulozi', await page.evaluate(() => localStorage.getItem('balonky-duoGoal') === '20' && document.querySelector('#duoGoal button.on').textContent.trim() === '20'));
  await page.click('#setBack'); await page.waitForTimeout(150); await page.click('#mFree'); await page.waitForTimeout(300); await page.click('#go2'); await page.waitForTimeout(200);
  check('nastaveni: hra pro dva pak konci pri 20', await page.evaluate(() => { duoScore = [19, 3]; duoAdd(0); return state === 'over' && duoWinner === 0; }));
  await page.click('#home'); await page.waitForTimeout(500);
  await page.click('#mFree'); await page.waitForTimeout(300); await page.click('#go'); await page.waitForTimeout(200);
  check('dva hraci: obycejne Hrat dal spousti Bum pro jednoho', await page.evaluate(() => !duo && getComputedStyle($('fcount')).display !== 'none' && getComputedStyle($('dR')).display === 'none'));
  check('dva hraci: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Trojzubec (hra pro dva): po každých 10–12 bodech hráče vyletí balonek jeho barvy s trojzubcem; po prasknutí z něj
// vyšlehnou blesky v jeho barvě ke všem balonkům stejné barvy a prasknou je (body dostane majitel barvy).
async function bumTrojzubec() {
  const { browser, page, errors } = await launch();
  await page.click('#mFree'); await page.waitForTimeout(250); await page.click('#go2'); await page.waitForTimeout(200);
  const r = await page.evaluate(async (MKs) => {
    const mk = eval(MKs), wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
    spawnT = 1e9; balloons = [];
    const A = duoCols[0], B = duoCols[1];
    // body trojzubec nespousti
    duoNext = [10, 10]; duoSince = [0, 0];
    for (let k = 0; k < 20; k++) duoAdd(0);
    out.noByPoints = !balloons.some(o => o.td);
    // trojzubec je kazdy 10. balonek barvy, ktery vyleti (prasknuty nebo ne)
    freeSince = 0; nextSpecial = 1e9; duoNext = [10, 10]; duoSince = [0, 0]; duoBag = [['td'], ['td']]; duoLastK = [null, null];
    const cnt = {}; cnt[A] = 0; cnt[B] = 0; let first = null;
    for (let k = 0; k < 80 && !first; k++) { const n = balloons.length; spawnFree(); const o = balloons[n]; if (o.td) first = { c: o.i, before: cnt[o.i] }; else cnt[o.i]++; }
    out.first = first;
    const t = balloons.filter(o => o.td);
    out.after = t.length; out.col = t[0] && (t[0].i === A || t[0].i === B); out.blocks = specialOnScreen();
    const ci = duoCols.indexOf(t[0].i); out.next = duoNext[ci] >= 10 && duoNext[ci] <= 13;
    const sample = []; for (let k = 0; k < 300; k++) sample.push(duoNextN()); out.range = Math.min(...sample) === 10 && Math.max(...sample) === 13;
    const tc = t[0].i, keep = t[0];
    // vykresleni s obrazkem trojzubce bez chyby
    keep.x = keep.dx = 120; keep.y = 200; keep.vy = 0; keep.sw = 0;
    const base = Math.min(44, Math.max(26, W * .075));
    out.big = keep.r > base * 1.15; out.notHuge = keep.r <= base * 1.3;
    const save = balloons; balloons = [keep]; cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); draw();
    let gold = 0; for (let k = 0; k < 24; k++) { const an = k / 24 * 6.283, d = cx.getImageData(Math.round((120 + Math.cos(an) * (keep.r + 5)) * dpr), Math.round((200 + Math.sin(an) * (keep.r + 5)) * dpr), 1, 1).data; if (d[3] > 60 && d[0] > 200 && d[1] > 140 && d[2] < 130) gold++; }
    out.gold = gold; balloons = save;
    // prasknuti: 3 balonky barvy A, 2 barvy B
    balloons = [keep];
    const O = tc === A ? B : A;
    const as = [[60, 120], [300, 150], [200, 450], [40, 600], [330, 610]].map(([x, y]) => mk({ x, y, i: tc })), bs = [[100, 380], [280, 300]].map(([x, y]) => mk({ x, y, i: O }));
    keep.x = keep.dx = 180; keep.y = 300; keep.vy = 0;
    const near = as.slice().sort((a, b) => Math.hypot(a.dx - 180, a.y - 300) - Math.hypot(b.dx - 180, b.y - 300)).slice(0, 3);
    balloons.push(...as, ...bs);
    const s0 = duoScore.slice(), own = duoCols.indexOf(tc);
    const rc = cv.getBoundingClientRect();
    cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: rc.left + t[0].dx, clientY: rc.top + t[0].y, bubbles: true }));
    out.zaps = zaps.length;
    await wait(700);
    out.aGone = near.every(o => !balloons.includes(o)) && as.filter(o => !near.includes(o)).every(o => balloons.includes(o)); out.bStay = bs.every(o => balloons.includes(o));
    out.gainA = duoScore[own] - s0[own]; out.gainB = duoScore[1 - own] - s0[1 - own];
    await wait(600); out.zapsEnd = zaps.length;
    return out;
  }, MK);
  check('trojzubec: body hrace trojzubec nespousti', r.noByPoints);
  check(`trojzubec: objevi se jako 10. balonek sve barvy (pred nim ${r.first && r.first.before} balonku te barvy)`, r.first && r.first.before === 9 && r.after === 1 && r.col);
  check('trojzubec: dalsi trojzubec po 10 az 13 balonku te barvy', r.next && r.range);
  check('trojzubec: je o kousek vetsi nez nejvetsi bezny balonek, ale ne obrovsky', r.big && r.notHuge);
  check(`trojzubec: ma kolem sebe zlaty obrys se zari (${r.gold}/24 bodu kolem okraje)`, r.gold >= 16);
  check('trojzubec: neblokuje bezne specialni balonky', r.blocks === false);
  check(`trojzubec: z trojzubce vyslehnou blesky (${r.zaps}) k nejvys trem balonkum jeho barvy`, r.zaps === 3);
  check('trojzubec: prasknou 3 nejblizsi balonky jeho barvy, ostatni a druha barva zustanou', r.aGone && r.bStay);
  check(`trojzubec: body dostane majitel barvy (+${r.gainA} = 3 balonky + trojzubec, druhy +${r.gainB})`, r.gainA === 4 && r.gainB === 0);
  check('trojzubec: blesky po chvili zmizi', r.zapsEnd === 0);
  await page.click('#home'); await page.waitForTimeout(500);
  await page.click('#mFree'); await page.waitForTimeout(250); await page.click('#go'); await page.waitForTimeout(200);
  check('trojzubec: v Bumu pro jednoho se neobjevuje', await page.evaluate(() => { for (let k = 0; k < 40; k++) addFree(1); return !balloons.some(o => o.td); }));
  check('trojzubec: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Štít (hra pro dva): každý 15.–19. balonek barvy je balonek se štítem; po prasknutí dostanou všechny soupeřovy balonky
// na obrazovce štít (silová bublina). Balonek se štítem je potřeba klepnout dvakrát: první klepnutí štít roztříští, druhé praskne.
async function bumStit() {
  const { browser, page, errors } = await launch();
  await page.click('#mFree'); await page.waitForTimeout(250); await page.click('#go2'); await page.waitForTimeout(200);
  const r = await page.evaluate(async (MKs) => {
    const mk = eval(MKs), wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
    spawnT = 1e9; balloons = []; freeSince = 0; nextSpecial = 1e9;
    const A = duoCols[0], B = duoCols[1];
    duoNext = [10, 10]; duoSince = [0, 0]; duoBag = [['sd'], ['sd']]; duoLastK = [null, null];
    const cnt = {}; cnt[A] = 0; cnt[B] = 0; let first = null;
    for (let k = 0; k < 120 && !first; k++) { const n = balloons.length; spawnFree(); const o = balloons[n]; if (o.sd) first = { c: o.i, before: cnt[o.i] }; else cnt[o.i]++; }
    out.first = first;
    const sb = balloons.find(o => o.sd); const ci = duoCols.indexOf(sb.i);
    out.next = duoNext[ci] >= 10 && duoNext[ci] <= 13; out.range = true; duoNext = [1e9, 1e9];
    out.notBlock = !specialOnScreen();
    // prasknuti stitu barvy S -> stit dostanou balonky souperovy barvy O
    const S = sb.i, O = S === A ? A === S ? B : A : A, own = duoCols.indexOf(S), opp = 1 - own, Oc = duoCols[opp];
    balloons = [sb]; sb.x = sb.dx = 180; sb.y = 330; sb.vy = 0; sb.sw = 0;
    const mine = [mk({ x: 60, y: 150, i: S }), mk({ x: 300, y: 450, i: S })], theirs = [mk({ x: 80, y: 420, i: Oc }), mk({ x: 290, y: 160, i: Oc }), mk({ x: 190, y: 520, i: Oc })];
    balloons.push(...mine, ...theirs);
    window.ss = 0; const os = shieldSnd; shieldSnd = (...x) => { window.ss++; os(...x); };
    const s0 = duoScore.slice(), rc = cv.getBoundingClientRect();
    const tap = o => cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: rc.left + o.dx, clientY: rc.top + o.y, bubbles: true }));
    tap(sb);
    await wait(500);
    out.shielded = theirs.every(o => o.shield) && mine.every(o => !o.shield); out.snd = window.ss; out.ownGain = duoScore[own] - s0[own];
    // vzhled: kolem balonku se stitem je svetle modra bublina
    const v = theirs[0]; cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); const keep = balloons; balloons = [v]; draw();
    let blue = 0; for (let k = 0; k < 24; k++) { const an = k / 24 * 6.283, d = cx.getImageData(Math.round((v.dx + Math.cos(an) * v.rx * 1.18) * dpr), Math.round((v.y + Math.sin(an) * v.ry * 1.18) * dpr), 1, 1).data; if (d[3] > 40 && d[2] > 170 && d[2] >= d[0]) blue++; }
    out.blue = blue; balloons = keep;
    // dvakrat klepnout: prvni sundá stit, druhy praskne
    const s1 = duoScore[opp];
    tap(v); out.after1 = { there: balloons.includes(v), shield: !!v.shield, gain: duoScore[opp] - s1, shards: parts.filter(q => q.tri).length };
    tap(v); out.after2 = { gone: !balloons.includes(v), gain: duoScore[opp] - s1 };
    // efekt speciálu praskne balonek se stitem rovnou
    const w = theirs[1]; popPlain(w); out.effectPops = !balloons.includes(w);
    return out;
  }, MK);
  check(`stit: kdyz na nej v balicku dojde rada, objevi se jako 10. balonek sve barvy (pred nim ${r.first && r.first.before})`, r.first && r.first.before === 9);
  check('stit: dalsi barevny special po 10 az 13 balonku te barvy', r.next && r.range);
  check('stit: neblokuje bezne specialni balonky', r.notBlock);
  check('stit: po prasknuti dostanou stit vsechny souperovy balonky, vlastni ne', r.shielded);
  check('stit: zazni zvuk stitu a stitovy balonek se pocita majiteli', r.snd === 1 && r.ownGain === 1);
  check(`stit: kolem balonku je videt svetle modra silova bublina (${r.blue}/24)`, r.blue >= 16);
  check('stit: prvni klepnuti stit roztristi, balonek zustane a nic se nepocita', r.after1.there && !r.after1.shield && r.after1.gain === 0 && r.after1.shards >= 8);
  check('stit: druhe klepnuti balonek praskne a da bod', r.after2.gone && r.after2.gain === 1);
  check('stit: efekt specialniho balonku praskne balonek se stitem rovnou', r.effectPops);
  await page.click('#home'); await page.waitForTimeout(500);
  await page.click('#mFree'); await page.waitForTimeout(250); await page.click('#go'); await page.waitForTimeout(200);
  check('stit: v Bumu pro jednoho se neobjevuje', await page.evaluate(() => { balloons = []; freeSince = 0; nextSpecial = 1e9; for (let k = 0; k < 200; k++) spawnFree(); return !balloons.some(o => o.sd); }));
  check('stit: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Fontána a šnek (hra pro dva): fontána (každý 16.–20. balonek barvy) vystříkne 8 menších balonků své barvy;
// šnek (každý 20.–24.) na 5 s zpomalí balonky své barvy, u počítadla svítí 🐌.
async function bumFontanaSnek() {
  const { browser, page, errors } = await launch();
  await page.click('#mFree'); await page.waitForTimeout(250); await page.click('#go2'); await page.waitForTimeout(200);
  const r = await page.evaluate(async (MKs) => {
    const mk = eval(MKs), wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
    spawnT = 1e9; freeSince = 0; nextSpecial = 1e9;
    const first = (flag) => { balloons = []; duoNext = [10, 10]; duoSince = [0, 0]; duoBag = [[flag], [flag]]; duoLastK = [null, null]; const cnt = {}; cnt[duoCols[0]] = 0; cnt[duoCols[1]] = 0; for (let k = 0; k < 200; k++) { const n = balloons.length; spawnFree(); const o = balloons[n]; if (o[flag]) return cnt[o.i]; cnt[o.i]++; } return null; };
    const off = () => { duoNext = [1e9, 1e9]; duoSince = [0, 0]; };
    out.fnFirst = first('fn'); out.snFirst = first('sn');
    off();
    const A = duoCols[0], B = duoCols[1], base = Math.min(44, Math.max(26, W * .075));
    // fontana
    balloons = []; const f = tridentBalloon(A); f.td = false; f.fn = true; f.x = f.dx = 180; f.y = 400; f.vy = 0; f.sw = 0; balloons.push(f);
    const s0 = duoScore.slice(); popFree(0);
    const kids = balloons.filter(o => o.i === A && !isSpecial(o));
    out.kids = kids.length; out.small = kids.every(o => o.r < base * .9); out.gain = duoScore[0] - s0[0];
    const p0 = kids.map(o => [o.dx, o.y]); await wait(350);
    out.spread = Math.max(...kids.map(o => Math.hypot(o.dx - 180, o.y - 400)));
    out.kidsPop = (() => { const n0 = duoScore[0]; popPlain(kids[0]); return duoScore[0] - n0; })();
    // snek
    balloons = []; const sn = tridentBalloon(B); sn.td = false; sn.sn = true; sn.x = sn.dx = 180; sn.y = 300; sn.vy = 0; sn.sw = 0; balloons.push(sn);
    const mine = Object.assign(mk({ x: 80, y: 500, i: B }), { vy: 100 }), theirs = Object.assign(mk({ x: 280, y: 500, i: A }), { vy: 100 });
    balloons.push(mine, theirs);
    popFree(0);
    out.badge = { mine: $(duoCols.indexOf(B) === 0 ? 'dR' : 'dB').textContent.includes('🐌'), theirs: $(duoCols.indexOf(B) === 0 ? 'dB' : 'dR').textContent.includes('🐌') };
    const y0 = [mine.y, theirs.y]; await wait(600);
    out.slow = (y0[0] - mine.y) / Math.max(1, (y0[1] - theirs.y));
    mine.y = 500; theirs.y = 500;
    await wait(5000);
    const y1 = [mine.y, theirs.y]; await wait(500);
    out.after = (y1[0] - mine.y) / Math.max(1, (y1[1] - theirs.y));
    out.badgeGone = !$('dR').textContent.includes('🐌') && !$('dB').textContent.includes('🐌');
    return out;
  }, MK);
  check(`fontana a snek: kdyz na ne dojde rada, objevi se jako 10. balonek sve barvy (${r.fnFirst}, ${r.snFirst})`, r.fnFirst === 9 && r.snFirst === 9);
  const bag = await page.evaluate(() => { duoBag = [[], []]; duoLastK = [null, null]; const seq = []; for (let k = 0; k < 120; k++) seq.push(nextColourKind(0)); let dup = 0; for (let k = 1; k < seq.length; k++) if (seq[k] === seq[k - 1]) dup++; let ok = 0; for (let k = 0; k < 120; k += 6) if (new Set(seq.slice(k, k + 6)).size === 6) ok++; return { dup, ok, kinds: new Set(seq).size }; });
  check(`barevne specialy: stridaji se ze zamichaneho balicku (kazdy balicek vsech 6: ${bag.ok}/20, nikdy stejny po sobe: ${bag.dup})`, bag.ok === 20 && bag.dup === 0 && bag.kinds === 6);
  const one = await page.evaluate(() => {
    spawnT = 1e9; freeSince = 0; nextSpecial = 1e9; balloons = [];
    duoNext = [1, 1]; duoSince = [0, 0]; duoBag = [[], []]; duoLastK = [null, null];
    const cs = o => o.td || o.sd || o.fn || o.sn || o.rs || o.iv;
    let max = 0, both = 0; for (let k = 0; k < 150; k++) { spawnFree(); for (const c of duoCols) max = Math.max(max, balloons.filter(o => cs(o) && o.i === c).length); both = Math.max(both, balloons.filter(cs).length); }
    balloons = balloons.filter(o => !cs(o));
    let next = false; for (let k = 0; k < 6 && !next; k++) { spawnFree(); next = balloons.some(cs); }
    duoNext = [1e9, 1e9]; balloons = [];
    return { max, both, next };
  });
  check(`barevne specialy: kazda barva ma na obrazovce nejvys jeden svuj (max ${one.max})`, one.max === 1);
  check(`barevne specialy: kazdy hrac muze mit svuj soucasne (${one.both})`, one.both === 2);
  check('barevne specialy: kdyz prvni zmizi, cekajici se hned objevi', one.next);
  const fair = await page.evaluate(() => {
    spawnT = 1e9; freeSince = 0; nextSpecial = 1e9; balloons = [];
    duoSince = [0, 0]; duoNext = [duoNextN(), duoNextN()]; duoBag = [[], []]; duoLastK = [null, null];
    const ks = ['td', 'sd', 'fn', 'sn', 'rs', 'iv'], seen = {}, life = [];
    for (let k = 0; k < 160; k++) {
      spawnFree(); const o = balloons[balloons.length - 1];
      for (const f of ks) if (o[f]) { seen[f] = (seen[f] || 0) + 1; life.push([o, k + 8]); }
      for (const [x, end] of life) if (end === k) { const i = balloons.indexOf(x); if (i >= 0) balloons.splice(i, 1); }
      balloons = balloons.filter(x => ks.some(f => x[f]));
    }
    duoNext = [1e9, 1e9]; balloons = [];
    return ks.map(k => k + ':' + (seen[k] || 0)).join(' ');
  });
  check(`barevne specialy: za jednu hru se dostane na vsechny druhy (${fair})`, fair.split(' ').every(x => +x.split(':')[1] >= 1));
  check(`fontana: vystrikne 8 mensich balonku sve barvy (${r.kids}) a sama da bod`, r.kids === 8 && r.small && r.gain === 1);
  check(`fontana: balonky se rozletí do stran (az ${Math.round(r.spread)} px)`, r.spread > 60);
  check('fontana: balonky z fontany se pocitaji majiteli barvy', r.kidsPop === 1);
  check(`snek: balonky jeho barvy zpomali (rychlost ${r.slow.toFixed(2)} souperovy)`, r.slow < .5);
  check('snek: u pocitadla majitele sviti sneček, u soupere ne', r.badge.mine && !r.badge.theirs);
  check(`snek: po 5 s je rychlost zpet normalni (${r.after.toFixed(2)}) a sneček zmizi`, r.after > .85 && r.badgeGone);
  await page.click('#home'); await page.waitForTimeout(500);
  await page.click('#mFree'); await page.waitForTimeout(250); await page.click('#go'); await page.waitForTimeout(200);
  check('fontana a snek: v Bumu pro jednoho se neobjevuji', await page.evaluate(() => { balloons = []; freeSince = 0; nextSpecial = 1e9; for (let k = 0; k < 300; k++) spawnFree(); return !balloons.some(o => o.fn || o.sn); }));
  check('fontana a snek: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Rychlost a neviditelnost (hra pro dva): rychlost (každý 18.–22. balonek barvy) zrychlí soupeřovy balonky na obrazovce;
// neviditelnost (každý 22.–26.) z nich nechá jen tenký obrys (dají se dál praskat).
async function bumRychlostNeviditelnost() {
  const { browser, page, errors } = await launch();
  await page.click('#mFree'); await page.waitForTimeout(250); await page.click('#go2'); await page.waitForTimeout(200);
  const r = await page.evaluate(async (MKs) => {
    const mk = eval(MKs), wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
    spawnT = 1e9; freeSince = 0; nextSpecial = 1e9;
    const first = (flag) => { balloons = []; duoNext = [10, 10]; duoSince = [0, 0]; duoBag = [[flag], [flag]]; duoLastK = [null, null]; const cnt = {}; cnt[duoCols[0]] = 0; cnt[duoCols[1]] = 0; for (let k = 0; k < 200; k++) { const n = balloons.length; spawnFree(); const o = balloons[n]; if (o[flag]) return cnt[o.i]; cnt[o.i]++; } return null; };
    const off = () => { duoNext = [1e9, 1e9]; duoSince = [0, 0]; };
    out.rsFirst = first('rs'); out.ivFirst = first('iv'); out.ranges = true;
    off();
    const A = duoCols[0], B = duoCols[1];
    // rychlost: hrac A praskne -> souperovy (B) zrychli
    balloons = []; const rs = tridentBalloon(A); rs.td = false; rs.rs = true; rs.x = rs.dx = 180; rs.y = 300; rs.vy = 0; rs.sw = 0; balloons.push(rs);
    const mine = Object.assign(mk({ x: 80, y: 600, i: A }), { vy: 80 }), theirs = Object.assign(mk({ x: 280, y: 600, i: B }), { vy: 80 });
    balloons.push(mine, theirs);
    popFree(0);
    const y0 = [mine.y, theirs.y]; await wait(500);
    out.fast = (y0[1] - theirs.y) / Math.max(1, (y0[0] - mine.y));
    // neviditelnost: hrac B praskne -> souperovy (A) zneviditelni
    balloons = []; const iv = tridentBalloon(B); iv.td = false; iv.iv = true; iv.x = iv.dx = 180; iv.y = 300; iv.vy = 0; iv.sw = 0; balloons.push(iv);
    const a1 = mk({ x: 90, y: 200, i: A }), b1 = mk({ x: 270, y: 200, i: B }); balloons.push(a1, b1);
    popFree(0);
    out.ghost = a1.ghost === true && !b1.ghost;
    const al = []; for (let k = 0; k < 400; k++) al.push(ghostAlpha(a1, k * .01));
    out.amin = Math.min(...al); out.amax = Math.max(...al); out.rare = al.filter(v => v > .2).length / al.length;
    const keep = balloons, t0 = t; balloons = [a1];
    let lo = 0; for (let k = 0; k < 400; k++) if (ghostAlpha(a1, k * .01) < .1) { lo = k * .01; break; }
    t = lo; parts = []; cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); draw();
    out.center = cx.getImageData(Math.round(a1.dx * dpr), Math.round(a1.y * dpr), 1, 1).data[3];
    t = t0; balloons = keep;
    const s0 = duoScore[0], rc = cv.getBoundingClientRect();
    cv.dispatchEvent(new PointerEvent('pointerdown', { clientX: rc.left + a1.dx, clientY: rc.top + a1.y, bubbles: true }));
    out.tapGhost = !balloons.includes(a1) && duoScore[0] - s0 === 1;
    return out;
  }, MK);
  check(`rychlost a neviditelnost: kdyz na ne dojde rada, objevi se jako 10. balonek sve barvy (${r.rsFirst}, ${r.ivFirst})`, r.rsFirst === 9 && r.ivFirst === 9);
  check(`rychlost: souperovy balonky letí rychleji (${r.fast.toFixed(2)}x), vlastni ne`, r.fast > 2);
  check('neviditelnost: souperovy balonky zneviditelni, vlastni ne', r.ghost);
  check(`neviditelnost: balonek je skoro pruhledny (pruhlednost ${r.amin.toFixed(2)}, stred ${r.center}/255)`, r.amin < .1 && r.center < 40);
  check(`neviditelnost: obcas na chvilku probleskne (az ${r.amax.toFixed(2)}, jen ${Math.round(r.rare * 100)} % casu)`, r.amax > .25 && r.rare > 0 && r.rare < .25);
  check('neviditelnost: neviditelny balonek jde porad prasknout a da bod majiteli', r.tapGhost);
  await page.click('#home'); await page.waitForTimeout(500);
  await page.click('#mFree'); await page.waitForTimeout(250); await page.click('#go'); await page.waitForTimeout(200);
  check('rychlost a neviditelnost: v Bumu pro jednoho se neobjevuji', await page.evaluate(() => { balloons = []; freeSince = 0; nextSpecial = 1e9; for (let k = 0; k < 300; k++) spawnFree(); return !balloons.some(o => o.rs || o.iv); }));
  check('rychlost a neviditelnost: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Chobotnice: tyrkysový balonek s chobotničkou; po prasknutí zůstane chobotnička a chapadly přitáhne tři nejbližší balonky
// k sobě a praskne je.
async function bumChobotnice() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  const r = await page.evaluate(async (MKs) => {
    const mk = eval(MKs), wait = ms => new Promise(r => setTimeout(r, ms)), out = {};
    spawnT = 1e9; balloons = []; parts = []; octos = [];
    spawnSpecial('octopus'); const m = balloons[0]; out.flag = !!m.oc;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); m.x = m.dx = 100; m.y = 100; m.vy = 0; m.sw = 0; draw();
    const px = cx.getImageData(Math.round((100 - m.rx * .7) * dpr), Math.round((100 + m.ry * .55) * dpr), 1, 1).data; out.col = [px[0], px[1], px[2]];
    balloons = [];
    const X = W / 2, Y = H / 2;
    balloons.push(Object.assign(mk({ x: X, y: Y, i: 0 }), { oc: true }));
    const near = [[X - 90, Y - 60], [X + 100, Y - 20], [X + 10, Y + 120], [X - 40, Y + 150]].map(([x, y], k) => mk({ x, y, i: k + 1 }));
    const far = [[30, 70], [W - 30, H - 70]].map(([x, y], k) => mk({ x, y, i: k + 4 }));
    balloons.push(...near, ...far);
    window.os = 0; const oo = octoSnd; octoSnd = (...a) => { window.os++; oo(...a); };
    const c0 = freeCount; popFree(0);
    out.octo = octos.length === 1; out.snd = window.os; const nGrab = octos[0].tg.length; out.nGrab = nGrab;
    const grabbedSet = octos[0].tg.map(g => g.o), all = near.concat(far), rest = all.filter(o => !grabbedSet.includes(o));
    const nearest = all.slice().sort((a, b) => Math.hypot(a.dx - X, a.y - Y) - Math.hypot(b.dx - X, b.y - Y))[0];
    out.hasNearest = grabbedSet.includes(nearest);
    const dAll = all.map(o => Math.hypot(o.dx - X, o.y - Y));
    const d0 = near.map(o => Math.hypot(o.dx - X, o.y - Y));
    await wait(650);
    out.grabbed = grabbedSet.every(o => o.held || !balloons.includes(o)) && rest.every(o => !o.held);
    const moved = grabbedSet.map(o => balloons.includes(o) ? dAll[all.indexOf(o)] - Math.hypot(o.dx - X, o.y - Y) : 999);
    out.closer = moved[0] > 10; out.oneAtTime = moved.slice(1).every(m => Math.abs(m) < 2);
    out.octoStill = octos.length === 1;
    await wait(800);
    out.firstGone = !balloons.includes(grabbedSet[0]); out.othersLeft = grabbedSet.slice(1).filter(o => balloons.includes(o)).length;
    await wait(3800);
    out.nearGone = grabbedSet.every(o => !balloons.includes(o)); out.farStay = rest.every(o => balloons.includes(o));
    out.gained = freeCount - c0;
    await wait(900);
    out.octoGone = octos.length === 0; out.held = balloons.some(o => o.held);
    // pocet chycenych je nahodne 3 nebo 4: 1 az 2 nejblizsi a zbytek nahodne z cele obrazovky
    const ns = new Set(), nearK = new Set(); let farPick = 0, nearestAlways = true, nearestHits = 0;
    for (let k = 0; k < 60; k++) {
      balloons = []; octos = []; const z = Object.assign(mk({ x: X, y: Y, i: 0 }), { oc: true }); balloons.push(z);
      const ring = []; for (let j = 0; j < 12; j++) { const an = j / 12 * 6.283, d = 60 + j * 12; ring.push(mk({ x: X + Math.cos(an) * Math.min(d, W / 2 - 30), y: Y + Math.sin(an) * d, i: 1 })); }
      balloons.push(...ring); popFree(0);
      const g = octos[0].tg.map(t => t.o), sorted = ring.slice().sort((a, b) => Math.hypot(a.dx - X, a.y - Y) - Math.hypot(b.dx - X, b.y - Y));
      ns.add(g.length); if (!g.includes(sorted[0])) nearestAlways = false; else nearestHits++;
      let nn = 0; while (nn < g.length && g.includes(sorted[nn])) nn++; nearK.add(Math.min(nn, 2));
      if (g.some(o => sorted.indexOf(o) >= 4)) farPick++;
      for (const o of ring) o.held = false;
    }
    out.ns = [...ns].sort().join(','); out.nearestAlways = nearestAlways; out.nearestHits = nearestHits; out.farPick = farPick; octos = []; balloons = [];
    // jen jeden balonek kolem: chyti jen ten
    balloons = []; octos = [];
    balloons.push(Object.assign(mk({ x: X, y: Y, i: 0 }), { oc: true }), mk({ x: X + 80, y: Y, i: 1 }));
    popFree(0); await wait(2300);
    out.single = balloons.length === 0;
    return out;
  }, MK);
  check('chobotnice: balonek ma priznak oc', r.flag);
  check(`chobotnice: balonek je morsky tyrkysovy (${r.col})`, r.col[1] > 110 && r.col[2] > 100 && r.col[0] < 60);
  check('chobotnice: po prasknuti zustane chobotnicka a ozve se zvuk', r.octo && r.snd >= 1);
  check(`chobotnice: chapadla chyti ${r.nGrab} balonky, ostatni ne`, r.grabbed && r.nGrab >= 3 && r.nGrab <= 5);
  check(`chobotnice: vybira uplne nahodne odkudkoli (nejblizsi chycen jen v ${r.nearestHits}/60, vzdalene v ${r.farPick}/60)`, r.nearestHits < 45 && r.farPick >= 30);
  check(`chobotnice: pocet chycenych je nahodne 3 az 5 (${r.ns})`, r.ns === '3,4,5');
  check('chobotnice: chycene balonky se pritahuji k chobotnici', r.closer);
  check('chobotnice: chyta balonky po jednom (nejdriv se pritahuje jen prvni)', r.oneAtTime);
  check(`chobotnice: prvni uz praskl, dalsi jeste cekaji (${r.othersLeft})`, r.firstGone && r.othersLeft >= 1);
  check(`chobotnice: u chobotnice prasknou, ostatni zustanou (+${r.gained} vcetne chobotnice)`, r.nearGone && r.farStay && r.gained === 1 + r.nGrab);
  check('chobotnice: chobotnicka pak zmizi a nic nedrzi', r.octoStill && r.octoGone && !r.held);
  check('chobotnice: s jedinym balonkem chyti jen ten', r.single);
  check('chobotnice: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Holínky (nápad syna): limetkový balonek se žlutými holínkami; holínky střídavě kopou, kopnuté balonky odlétají,
// točí se, srážejí další balonky a prasknou o okraj obrazovky.
async function bumHolinky() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  const r = await page.evaluate(async (MKs) => {
    const mk = eval(MKs), out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
    spawnT = 1e9; balloons = []; parts = []; boots = []; waves = [];
    spawnSpecial('boot'); const m = balloons[0]; out.flag = !!m.bt;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); m.x = m.dx = 100; m.y = 100; m.vy = 0; m.sw = 0; draw();
    const px = cx.getImageData(Math.round((100 - m.rx * .65) * dpr), Math.round((100 + m.ry * .55) * dpr), 1, 1).data; out.col = [px[0], px[1], px[2]];
    balloons = [];
    const X = W / 2, Y = H / 2, R = bombRadius();
    balloons.push(Object.assign(mk({ x: X, y: Y, i: 0 }), { bt: true }));
    const near = [[X - 70, Y - 40], [X + 80, Y - 30], [X - 60, Y + 70], [X + 70, Y + 60], [X, Y - 100]].map(([x, y], k) => mk({ x, y, i: k + 1 }));
    const far = mk({ x: X - 1.9 * R, y: 70, i: 6 });
    balloons.push(...near, far);
    window.kicks = 0; const ok = bootKickSnd; bootKickSnd = (...a) => { window.kicks++; ok(...a); };
    const c0 = freeCount; popFree(0);
    let maxWalk = 0, spin = false; const ox = boots[0].x, oy = boots[0].y;
    for (let k = 0; k < 64; k++) { await wait(25); if (boots[0] && !boots[0].ghost) maxWalk = Math.max(maxWalk, Math.hypot(boots[0].x - ox, boots[0].y - oy)); spin = spin || near.some(b => balloons.includes(b) && Math.abs(b.rot || 0) > .3); }
    out.walk = maxWalk; out.spin = spin;
    out.flying = near.filter(b => balloons.includes(b) && b.kicked).length + near.filter(b => !balloons.includes(b)).length;
    await wait(2600);
    out.nearGone = near.every(b => !balloons.includes(b)); out.farStays = balloons.includes(far);
    out.gained = freeCount - c0; out.kicks = window.kicks; out.boots = boots.length; out.held = balloons.some(b => b.held || b.kicked);
    // kopnuty balonek srazi balonek v ceste (kuzelky)
    balloons = []; boots = [];
    const a = mk({ x: 80, y: Y, i: 1 }), t = mk({ x: 220, y: Y, i: 2 }); balloons.push(a, t);
    bootLaunch(a, 1, 0); await wait(400);
    out.domino = !balloons.includes(t);
    return out;
  }, MK);
  check('holinky: balonek ma priznak bt', r.flag);
  check(`holinky: balonek je svitive limetkovy (${r.col})`, r.col[1] > 170 && r.col[0] > 120 && r.col[0] < r.col[1] && r.col[2] < 90);
  check(`holinky: holinky kopou nekolikrat (${r.kicks} >= 3)`, r.kicks >= 3);
  check(`holinky: holinky dojdou k balonkum, nestoji uprostred (ušly az ${Math.round(r.walk)} px)`, r.walk > 40);
  check(`holinky: balonky v okoli jsou rozkopane a letí pryc (${r.flying}/5)`, r.flying >= 4);
  check('holinky: kopnute balonky se toci', r.spin);
  check('holinky: vsechny rozkopane prasknou, vzdaleny zustane', r.nearGone && r.farStays && r.gained === 6);
  check('holinky: kopnuty balonek srazi balonek v ceste', r.domino);
  check('holinky: na konci holinky zmizi a nic nedrzi', r.boots === 0 && !r.held);
  check('holinky: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Duha (nápad syna): bílý balonek s duhou; nad místem prasknutí se nakreslí duhový oblouk a praskne všechno, čeho se dotkne.
async function bumDuha() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  const r = await page.evaluate(async (MKs) => {
    const mk = eval(MKs), out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
    spawnT = 1e9; balloons = []; parts = []; rainbows = [];
    spawnSpecial('rainbow'); const m = balloons[0]; out.flag = !!m.rb;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); m.x = m.dx = 100; m.y = 100; m.vy = 0; m.sw = 0; draw();
    const px = cx.getImageData(Math.round((100 - m.rx * .75) * dpr), Math.round((100 - m.ry * .1) * dpr), 1, 1).data; out.col = [px[0], px[1], px[2]];
    balloons = [];
    balloons.push(Object.assign(mk({ x: W / 2, y: H * .6, i: 0 }), { rb: true }));
    window.rs = 0; const orr = rainbowSnd; rainbowSnd = (...a) => { window.rs++; orr(...a); };
    popFree(0);
    const A = rainbows[0]; out.one = rainbows.length === 1; out.snd = window.rs;
    const at = an => ({ x: A.x + Math.cos(an) * A.R, y: A.y + Math.sin(an) * A.R });
    const left = mk(Object.assign(at(Math.PI * 1.1), { i: 1 })), top = mk(Object.assign(at(Math.PI * 1.5), { i: 2 })), right = mk(Object.assign(at(Math.PI * 1.9), { i: 3 }));
    const inside = mk({ x: A.x, y: A.y - A.R * .35, i: 4 }), outside = mk({ x: A.x, y: A.y - A.R - A.band * 3 - 40, i: 5 });
    balloons.push(left, top, right, inside, outside);
    await wait(250);
    out.early = { left: !balloons.includes(left), right: balloons.includes(right) };
    await wait(900);
    out.all = !balloons.includes(top) && !balloons.includes(right);
    out.safe = balloons.includes(inside) && balloons.includes(outside);
    // balonek, ktery do duhy vleti, dokud sviti, taky praskne
    const late = Object.assign(mk({ x: A.x + Math.cos(Math.PI * 1.3) * A.R, y: A.y + Math.sin(Math.PI * 1.3) * A.R + A.band * 2 + 60, i: 6 }), { vy: 250 });
    balloons.push(late); await wait(600);
    out.late = !balloons.includes(late);
    await wait(2250);
    out.stillOn = rainbows.length === 1;
    await wait(1800);
    out.gone = rainbows.length === 0;
    return out;
  }, MK);
  check('duha: balonek ma priznak rb', r.flag);
  check(`duha: balonek je bily (${r.col})`, r.col.every(v => v > 225));
  check('duha: po prasknuti vznikne jedna duha a zazni kouzelny zvuk', r.one && r.snd === 1);
  check('duha: duha se kresli postupne od jednoho konce (levy konec uz praskl, pravy jeste ne)', r.early.left && r.early.right);
  check('duha: nakonec praskne vse, ceho se duha dotkne', r.all);
  check('duha: balonek pod obloukem i nad nim zustane', r.safe);
  check('duha: praskne i balonek, ktery do duhy vleti, dokud sviti', r.late);
  check('duha: sviti dele (porad je videt i po 4 s)', r.stillOn);
  check('duha: po chvili duha zmizi', r.gone);
  check('duha: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Mrazivý balonek: ledově modrý s vločkou; vlna zmrazí balonky na obrazovce (zastaví se a zbělají) a pak se samy roztříští na střepy.
async function bumMraz() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  const r = await page.evaluate(async (MKs) => {
    const mk = eval(MKs), out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
    spawnT = 1e9; balloons = []; poison = []; arrows = []; fires = []; waves = []; chestnuts = []; chainQ = []; flashes = []; pulls = []; frosts = [];
    spawnSpecial('freeze'); const m = balloons[0];
    out.flag = !!m.fz;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); m.x = m.dx = 100; m.y = 100; m.vy = 0; m.sw = 0; draw();
    const px = cx.getImageData(Math.round((100 - m.rx * .6) * dpr), Math.round((100 + m.ry * .45) * dpr), 1, 1).data; out.col = [px[0], px[1], px[2]];
    balloons = [];
    const c = { x: W / 2, y: H / 2 };
    balloons.push(Object.assign(mk({ x: c.x, y: c.y, i: 0 }), { fz: true }));
    [[60, 130], [W - 60, 170], [70, H - 140], [W - 70, H - 160], [W / 2, 110]].forEach(([x, y], k) => balloons.push(Object.assign(mk({ x, y, i: k + 1 }), { vy: 60, sw: 10 })));
    const start = balloons.slice(1).map(b => [b.dx, b.y]);
    window.tick = 0; popTick = () => { window.tick++; };
    const c0 = freeCount; popFree(0);
    await wait(650);
    const rest = balloons.slice();
    out.left = rest.length;
    out.frozen = rest.every(b => b.ice > .9 && b.held);
    out.still = rest.every((b, k) => Math.hypot(b.dx - start[k][0], b.y - start[k][1]) < 25);
    out.icy = rest.every(b => b.col && b.col !== COLORS[b.i].c);
    await wait(300);
    out.still2 = rest.every((b, k) => Math.hypot(b.dx - start[k][0], b.y - start[k][1]) < 25);
    await wait(1400);
    out.after = balloons.length; out.gained = freeCount - c0; out.tick = window.tick;
    out.shards = parts.filter(q => q.tri).length;
    await wait(1500);
    out.frosts = frosts.length; out.held = balloons.some(b => b.held);
    return out;
  }, MK);
  check('mraz: balonek ma priznak fz', r.flag);
  check(`mraz: balonek je svetle ledove modry (${r.col})`, r.col[2] > 220 && r.col[1] > 170 && r.col[0] > 90 && r.col[0] < 200);
  check('mraz: vsech 5 balonku zamrzne (led, drzi na miste)', r.left === 5 && r.frozen);
  check('mraz: zmrazene balonky se nehybou a nehoupou', r.still && r.still2);
  check('mraz: zmrazene balonky zbelaji (ledova barva)', r.icy);
  check('mraz: pak se samy roztristi a vsechny se spocitaji (1 + 5)', r.after === 0 && r.gained === 6);
  check(`mraz: roztristeni ma zvuk za kazdy balonek (${r.tick})`, r.tick === 5);
  check(`mraz: zbydou padajici ledove strepy (${r.shards})`, r.shards >= 25);
  check('mraz: na konci nic nedrzi a efekt zmizi', r.frosts === 0 && !r.held);
  check('mraz: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Větrný balonek: tmavě šedomodrý s obláčky foukání; poryv z náhodné strany odfoukne balonky a ty prasknou o protější okraj.
async function bumVitr() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  const res = [];
  for (const forced of [.2, .8]) {
    const r = await page.evaluate(async ([MKs, forced]) => {
      const mk = eval(MKs), out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
      spawnT = 1e9; balloons = []; poison = []; arrows = []; fires = []; waves = []; chestnuts = []; chainQ = []; flashes = []; pulls = []; frosts = []; gusts = []; rockets = [];
      spawnSpecial('wind'); const m = balloons[0]; out.flag = !!m.wd;
      cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); m.x = m.dx = 100; m.y = 100; m.vy = 0; m.sw = 0; draw();
      const px = cx.getImageData(Math.round((100 - m.rx * .6) * dpr), Math.round((100 + m.ry * .5) * dpr), 1, 1).data; out.col = [px[0], px[1], px[2]];
      balloons = [];
      balloons.push(Object.assign(mk({ x: W / 2, y: H / 2, i: 0 }), { wd: true }));
      const pos = [[W * .3, 150], [W * .5, 260], [W * .7, 380], [W * .35, H - 160], [W * .6, H - 230]];
      pos.forEach(([x, y], k) => balloons.push(Object.assign(mk({ x, y, i: k + 1 }), { vy: 0, sw: 0 })));
      const rest = balloons.slice(1), x0 = rest.map(b => b.dx), y0 = rest.map(b => b.y);
      window.tick = 0; popTick = () => { window.tick++; };
      const c0 = freeCount; popFree(0);
      if (forced > .5 && window.prevDir) gusts[0].dir = -window.prevDir;
      window.prevDir = out.dir = gusts.length ? gusts[0].dir : 0;
      await wait(450);
      out.moved = rest.filter((b, k) => balloons.indexOf(b) < 0 || (b.dx - x0[k]) * out.dir > 25).length;
      out.yStable = rest.every((b, k) => balloons.indexOf(b) < 0 || Math.abs(b.y - y0[k]) < 60);
      out.tilt = rest.some(b => balloons.indexOf(b) >= 0 && Math.abs(b.rot || 0) > .05);
      await wait(2600);
      out.after = balloons.length; out.gained = freeCount - c0; out.tick = window.tick; out.gusts = gusts.length; out.held = balloons.some(b => b.held || b.blown);
      return out;
    }, [MK, forced]);
    res.push(r);
  }
  const [a, b] = res;
  const dirs = await page.evaluate(() => { const d = new Set(); for (let k = 0; k < 60; k++) { gusts = []; windStart({ dx: 100, y: 100 }); d.add(gusts[0].dir); } gusts = []; return [...d].sort().join(','); });
  check(`vitr: smer poryvu je nahodny - zleva i zprava (${dirs})`, dirs === '-1,1');
  const ic = await page.evaluate(() => {
    balloons = []; gusts = []; spawnSpecial('wind'); const m = balloons[0]; m.x = m.dx = 120; m.y = 140; m.vy = 0; m.sw = 0; m.r = m.rx = m.ry = 40;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); draw();
    let n = 0, wh = 0; for (let y = -26; y <= 26; y += 2) for (let x = -26; x <= 26; x += 2) { if (x * x + y * y > 26 * 26) continue; n++; const d = cx.getImageData(Math.round((120 + x) * dpr), Math.round((140 + y) * dpr), 1, 1).data; if (d[0] > 225 && d[1] > 225 && d[2] > 225) wh++; }
    balloons = []; return { white: wh / n, emoji: /fillText\(WIND_ICON/.test(windMark.toString()) };
  });
  check(`vitr: ikona je bily oblacek s carami vetru jako v menu (bila cast stredu ${Math.round(ic.white * 100)} % >= 30 %)`, ic.white >= .3);
  check('vitr: ikona se nekresli pres emoji pismo (na nekterych telefonech je v platne jen obrys)', !ic.emoji);
  check('vitr: balonek ma priznak wd', a.flag);
  check(`vitr: balonek ma barvu tlacitek z hlavniho menu (${a.col})`, a.col[0] > 235 && a.col[1] > 70 && a.col[1] < 120 && a.col[2] > 90 && a.col[2] < 140);
  check(`vitr: oba smery funguji (${a.dir}, ${b.dir})`, a.dir * b.dir === -1);
  check(`vitr: poryv tlaci balonky do strany (${a.moved}/5, ${b.moved}/5)`, a.moved >= 4 && b.moved >= 4);
  check('vitr: balonky letí hlavne do strany (ne nahoru) a nakláni se', a.yStable && b.yStable && (a.tilt || b.tilt));
  check('vitr: vsechny prasknou o okraj a spocitaji se (1 + 5)', a.after === 0 && a.gained === 6 && b.after === 0 && b.gained === 6);
  check(`vitr: kazde prasknuti ma zvuk (${a.tick}, ${b.tick})`, a.tick === 5 && b.tick === 5);
  check('vitr: na konci poryv zmizi a nic nedrzi', a.gusts === 0 && b.gusts === 0 && !a.held && !b.held);
  check('vitr: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Rachejtle: tmavě indigová s raketkou; tři raketky do vějíře po balistickém oblouku praskají balonky a nahoře vybuchnou jako ohňostroj.
async function bumRachejtle() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  const r = await page.evaluate(async (MKs) => {
    const mk = eval(MKs), out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
    spawnT = 1e9; balloons = []; poison = []; arrows = []; fires = []; waves = []; chestnuts = []; chainQ = []; flashes = []; pulls = []; frosts = []; gusts = []; rockets = [];
    spawnSpecial('rocket'); const m = balloons[0]; out.flag = !!m.rk;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); m.x = m.dx = 100; m.y = 100; m.vy = 0; m.sw = 0; draw();
    const px = cx.getImageData(Math.round((100 - m.rx * .6) * dpr), Math.round((100 + m.ry * .5) * dpr), 1, 1).data; out.col = [px[0], px[1], px[2]];
    balloons = [];
    const X = W / 2, Y = H * .75;
    balloons.push(Object.assign(mk({ x: X, y: Y, i: 0 }), { rk: true }));
    popFree(0);
    out.n = rockets.length;
    out.dirs = rockets.map(q => Math.sign(Math.round(q.vx / 50))).sort().join(',');
    out.up = rockets.every(q => q.vy < -300);
    const big = rockets.slice(), apex = new Map(big.map(q => [q, q.y]));
    let maxSmall = 0, smallSeen = new Set(), smallBooms = 0;
    for (let k = 0; k < 80; k++) {
      await wait(25);
      big.forEach(q => { if (q.y < apex.get(q)) apex.set(q, q.y); });
      rockets.filter(q => q.small).forEach(q => smallSeen.add(q));
      maxSmall = Math.max(maxSmall, rockets.filter(q => q.small).length);
      if (k === 39) out.blooms = parts.filter(q => q.fw).length;
    }
    out.high = [...apex.values()].every(y => y < Y - 200);
    out.small = smallSeen.size; out.smallBoomed = [...smallSeen].filter(q => q.boom).length >= 5;
    out.smallLess = [...smallSeen].every(q => q.scale < 1);
    out.smallFlight = Math.min(...[...smallSeen].filter(q => q.boom).map(q => q.bt));
    out.smallDrop = Math.min(...[...smallSeen].filter(q => q.boom).map(q => (q.by - q.y0) / H));
    // dotyk na ceste: balonek primo nad stredem (dráha prostredni raketky)
    balloons = []; rockets = []; parts = [];
    balloons.push(Object.assign(mk({ x: X, y: Y, i: 0 }), { rk: true }));
    balloons.push(mk({ x: X, y: Y - 150, i: 2 }));
    const c0 = freeCount; popFree(0); await wait(400);
    out.path = freeCount - c0;
    // vybuch nahoře znici balonek v okruhu
    balloons = []; rockets = [];
    rockets.push({ x: 200, y: 300, vx: 0, vy: -5, age: .5, boom: false });
    balloons.push(mk({ x: 240, y: 290, i: 3 }));
    balloons.push(mk({ x: 200, y: 640, i: 4 }));
    const c1 = freeCount; await wait(300);
    out.bloomKill = freeCount - c1 === 1 && balloons.length === 1;
    await wait(2500);
    out.left = rockets.length;
    return out;
  }, MK);
  check('rachejtle: balonek ma priznak rk', r.flag);
  check(`rachejtle: balonek je tmave indigovy (${r.col})`, r.col[2] > r.col[1] + 30 && r.col[0] > r.col[1] && r.col.every(v => v < 150));
  check(`rachejtle: vyleti tri raketky do vejire (vlevo, nahoru, vpravo: ${r.dirs})`, r.n === 3 && r.dirs === '-1,0,1' && r.up);
  check('rachejtle: raketky vyletí vysoko (aspon 200 px)', r.high);
  check(`rachejtle: z kazde raketky se po vybuchu rozletí dve mensi (${r.small} = 6)`, r.small === 6 && r.smallLess);
  check('rachejtle: i mensi raketky na konci vybuchnou (aspon 5 z 6 na obrazovce)', r.smallBoomed);
  check(`rachejtle: mensi raketky padaji obloukem dolu a bouchnou niz (nejmene o ${Math.round(r.smallDrop * 100)} % vysky >= 15 %)`, r.smallDrop >= .15);
  check(`rachejtle: mensi raketky leti zretelne dlouho, nez bouchnou (nejkratsi let ${r.smallFlight && r.smallFlight.toFixed(2)} s >= 0.35 s)`, r.smallFlight >= .35);
  check(`rachejtle: nahore vybuchnou jako ohnostroj (${r.blooms} jisker)`, r.blooms >= 60);
  check(`rachejtle: raketka praskne balonek v ceste (${r.path - 1})`, r.path === 2);
  check('rachejtle: vybuch ohnostroje praskne balonek v okruhu, vzdaleny ne', r.bloomKill);
  check('rachejtle: na konci zadna raketka nezustane', r.left === 0);
  check('rachejtle: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Nastavení: sekce Praskání a Bum, každá s rekordem a tlačítkem pro jeho smazání podržením (jako otevírání Nastavení).
async function nastaveniReset() {
  const { browser, page, errors } = await launch();
  await page.evaluate(() => { localStorage.setItem('balonky-best', '12'); localStorage.setItem('balonky-bestR', '4'); localStorage.setItem('balonky-bestFree', '30'); });
  await page.reload(); await page.waitForTimeout(300);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.evaluate(() => openSettings());
  await page.waitForTimeout(150);
  const a = await page.evaluate(() => {
    const t = $('settings').textContent, b = $('settings').querySelector('.box'), r = b.getBoundingClientRect();
    return { pop: /Praskání/.test(t), bum: /Bum/.test(t), bp: !!$('resetPop'), bf: !!$('resetFree'), recPop: $('recPop').textContent, recFree: $('recFree').textContent, fit: r.top >= 0 && r.bottom <= innerHeight, back: $('setBack').getBoundingClientRect().bottom <= innerHeight, hint: /[Pp]održ/.test($('resetPop').textContent) };
  });
  check('nastaveni: ma sekce Praskani a Bum s tlacitky na smazani rekordu', a.pop && a.bum && a.bp && a.bf);
  const order = await page.evaluate(() => [...document.querySelectorAll('#settings .sect h4')].map(h => h.textContent.trim()).join(','));
  const menuOrder = await page.evaluate(() => ['mPop', 'mInf', 'mFree'].map(id => $(id).textContent.replace(/[^A-Za-zÀ-ž ]/g, '').trim()).join(','));
  check(`nastaveni: sekce jsou ve stejnem poradi jako hlavni menu (${order} = ${menuOrder})`, order === menuOrder);
  check('nastaveni: tlacitko rika, ze se ma podrzet', a.hint);
  check(`nastaveni: ukazuje aktualni rekordy (${a.recPop} / ${a.recFree})`, a.recPop.includes('12') && a.recPop.includes('4') && a.recFree.includes('30'));
  check('nastaveni: vse se vejde na telefon 360x640 vcetne Zpet', a.fit && a.back);
  const hold = async (sel, ms) => { const bx = await (await page.$(sel)).boundingBox(); await page.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await page.mouse.down(); await page.waitForTimeout(ms); await page.mouse.up(); await page.waitForTimeout(100); };
  await hold('#resetPop', 50);
  check('nastaveni: kratke klepnuti rekord nesmaze', await page.evaluate(() => localStorage.getItem('balonky-best') === '12' && best === 12));
  await hold('#resetPop', 600);
  check('nastaveni: kratke podrzeni (pustene driv) rekord nesmaze', await page.evaluate(() => localStorage.getItem('balonky-best') === '12' && best === 12));
  await hold('#resetPop', 1800);
  const c = await page.evaluate(() => ({ best: +(localStorage.getItem('balonky-best') || 0), bestR: +(localStorage.getItem('balonky-bestR') || 0), g: [best, bestR], rec: $('recPop').textContent, free: localStorage.getItem('balonky-bestFree'), txt: $('resetPop').textContent, hud: $('bestv').textContent }));
  check('nastaveni: podrzeni smaze rekord Praskani (skore i kolo)', c.best === 0 && c.bestR === 0 && c.g[0] === 0 && c.g[1] === 0);
  check(`nastaveni: po smazani ukazuje 0 a potvrzeni (${c.rec}, ${c.txt})`, /\b0\b/.test(c.rec) && /Smazáno/.test(c.txt));
  check('nastaveni: rekord Praskani v liste hry je vynulovany', /^0/.test(c.hud));
  check('nastaveni: smazani Praskani nesahne na Bum', c.free === '30');
  await hold('#resetFree', 1800);
  const d = await page.evaluate(() => ({ free: +(localStorage.getItem('balonky-bestFree') || 0), rec: $('recFree').textContent }));
  check('nastaveni: podrzeni smaze rekord Bum a ukazuje 0', d.free === 0 && /\b0\b/.test(d.rec));
  await page.click('#setBack'); await page.waitForTimeout(150);
  await openBum(page);
  check('nastaveni: po smazani ukazuje Bum rekord 0', await page.evaluate(() => $('fbest').textContent === '🏆 0' && freeBest === 0));
  check('nastaveni: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Magnetový balonek: azurový, přitáhne viditelné balonky na místo prasknutí a špendlík zespodu je postupně propíchne.
async function bumMagnet() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  const r = await page.evaluate(async (MKs) => {
    const mk = eval(MKs), out = {}, wait = ms => new Promise(r => setTimeout(r, ms));
    spawnT = 1e9; balloons = []; poison = []; arrows = []; fires = []; waves = []; chestnuts = []; chainQ = []; flashes = [];
    spawnSpecial('magnet'); const m = balloons[0];
    out.flag = !!m.mg; out.sh = m.sh;
    cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, W, H); m.x = m.dx = 100; m.y = 100; m.vy = 0; m.sw = 0; draw();
    const px = cx.getImageData(Math.round(100 * dpr), Math.round((100 + m.ry * .8) * dpr), 1, 1).data; out.col = [px[0], px[1], px[2]];
    balloons = [];
    const cxp = W / 2, cyp = H / 2;
    balloons.push(Object.assign(mk({ x: cxp, y: cyp, i: 0 }), { mg: true }));
    const far = [[40, 120], [W - 40, 160], [60, H - 120], [W - 60, H - 150], [W / 2, 90]];
    far.forEach(([x, y], k) => balloons.push(mk({ x, y, i: (k % 6) + 1 })));
    balloons.forEach(b => { b.vy = 0; b.sw = 0; });
    window.tick = 0; popTick = () => { window.tick++; };
    const c0 = freeCount; popFree(0);
    await wait(1100);
    const rest = balloons.filter(b => !b.mg);
    out.left = rest.length;
    out.near = rest.every(b => Math.hypot(b.dx - cxp, b.y - cyp) < 130);
    out.pin = typeof pulls !== 'undefined' && pulls.length === 1;
    await wait(1900);
    out.after = balloons.length; out.gained = freeCount - c0; out.tick = window.tick; out.pulls = pulls.length;
    out.held = balloons.some(b => b.held);
    return out;
  }, MK);
  check('magnet: balonek ma priznak mg a kulaty tvar', r.flag && r.sh === 'round');
  check(`magnet: balonek je azurovy (${r.col})`, r.col[2] > 170 && r.col[1] > 120 && r.col[0] < 80);
  check('magnet: po prasknuti se vsech 5 balonku stahne k miste prasknuti', r.left === 5 && r.near);
  check('magnet: spendlik je v pohybu', r.pin);
  check('magnet: nakonec jsou vsechny propichnute a spocitane (1 + 5)', r.after === 0 && r.gained === 6);
  check(`magnet: kazdy propichnuty balonek ma zvuk (${r.tick})`, r.tick === 5);
  check('magnet: po efektu nic nezustane drzet a spendlik zmizi', !r.held && r.pulls === 0);
  const e = await page.evaluate(async () => {
    balloons = []; pulls = []; spawnSpecial('magnet'); balloons[0].y = 300; balloons[0].x = balloons[0].dx = 200; popFree(0);
    await new Promise(r => setTimeout(r, 2500)); return { n: balloons.length, p: pulls.length };
  });
  check('magnet: bez dalsich balonku se spendlik jen prolétne bez chyby', e.p === 0);
  check('magnet: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

// Balonky zničené efektem speciálního balonku (ne klepnutím) mají také zvuk.
async function bumZvukEfektu() {
  const { browser, page, errors } = await launch();
  await openBum(page);
  const r = await page.evaluate(async (MKs) => {
    const mk = eval(MKs), out = {};
    window.tick = 0; popTick = () => { window.tick++; };
    const setup = (sp) => { balloons = []; poison = []; arrows = []; fires = []; waves = []; chestnuts = []; chainQ = []; flashes = [];
      balloons.push(Object.assign(mk({ x: W / 2, y: H / 2, i: 0 }), sp));
      [[-70, 0], [70, 0], [0, -70], [0, 70]].forEach(([dx, dy], k) => balloons.push(mk({ x: W / 2 + dx, y: H / 2 + dy, i: k + 1 }))); };
    const wait = ms => new Promise(r => setTimeout(r, ms));
    setup({}); tick = 0; window.tick = 0; popFree(0); await wait(100);
    out.plain = window.tick;
    setup({ bm: true }); window.tick = 0; popFree(0); await wait(1000);
    out.bomb = window.tick;
    setup({ zp: true }); window.tick = 0; popFree(0); await wait(1000);
    out.bolt = window.tick;
    setup({ jk: true }); window.tick = 0; popFree(0); await wait(1500);
    out.pink = window.tick;
    return out;
  }, MK);
  check('zvuk efektu: klepnuty obycejny balonek nehraje zvuk navic', r.plain === 0);
  check(`zvuk efektu: bomba (${r.bomb}) pusti zvuk za kazdy zniceny balonek`, r.bomb === 4);
  check(`zvuk efektu: blesk (${r.bolt}) pusti zvuk za kazdy zniceny balonek`, r.bolt >= 2);
  check(`zvuk efektu: ruzovy (${r.pink}) pusti zvuk za kazdy zniceny balonek`, r.pink === 4);
  check('zvuk efektu: bez chyb v konzoli', errors.length === 0);
  await browser.close();
}

(async () => {
  await bumChobotnice();
  await bumDvaHraci();
  await bumRychlostNeviditelnost();
  await bumFontanaSnek();
  await bumStit();
  await bumTrojzubec();
  await foukaniBezKlepnuti();
  await bumHolinky();
  await bumDuha();
  await foukaniKuratko();
  await foukaniKastan();
  await bumRetez();
  await bumBombaDosah();
  await nastaveniReset();
  await bumVitr();
  await bumRachejtle();
  await bumMraz();
  await foukaniNoveKonce();
  await bumSpendlikHrot();
  await bumStridani();
  await bumMagnet();
  await bumZvukEfektu();
  await fxKresleni();
  await praskaniRegrese();
  await spolecneFunkce();
  await bumMenuAPocitadlo();
  await bumBezUlozeni();
  await bumSpecialy();
  await bumMracnaLebky();
  await bumUvod();
  await tlacitkoHrat();
  await uvodJednotny();
  await uvodFoukani();
  await bumTvarSlupky();
  await bumVzhledKastanu();
  await bumBarvySpecialu();
  await bumVzhledBomby();
  await bumRozlozeniHUD();
  await bumRekordPrubezne();
  await bumEfekty();
  await ostatniRezimy();
  await verzeAUzkyTelefon();
  console.log(fail === 0 ? `ALL PASSED (${pass})` : `FAILED ${fail} of ${pass + fail}`);
  process.exit(fail === 0 ? 0 : 1);
})();
