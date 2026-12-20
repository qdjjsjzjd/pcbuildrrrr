/* ===== ДВИЖОК ИГРЫ ===== */
const SAVE_KEY = 'pc_builder_tycoon_v1';

const SELLERS = ['ShenzhenTech_777', 'Дядя Ли Электроникс', 'TOP_PC_DEALS', 'Вася из Урумчи', 'MegaHardware Store', 'Lucky Panda Shop', 'Ali_Brother_CPU', 'Кот в мешке', 'NoName Official Store', 'Тётя Люба 🔥'];

const SHOPS = [
  { id: 'tm', name: 'ТехноМир', emoji: '🖥️', mult: 1.04, days: 1, desc: 'Надёжный магазин. Доставка на следующий день.' },
  { id: 'mb', name: 'Мегабайт', emoji: '💾', mult: 0.98, days: 2, desc: 'Чуть дешевле, но везут 2 дня.' },
  { id: 'es', name: 'ЭлектроСити', emoji: '⚡', mult: 1.12, days: 0, desc: 'Дорого, зато привозят сегодня же.' }
];

const EVENT_TPL = [
  { cat: 'gpu', mult: 1.3, days: 5, text: '🔥 Майнинг-бум: видеокарты подорожали на 30%' },
  { cat: 'gpu', mult: 0.85, days: 4, text: '📉 Распродажа видеокарт: −15%' },
  { cat: 'ram', mult: 1.25, days: 6, text: '📈 Дефицит памяти: оперативка +25%' },
  { cat: 'storage', mult: 0.8, days: 4, text: '💿 Склады забиты SSD: накопители −20%' },
  { cat: 'cpu', mult: 1.15, days: 5, text: '⚠️ Задержка поставок: процессоры +15%' },
  { cat: 'psu', mult: 0.85, days: 4, text: '🔌 Распродажа блоков питания: −15%' }
];

const TRAITS = {
  generous: { f: [1.45, 1.8], raise: [0.6, 0.12, 0.25] },
  normal: { f: [1.3, 1.55], raise: [0.35, 0.06, 0.12] },
  stingy: { f: [1.15, 1.32], raise: [0.08, 0.03, 0.07] }
};

const QUESTIONS = [
  { k: 'use', label: '🎯 Для чего ПК? Что запускать?' },
  { k: 'wish', label: '🔧 Пожелания по железу?' },
  { k: 'look', label: '🎨 Пожелания по корпусу и виду?' },
  { k: 'raise', label: '💰 Можно увеличить бюджет?' },
  { k: 'time', label: '⏰ К какому сроку нужно?' },
  { k: 'periph', label: '🖱️ Монитор и мышка нужны?' }
];

const SLOTS = [
  { k: 'cpu', cat: 'cpu', label: 'Процессор' },
  { k: 'cooler', cat: 'cooler', label: 'Кулер' },
  { k: 'mobo', cat: 'mobo', label: 'Материнская плата' },
  { k: 'ram', cat: 'ram', label: 'Оперативная память' },
  { k: 'gpu', cat: 'gpu', label: 'Видеокарта' },
  { k: 'st1', cat: 'storage', label: 'Накопитель 1' },
  { k: 'st2', cat: 'storage', label: 'Накопитель 2' },
  { k: 'psu', cat: 'psu', label: 'Блок питания' },
  { k: 'case', cat: 'case', label: 'Корпус' }
];

/* ---------- утилиты ---------- */
function hash01(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
const rnd = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rnd(a, b + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const money = n => '$' + Math.round(n).toLocaleString('ru-RU');
const fmtGb = g => (g >= 1000 ? (g / 1000) + ' ТБ' : g + ' ГБ');
const condF = c => (c >= 90 ? 1 : Math.max(0.3, 0.5 + c / 180));

const byCat = c => PARTS.filter(p => p.cat === c).sort((a, b) => a.price - b.price);
const CPUS = byCat('cpu'), GPUS = byCat('gpu'), MOBOS = byCat('mobo'), RAMS = byCat('ram'),
  STORS = byCat('storage'), PSUS = byCat('psu'), CASES = byCat('case'), COOLERS = byCat('cooler');

function specLine(p) {
  switch (p.cat) {
    case 'cpu': return `${p.socket} · ${p.cores} ядер · игры ${p.g} · работа ${p.mt} · ${p.tdp} Вт${p.igpu ? ' · есть встройка' : ''}`;
    case 'gpu': return `${p.vram} ГБ · игры ${p.g} · ${p.watts} Вт`;
    case 'mobo': return `${p.socket} · ${p.ram} · питание ${'★'.repeat(p.vrm)}${p.reg ? ' · ECC Reg ок' : ''}`;
    case 'ram': return `${p.type} · ${p.gb} ГБ · ${p.kit === 2 ? 'двухканал' : 'одна планка'}${p.reg ? ' · ECC Reg' : ''}`;
    case 'storage': return `${p.type} · ${fmtGb(p.gb)}`;
    case 'psu': return `${p.watts} Вт · качество ${'★'.repeat(p.q)}`;
    case 'case': return `обдув ${p.airflow}/3 · ${p.color === 'white' ? 'белый' : 'чёрный'}${p.silent ? ' · тихий' : ''}${p.rgb ? ' · RGB' : ''}`;
    case 'cooler': return `отводит ${p.watts} Вт${p.silent ? ' · тихий' : ''}`;
  }
  return '';
}

/* ---------- состояние ---------- */
let S = null;

function newState() {
  return {
    v: 1, money: 1500, day: 1, rep: 10, uid: 1, oid: 1,
    inv: [], pending: [], orders: [], builds: {}, events: [], market: [], pddSold: {},
    stats: { done: 0, failed: 0, earned: 0 }
  };
}
function saveGame() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) { /* ignore */ } }
function loadGame() {
  try {
    const j = localStorage.getItem(SAVE_KEY);
    if (j) { const s = JSON.parse(j); if (s && s.v === 1) { S = s; return true; } }
  } catch (e) { /* ignore */ }
  return false;
}
function resetGame() { S = newState(); seedStart(); saveGame(); }
function repTitle() {
  return S.rep < 20 ? 'Новичок из гаража' : S.rep < 45 ? 'Местный мастер' : S.rep < 80 ? 'Проверенный сборщик' : 'Легенда рынка';
}

