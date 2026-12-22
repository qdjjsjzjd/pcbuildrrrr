/* ===== ИНТЕРФЕЙС ===== */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const UI = { tab: 'orders', phone: false, app: 'home', shop: 'tm', cat: 'all', sort: 'pa', q: '', chat: null, selOrder: null, invCat: 'all', modal: null, focusChat: false, lastKey: '',
  mute: false, confetti: false, fpsOpen: false, shownMoney: null, moneyTarget: null, moneyTok: 0, seen: {}, post: [], undo: null, openers: { phone: null, modal: null },
  lastTab: null, phoneShown: false, modalHtml: undefined, rankIdx: null };
try { UI.mute = localStorage.getItem('pcb_mute') === '1'; UI.confetti = localStorage.getItem('pcb_confetti') === '1'; } catch (e) { /* ignore */ }

/* ---------- мелкие помощники ---------- */
function toast(t, undo) {
  const root = $('#toast-root'); if (!root) return;
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = t;
  if (undo) {
    UI.undo = undo;
    const b = document.createElement('button'); b.className = 'btn sm'; b.dataset.act = 'undo'; b.textContent = 'Отменить';
    d.appendChild(b);
  }
  root.appendChild(d);
  setTimeout(() => { d.remove(); if (undo && UI.undo === undo) UI.undo = null; }, undo ? 6000 : 3200);
}
const FX = {
  ctx: null,
  reduced: typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  add(el, ms) { if (!document.body) return; document.body.appendChild(el); setTimeout(() => el.remove(), ms); },
  sound(type) {
    if (UI.mute || typeof window === 'undefined') return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      if (!this.ctx) this.ctx = new AC();
      const c = this.ctx; if (c.state === 'suspended') c.resume();
      const seq = {
        tick: [[880, .03, 'square', .025]],
        coin: [[988, .07, 'square', .04], [1319, .14, 'square', .04]],
        win: [[523, .1], [659, .1], [784, .1], [1047, .3]],
        fail: [[220, .18, 'sawtooth', .05], [165, .3, 'sawtooth', .05]],
        day: [[392, .08], [523, .08], [659, .14]],
        ping: [[1175, .08], [1568, .12]],
        pdd: [[600, .06, 'square', .04], [450, .06, 'square', .04], [700, .1, 'square', .04]]
      }[type] || [];
      let t = c.currentTime;
      seq.forEach(n => {
        const o = c.createOscillator(), g = c.createGain();
        o.type = n[2] || 'sine'; o.frequency.value = n[0];
        g.gain.setValueAtTime(n[3] || .06, t); g.gain.exponentialRampToValueAtTime(.0001, t + n[1]);
        o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + n[1]); t += n[1] * .9;
      });
    } catch (e) { /* звук не критичен */ }
  },
  confetti(n) {
    if (this.reduced || !UI.confetti) return;
    const cols = ['#4da3ff', '#ededed', '#a3a3a3', '#4da3ff'];
    for (let i = 0; i < (n || 40); i++) {
      const d = document.createElement('i'); d.className = 'conf';
      d.style.cssText = `left:${Math.random() * 100}%;background:${cols[i % cols.length]};--dx:${(Math.random() * 2 - 1) * 15}vw;--dy:${100 + Math.random() * 10}vh;--rot:${Math.random() * 720 - 360}deg;animation-delay:${Math.random() * 400}ms;animation-duration:${1.4 + Math.random() * .7}s;`;
      this.add(d, 2800);
    }
  },
  float(text, cls) {
    if (this.reduced) return;
    const s = document.querySelector('#moneystat');
    const r = s && s.getBoundingClientRect ? s.getBoundingClientRect() : { left: 20, bottom: 40, width: 0 };
    const d = document.createElement('div'); d.className = 'floaty ' + cls; d.textContent = text;
    d.style.left = (r.left + r.width / 2) + 'px'; d.style.top = r.bottom + 'px';
    this.add(d, 1300);
  },
  shake(sel) {
    if (this.reduced) return;
    const e = document.querySelector(sel); if (!e || !e.classList) return;
    e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake');
    setTimeout(() => e.classList.remove('shake'), 500);
  },
  dayFlash(n) {
    if (this.reduced) return;
    const d = document.createElement('div'); d.className = 'dayflash'; d.innerHTML = `<div>День ${n}</div>`;
    this.add(d, 1000);
  },
  animMoney() {
    const target = S.money;
    if (UI.moneyTarget == null) { UI.moneyTarget = target; UI.shownMoney = target; return; }
    if (UI.moneyTarget === target) return;
    const delta = target - UI.moneyTarget, from = UI.shownMoney == null ? UI.moneyTarget : UI.shownMoney;
    UI.moneyTarget = target;
    this.float((delta > 0 ? '+' : '−') + money(Math.abs(delta)), delta > 0 ? 'up' : 'down');
    if (this.reduced || typeof requestAnimationFrame === 'undefined') { UI.shownMoney = target; return; }
    const tok = UI.moneyTok = UI.moneyTok + 1, t0 = Date.now(), dur = 600;
    const step = () => {
      if (tok !== UI.moneyTok) return;
      const k = Math.min(1, (Date.now() - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      UI.shownMoney = k < 1 ? Math.round(from + (target - from) * e) : target;
      const el = document.querySelector('#moneyv'); if (el) el.textContent = money(UI.shownMoney);
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  },
  rank() {
    const T = ['Новичок из гаража', 'Местный мастер', 'Проверенный сборщик', 'Легенда рынка'];
    const i = T.indexOf(repTitle());
    if (UI.rankIdx != null && i > UI.rankIdx) { toast('Новое звание: ' + T[i]); this.confetti(70); this.sound('win'); }
    UI.rankIdx = i;
  }
};
function runPost() { const q = UI.post; UI.post = []; q.forEach(f => { try { f(); } catch (e) { /* ignore */ } }); }
function totalUnread() { return S.orders.reduce((s, o) => s + (o.unread || 0), 0); }
function condHtml(it) {
  if (!it.known) return '<div class="cond unk">Состояние неизвестно, проверь на складе</div>';
  const c = it.cond, cls = c >= 60 ? 'n' : c >= 20 ? 'w' : 'r';
  const t = c < 20 ? 'не работает' : c < 60 ? 'нестабильно' : c < 90 ? 'б/у, но живая' : 'как новая';
  return `<div class="cond c-${cls}"><div class="bar"><i style="width:${Math.max(3, c)}%"></i></div>${c}%, ${t}</div>`;
}
function partInfo(p) {
  return `<div class="hd"><span class="pname">${esc(p.name)}</span></div><div class="ptag">${esc(p.tag)}</div><div class="pspec">${esc(specLine(p))}</div>`;
}
function orderById(id) { return S.orders.find(o => o.id === Number(id)); }
function reqList(o, R) {
  let h = '';
  o.reqs.filter(r => r.known).forEach(r => {
    if (R) { const c = checkReq(r, R); h += `<li class="${c.ok ? 'ok' : 'no'}"><span class="st">${c.ok ? 'Выполнено' : 'Не выполнено'}</span>${esc(reqLabel(r))}<br><small>${esc(c.txt)}</small></li>`; }
    else h += `<li>${esc(reqLabel(r))}</li>`;
  });
  if (o.reqs.some(r => !r.known)) h += '<li class="hid">Клиент мог сказать не всё. Уточни в мессенджере.</li>';
  return h;
}
function needHtml() {
  const o = S.orders.find(x => x.id === UI.selOrder && x.state === 'active') || S.orders.find(x => x.state === 'active');
  if (!o) return '<div class="need sub">Нет активного заказа: покупай под будущие.</div>';
  const known = o.reqs.filter(r => r.known).map(r => esc(reqLabel(r)));
  return `<div class="need"><b>Заказ: ${esc(o.title)}</b>, осталось ${o.left} дн.<div class="sub">${known.join('; ') || 'Требования пока не уточнены'}${o.reqs.some(r => !r.known) ? '. Есть неуточнённые требования.' : ''}</div></div>`;
}

/* ---------- верх и вкладки ---------- */
function renderTop() {
  $('#top').innerHTML = `<div class="brand">PC Builder Tycoon</div>
  <div class="stats"><div class="stat" id="moneystat">Деньги <b id="moneyv">${money(UI.shownMoney == null ? S.money : UI.shownMoney)}</b></div><div class="stat">День <b>${S.day}</b></div><div class="stat">Репутация <b>${S.rep}</b>, ${repTitle()}</div></div>
  <div class="topbtns"><button class="btn pri" data-act="nextday">Следующий день</button><button class="btn" data-act="mute" aria-pressed="${UI.mute ? 'true' : 'false'}">Звук: ${UI.mute ? 'выкл' : 'вкл'}</button><button class="btn" data-act="menu">Меню</button></div>`;
}
function renderTabs() {
  const un = totalUnread(), act = S.orders.filter(o => o.state === 'active').length;
  const t = (id, label, badge) => `<button class="tab ${UI.tab === id ? 'on' : ''}" data-act="tab" data-tab="${id}"${UI.tab === id ? ' aria-current="page"' : ''}>${label}${badge ? `<i class="badge">${badge}</i>` : ''}</button>`;
  $('#tabs').innerHTML = t('orders', 'Заказы', act || '') + t('build', 'Сборка', '') + t('inv', 'Склад', S.inv.length || '') +
    `<button class="tab phone-tab" data-act="phone">Телефон${un ? `<i class="badge hot">${un}</i>` : ''}</button>`;
}

/* ---------- вкладка «Заказы» ---------- */
function orderCard(o) {
  const late = o.left <= 1;
  return `<div class="card order"><div class="oh"><div><b>${esc(o.title)}</b><div class="sub">${esc(o.client.name)}, бюджет <b>${money(o.budget)}</b></div></div><div class="due ${late ? 'late' : ''}">осталось ${o.left} дн.</div></div>
    <ul class="reqs">${reqList(o)}</ul>
    <div class="row"><button class="btn pri" data-act="build" data-id="${o.id}">Собирать</button><button class="btn" data-act="chat" data-id="${o.id}">Чат</button><button class="btn bad sm" data-act="cancelorder" data-id="${o.id}">Отказаться</button></div></div>`;
}
function viewOrders() {
  const offers = S.orders.filter(o => o.state === 'offer'), act = S.orders.filter(o => o.state === 'active');
  const hist = S.orders.filter(o => !['offer', 'active'].includes(o.state)).slice(-8).reverse();
  let h = '';
  if (offers.length) h += `<button class="banner" data-act="phone" data-app="chats">Новых предложений: <b>${offers.length}</b>. Открыть мессенджер, обсудить с клиентами и взять заказ</button>`;
  h += `<h2>Активные заказы</h2>`;
  if (!act.length) h += `<div class="empty">Пока нет активных заказов. Открой «Телефон», затем «Мессенджер», и возьми заказ.</div>`;
  act.forEach(o => { h += orderCard(o); });
  if (S.money < 100 && !S.inv.length && !S.pending.length) h += `<div class="card">Ты на мели. <button class="btn" data-act="loan">Занять $300 у родителей (репутация −3)</button></div>`;
  h += `<h2>Статистика</h2><div class="card stats-list"><div class="line"><span>Выполнено заказов</span><b>${S.stats.done}</b></div><div class="line"><span>Провалено</span><b>${S.stats.failed}</b></div><div class="line"><span>Заработано</span><b>${money(S.stats.earned)}</b></div></div>`;
  if (hist.length) {
    const lbl = { done: ['выполнен', 'okc'], failed: ['провален', 'badc'], declined: ['отказ', ''], expired: ['клиент ушёл', ''], cancelled: ['отменён', ''] };
    h += `<h2>История</h2>` + hist.map(o => { const l = lbl[o.state] || [o.state, '']; return `<div class="card slim">${esc(o.title)}, <span class="${l[1]}">${l[0]}</span></div>`; }).join('');
  }
  return h;
}

/* ---------- вкладка «Сборка» ---------- */
function slotAvail(cat, oid, slot) {
  const used = usedUids(), cur = S.builds[oid] && S.builds[oid][slot];
  return S.inv.filter(i => P[i.partId].cat === cat && (!used.has(i.uid) || i.uid === cur));
}
function viewBuild() {
  const act = S.orders.filter(o => o.state === 'active');
  if (!act.length) return `<div class="empty">Нет активных заказов. Возьми заказ в мессенджере: «Телефон», затем «Мессенджер».</div>`;
  if (!act.find(o => o.id === UI.selOrder)) UI.selOrder = act[0].id;
  const o = act.find(x => x.id === UI.selOrder);
  const b = buildInst(o.id), R = calcBuild(b, false);
  const sel = `<select id="ordsel" class="search" aria-label="Заказ в работе" style="margin-top:12px">${act.map(x => `<option value="${x.id}" ${x.id === o.id ? 'selected' : ''}>${esc(x.title)}, ${esc(x.client.name)} (${x.left} дн.)</option>`).join('')}</select>`;
  const slots = SLOTS.map(sl => {
    const it = slotItem(o.id, sl.k), n = slotAvail(sl.cat, o.id, sl.k).length;
    if (it) {
      const p = P[it.partId];
      return `<div class="slot"><div class="sl">${sl.label}</div><div class="pmain">${partInfo(p)}${condHtml(it)}</div>
        <div class="pact"><button class="btn sm" data-act="slot" data-slot="${sl.k}" aria-label="Заменить: ${sl.label}">Заменить</button><button class="btn sm" data-act="unslot" data-slot="${sl.k}" aria-label="Убрать: ${sl.label}">Убрать</button></div></div>`;
    }
    const opt = sl.k === 'gpu' ? ' (нужна, если у процессора нет встройки)' : sl.k === 'st2' ? ' (по желанию)' : '';
    return `<div class="slot"><div class="sl">${sl.label}<small>${opt}</small></div><div class="pmain sub">Не выбрано</div><div class="pact"><button class="btn sm" data-act="slot" data-slot="${sl.k}" aria-label="Выбрать: ${sl.label}"${n ? '' : ' disabled'}>${n ? `Выбрать со склада (${n})` : 'На складе пусто'}</button></div></div>`;
  }).join('');

  const need = {}; o.reqs.filter(r => r.known && r.k === 'fps').forEach(r => { need[r.game] = r.v; });
  const keys = Object.keys(GAMES), reqKeys = keys.filter(k => need[k]), other = keys.filter(k => !need[k]);
  const fpsRow = k => {
    const v = R.fps[k], n = need[k];
    return n ? `<span>${GAMES[k].name}, нужно ${n}</span><span class="${v >= n ? 'okc' : 'badc'}">${v} FPS, ${v >= n ? 'хватает' : 'не хватает ' + (n - v)}</span>` : `<span>${GAMES[k].name}</span><span>${v} FPS</span>`;
  };
  const fps = (reqKeys.length ? `<div class="fpsgrid">${reqKeys.map(fpsRow).join('')}</div>` : '') +
    (other.length ? `<details id="fpsmore" ${UI.fpsOpen ? 'open' : ''}><summary>${reqKeys.length ? 'Остальные игры' : 'Оценка FPS по играм'} (${other.length})</summary><div class="fpsgrid">${other.map(fpsRow).join('')}</div></details>` : '');
  const pct = R.psuW ? Math.min(100, Math.round(R.load / R.psuW * 100)) : 0;
  const pcls = R.psuW && R.load > R.psuW ? 'e' : R.psuW && R.load * 1.2 > R.psuW ? 'w' : '';
  const ccls = R.coolW && R.coolW < R.cpuTdp ? 'e' : R.coolW && R.cpuTdp > R.coolW * .9 ? 'w' : '';
  const cpct = R.coolW ? Math.min(100, Math.round(R.cpuTdp / R.coolW * 100)) : 0;
  let msgs = '';
  if (R.missing.length) msgs += `<div class="msgbox i"><span class="st">Не хватает</span>${esc(R.missing.join(', '))}</div>`;
  R.errors.forEach(e => { msgs += `<div class="msgbox e"><span class="st">Ошибка</span>${esc(e)}</div>`; });
  R.warns.forEach(w => { msgs += `<div class="msgbox w"><span class="st">Внимание</span>${esc(w)}</div>`; });
  if (R.unstable.length) msgs += `<div class="msgbox w"><span class="st">Нестабильно</span>клиент может вернуть ПК: ${esc(R.unstable.join(', '))}</div>`;
  const hasUnk = allInst(b).some(x => !x.known);
  if (hasUnk) msgs += `<div class="msgbox i"><span class="st">Не проверено</span>в сборке есть детали с неизвестным состоянием, запусти тест-стенд.</div>`;
  const reqs = `<ul class="reqs">${reqList(o, R)}</ul>`;
  return `${sel}
  <div class="build"><div><h2>${esc(o.title)}</h2><div class="sub" style="margin:-4px 0 6px">${esc(o.client.name)}, бюджет ${money(o.budget)}, осталось ${o.left} дн.</div><div class="slots">${slots}</div></div>
  <div class="summary"><h2>Требования клиента</h2>${reqs}
    ${msgs}
    <h2>FPS</h2>${fps}
    <h2>Нагрузка</h2>
    <div class="line"><span>Блок питания</span><span>${R.load || 0} / ${R.psuW || 0} Вт</span></div><div class="meter"><i class="${pcls}" style="width:${pct}%"></i></div>
    <div class="line"><span>Кулер</span><span>${R.cpuTdp || 0} / ${R.coolW || 0} Вт</span></div><div class="meter"><i class="${ccls}" style="width:${cpct}%"></i></div>
    <div class="line"><span>Работа (многопоточность)</span><span>${Math.round(R.mt)}</span></div>
    <div class="line"><span>Игровой балл процессора и видеокарты</span><span>${Math.round(R.cpuG)} / ${Math.round(R.gpuG)}</span></div>
    <div class="line"><span>Память и хранилище</span><span>${R.ramGb} ГБ, ${fmtGb(R.storGb)}</span></div>
    <div class="row"><button class="btn pri" data-act="ship">Отправить клиенту</button><button class="btn" data-act="test">Тест-стенд</button><button class="btn sm" data-act="clearbuild">Разобрать</button></div>
  </div></div>`;
}

/* ---------- вкладка «Склад» ---------- */
function viewInv() {
  const used = usedUids();
  const chips = `<div class="chips" style="margin-top:14px"><button class="chip ${UI.invCat === 'all' ? 'on' : ''}" data-act="invcat" data-cat="all">Все (${S.inv.length})</button>` +
    CAT_ORDER.map(c => `<button class="chip ${UI.invCat === c ? 'on' : ''}" data-act="invcat" data-cat="${c}">${CATS[c].name} (${S.inv.filter(i => P[i.partId].cat === c).length})</button>`).join('') + '</div>';
  const list = S.inv.filter(i => UI.invCat === 'all' || P[i.partId].cat === UI.invCat);
  let h = chips;
  if (S.pending.length) h += `<button class="banner" data-act="phone" data-app="parcels">В пути посылок: <b>${S.pending.length}</b>. Смотреть в телефоне</button>`;
  if (!list.length) return h + `<div class="empty">Здесь пусто. Закупись деталями через «Телефон»: магазины или Пиндудо.</div>`;
  h += `<div class="grid">` + list.map(it => {
    const p = P[it.partId], nm = esc(p.name);
    return `<div class="pcard"><div class="pmain">${partInfo(p)}${condHtml(it)}
      <div class="pmeta">${esc(it.src)}, куплено за ${money(it.cost || 0)}${used.has(it.uid) ? '. <b>Стоит в сборке</b>' : ''}</div></div>
      <div class="pact">${!it.known ? `<button class="btn sm" data-act="itest" data-uid="${it.uid}" aria-label="Проверить: ${nm}">Проверить</button>` : ''}<button class="btn sm" data-act="sell" data-uid="${it.uid}" aria-label="Продать: ${nm}">Продать ${money(itemValue(it))}</button></div></div>`;
  }).join('') + '</div>';
  return h;
}

function renderView() {
  const v = $('#view');
  if (v.classList) v.classList.remove('enter');
  v.innerHTML = UI.tab === 'orders' ? viewOrders() : UI.tab === 'build' ? viewBuild() : viewInv();
  if (UI.lastTab !== UI.tab) { if (v.classList) { void v.offsetWidth; v.classList.add('enter'); } UI.lastTab = UI.tab; }
}

/* ---------- телефон ---------- */
const APP_TITLES = { home: 'Телефон', chats: 'Мессенджер', chat: 'Чат', pdd: 'Пиндудо', shop: '', parcels: 'Посылки', news: 'Новости рынка' };
function homeApp() {
  const un = totalUnread(), pend = S.pending.length, news = S.market.filter(e => S.day <= e.until).length;
  const row = (attrs, nm, sub, badge) => `<button class="app" ${attrs}><span class="nm">${nm}</span><span class="sub">${sub}${badge ? `<i class="badge hot">${badge}</i>` : ''}</span></button>`;
  return `<div class="home"><div class="sub" style="margin-bottom:8px">День ${S.day}, ${money(S.money)}</div><div class="apps">` +
    row('data-act="app" data-app="chats"', 'Мессенджер', 'клиенты и заказы', un) +
    row('data-act="app" data-app="pdd"', 'Пиндудо', 'в 2 раза дешевле, с риском', '') +
    SHOPS.map(s => row(`data-act="app" data-app="shop" data-shop="${s.id}"`, s.name, s.days === 0 ? 'доставка сегодня' : `доставка ${s.days} дн.`, '')).join('') +
    row('data-act="app" data-app="parcels"', 'Посылки', pend ? `в пути: ${pend}` : 'ничего не едет', '') +
    row('data-act="app" data-app="news"', 'Новости рынка', news ? `событий: ${news}` : 'спокойно', '') + '</div></div>';
}
function chatsApp() {
  const ord = { offer: 0, active: 1 };
  const list = S.orders.slice().sort((a, b) => ((ord[a.state] ?? 2) - (ord[b.state] ?? 2)) || b.id - a.id);
  if (!list.length) return '<div class="empty">Пока никто не писал. Нажми «Следующий день».</div>';
  const lbl = { offer: ['новое предложение', 'strong'], active: ['в работе', ''], done: ['готово', 'okc'], failed: ['провал', 'badc'], declined: ['отказ', ''], expired: ['ушёл', ''], cancelled: ['отменён', ''] };
  return list.map(o => {
    const last = o.chat[o.chat.length - 1], l = lbl[o.state] || ['', ''];
    return `<button class="chatitem" data-act="openchat" data-id="${o.id}"><div class="meta"><b>${esc(o.client.name)}</b> <small class="${l[1]}">${l[0]}</small><div class="last">${last ? esc(last.t.split('\n')[0]) : ''}</div></div>${o.unread ? `<i class="badge hot">${o.unread}</i>` : ''}</button>`;
  }).join('');
}
function chatApp() {
  const o = orderById(UI.chat);
  if (!o) return '<div class="empty">Чат не найден.</div>';
  o.unread = 0;
  const live = ['offer', 'active'].includes(o.state);
  const seen = UI.seen[o.id] == null ? o.chat.length : UI.seen[o.id];
  let tm = 0;
  const msgs = o.chat.map((m, i) => {
    const isNew = i >= seen && !FX.reduced;
    let pre = '', st = '';
    if (isNew) {
      if (m.from === 'c') {
        const tid = `typ-${o.id}-${i}`;
        pre = `<div class="msg c typing" id="${tid}" aria-hidden="true" style="animation-delay:${tm}ms;animation-duration:700ms"><div class="bub"><i></i><i></i><i></i></div></div>`;
        tm += 700;
        setTimeout(() => { const t = document.getElementById ? document.getElementById(tid) : null; if (t) t.remove(); FX.sound('ping'); }, tm);
      }
      st = ` style="animation-delay:${tm}ms"`;
    }
    const acts = m.actions && !m.done ? `<div class="acts">${m.actions.map(a => `<button class="btn sm" data-act="chataction" data-id="${o.id}" data-idx="${i}" data-a="${a.id}">${esc(a.label)}</button>`).join('')}</div>` : '';
    return pre + `<div class="msg ${m.from}${isNew ? ' new' : ''}"${st}><div class="bub">${esc(m.t)}</div>${acts}</div>`;
  }).join('');
  UI.seen[o.id] = o.chat.length;
  const offerBtns = o.state === 'offer' ? `<div class="row" style="margin:8px 0"><button class="btn pri" data-act="accept" data-id="${o.id}">Взять заказ</button><button class="btn bad" data-act="decline" data-id="${o.id}">Отказаться</button></div>` : '';
  const qs = live ? `<div class="qs">${QUESTIONS.map(q => `<button class="btn" data-act="ask" data-id="${o.id}" data-q="${q.k}"${o.asked[q.k] && q.k !== 'raise' ? ' disabled' : ''}>${q.label}</button>`).join('')}</div>` : '';
  const inp = live ? `<div class="chatin"><input id="chatin" aria-label="Сообщение клиенту" placeholder="Написать клиенту…" autocomplete="off"><button class="btn pri" data-act="send">Отправить</button></div>` : '<div class="sub" style="text-align:center;padding:6px">Диалог закрыт</div>';
  return `<div class="chatwrap"><div class="ochead"><b>${esc(o.title)}</b><div class="sub">Бюджет ${money(o.budget)}, ${o.state === 'offer' ? `срок ${o.deadline} дн.` : o.state === 'active' ? `осталось ${o.left} дн.` : 'завершён'}</div>
  ${o.reqs.some(r => r.known) ? `<div class="sub">Известно: ${o.reqs.filter(r => r.known).map(r => esc(reqLabel(r))).join('; ')}</div>` : ''}</div>
  <div class="msgs" id="msgs">${msgs}</div>${offerBtns}${qs}${inp}</div>`;
}
function shopCard(p, price, opts) {
  return `<div class="pcard ${opts.pdd ? 'pdd' : ''}"><div class="pmain"><div class="hd"><span class="pname">${esc(p.name)}</span><span class="lead"></span><span class="price">${money(price)}${opts.old ? `<s>${money(opts.old)}</s>` : ''}</span></div>
    <div class="ptag">${esc(p.tag)}</div><div class="pspec">${esc(specLine(p))}</div>
    ${opts.meta ? `<div class="pmeta">${opts.meta}</div>` : ''}${opts.warn ? `<div class="pwarn">${opts.warn}</div>` : ''}</div>
    <div class="pact">${opts.btn}</div></div>`;
}
function shopListHtml() {
  const shop = SHOPS.find(s => s.id === UI.shop);
  let list = PARTS.filter(p => (UI.cat === 'all' || p.cat === UI.cat) && (!UI.q || (p.name + ' ' + p.tag).toLowerCase().includes(UI.q.toLowerCase())));
  const priced = list.map(p => ({ p, price: shopPrice(shop, p), stock: shopStock(shop, p) }));
  priced.sort((a, b) => UI.sort === 'pa' ? a.price - b.price : UI.sort === 'pd' ? b.price - a.price : a.p.name.localeCompare(b.p.name));
  if (!priced.length) return '<div class="empty">Ничего не найдено</div>';
  return '<div class="plist">' + priced.map(x => shopCard(x.p, x.price, {
    meta: `Доставка: ${shop.days === 0 ? 'сегодня' : shop.days + ' дн.'}`,
    btn: x.stock ? `<button class="btn pri sm" data-act="buy" data-shop="${shop.id}" data-part="${x.p.id}" aria-label="Купить: ${esc(x.p.name)}">Купить</button>` : '<span class="sub">нет в наличии</span>'
  })).join('') + '</div>';
}
function catChips() {
  return `<div class="chips"><button class="chip ${UI.cat === 'all' ? 'on' : ''}" data-act="cat" data-cat="all">Все</button>` +
    CAT_ORDER.map(c => `<button class="chip ${UI.cat === c ? 'on' : ''}" data-act="cat" data-cat="${c}">${CATS[c].name}</button>`).join('') + '</div>';
}
function shopApp() {
  const shop = SHOPS.find(s => s.id === UI.shop);
  return `<div class="shop-head"><b>${shop.name}</b><div class="sub">${shop.desc} Новые цены каждые 3 дня.</div></div>${needHtml()}
  <input id="shopq" class="search" aria-label="Поиск детали" placeholder="Поиск детали…" value="${esc(UI.q)}">
  ${catChips()}<div class="chips"><button class="chip ${UI.sort === 'pa' ? 'on' : ''}" data-act="sort" data-s="pa">Цена по возрастанию</button><button class="chip ${UI.sort === 'pd' ? 'on' : ''}" data-act="sort" data-s="pd">Цена по убыванию</button><button class="chip ${UI.sort === 'n' ? 'on' : ''}" data-act="sort" data-s="n">По алфавиту</button></div>
  <div id="shoplist">${shopListHtml()}</div>`;
}
function pddApp() {
  let lots = pddLots().filter(l => UI.cat === 'all' || P[l.partId].cat === UI.cat);
  lots.sort((a, b) => a.price - b.price);
  return `<div class="shop-head"><b>Пиндудо: лоты дня</b><div class="sub">Цены в 2 раза ниже. Лотов мало, доставка 3–7 дней, деталь может оказаться битой.</div></div>${needHtml()}${catChips()}` +
    (lots.length ? '<div class="plist">' + lots.map(l => {
      const p = P[l.partId];
      return shopCard(p, l.price, {
        pdd: true, old: p.price,
        meta: `${l.hot ? '<b>Скидка 65%</b>. ' : ''}${esc(l.seller)}, рейтинг ${l.rating}. Доставка ${l.days} дн., осталось ${l.qty} шт.`,
        warn: 'Состояние неизвестно: может приехать битой',
        btn: `<button class="btn sm" data-act="buypdd" data-key="${l.key}" aria-label="Купить на Пиндудо: ${esc(p.name)}">Купить</button>`
      });
    }).join('') + '</div>' : '<div class="empty">В этой категории сегодня ничего не выловилось. Загляни завтра.</div>');
}
function parcelsApp() {
  if (!S.pending.length) return '<div class="empty">Посылок в пути нет.</div>';
  return '<div class="plist">' + S.pending.map(d => `<div class="pcard"><div class="pmain"><div class="pname">${esc(P[d.item.partId].name)}</div><div class="pmeta">${esc(d.from)}, приедет через <b>${d.left}</b> дн.</div></div></div>`).join('') + '</div>';
}
function newsApp() {
  const ev = S.market.filter(e => S.day <= e.until);
  return (ev.length ? ev.map(e => `<div class="card">${esc(e.text)}<div class="sub">до дня ${e.until}</div></div>`).join('') : '<div class="empty">Рынок спокойный. Новостей нет.</div>') +
    `<div class="card"><b>Подсказка</b><div class="sub">«Игровой балл» влияет на FPS, «работа» на монтаж, серверы и стримы. Кулер должен отводить не меньше тепла, чем даёт процессор, а блок питания должен иметь запас 20%.</div></div>`;
}
function openFocus(kind, el) { UI.openers[kind] = document.activeElement || null; if (el && el.focus) el.focus(); }
function closeFocus(kind) { const o = UI.openers[kind]; UI.openers[kind] = null; if (o && o.focus && document.contains && document.contains(o)) o.focus(); }
function renderPhone() {
  const root = $('#phone-root');
  if (!UI.phone) { root.innerHTML = ''; if (UI.phoneShown) closeFocus('phone'); UI.phoneShown = false; return; }
  const prev = root.querySelector('.pbody');
  const key = UI.app + UI.shop + UI.chat;
  const opening = !UI.phoneShown, changed = UI.lastKey !== key && !opening;
  UI.phoneShown = true;
  const st = prev && UI.lastKey === key ? prev.scrollTop : 0;
  let body = '', title = APP_TITLES[UI.app] || '';
  if (UI.app === 'home') body = homeApp();
  else if (UI.app === 'chats') body = chatsApp();
  else if (UI.app === 'chat') { body = chatApp(); const o = orderById(UI.chat); title = o ? o.client.name : 'Чат'; }
  else if (UI.app === 'pdd') body = pddApp();
  else if (UI.app === 'shop') { body = shopApp(); const s = SHOPS.find(x => x.id === UI.shop); title = s.name; }
  else if (UI.app === 'parcels') body = parcelsApp();
  else if (UI.app === 'news') body = newsApp();
  const back = UI.app === 'chat' ? 'chats' : 'home';
  root.innerHTML = `<div class="phone-ov overlay-bg ${opening ? 'fadein' : ''}" id="phone-ov"><div class="phone ${opening ? 'slideup' : ''}" role="dialog" aria-modal="true" aria-label="Телефон: ${esc(title)}" tabindex="-1">
    <div class="pstatus"><span>День ${S.day}</span><span>${money(S.money)}</span></div>
    <div class="phead">${UI.app !== 'home' ? `<button class="btn sm" data-act="app" data-app="${back}">Назад</button>` : ''}<b>${esc(title)}</b>${UI.app !== 'home' ? '<button class="btn sm" data-act="app" data-app="home">Домой</button>' : ''}<button class="btn sm" data-act="closephone">Закрыть</button></div>
    <div class="pbody ${changed ? 'appin' : ''}">${body}</div></div></div>`;
  const pb = root.querySelector('.pbody');
  if (UI.app === 'chat') {
    pb.style.display = 'flex'; pb.style.flexDirection = 'column';
    const w = pb.querySelector('.chatwrap'); if (w) w.style.flex = '1';
    const m = $('#msgs'); if (m) m.scrollTop = m.scrollHeight;
    if (UI.focusChat) { const i = $('#chatin'); if (i) i.focus(); UI.focusChat = false; }
  } else pb.scrollTop = st;
  if (opening) openFocus('phone', root.querySelector('.phone'));
  UI.lastKey = key;
}

/* ---------- модалки ---------- */
function renderModal() {
  const root = $('#modal-root');
  if (UI.modalHtml === UI.modal) return;
  const opening = !!UI.modal && !UI.modalHtml;
  const closing = !UI.modal && !!UI.modalHtml;
  UI.modalHtml = UI.modal;
  root.innerHTML = UI.modal ? `<div class="overlay-bg ${opening ? 'fadein' : ''}" id="modal-bg"><div class="modal ${opening ? 'pop' : ''}" role="dialog" aria-modal="true" aria-labelledby="modal-title" tabindex="-1">${UI.modal}</div></div>` : '';
  if (opening) openFocus('modal', root.querySelector('.modal'));
  if (closing) closeFocus('modal');
}
function openModal(html) { UI.modal = html; renderModal(); }
function closeModal() { UI.modal = null; renderModal(); }
function helpHtml() {
  return `<h3 id="modal-title">Как играть</h3><ol>
  <li>Открой «Телефон», затем «Мессенджер»: клиенты пишут тебе. Задавай вопросы: у клиента могут быть <b>скрытые требования</b>.</li>
  <li>Бери заказ и закупай детали в магазинах (<b>ТехноМир, Мегабайт, ЭлектроСити</b>) или на <b>Пиндудо</b>: там вдвое дешевле, но лотов мало, едет долго и деталь может быть битой.</li>
  <li>На вкладке «Склад» проверяй детали: у каждой есть прочность и работоспособность.</li>
  <li>На вкладке «Сборка» ставь детали в слоты, смотри FPS и совместимость, запускай <b>Тест-стенд</b>, затем <b>Отправить клиенту</b>.</li>
  <li><b>Следующий день</b>: приезжают посылки, пишут новые клиенты, меняются цены. Не просрочь дедлайн.</li></ol>
  <div class="row"><button class="btn pri" data-act="closemodal">Поехали</button></div>`;
}
function menuHtml() {
  return `<h3 id="modal-title">Меню</h3><div class="sub">Игра сохраняется в браузере автоматически.</div>
  <div class="row"><button class="btn" data-act="help">Как играть</button><button class="btn" data-act="confetti" aria-pressed="${UI.confetti ? 'true' : 'false'}">Конфетти при сдаче заказа: ${UI.confetti ? 'вкл' : 'выкл'}</button></div>
  <div class="row"><button class="btn bad" data-act="reset">Начать заново</button><button class="btn" data-act="closemodal">Закрыть</button></div>`;
}

/* ---------- фокус ---------- */
function focusToken() {
  const a = document.activeElement;
  if (!a || a === document.body || !a.closest) return null;
  const root = a.closest('#modal-root,#phone-root,#view,#tabs,#top');
  if (!root) return null;
  return { root: root.id, id: a.id || '', data: Object.assign({}, a.dataset) };
}
function restoreFocus(tok) {
  if (!tok || document.activeElement !== document.body) return;
  const root = document.getElementById(tok.root); if (!root) return;
  let el = tok.id ? document.getElementById(tok.id) : null;
  if (!el && tok.data.act) el = Array.from(root.querySelectorAll('[data-act="' + tok.data.act + '"]')).find(x => Object.keys(tok.data).every(k => x.dataset[k] === tok.data[k]));
  if (el && el.focus) el.focus();
}

/* ---------- общий рендер ---------- */
function renderAll() {
  const tok = focusToken();
  renderTop(); renderTabs(); renderView(); renderPhone(); renderModal();
  restoreFocus(tok);
  saveGame();
  FX.animMoney(); FX.rank(); runPost();
}

/* ---------- действия ---------- */
const ACT = {
  tab: d => { UI.tab = d.tab; },
  nextday: () => {
    const ev = nextDay(); ev.forEach(x => toast(x));
    FX.dayFlash(S.day); FX.sound('day');
    if (ev.some(x => x.includes('Новое сообщение'))) setTimeout(() => FX.sound('ping'), 500);
  },
  menu: () => openModal(menuHtml()),
  help: () => openModal(helpHtml()),
  mute: () => { UI.mute = !UI.mute; try { localStorage.setItem('pcb_mute', UI.mute ? '1' : '0'); } catch (e) { /* ignore */ } },
  confetti: () => { UI.confetti = !UI.confetti; try { localStorage.setItem('pcb_confetti', UI.confetti ? '1' : '0'); } catch (e) { /* ignore */ } UI.modal = menuHtml(); },
  undo: () => { const f = UI.undo; UI.undo = null; if (f) f(); },
  reset: () => { if (confirm('Точно стереть весь прогресс?')) { resetGame(); UI.rankIdx = null; UI.shownMoney = null; UI.moneyTarget = null; UI.seen = {}; UI.selOrder = null; UI.chat = null; closeModal(); toast('Новая игра'); } },
  closemodal: () => { UI.modal = null; },
  phone: d => { UI.phone = true; UI.app = d.app || 'home'; },
  closephone: () => { UI.phone = false; },
  app: d => { UI.app = d.app; if (d.shop) { UI.shop = d.shop; UI.q = ''; UI.cat = 'all'; } },
  cat: d => { UI.cat = d.cat; },
  sort: d => { UI.sort = d.s; },
  buy: d => { const r = buyFromShop(d.shop, d.part); toast(r.msg); FX.sound(r.ok ? 'coin' : 'fail'); if (!r.ok) UI.post.push(() => FX.shake('#phone-root .phone')); },
  buypdd: d => { const r = buyPdd(d.key); toast(r.msg); FX.sound(r.ok ? 'pdd' : 'fail'); if (!r.ok) UI.post.push(() => FX.shake('#phone-root .phone')); },
  openchat: d => { UI.chat = Number(d.id); UI.app = 'chat'; },
  chat: d => { UI.phone = true; UI.chat = Number(d.id); UI.app = 'chat'; },
  accept: d => { acceptOrder(Number(d.id)); const o = orderById(d.id); if (o && !UI.selOrder) UI.selOrder = o.id; toast('Заказ взят. Закупай детали.'); FX.sound('coin'); },
  decline: d => { declineOrder(Number(d.id)); },
  ask: d => { askQuestion(Number(d.id), d.q); },
  send: () => { const i = $('#chatin'); const t = i && i.value.trim(); if (t) sendText(UI.chat, t); UI.focusChat = true; },
  chataction: d => { const m = chatAction(Number(d.id), Number(d.idx), d.a); if (m) toast(m); },
  build: d => { UI.selOrder = Number(d.id); UI.tab = 'build'; },
  cancelorder: d => { if (confirm('Отказаться от заказа? Репутация −3.')) cancelOrder(Number(d.id)); },
  loan: () => { takeLoan(); toast('Родители дали $300. Стыдно, но ладно.'); },
  invcat: d => { UI.invCat = d.cat; },
  itest: d => { const it = testItem(Number(d.uid)); if (it) toast(it.cond < 20 ? `${P[it.partId].name}: не работает` : `Проверено: ${it.cond}%`); },
  sell: d => {
    const uid = Number(d.uid), it = S.inv.find(x => x.uid === uid); if (!it) return;
    const refs = [];
    Object.keys(S.builds).forEach(o => Object.keys(S.builds[o]).forEach(k => { if (S.builds[o][k] === uid) refs.push([o, k]); }));
    const v = sellItem(uid); if (v == null) return;
    FX.sound('coin');
    toast(`Продано за ${money(v)}`, () => {
      if (S.money < v) { toast('Не хватает денег, чтобы отменить продажу'); return; }
      S.money -= v; S.inv.push(it);
      refs.forEach(r => { if (!S.builds[r[0]]) S.builds[r[0]] = {}; S.builds[r[0]][r[1]] = uid; });
      toast('Продажа отменена');
    });
  },
  slot: d => {
    const o = orderById(UI.selOrder), sl = SLOTS.find(s => s.k === d.slot);
    const items = slotAvail(sl.cat, o.id, sl.k);
    const rows = items.map(it => {
      const p = P[it.partId], why = slotCompat(o.id, sl.k, p);
      return `<div class="pickrow ${why ? 'dis' : ''}"><div style="flex:1">${partInfo(p)}${condHtml(it)}${why ? `<div class="rsn">Не подходит: ${esc(why)}</div>` : ''}</div>${why ? '' : `<button class="btn pri sm" data-act="pick" data-slot="${sl.k}" data-uid="${it.uid}" aria-label="Поставить: ${esc(p.name)}">Поставить</button>`}</div>`;
    }).join('');
    openModal(`<h3 id="modal-title">${sl.label}</h3><div class="list">${rows || '<div class="empty">На складе нет подходящих деталей</div>'}</div><div class="row"><button class="btn" data-act="closemodal">Закрыть</button></div>`);
    return false;
  },
  pick: d => { setSlot(UI.selOrder, d.slot, Number(d.uid)); UI.modal = null; },
  unslot: d => { setSlot(UI.selOrder, d.slot, null); },
  clearbuild: () => {
    const oid = UI.selOrder, snap = S.builds[oid] ? Object.assign({}, S.builds[oid]) : null;
    clearBuild(oid);
    if (snap) toast('Сборка разобрана, детали на складе', () => { S.builds[oid] = snap; toast('Сборка восстановлена'); });
  },
  test: () => {
    const R = testStand(UI.selOrder);
    const ls = [];
    if (R.missing.length) ls.push(`<div class="msgbox i"><span class="st">Не хватает</span>${esc(R.missing.join(', '))}</div>`);
    R.errors.forEach(e => ls.push(`<div class="msgbox e"><span class="st">Ошибка</span>${esc(e)}</div>`));
    R.warns.forEach(w => ls.push(`<div class="msgbox w"><span class="st">Внимание</span>${esc(w)}</div>`));
    if (R.unstable.length) ls.push(`<div class="msgbox w"><span class="st">Нестабильно</span>${esc(R.unstable.join(', '))}</div>`);
    if (!ls.length) ls.push('<div class="msgbox i"><span class="st">Готово</span>всё запускается и работает стабильно.</div>');
    openModal(`<h3 id="modal-title">Тест-стенд</h3>${ls.join('')}<div class="sub">Состояние всех установленных деталей теперь известно.</div><div class="row"><button class="btn pri" data-act="closemodal">Ок</button></div>`);
  },
  ship: () => {
    const o = orderById(UI.selOrder), r = shipOrder(o.id);
    let h;
    if (r.ok) { FX.confetti(); FX.sound('win'); } else { FX.sound('fail'); UI.post.push(() => FX.shake('#modal-root .modal')); }
    if (r.ok) {
      const sign = r.profit < 0 ? '−' : '';
      h = `<h3 id="modal-title">Клиент доволен</h3>
        <div class="rc"><span>Оплата</span><span class="lead"></span><b>${money(r.pay)}</b></div>
        <div class="rc"><span>Детали</span><span class="lead"></span><span>−${money(r.cost)}</span></div>
        <div class="rc tot"><span>Прибыль</span><span class="lead"></span><b class="${r.profit >= 0 ? 'okc' : 'badc'}">${sign}${money(Math.abs(r.profit))}</b></div>
        <div class="sub" style="margin:6px 0 10px">Репутация +${r.rep}</div>${r.br.map(x => `<div class="msgbox i">${esc(x)}</div>`).join('')}${r.unstable.length ? '<div class="msgbox w"><span class="st">Внимание</span>часть деталей нестабильна, клиент может вернуться с жалобой.</div>' : ''}`;
    } else {
      h = `<h3 id="modal-title">${r.stage === 'missing' ? 'Сборка неполная' : 'Клиент недоволен'}</h3>${r.lines.map(x => `<div class="msgbox e"><span class="st">${r.stage === 'missing' ? 'Не хватает' : 'Не принято'}</span>${esc(x)}</div>`).join('')}${r.note ? `<div class="msgbox w"><span class="st">Итог</span>${esc(r.note)}</div>` : ''}`;
    }
    openModal(h + '<div class="row"><button class="btn pri" data-act="closemodal">Ок</button></div>');
  }
};

document.addEventListener('click', e => {
  const t = e.target;
  if (t.classList && t.classList.contains('overlay-bg')) {
    if (t.id === 'phone-ov') UI.phone = false; else if (t.id === 'modal-bg') UI.modal = null;
    renderAll(); return;
  }
  const el = t.closest && t.closest('[data-act]');
  if (!el) return;
  const fn = ACT[el.dataset.act];
  if (!fn) return;
  FX.sound('tick');
  const r = fn(el.dataset, el);
  if (r !== false) renderAll(); else { renderTop(); renderTabs(); saveGame(); runPost(); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'shopq') { UI.q = e.target.value; const l = $('#shoplist'); if (l) l.innerHTML = shopListHtml(); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'chatin') { e.preventDefault(); ACT.send(); renderAll(); return; }
  if (e.key === 'Escape') {
    if (UI.modal) { UI.modal = null; renderAll(); } else if (UI.phone) { UI.phone = false; renderAll(); }
    return;
  }
  if (e.key === 'Tab' && (UI.modal || UI.phone)) {
    const dlg = document.querySelector(UI.modal ? '#modal-root .modal' : '#phone-root .phone');
    if (!dlg || !dlg.querySelectorAll) return;
    const f = Array.from(dlg.querySelectorAll('button,input,select,summary,[tabindex]:not([tabindex="-1"])')).filter(x => !x.disabled && x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1], a = document.activeElement;
    if (e.shiftKey && (a === first || a === dlg)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
  }
});
document.addEventListener('change', e => {
  if (e.target.id === 'ordsel') { UI.selOrder = Number(e.target.value); renderAll(); }
});
document.addEventListener('toggle', e => { if (e.target && e.target.id === 'fpsmore') UI.fpsOpen = e.target.open; }, true);

function init() {
  let fresh = false;
  if (!loadGame()) { S = newState(); seedStart(); fresh = true; }
  const a = S.orders.find(o => o.state === 'active');
  UI.selOrder = a ? a.id : null;
  renderAll();
  if (fresh) openModal(helpHtml());
  if ('serviceWorker' in navigator && /^https?:/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
init();