/* ---------- цены и магазины ---------- */
function eventMult(cat) {
  let m = 1;
  S.market.forEach(e => { if (e.cat === cat && S.day <= e.until) m *= e.mult; });
  return m;
}
function shopPrice(shop, part) {
  const per = Math.floor((S.day - 1) / 3);
  const n = 0.95 + hash01(shop.id + part.id + per) * 0.2;
  return Math.max(5, Math.round(part.price * shop.mult * n * eventMult(part.cat)));
}
function shopStock(shop, part) {
  const lim = part.price > 800 ? 0.25 : 0.08;
  return hash01('st' + shop.id + part.id + S.day) >= lim;
}
function pddLots() {
  const out = [];
  PARTS.forEach(p => {
    if (hash01('pdd' + p.id + S.day) < 0.2) {
      const key = 'd' + S.day + p.id;
      const qty = 1 + Math.floor(hash01('q' + key) * 3) - (S.pddSold[key] || 0);
      if (qty <= 0) return;
      const hot = hash01('h' + key) < 0.12;
      const f = (hot ? 0.35 : 0.5) * (0.92 + hash01('p' + key) * 0.16);
      out.push({
        partId: p.id, key, qty, hot,
        price: Math.max(3, Math.round(p.price * f * eventMult(p.cat))),
        days: 3 + Math.floor(hash01('d' + key) * 5),
        seller: SELLERS[Math.floor(hash01('s' + key) * SELLERS.length)],
        rating: (3.8 + hash01('r' + key) * 1.1).toFixed(1)
      });
    }
  });
  return out;
}
function buyFromShop(shopId, partId) {
  const shop = SHOPS.find(s => s.id === shopId), p = P[partId];
  const price = shopPrice(shop, p);
  if (!shopStock(shop, p)) return { ok: false, msg: 'Нет в наличии' };
  if (S.money < price) return { ok: false, msg: 'Не хватает денег' };
  S.money -= price;
  const item = { uid: S.uid++, partId, cond: 100, known: true, cost: price, src: shop.name };
  if (shop.days === 0) { S.inv.push(item); return { ok: true, msg: `${p.name} уже на складе` }; }
  S.pending.push({ item, left: shop.days, from: shop.name });
  return { ok: true, msg: `Заказано: приедет через ${shop.days} дн.` };
}
function buyPdd(key) {
  const lot = pddLots().find(l => l.key === key);
  if (!lot) return { ok: false, msg: 'Лот уже разобрали' };
  if (S.money < lot.price) return { ok: false, msg: 'Не хватает денег' };
  S.money -= lot.price;
  S.pddSold[key] = (S.pddSold[key] || 0) + 1;
  const r = Math.random();
  const cond = r < 0.55 ? rint(90, 100) : r < 0.8 ? rint(45, 88) : rint(3, 19);
  S.pending.push({ item: { uid: S.uid++, partId: lot.partId, cond, known: false, cost: lot.price, src: 'Пиндудо' }, left: lot.days, from: 'Пиндудо' });
  return { ok: true, msg: `Заказано на Пиндудо: приедет через ${lot.days} дн. Как повезёт…` };
}

/* ---------- сборка ---------- */
function slotItem(oid, k) {
  const uid = S.builds[oid] && S.builds[oid][k];
  return uid ? S.inv.find(i => i.uid === uid) || null : null;
}
function inst(it) { return it ? { p: P[it.partId], cond: it.cond, known: it.known, uid: it.uid } : null; }
function buildInst(oid) {
  const g = k => inst(slotItem(oid, k));
  return { cpu: g('cpu'), mobo: g('mobo'), ram: g('ram'), gpu: g('gpu'), psu: g('psu'), case: g('case'), cooler: g('cooler'), stor: [g('st1'), g('st2')].filter(Boolean) };
}
function allInst(b) { return [b.cpu, b.mobo, b.ram, b.gpu, b.psu, b.case, b.cooler].concat(b.stor || []).filter(Boolean); }
function usedUids() {
  const s = new Set();
  Object.keys(S.builds).forEach(o => Object.keys(S.builds[o]).forEach(k => s.add(S.builds[o][k])));
  return s;
}
function slotCompat(oid, slot, p) {
  const b = buildInst(oid);
  if (slot === 'cpu' && b.mobo && b.mobo.p.socket !== p.socket) return `сокет ${p.socket} ≠ ${b.mobo.p.socket} у платы`;
  if (slot === 'mobo') {
    if (b.cpu && b.cpu.p.socket !== p.socket) return `сокет платы ${p.socket} ≠ ${b.cpu.p.socket} у процессора`;
    if (b.ram && b.ram.p.type !== p.ram) return `плата под ${p.ram}, а память ${b.ram.p.type}`;
    if (b.ram && b.ram.p.reg && !p.reg) return 'ECC Reg память работает только на X99';
  }
  if (slot === 'ram' && b.mobo) {
    if (b.mobo.p.ram !== p.type) return `плата под ${b.mobo.p.ram}, а это ${p.type}`;
    if (p.reg && !b.mobo.p.reg) return 'ECC Reg память работает только на X99';
  }
  return '';
}
function setSlot(oid, slot, uid) {
  if (!S.builds[oid]) S.builds[oid] = {};
  if (uid) S.builds[oid][slot] = uid; else delete S.builds[oid][slot];
}
function clearBuild(oid) { delete S.builds[oid]; }
function removeFromBuilds(uid) {
  Object.keys(S.builds).forEach(o => Object.keys(S.builds[o]).forEach(k => { if (S.builds[o][k] === uid) delete S.builds[o][k]; }));
}

function calcBuild(b, real) {
  const R = {
    errors: [], warns: [], missing: [], broken: [], unstable: [], risky: false, fps: {},
    cpuG: 0, gpuG: 0, mt: 0, ramGb: 0, storGb: 0, hasSSD: false, hasNVMe: false, vram: 0,
    load: 0, psuW: 0, coolW: 0, cpuTdp: 0, caseP: b.case ? b.case.p : null, coolerP: b.cooler ? b.cooler.p : null
  };
  const cd = x => (x ? (real || x.known ? x.cond : 100) : 100);
  const stor = b.stor || [];
  if (!b.cpu) R.missing.push('Процессор');
  if (!b.mobo) R.missing.push('Материнская плата');
  if (!b.ram) R.missing.push('Оперативная память');
  if (!stor.length) R.missing.push('Накопитель');
  if (!b.psu) R.missing.push('Блок питания');
  if (!b.case) R.missing.push('Корпус');
  if (!b.cooler) R.missing.push('Кулер');
  if (b.cpu && !b.gpu && !b.cpu.p.igpu) R.missing.push('Видеокарта (у процессора нет встройки)');

  allInst(b).forEach(x => {
    const c = cd(x);
    if (c < 20) R.broken.push(x.p.name); else if (c < 60) R.unstable.push(x.p.name);
  });
  if (b.cpu && b.mobo && b.cpu.p.socket !== b.mobo.p.socket) R.errors.push(`Сокет процессора (${b.cpu.p.socket}) не подходит к плате (${b.mobo.p.socket})`);
  if (b.ram && b.mobo && b.ram.p.type !== b.mobo.p.ram) R.errors.push(`Память ${b.ram.p.type} не подходит к плате под ${b.mobo.p.ram}`);
  if (b.ram && b.mobo && b.ram.p.reg && !b.mobo.p.reg) R.errors.push('ECC Reg память работает только на серверной плате X99');

  const cpu = b.cpu && b.cpu.p, gpu = b.gpu && b.gpu.p;
  let cf = 1;
  if (cpu) {
    R.cpuTdp = cpu.tdp;
    if (b.cooler) {
      const w = b.cooler.p.watts; R.coolW = w;
      if (w < cpu.tdp * 0.7) { cf *= 0.5; R.warns.push('Кулер не справляется — процессор сильно троттлит'); }
      else if (w < cpu.tdp) { cf *= 0.75; R.warns.push('Кулер слабоват — процессор троттлит'); }
    }
    if (b.mobo && b.mobo.p.vrm < cpu.vrm) { cf *= 0.85; R.warns.push('Питание платы слабое для этого процессора — просадки'); }
    if (b.case && b.case.p.airflow === 1 && (cpu.tdp + (gpu ? gpu.watts : 0)) > 300) { cf *= 0.92; R.warns.push('Корпус душный — всё греется'); }
    cf *= condF(cd(b.cpu));
    R.cpuG = cpu.g * cf; R.mt = cpu.mt * cf;
  }
  let gp = null;
  if (gpu) gp = { g: gpu.g * condF(cd(b.gpu)), vram: gpu.vram, w: gpu.watts };
  else if (cpu && cpu.igpu) gp = { g: cpu.igpu * cf, vram: 1, w: 0 };
  if (gp) { R.gpuG = gp.g; R.vram = gp.vram; }
  if (b.ram) R.ramGb = b.ram.p.gb;
  stor.forEach(s => { R.storGb += s.p.gb; if (s.p.speed >= 2) R.hasSSD = true; if (s.p.speed >= 3) R.hasNVMe = true; });
  if (cpu) R.load = cpu.tdp + (gp ? gp.w : 0) + 60;
  if (b.psu) {
    R.psuW = b.psu.p.watts;
    if (cpu) {
      if (b.psu.p.watts < R.load) R.errors.push(`БП ${b.psu.p.watts} Вт не тянет нагрузку ~${R.load} Вт — ПК будет перезагружаться`);
      else if (b.psu.p.watts < R.load * 1.2) R.warns.push('БП работает на пределе — нет запаса мощности');
      if (b.psu.p.q === 1 && R.load > 0.6 * b.psu.p.watts) { R.risky = true; R.warns.push('Дешёвый БП под высокой нагрузкой — рискованно'); }
    }
  }
  const single = b.ram && b.ram.p.kit === 1;
  Object.keys(GAMES).forEach(k => {
    const g = GAMES[k];
    if (!cpu || !gp) { R.fps[k] = 0; return; }
    let f = Math.min(R.cpuG * g.cpuK, R.gpuG * g.gpuK * (gp.vram < g.vram ? 0.5 : 1));
    if (R.ramGb < g.ram) f *= 0.55;
    if (single) f *= 0.92;
    R.fps[k] = Math.round(f);
  });
  if (single) R.warns.push('Одна планка памяти — одноканальный режим, игры теряют FPS');
  R.broken.forEach(n => R.errors.push(`💀 ${n} — не работает`));
  return R;
}

function reqLabel(r) {
  switch (r.k) {
    case 'fps': return `${GAMES[r.game].name}: от ${r.v} FPS`;
    case 'ram': return `Оперативная память от ${r.v} ГБ`;
    case 'store': return `Хранилище от ${fmtGb(r.v)}${r.nvme ? ' (NVMe)' : r.ssd ? ' (нужен SSD)' : ''}`;
    case 'mt': return `Работа (многопоточность) от ${r.v} баллов`;
    case 'vram': return `Видеопамять от ${r.v} ГБ`;
    case 'gpuG': return `Видеокарта: игровой балл от ${r.v}`;
    case 'cpuG': return `Процессор: игровой балл от ${r.v}`;
    case 'color': return `Корпус ${r.v === 'white' ? 'белый' : 'чёрный'}`;
    case 'quiet': return 'Тихая сборка (тихий корпус + тихий кулер)';
    case 'rgb': return 'RGB-подсветка в корпусе';
    case 'airflow': return `Корпус с обдувом от ${r.v}/3`;
  }
  return '';
}
function checkReq(r, R) {
  const cmp = (have, need, name) => ({ ok: have >= need, txt: `${name}: ${have} / ${need}` });
  switch (r.k) {
    case 'fps': { const f = R.fps[r.game] || 0; return { ok: f >= r.v, txt: `${GAMES[r.game].name}: ${f} / ${r.v} FPS` }; }
    case 'ram': return cmp(R.ramGb, r.v, 'Оперативка, ГБ');
    case 'store': {
      const ok = R.storGb >= r.v && (!r.ssd || R.hasSSD) && (!r.nvme || R.hasNVMe);
      return { ok, txt: `Хранилище: ${fmtGb(R.storGb)} / ${fmtGb(r.v)}${r.nvme ? (R.hasNVMe ? '' : ', нет NVMe') : r.ssd ? (R.hasSSD ? '' : ', нет SSD') : ''}` };
    }
    case 'mt': return cmp(Math.round(R.mt), r.v, 'Балл для работы');
    case 'vram': return cmp(R.vram, r.v, 'Видеопамять, ГБ');
    case 'gpuG': return cmp(Math.round(R.gpuG), r.v, 'Игровой балл видеокарты');
    case 'cpuG': return cmp(Math.round(R.cpuG), r.v, 'Игровой балл процессора');
    case 'color': return { ok: !!R.caseP && R.caseP.color === r.v, txt: `Цвет корпуса: ${R.caseP ? (R.caseP.color === 'white' ? 'белый' : 'чёрный') : '—'}` };
    case 'quiet': return { ok: !!R.caseP && !!R.coolerP && R.caseP.silent && R.coolerP.silent, txt: `Тишина: корпус ${R.caseP && R.caseP.silent ? 'тихий' : 'обычный'}, кулер ${R.coolerP && R.coolerP.silent ? 'тихий' : 'обычный'}` };
    case 'rgb': return { ok: !!R.caseP && R.caseP.rgb, txt: `RGB: ${R.caseP && R.caseP.rgb ? 'есть' : 'нет'}` };
    case 'airflow': return { ok: !!R.caseP && R.caseP.airflow >= r.v, txt: `Обдув корпуса: ${R.caseP ? R.caseP.airflow : 0} / ${r.v}` };
  }
  return { ok: true, txt: '' };
}

/* ---------- решатель: самая дешёвая рабочая сборка под требования ---------- */
function solveMin(reqs) {
  const need = { ram: 8, gb: 256, ssd: false, nvme: false, quiet: false, color: null, rgb: false, airflow: 0 };
  let gbSet = false;
  reqs.forEach(r => {
    if (r.k === 'ram') need.ram = Math.max(need.ram, r.v);
    if (r.k === 'fps') need.ram = Math.max(need.ram, GAMES[r.game].ram);
    if (r.k === 'store') { need.gb = gbSet ? Math.max(need.gb, r.v) : Math.max(256, r.v); gbSet = true; need.ssd = need.ssd || !!r.ssd || !!r.nvme; need.nvme = need.nvme || !!r.nvme; }
    if (r.k === 'quiet') need.quiet = true;
    if (r.k === 'color') need.color = r.v;
    if (r.k === 'rgb') need.rgb = true;
    if (r.k === 'airflow') need.airflow = Math.max(need.airflow, r.v);
  });
  const plans = [];
  STORS.forEach(a => plans.push([a]));
  STORS.forEach((a, i) => STORS.forEach((b, j) => { if (j > i) plans.push([a, b]); }));
  const okPlans = plans.filter(pl => {
    const gb = pl.reduce((s, x) => s + x.gb, 0), sp = Math.max(...pl.map(x => x.speed));
    return gb >= need.gb && (!need.ssd || sp >= 2) && (!need.nvme || sp >= 3);
  }).sort((a, b) => a.reduce((s, x) => s + x.price, 0) - b.reduce((s, x) => s + x.price, 0));
  if (!okPlans.length) return null;
  const storPlan = okPlans[0], storCost = storPlan.reduce((s, x) => s + x.price, 0);
  const mk = p => ({ p, cond: 100, known: true });
  let best = null;
  for (const cpu of CPUS) {
    for (const gpu of [null].concat(GPUS)) {
      if (!gpu && !cpu.igpu) continue;
      const gw = gpu ? gpu.watts : 0, load = cpu.tdp + gw + 60;
      const cooler = COOLERS.find(c => c.watts >= cpu.tdp && (!need.quiet || c.silent)); if (!cooler) continue;
      const need2 = Math.max(need.airflow, cpu.tdp + gw > 300 ? 2 : 0);
      const cs = CASES.find(c => c.airflow >= need2 && (!need.quiet || c.silent) && (!need.color || c.color === need.color) && (!need.rgb || c.rgb)); if (!cs) continue;
      const psu = PSUS.find(p => p.watts >= load * 1.2 && !(p.q === 1 && load > 0.6 * p.watts)); if (!psu) continue;
      const base = cpu.price + (gpu ? gpu.price : 0) + cooler.price + cs.price + psu.price + storCost;
      if (best && base >= best.cost) continue;
      for (const type of ['DDR4', 'DDR5']) {
        const mobo = MOBOS.find(m => m.socket === cpu.socket && m.ram === type && m.vrm >= cpu.vrm); if (!mobo) continue;
        const rams = RAMS.filter(r => r.type === type && r.gb >= need.ram && (!r.reg || mobo.reg));
        for (const ram of rams) {
          const cost = base + mobo.price + ram.price;
          if (best && cost >= best.cost) break;
          const bld = { cpu: mk(cpu), mobo: mk(mobo), ram: mk(ram), gpu: gpu ? mk(gpu) : null, psu: mk(psu), case: mk(cs), cooler: mk(cooler), stor: storPlan.map(mk) };
          const R = calcBuild(bld, true);
          if (R.errors.length || R.warns.length || R.missing.length) continue;
          if (reqs.every(r => checkReq(r, R).ok)) { best = { cost, parts: { cpu, gpu, mobo, ram, psu, case: cs, cooler, stor: storPlan } }; break; }
        }
      }
    }
  }
  return best;
}

/* ---------- клиенты и заказы ---------- */
const GEN_NAMES = ['Артём', 'Данияр', 'Максим', 'Айбек', 'Никита', 'Руслан', 'Тимур', 'Дима', 'Эльдар', 'Илья', 'Роман', 'Алина', 'Камила', 'Анна', 'Ксюша', 'Бекзат', 'Серёга', 'Азамат'];
const AVATARS = ['😎', '🧑‍💻', '🎮', '👨‍🎓', '👩‍💼', '🧔', '🤓', '🥷', '🧑‍🎨', '👨‍🔧', '🦊', '👩‍🎤'];

const TEMPLATES = [
  { id: 'cs2', w: 4, minRep: 0, gen() {
    const fps = pick([240, 300, 360, 400]);
    const reqs = [{ k: 'fps', game: 'cs2', v: fps, known: true }];
    if (Math.random() < 0.6) reqs.push({ k: 'ram', v: 16, known: false, ask: 'wish' });
    if (Math.random() < 0.3) reqs.push({ k: 'color', v: 'white', known: false, ask: 'look' });
    return { title: `Игровой ПК для CS2 · ${fps} FPS`, intro: `Привет! Мне нужен игровой ПК для КС2 в ${fps} фпс. Соберёшь?`, reqs };
  } },
  { id: 'comp', w: 3, minRep: 0, gen() {
    const g = pick(['valorant', 'dota2']);
    const fps = g === 'valorant' ? pick([240, 300]) : pick([144, 200]);
    const reqs = [{ k: 'fps', game: g, v: fps, known: false, ask: 'use' }];
    if (Math.random() < 0.5) reqs.push({ k: 'rgb', known: false, ask: 'look' });
    return { title: `ПК для ${g === 'valorant' ? 'Valorant' : 'Dota 2'}`, intro: `Здарова! Нужен комп, чтоб играть в ${g === 'valorant' ? 'Валорант' : 'Доту'}. Что посоветуешь?`, reqs };
  } },
  { id: 'office', w: 3, minRep: 0, names: ['Тётя Галя', 'Директор Олег', 'ИП Бекеев', 'Школа №7', 'Виктор Петрович'], gen() {
    const reqs = [{ k: 'store', v: 256, ssd: true, known: true }, { k: 'ram', v: 16, known: false, ask: 'wish' }];
    if (Math.random() < 0.25) reqs.push({ k: 'quiet', known: false, ask: 'look' });
    return { title: 'Офисный компьютер', intro: 'Здравствуйте. Нужен компьютер для офиса: 1С, браузер, Excel. Чем дешевле, тем лучше. Чтобы не тормозил.', reqs };
  } },
  { id: 'stream', w: 2, minRep: 20, gen() {
    const fps = pick([100, 144]);
    const reqs = [{ k: 'fps', game: 'fortnite', v: fps, known: false, ask: 'use' }, { k: 'mt', v: 75, known: false, ask: 'use' }, { k: 'ram', v: 16, known: false, ask: 'wish' }];
    return { title: 'ПК для стримов', intro: 'Хочу стримить и играть в Фортнайт, чтобы ничего не лагало.', reqs };
  } },
  { id: 'edit', w: 2, minRep: 25, names: ['Студия «Пиксель»', 'Алина (монтажёр)', 'Видеограф Тимур'], gen() {
    const reqs = [{ k: 'ram', v: 32, known: true }, { k: 'mt', v: 100, known: false, ask: 'use' }, { k: 'gpuG', v: 30, known: false, ask: 'use' }, { k: 'store', v: 2000, nvme: true, known: false, ask: 'wish' }];
    return { title: 'Рабочая станция для монтажа', intro: 'Нужен мощный комп для монтажа видео в Premiere. Памяти должно быть много.', reqs };
  } },
  { id: 'server', w: 2, minRep: 10, names: ['Серёга-админ', 'Студия «Облако»', 'Гена-хакер'], gen() {
    const reqs = [{ k: 'store', v: 8000, known: true }, { k: 'mt', v: 40, known: false, ask: 'use' }, { k: 'ram', v: 32, known: false, ask: 'wish' }, { k: 'airflow', v: 2, known: false, ask: 'look' }];
    return { title: 'Домашний сервер / NAS', intro: 'Нужен недорогой сервер под Plex и бэкапы. Дисков должно быть на 8 ТБ.', reqs };
  } },
  { id: 'cyber', w: 2, minRep: 20, gen() {
    const fps = pick([60, 90, 120]);
    const reqs = [{ k: 'fps', game: 'cyberpunk', v: fps, known: true }];
    if (Math.random() < 0.6) reqs.push({ k: 'ram', v: 16, known: false, ask: 'wish' });
    if (Math.random() < 0.35) reqs.push({ k: 'color', v: 'white', known: false, ask: 'look' });
    return { title: `Cyberpunk 2077 · ${fps} FPS`, intro: `Хочу Киберпанк на 1440p с ${fps} фпс. Красота и плавность!`, reqs };
  } },
  { id: 'k4', w: 1, minRep: 45, gen() {
    const reqs = [{ k: 'fps', game: 'wukong', v: 60, known: true }, { k: 'ram', v: 32, known: false, ask: 'wish' }, { k: 'rgb', known: false, ask: 'look' }, { k: 'color', v: 'white', known: false, ask: 'look' }];
    return { title: '4K-флагман для Wukong', intro: 'Деньги не проблема. Хочу играть в Black Myth: Wukong в 4K на 60 кадрах.', reqs };
  } },
  { id: 'kid', w: 2, minRep: 0, names: ['Мама Алины', 'Папа Тимура', 'Тётя Галя', 'Мама Дани'], gen() {
    const reqs = [{ k: 'fps', game: 'minecraft', v: 120, known: true }, { k: 'ram', v: 16, known: true }];
    if (Math.random() < 0.7) reqs.push({ k: 'rgb', known: false, ask: 'look' });
    return { title: 'ПК для ребёнка (Minecraft)', intro: 'Добрый день! Ребёнок хочет компьютер для Майнкрафта. Подешевле, пожалуйста, чтобы не тормозило.', reqs };
  } },
  { id: 'ml', w: 1, minRep: 30, names: ['Нейро-Костя', 'Стартап «ИИшка»', 'Аспирант Паша'], gen() {
    const reqs = [{ k: 'vram', v: 16, known: true }, { k: 'ram', v: 32, known: false, ask: 'wish' }, { k: 'store', v: 1000, nvme: true, known: false, ask: 'wish' }];
    return { title: 'ПК для нейросетей', intro: 'Нужна машина для локальных нейросетей. Главное — видеопамяти побольше.', reqs };
  } },
  { id: 'gta', w: 1, minRep: 0, gen() {
    const reqs = [{ k: 'fps', game: 'gtav', v: 144, known: true }, { k: 'store', v: 500, ssd: true, known: false, ask: 'wish' }];
    return { title: 'ПК для GTA V · 144 FPS', intro: 'Хочу GTA V на 144 кадрах, а то у меня сейчас 30. Бюджет небольшой.', reqs };
  } },
  { id: 'tarkov', w: 1, minRep: 25, gen() {
    const reqs = [{ k: 'fps', game: 'tarkov', v: 100, known: true }, { k: 'store', v: 1000, nvme: true, known: false, ask: 'wish' }];
    return { title: 'ПК для Tarkov · 100 FPS', intro: 'Нужен комп для Таркова. Чтобы было 100 фпс и грузилось быстро.', reqs };
  } },
  { id: 'quiet', w: 1, minRep: 0, gen() {
    const reqs = [{ k: 'quiet', known: true }, { k: 'fps', game: 'dota2', v: 144, known: false, ask: 'use' }];
    return { title: 'Тихий ПК для спальни', intro: 'Хочу тихий компьютер в спальню. Чтобы шума почти не было.', reqs };
  } },
  { id: 'war', w: 1, minRep: 25, gen() {
    const reqs = [{ k: 'fps', game: 'warzone', v: 144, known: true }, { k: 'ram', v: 16, known: false, ask: 'wish' }, { k: 'rgb', known: false, ask: 'look' }];
    return { title: 'Warzone · 144 FPS', intro: 'Нужен ПК для Warzone на 144 фпс. Побыстрее бы.', reqs };
  } },
  { id: 'cad', w: 1, minRep: 20, names: ['Архитектор Рустам', 'Бюро «Проект»', 'Инженер Лена'], gen() {
    const reqs = [{ k: 'ram', v: 32, known: true }, { k: 'cpuG', v: 70, known: false, ask: 'use' }, { k: 'gpuG', v: 20, known: false, ask: 'use' }, { k: 'store', v: 1000, ssd: true, known: false, ask: 'wish' }];
    return { title: 'Компьютер для САПР', intro: 'Я архитектор, нужен компьютер для AutoCAD и 3D-моделей. Памяти побольше.', reqs };
  } },
  { id: 'aqua', w: 1, minRep: 10, gen() {
    const reqs = [{ k: 'color', v: 'white', known: true }, { k: 'rgb', known: true }, { k: 'fps', game: 'valorant', v: 240, known: false, ask: 'use' }];
    return { title: 'Белый RGB-аквариум', intro: 'Хочу красивый белый ПК с подсветкой! Чтоб как на картинках в интернете.', reqs };
  } }
];

function say(o, from, t, extra) {
  const m = Object.assign({ from, t, day: S.day }, extra || {});
  o.chat.push(m);
  if (from !== 'me') o.unread = (o.unread || 0) + 1;
  return m;
}

function genOrder() {
  for (let tries = 0; tries < 12; tries++) {
    const pool = TEMPLATES.filter(x => S.rep >= x.minRep);
    const tot = pool.reduce((s, x) => s + x.w, 0);
    let r = Math.random() * tot, tp = pool[0];
    for (const x of pool) { r -= x.w; if (r <= 0) { tp = x; break; } }
    const g = tp.gen();
    const sol = solveMin(g.reqs);
    if (!sol) continue;
    const trait = pick(['generous', 'normal', 'normal', 'stingy']);
    const T = TRAITS[trait];
    const budget = Math.max(40, Math.round(sol.cost * rnd(T.f[0], T.f[1]) / 5) * 5);
    const deadline = rint(5, 9);
    const o = {
      id: 0, state: 'offer', tmpl: tp.id, title: g.title,
      client: { name: pick(tp.names || GEN_NAMES), avatar: pick(AVATARS), trait },
      budget, deadline, left: deadline, expires: S.day + 3, createdDay: S.day,
      reqs: g.reqs, chat: [], unread: 0, asked: {}, raiseCount: 0, attempts: 0
    };
    say(o, 'c', g.intro);
    say(o, 'c', `Бюджет у меня ${money(budget)}, нужно за ${deadline} дн.`);
    return o;
  }
  return null;
}
function addOrder(o) { o.id = S.oid++; S.orders.push(o); return o; }
function seedStart() { for (let i = 0; i < 2; i++) { const o = genOrder(); if (o) addOrder(o); } }

function reqSpeech(r) {
  switch (r.k) {
    case 'fps': return `Хочу играть в ${GAMES[r.game].name.replace(/ \(.*\)/, '')} — минимум ${r.v} FPS.`;
    case 'ram': return `Оперативки хотя бы ${r.v} ГБ.`;
    case 'store': return `Места нужно от ${fmtGb(r.v)}${r.nvme ? ', и обязательно NVMe' : r.ssd ? ', и чтобы был SSD' : ''}.`;
    case 'mt': return `Для работы нужна мощная многопоточность — от ${r.v} баллов.`;
    case 'vram': return `Видеопамяти от ${r.v} ГБ.`;
    case 'gpuG': return `Видеокарта не из слабых — от ${r.v} игровых баллов.`;
    case 'cpuG': return `Процессор шустрый — от ${r.v} игровых баллов.`;
    case 'color': return `Корпус только ${r.v === 'white' ? 'белый' : 'чёрный'}.`;
    case 'quiet': return 'Чтобы было тихо! Тихий корпус и тихий кулер.';
    case 'rgb': return 'И подсветка RGB обязательна!';
    case 'airflow': return `Корпус с нормальным обдувом — от ${r.v} из 3.`;
  }
  return '';
}

function askQuestion(oid, k, noEcho) {
  const o = S.orders.find(x => x.id === oid);
  if (!o || !['offer', 'active'].includes(o.state)) return;
  const q = QUESTIONS.find(x => x.k === k);
  if (!noEcho) say(o, 'me', q.label.replace(/^\S+\s/, ''));
  if (o.asked[k] && k !== 'raise') { say(o, 'c', 'Я же уже отвечал(а) :)'); return; }
  o.asked[k] = true;
  if (k === 'use' || k === 'wish' || k === 'look') {
    const hid = o.reqs.filter(r => !r.known && r.ask === k);
    if (!hid.length) {
      say(o, 'c', pick({ use: ['Ну вот, как я и написал(а) — это всё.', 'Больше ничего не запускаю, только это.'], wish: ['По железу особых пожеланий нет.', 'Тут я не разбираюсь — делай как лучше.'], look: ['Внешний вид — мне всё равно.', 'Да хоть какой, лишь бы работал.'] }[k]));
    } else {
      hid.forEach(r => { r.known = true; });
      const pre = { use: 'Ну смотри. ', wish: 'Из железа: ', look: 'По внешнему виду: ' }[k];
      say(o, 'c', pre + hid.map(reqSpeech).join(' '));
    }
  } else if (k === 'time') {
    const d = o.state === 'offer' ? o.deadline : o.left;
    say(o, 'c', `Нужен через ${d} дн. Позже — уже не нужен.`);
  } else if (k === 'periph') {
    say(o, 'c', pick(['Нет, только системный блок. Остальное есть.', 'Монитор свой, мышка тоже. Только системник!', 'Не-не, только сам компьютер.']));
  } else if (k === 'raise') {
    const T = TRAITS[o.client.trait];
    if (o.raiseCount >= 1) {
      say(o, 'c', 'Я уже сказал(а): больше не могу. Не дави.');
      if (o.state === 'offer' && Math.random() < 0.4) { o.state = 'declined'; o.endDay = S.day; say(o, 'sys', 'Клиент обиделся и отказался от заказа.'); }
    } else {
      o.raiseCount++;
      if (Math.random() < T.raise[0]) {
        const nb = Math.round(o.budget * (1 + rnd(T.raise[1], T.raise[2])) / 5) * 5;
        o.budget = nb;
        say(o, 'c', `Ладно, уговорил. Добавлю — теперь бюджет ${money(nb)}.`);
      } else {
        say(o, 'c', pick(['Нет, бюджет фиксированный.', 'Это максимум, больше нету.', 'Дороже — уже не потяну.']));
      }
    }
  }
}
function sendText(oid, text) {
  const o = S.orders.find(x => x.id === oid);
  if (!o) return;
  say(o, 'me', text);
  const t = text.toLowerCase();
  const has = re => re.test(t);
  if (!['offer', 'active'].includes(o.state)) { say(o, 'c', 'Спасибо, мы уже всё решили.'); return; }
  if (has(/прив|здрав|здаров|добр/)) say(o, 'c', 'Привет-привет!');
  else if (has(/игр|фпс|fps|задач|для чего|зачем|запуск/)) askQuestion(oid, 'use', true);
  else if (has(/корпус|цвет|подсвет|тих|вид|белый|rgb/)) askQuestion(oid, 'look', true);
  else if (has(/желан|оператив|памят|диск|хранил|желез|требов|что ещё/)) askQuestion(oid, 'wish', true);
  else if (has(/бюджет|дорог|скидк|цен|денег|больш/)) askQuestion(oid, 'raise', true);
  else if (has(/срок|когда|успе/)) askQuestion(oid, 'time', true);
  else if (has(/монитор|мыш|клав/)) askQuestion(oid, 'periph', true);
  else if (has(/спасиб|ок\b|хорошо|понял/)) say(o, 'c', 'Отлично, жду!');
  else say(o, 'c', pick(['Не совсем понял. Спроси проще 🙂', 'Хм… Можно подробнее?', 'Это ты к чему?']));
}
function acceptOrder(oid) {
  const o = S.orders.find(x => x.id === oid);
  if (!o || o.state !== 'offer') return;
  o.state = 'active'; o.left = o.deadline;
  say(o, 'me', 'Беру заказ!');
  say(o, 'c', pick(['Супер, жду!', 'Отлично, договорились!', 'Класс! Жду готовый ПК.']));
}
function declineOrder(oid) {
  const o = S.orders.find(x => x.id === oid);
  if (!o || o.state !== 'offer') return;
  o.state = 'declined'; o.endDay = S.day;
  say(o, 'me', 'Извини, не смогу взяться.');
  say(o, 'c', 'Жаль. Поищу другого.');
}
function cancelOrder(oid) {
  const o = S.orders.find(x => x.id === oid);
  if (!o || o.state !== 'active') return;
  o.state = 'cancelled'; o.endDay = S.day;
  S.rep = Math.max(0, S.rep - 3);
  delete S.builds[oid];
  say(o, 'me', 'Извини, не получится выполнить заказ.');
  say(o, 'c', 'Очень жаль. Репутацию я тебе подпорчу.');
}
function chatAction(oid, idx, act) {
  const o = S.orders.find(x => x.id === oid);
  if (!o) return null;
  const m = o.chat[idx];
  if (!m || !m.actions || m.done) return null;
  m.done = true;
  if (act === 'refund') {
    const amt = m.refund || 0;
    S.money -= amt; S.rep += 1;
    say(o, 'me', `Верну ${money(amt)}, извини за неудобства.`);
    say(o, 'c', 'Спасибо, это честно. Буду советовать вас друзьям.');
    return `Возврат клиенту ${money(amt)} · репутация +1`;
  }
  S.rep = Math.max(0, S.rep - 4);
  say(o, 'me', 'Это не мой косяк, разбирайтесь сами.');
  say(o, 'c', 'Ну спасибо. Оставлю отзыв, и он не будет тёплым.');
  return 'Клиент оставил плохой отзыв · репутация −4';
}

/* ---------- инвентарь ---------- */
function itemValue(it) {
  const p = P[it.partId];
  if (it.cond < 20) return Math.max(1, Math.round(p.price * 0.08));
  return Math.max(1, Math.round(p.price * 0.6 * (it.cond / 100)));
}
function sellItem(uid) {
  const i = S.inv.findIndex(x => x.uid === uid);
  if (i < 0) return null;
  const it = S.inv[i], v = itemValue(it);
  S.inv.splice(i, 1); removeFromBuilds(uid);
  S.money += v;
  return v;
}
function testItem(uid) {
  const it = S.inv.find(x => x.uid === uid);
  if (it) it.known = true;
  return it;
}
function testStand(oid) {
  const b = buildInst(oid);
  allInst(b).forEach(x => testItem(x.uid));
  return calcBuild(buildInst(oid), true);
}
function takeLoan() { S.money += 300; S.rep = Math.max(0, S.rep - 3); }

/* ---------- отправка заказа ---------- */
function shipOrder(oid) {
  const o = S.orders.find(x => x.id === oid);
  if (!o || o.state !== 'active') return { ok: false, stage: 'state', lines: ['Заказ не активен'] };
  const b = buildInst(oid);
  const R = calcBuild(b, true);
  allInst(b).forEach(x => testItem(x.uid));
  if (R.missing.length) return { ok: false, stage: 'missing', lines: ['Не хватает: ' + R.missing.join(', ')] };
  const fails = R.errors.map(e => '✖ ' + e);
  o.reqs.forEach(r => {
    r.known = true;
    const c = checkReq(r, R);
    if (!c.ok) fails.push('✖ ' + reqLabel(r) + ' — у тебя: ' + c.txt);
  });
  if (fails.length) {
    o.attempts++;
    if (o.attempts < 2) {
      o.left += 2; S.rep = Math.max(0, S.rep - 2);
      say(o, 'c', 'Это не то, что я просил:\n' + fails.join('\n') + '\nДаю ещё 2 дня на доработку.');
      return { ok: false, stage: 'retry', lines: fails, note: 'Клиент вернул ПК на доработку (+2 дня). Репутация −2. Теперь все требования известны.' };
    }
    o.state = 'failed'; o.endDay = S.day; S.rep = Math.max(0, S.rep - 6); S.stats.failed++;
    delete S.builds[oid];
    say(o, 'c', 'Вторая попытка тоже мимо. Забираю заказ обратно, деньги не плачу.');
    return { ok: false, stage: 'failed', lines: fails, note: 'Заказ провален. Репутация −6. Детали вернулись на склад.' };
  }
  let mult = 1; const br = [];
  const wn = Math.min(3, R.warns.length);
  if (wn) { mult -= 0.05 * wn; br.push(`Замечания по сборке (${wn}): −${wn * 5}%`); }
  if (R.unstable.length) { mult *= 0.85; br.push('Нестабильные детали: −15%'); }
  if (o.left >= Math.ceil(o.deadline / 2)) { mult += 0.05; br.push('Быстрая сдача: +5%'); }
  const pay = Math.round(o.budget * mult);
  const items = allInst(b).map(x => S.inv.find(i => i.uid === x.uid)).filter(Boolean);
  const cost = items.reduce((s, i) => s + (i.cost || 0), 0);
  S.inv = S.inv.filter(i => !items.includes(i));
  delete S.builds[oid];
  S.money += pay; S.stats.done++; S.stats.earned += pay;
  const rep = Math.max(2, Math.min(9, Math.round(2 + o.budget / 350 + (mult >= 1 ? 1 : 0))));
  S.rep += rep;
  o.state = 'done'; o.endDay = S.day;
  say(o, 'c', mult >= 1 ? pick(['Всё работает идеально! Спасибо, 5 звёзд ⭐', 'Класс! Именно то, что хотел(а). Рекомендую!']) : pick(['В целом норм, но можно было и лучше.', 'Работает. Спасибо.']));
  if (R.unstable.length && Math.random() < 0.6) {
    S.events.push({ day: S.day + rint(2, 4), type: 'complaint', oid, refund: Math.round(pay * 0.25) });
  }
  return { ok: true, pay, br, cost, profit: pay - cost, rep, unstable: R.unstable };
}

/* ---------- смена дня ---------- */
function nextDay() {
  const out = [];
  S.day++;
  S.pending = S.pending.filter(d => {
    d.left--;
    if (d.left <= 0) { S.inv.push(d.item); out.push(`📦 Приехало: ${P[d.item.partId].name} (${d.from})`); return false; }
    return true;
  });
  S.market = S.market.filter(e => e.until >= S.day);
  if (Math.random() < 0.2) {
    const t = pick(EVENT_TPL);
    if (!S.market.some(e => e.cat === t.cat)) { S.market.push({ cat: t.cat, mult: t.mult, until: S.day + t.days - 1, text: t.text }); out.push(t.text); }
  }
  S.orders.forEach(o => {
    if (o.state === 'offer' && S.day > o.expires) {
      o.state = 'expired'; o.endDay = S.day;
      say(o, 'sys', 'Клиент не дождался ответа и ушёл к конкурентам.');
      out.push(`😕 ${o.client.name} ушёл — ты не ответил вовремя`);
    } else if (o.state === 'active') {
      o.left--;
      if (o.left < 0) {
        o.state = 'failed'; o.endDay = S.day; S.rep = Math.max(0, S.rep - 5); S.stats.failed++;
        delete S.builds[o.id];
        say(o, 'c', 'Срок вышел. Я нашёл другого сборщика. Разочарован(а).');
        out.push(`⏰ Срок заказа «${o.title}» вышел! Репутация −5`);
      } else if (o.left === 1) {
        say(o, 'c', 'Напоминаю: завтра последний день, жду ПК!');
        out.push(`⏳ Завтра дедлайн: «${o.title}»`);
      }
    }
  });
  S.events = S.events.filter(ev => {
    if (S.day < ev.day) return true;
    const o = S.orders.find(x => x.id === ev.oid);
    if (o && ev.type === 'complaint') {
      say(o, 'c', `ПК глючит! Зависает и вылетает. Верните часть денег (${money(ev.refund)}).`, { actions: [{ id: 'refund', label: `💸 Вернуть ${money(ev.refund)}` }, { id: 'refuse', label: '🙅 Не мои проблемы' }], refund: ev.refund });
      out.push(`📩 Жалоба от ${o.client.name}`);
    }
    return false;
  });
  const offers = S.orders.filter(o => o.state === 'offer').length;
  if (offers < 3 && Math.random() < 0.8) {
    const o = genOrder();
    if (o) { addOrder(o); out.push(`📩 Новое сообщение от ${o.client.name}`); }
  }
  if (offers < 2 && Math.random() < 0.4) {
    const o = genOrder();
    if (o) { addOrder(o); out.push(`📩 Новое сообщение от ${o.client.name}`); }
  }
  S.orders = S.orders.filter(o => !(['done', 'failed', 'declined', 'expired', 'cancelled'].includes(o.state) && S.day - (o.endDay || o.createdDay) > 12));
  return out;
}
