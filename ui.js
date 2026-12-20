/* ===== ИНТЕРФЕЙС ===== */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const UI = { tab: 'orders', phone: false, app: 'home', shop: 'tm', cat: 'all', sort: 'pa', q: '', chat: null, selOrder: null, invCat: 'all', modal: null, focusChat: false, lastKey: '' };

/* ---------- мелкие помощники ---------- */
function toast(t) {
  const root = $('#toast-root'); if (!root) return;
  const d = document.createElement('div'); d.className = 'toast'; d.textContent = t;
  root.appendChild(d);
  setTimeout(() => d.remove(), 3200);
}
function totalUnread() { return S.orders.reduce((s, o) => s + (o.unread || 0), 0); }
function condHtml(it) {
  if (!it.known) return '<div class="cond unk">❓ Состояние неизвестно — проверь на складе</div>';
  const c = it.cond, cls = c >= 80 ? 'g' : c >= 50 ? 'y' : c >= 20 ? 'o' : 'r';
  const t = c < 20 ? '💀 не работает' : c < 60 ? '⚠ нестабильно' : c < 90 ? '🔸 б/у, но живая' : '✅ как новая';
  return `<div class="cond"><div class="bar"><i class="${cls}" style="width:${Math.max(3, c)}%"></i></div>${c}% · ${t}</div>`;
}
function partInfo(p) {
  return `<div class="pname">${esc(p.name)}</div><div class="ptag">💡 ${esc(p.tag)}</div><div class="pspec">${esc(specLine(p))}</div>`;
}
function orderById(id) { return S.orders.find(o => o.id === Number(id)); }
function reqList(o, R) {
  let h = '';
  o.reqs.filter(r => r.known).forEach(r => {
    if (R) { const c = checkReq(r, R); h += `<li class="${c.ok ? 'ok' : 'no'}">${c.ok ? '✅' : '❌'} ${esc(reqLabel(r))}<br><small>${esc(c.txt)}</small></li>`; }
    else h += `<li>${esc(reqLabel(r))}</li>`;
  });
  if (o.reqs.some(r => !r.known)) h += '<li class="hid">❓ Клиент мог сказать не всё — уточни в мессенджере!</li>';
  return h;
}

/* ---------- верх и вкладки ---------- */
function renderTop() {
  $('#top').innerHTML = `<div class="brand">🖥️ PC Builder <span>Tycoon</span></div>
  <div class="stats"><div class="stat">💰 <b>${money(S.money)}</b></div><div class="stat">📅 День <b>${S.day}</b></div><div class="stat">⭐ <b>${S.rep}</b> <small>${repTitle()}</small></div></div>
  <div class="topbtns"><button class="btn pri" data-act="nextday">Следующий день ▶</button><button class="btn" data-act="menu">⚙️</button></div>`;
}
function renderTabs() {
  const un = totalUnread(), act = S.orders.filter(o => o.state === 'active').length;
  const t = (id, label, badge) => `<button class="tab ${UI.tab === id ? 'on' : ''}" data-act="tab" data-tab="${id}">${label}${badge ? `<i class="badge">${badge}</i>` : ''}</button>`;
  $('#tabs').innerHTML = t('orders', '📋 Заказы', act || '') + t('build', '🔧 Сборка', '') + t('inv', '🎒 Склад', S.inv.length || '') +
    `<button class="tab phone-tab" data-act="phone">📱 Телефон${un ? `<i class="badge hot">${un}</i>` : ''}</button>`;
}

/* ---------- вкладка «Заказы» ---------- */
function orderCard(o) {
  const late = o.left <= 1;
  return `<div class="card order"><div class="oh"><div class="av">${o.client.avatar}</div><div style="flex:1">
    <b>${esc(o.title)}</b><div class="sub">${esc(o.client.name)} · бюджет <b>${money(o.budget)}</b> · <span class="pill ${late ? 'late' : ''}">⏳ ${o.left} дн.</span></div></div></div>
    <ul class="reqs">${reqList(o)}</ul>
    <div class="row"><button class="btn pri" data-act="build" data-id="${o.id}">🔧 Собирать</button><button class="btn" data-act="chat" data-id="${o.id}">💬 Чат</button><button class="btn bad sm" data-act="cancelorder" data-id="${o.id}">Отказаться</button></div></div>`;
}
function viewOrders() {
  const offers = S.orders.filter(o => o.state === 'offer'), act = S.orders.filter(o => o.state === 'active');
  const hist = S.orders.filter(o => !['offer', 'active'].includes(o.state)).slice(-8).reverse();
  let h = '';
  if (offers.length) h += `<div class="banner" data-act="phone" data-app="chats">📩 Новых предложений: <b>${offers.length}</b> — открой мессенджер, обсуди с клиентами и бери заказ →</div>`;
  h += `<h2>Активные заказы</h2>`;
  if (!act.length) h += `<div class="empty">Пока нет активных заказов.<br>Открой <b>📱 Телефон → Мессенджер</b> и возьми заказ.</div>`;
  act.forEach(o => { h += orderCard(o); });
  if (S.money < 100 && !S.inv.length && !S.pending.length) h += `<div class="card">Ты на мели 😅 <button class="btn" data-act="loan">Занять $300 у родителей (репутация −3)</button></div>`;
  h += `<h2>Статистика</h2><div class="card">Выполнено заказов: <b>${S.stats.done}</b> · провалено: <b>${S.stats.failed}</b> · заработано: <b>${money(S.stats.earned)}</b></div>`;
  if (hist.length) {
    const lbl = { done: '✅ выполнен', failed: '❌ провален', declined: '— отказ', expired: '— ушёл', cancelled: '— отменён' };
    h += `<h2>История</h2>` + hist.map(o => `<div class="card" style="padding:9px 12px">${o.client.avatar} ${esc(o.title)} <small>· ${lbl[o.state] || o.state}</small></div>`).join('');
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
  if (!act.length) return `<div class="empty" style="margin-top:14px">Нет активных заказов. Возьми заказ в 📱 мессенджере.</div>`;
  if (!act.find(o => o.id === UI.selOrder)) UI.selOrder = act[0].id;
  const o = act.find(x => x.id === UI.selOrder);
  const b = buildInst(o.id), R = calcBuild(b, false);
  const sel = `<select id="ordsel" class="search" style="margin-top:10px">${act.map(x => `<option value="${x.id}" ${x.id === o.id ? 'selected' : ''}>${esc(x.title)} — ${esc(x.client.name)} (${x.left} дн.)</option>`).join('')}</select>`;
  const slots = SLOTS.map(sl => {
    const it = slotItem(o.id, sl.k), n = slotAvail(sl.cat, o.id, sl.k).length;
    if (it) {
      const p = P[it.partId];
      return `<div class="slot full"><div class="sl">${CATS[sl.cat].icon} ${sl.label}</div>${partInfo(p)}${condHtml(it)}
        <div class="row"><button class="btn sm" data-act="slot" data-slot="${sl.k}">Заменить</button><button class="btn sm" data-act="unslot" data-slot="${sl.k}">✖ Убрать</button></div></div>`;
    }
    const opt = sl.k === 'gpu' ? ' <small>(нужна, если у CPU нет встройки)</small>' : sl.k === 'st2' ? ' <small>(по желанию)</small>' : '';
    return `<div class="slot"><div class="sl">${CATS[sl.cat].icon} ${sl.label}${opt}</div><button class="btn pick ${n ? '' : 'dis'}" data-act="slot" data-slot="${sl.k}">${n ? `Выбрать со склада (${n})` : 'На складе пусто'}</button></div>`;
  }).join('');

  const need = {}; o.reqs.filter(r => r.known && r.k === 'fps').forEach(r => { need[r.game] = r.v; });
  const fps = Object.keys(GAMES).map(k => {
    const v = R.fps[k], n = need[k];
    return `<span>${GAMES[k].name}${n ? ` <small>(надо ${n})</small>` : ''}</span><span class="${n ? 'need' : ''}" style="${n ? (v >= n ? 'color:var(--ok)' : 'color:var(--bad)') : ''}">${v} FPS</span>`;
  }).join('');
  const pct = R.psuW ? Math.min(100, Math.round(R.load / R.psuW * 100)) : 0;
  const pcls = R.psuW && R.load > R.psuW ? 'e' : R.psuW && R.load * 1.2 > R.psuW ? 'w' : '';
  const ccls = R.coolW && R.coolW < R.cpuTdp ? 'e' : '';
  const cpct = R.coolW ? Math.min(100, Math.round(R.cpuTdp / R.coolW * 100)) : 0;
  let msgs = '';
  if (R.missing.length) msgs += `<div class="msgbox i">Не хватает: ${esc(R.missing.join(', '))}</div>`;
  R.errors.forEach(e => { msgs += `<div class="msgbox e">⛔ ${esc(e)}</div>`; });
  R.warns.forEach(w => { msgs += `<div class="msgbox w">⚠ ${esc(w)}</div>`; });
  if (R.unstable.length) msgs += `<div class="msgbox w">⚠ Нестабильные детали (клиент может вернуть ПК): ${esc(R.unstable.join(', '))}</div>`;
  const hasUnk = allInst(b).some(x => !x.known);
  if (hasUnk) msgs += `<div class="msgbox i">❓ В сборке есть непроверенные детали — запусти тест-стенд.</div>`;
  const reqs = `<ul class="reqs">${reqList(o, R)}</ul>`;
  return `${sel}
  <div class="card" style="margin-top:10px"><b>${esc(o.title)}</b> <small>· ${esc(o.client.name)} · бюджет ${money(o.budget)} · ⏳ ${o.left} дн.</small></div>
  <div class="build"><div><div class="slots">${slots}</div></div>
  <div class="card summary"><b>Сводка</b>
    <div class="line"><span>⚡ Нагрузка / БП</span><span>${R.load || 0} / ${R.psuW || 0} Вт</span></div><div class="meter"><i class="${pcls}" style="width:${pct}%"></i></div>
    <div class="line"><span>❄️ Тепло CPU / кулер</span><span>${R.cpuTdp || 0} / ${R.coolW || 0} Вт</span></div><div class="meter"><i class="${ccls}" style="width:${cpct}%"></i></div>
    <div class="line"><span>🧠 Работа (многопоточность)</span><span>${Math.round(R.mt)}</span></div>
    <div class="line"><span>🎮 Игровой балл CPU / GPU</span><span>${Math.round(R.cpuG)} / ${Math.round(R.gpuG)}</span></div>
    <div class="line"><span>🧩 Память · 💾 хранилище</span><span>${R.ramGb} ГБ · ${fmtGb(R.storGb)}</span></div>
    <div style="margin:10px 0 4px"><b>Требования клиента</b></div>${reqs}
    ${msgs}
    <div style="margin:10px 0 4px"><b>Оценка FPS</b></div><div class="fpsgrid">${fps}</div>
    <div class="row"><button class="btn" data-act="test">🧪 Тест-стенд</button><button class="btn pri" data-act="ship">📦 Отправить клиенту</button><button class="btn sm" data-act="clearbuild">🧹 Разобрать</button></div>
  </div></div>`;
}

/* ---------- вкладка «Склад» ---------- */
function viewInv() {
  const used = usedUids();
  const chips = `<div class="chips"><button class="chip ${UI.invCat === 'all' ? 'on' : ''}" data-act="invcat" data-cat="all">Все (${S.inv.length})</button>` +
    CAT_ORDER.map(c => `<button class="chip ${UI.invCat === c ? 'on' : ''}" data-act="invcat" data-cat="${c}">${CATS[c].icon} ${CATS[c].name} (${S.inv.filter(i => P[i.partId].cat === c).length})</button>`).join('') + '</div>';
  const list = S.inv.filter(i => UI.invCat === 'all' || P[i.partId].cat === UI.invCat);
  let h = chips;
  if (S.pending.length) h += `<div class="banner" data-act="phone" data-app="parcels">📦 В пути посылок: <b>${S.pending.length}</b> — смотри в телефоне</div>`;
  if (!list.length) return h + `<div class="empty" style="margin-top:12px">Здесь пусто. Закупись деталями через 📱 телефон: магазины или Пиндудо.</div>`;
  h += `<div class="grid" style="margin-top:12px">` + list.map(it => {
    const p = P[it.partId];
    return `<div class="pcard">${partInfo(p)}${condHtml(it)}
      <div class="pmeta">📍 ${esc(it.src)} · куплено за ${money(it.cost || 0)}${used.has(it.uid) ? ' <span class="tagbadge">🔧 в сборке</span>' : ''}</div>
      <div class="row">${!it.known ? `<button class="btn sm" data-act="itest" data-uid="${it.uid}">🔬 Проверить</button>` : ''}<button class="btn sm" data-act="sell" data-uid="${it.uid}">💸 Продать ${money(itemValue(it))}</button></div></div>`;
  }).join('') + '</div>';
  return h;
}

function renderView() {
  const v = $('#view');
  v.innerHTML = UI.tab === 'orders' ? viewOrders() : UI.tab === 'build' ? viewBuild() : viewInv();
}

/* ---------- телефон ---------- */
const APP_TITLES = { home: 'Домашний экран', chats: 'Мессенджер', chat: 'Чат', pdd: 'Пиндудо', shop: '', parcels: 'Посылки', news: 'Новости рынка' };
function homeApp() {
  const un = totalUnread(), pend = S.pending.length;
  const app = (id, ic, nm, badge, cls) => `<button class="app ${cls}" data-act="app" data-app="${id}"><span class="ic">${ic}</span><span class="nm">${nm}</span>${badge ? `<i class="badge hot">${badge}</i>` : ''}</button>`;
  return `<div class="home"><div class="wall">День ${S.day} · ${money(S.money)}</div><div class="apps">` +
    app('chats', '💬', 'Мессенджер', un, 'a-msg') + app('pdd', '🛒', 'Пиндудо', '', 'a-pdd') +
    SHOPS.map(s => `<button class="app a-shop" data-act="app" data-app="shop" data-shop="${s.id}"><span class="ic">${s.emoji}</span><span class="nm">${s.name}</span></button>`).join('') +
    app('parcels', '📦', 'Посылки', pend, 'a-par') + app('news', '📰', 'Новости рынка', S.market.length || '', 'a-news') + '</div></div>';
}
function chatsApp() {
  const ord = { offer: 0, active: 1 };
  const list = S.orders.slice().sort((a, b) => ((ord[a.state] ?? 2) - (ord[b.state] ?? 2)) || b.id - a.id);
  if (!list.length) return '<div class="empty">Пока никто не писал. Нажми «Следующий день».</div>';
  const lbl = { offer: '📩 новое предложение', active: '🔧 в работе', done: '✅ готово', failed: '❌ провал', declined: 'отказ', expired: 'ушёл', cancelled: 'отменён' };
  return list.map(o => {
    const last = o.chat[o.chat.length - 1];
    return `<button class="chatitem" data-act="openchat" data-id="${o.id}"><div class="av">${o.client.avatar}</div><div class="meta"><b>${esc(o.client.name)}</b> <small>${lbl[o.state] || ''}</small><div class="last">${last ? esc(last.t.split('\n')[0]) : ''}</div></div>${o.unread ? `<i class="badge hot">${o.unread}</i>` : ''}</button>`;
  }).join('');
}
function chatApp() {
  const o = orderById(UI.chat);
  if (!o) return '<div class="empty">Чат не найден.</div>';
  o.unread = 0;
  const live = ['offer', 'active'].includes(o.state);
  const msgs = o.chat.map((m, i) => {
    const acts = m.actions && !m.done ? `<div class="acts">${m.actions.map(a => `<button class="btn sm" data-act="chataction" data-id="${o.id}" data-idx="${i}" data-a="${a.id}">${esc(a.label)}</button>`).join('')}</div>` : '';
    return `<div class="msg ${m.from}"><div class="bub">${esc(m.t)}</div>${acts}</div>`;
  }).join('');
  const offerBtns = o.state === 'offer' ? `<div class="row" style="margin:6px 0"><button class="btn ok" data-act="accept" data-id="${o.id}">✅ Взять заказ</button><button class="btn bad" data-act="decline" data-id="${o.id}">❌ Отказаться</button></div>` : '';
  const qs = live ? `<div class="qs">${QUESTIONS.map(q => `<button class="btn ${o.asked[q.k] && q.k !== 'raise' ? 'dis' : ''}" data-act="ask" data-id="${o.id}" data-q="${q.k}">${q.label}</button>`).join('')}</div>` : '';
  const inp = live ? `<div class="chatin"><input id="chatin" placeholder="Написать клиенту…" autocomplete="off"><button class="btn pri" data-act="send">➤</button></div>` : '<div class="sub" style="text-align:center;padding:6px">Диалог закрыт</div>';
  return `<div class="chatwrap"><div class="ochead"><b>${esc(o.title)}</b><div class="sub">Бюджет ${money(o.budget)} · ${o.state === 'offer' ? `срок ${o.deadline} дн.` : o.state === 'active' ? `осталось ${o.left} дн.` : 'завершён'}</div>
  ${o.reqs.some(r => r.known) ? `<div class="sub">Известно: ${o.reqs.filter(r => r.known).map(r => esc(reqLabel(r))).join('; ')}</div>` : ''}</div>
  <div class="msgs" id="msgs">${msgs}</div>${offerBtns}${qs}${inp}</div>`;
}
function shopCard(p, price, opts) {
  return `<div class="pcard ${opts.pdd ? 'pdd' : ''}">${opts.hot ? '<div class="ribbon">🔥 ХИТ −65%</div>' : ''}${partInfo(p)}
    ${opts.meta ? `<div class="pmeta">${opts.meta}</div>` : ''}${opts.warn ? `<div class="pwarn">${opts.warn}</div>` : ''}
    <div class="prow"><div class="price">${money(price)}${opts.old ? `<s>${money(opts.old)}</s>` : ''}</div>${opts.btn}</div></div>`;
}
function shopListHtml() {
  const shop = SHOPS.find(s => s.id === UI.shop);
  let list = PARTS.filter(p => (UI.cat === 'all' || p.cat === UI.cat) && (!UI.q || (p.name + ' ' + p.tag).toLowerCase().includes(UI.q.toLowerCase())));
  const priced = list.map(p => ({ p, price: shopPrice(shop, p), stock: shopStock(shop, p) }));
  priced.sort((a, b) => UI.sort === 'pa' ? a.price - b.price : UI.sort === 'pd' ? b.price - a.price : a.p.name.localeCompare(b.p.name));
  if (!priced.length) return '<div class="empty">Ничего не найдено</div>';
  return '<div class="plist">' + priced.map(x => shopCard(x.p, x.price, {
    meta: `🚚 ${shop.days === 0 ? 'сегодня' : shop.days + ' дн.'}`,
    btn: x.stock ? `<button class="btn pri sm" data-act="buy" data-shop="${shop.id}" data-part="${x.p.id}">Купить</button>` : '<span class="pill">нет в наличии</span>'
  })).join('') + '</div>';
}
function catChips() {
  return `<div class="chips"><button class="chip ${UI.cat === 'all' ? 'on' : ''}" data-act="cat" data-cat="all">Все</button>` +
    CAT_ORDER.map(c => `<button class="chip ${UI.cat === c ? 'on' : ''}" data-act="cat" data-cat="${c}">${CATS[c].icon} ${CATS[c].name}</button>`).join('') + '</div>';
}
function shopApp() {
  const shop = SHOPS.find(s => s.id === UI.shop);
  return `<div class="shop-head"><b>${shop.emoji} ${shop.name}</b><div class="sub">${shop.desc} Новые цены каждые 3 дня.</div></div>
  <input id="shopq" class="search" placeholder="Поиск детали…" value="${esc(UI.q)}">
  ${catChips()}<div class="chips"><button class="chip ${UI.sort === 'pa' ? 'on' : ''}" data-act="sort" data-s="pa">Цена ↑</button><button class="chip ${UI.sort === 'pd' ? 'on' : ''}" data-act="sort" data-s="pd">Цена ↓</button><button class="chip ${UI.sort === 'n' ? 'on' : ''}" data-act="sort" data-s="n">А–Я</button></div>
  <div id="shoplist">${shopListHtml()}</div>`;
}
function pddApp() {
  let lots = pddLots().filter(l => UI.cat === 'all' || P[l.partId].cat === UI.cat);
  lots.sort((a, b) => a.price - b.price);
  return `<div class="pdd-head">🛒 Пиндудо — горячие лоты дня<br><small style="color:#3b1d00">Цены в 2 раза ниже, но лотов мало, едет 3–7 дней, а деталь может оказаться битой.</small></div>${catChips()}` +
    (lots.length ? '<div class="plist">' + lots.map(l => {
      const p = P[l.partId];
      return shopCard(p, l.price, {
        pdd: true, hot: l.hot, old: p.price,
        meta: `🏪 ${esc(l.seller)} ★${l.rating} · 🚚 ${l.days} дн. · осталось ${l.qty} шт.`,
        warn: '⚠ Состояние неизвестно: может приехать битой',
        btn: `<button class="btn pdd sm" data-act="buypdd" data-key="${l.key}">Купить</button>`
      });
    }).join('') + '</div>' : '<div class="empty">В этой категории сегодня ничего не выловилось. Загляни завтра!</div>');
}
function parcelsApp() {
  if (!S.pending.length) return '<div class="empty">Посылок в пути нет.</div>';
  return '<div class="plist">' + S.pending.map(d => `<div class="pcard"><div class="pname">${esc(P[d.item.partId].name)}</div><div class="pmeta">${d.from === 'Пиндудо' ? '🛒' : '🚚'} ${esc(d.from)} · приедет через <b>${d.left}</b> дн.</div></div>`).join('') + '</div>';
}
function newsApp() {
  const ev = S.market.filter(e => S.day <= e.until);
  return (ev.length ? ev.map(e => `<div class="card">${esc(e.text)}<div class="sub">до дня ${e.until}</div></div>`).join('') : '<div class="empty">Рынок спокойный. Новостей нет.</div>') +
    `<div class="card"><b>Подсказка</b><div class="sub">«Игровой балл» влияет на FPS, «работа» — на монтаж, серверы и стримы. Кулер должен отводить не меньше тепла, чем даёт процессор, а БП — иметь запас 20%.</div></div>`;
}
function renderPhone() {
  const root = $('#phone-root');
  if (!UI.phone) { root.innerHTML = ''; return; }
  const prev = root.querySelector('.pbody');
  const key = UI.app + UI.shop + UI.chat;
  const st = prev && UI.lastKey === key ? prev.scrollTop : 0;
  let body = '', title = APP_TITLES[UI.app] || '';
  if (UI.app === 'home') body = homeApp();
  else if (UI.app === 'chats') body = chatsApp();
  else if (UI.app === 'chat') { body = chatApp(); const o = orderById(UI.chat); title = o ? o.client.name : 'Чат'; }
  else if (UI.app === 'pdd') body = pddApp();
  else if (UI.app === 'shop') { body = shopApp(); const s = SHOPS.find(x => x.id === UI.shop); title = s.emoji + ' ' + s.name; }
  else if (UI.app === 'parcels') body = parcelsApp();
  else if (UI.app === 'news') body = newsApp();
  const back = UI.app === 'chat' ? 'chats' : 'home';
  root.innerHTML = `<div class="phone-ov overlay-bg" id="phone-ov"><div class="phone">
    <div class="pstatus"><span>День ${S.day}</span><span>💰 ${money(S.money)}</span></div>
    <div class="phead">${UI.app !== 'home' ? `<button data-act="app" data-app="${back}">⬅</button>` : ''}<b>${esc(title)}</b>${UI.app !== 'home' ? '<button data-act="app" data-app="home">🏠</button>' : ''}<button data-act="closephone">✕</button></div>
    <div class="pbody">${body}</div></div></div>`;
  const pb = root.querySelector('.pbody');
  if (UI.app === 'chat') {
    pb.style.display = 'flex'; pb.style.flexDirection = 'column';
    const w = pb.querySelector('.chatwrap'); if (w) w.style.flex = '1';
    const m = $('#msgs'); if (m) m.scrollTop = m.scrollHeight;
    if (UI.focusChat) { const i = $('#chatin'); if (i) i.focus(); UI.focusChat = false; }
  } else pb.scrollTop = st;
  UI.lastKey = key;
}

/* ---------- модалки ---------- */
function renderModal() {
  const root = $('#modal-root');
  root.innerHTML = UI.modal ? `<div class="overlay-bg" id="modal-bg"><div class="modal">${UI.modal}</div></div>` : '';
}
function openModal(html) { UI.modal = html; renderModal(); }
function closeModal() { UI.modal = null; renderModal(); }
function helpHtml() {
  return `<h3>🖥️ Как играть</h3><ol>
  <li>Открой <b>📱 Телефон → Мессенджер</b>: клиенты пишут тебе. Задавай вопросы — у клиента могут быть <b>скрытые требования</b>.</li>
  <li>Бери заказ и закупай детали в магазинах (<b>ТехноМир, Мегабайт, ЭлектроСити</b>) или на <b>Пиндудо</b>: там −50%, но лотов мало, едет долго и деталь может быть битой.</li>
  <li>На <b>🎒 Складе</b> проверяй детали 🔬: у каждой есть прочность/работоспособность.</li>
  <li>Во вкладке <b>🔧 Сборка</b> ставь детали в слоты, смотри FPS и совместимость, жми <b>Тест-стенд</b>, потом <b>Отправить</b>.</li>
  <li><b>Следующий день ▶</b>: приезжают посылки, пишут новые клиенты, меняются цены. Не просрочь дедлайн!</li></ol>
  <div class="row"><button class="btn pri" data-act="closemodal">Поехали!</button></div>`;
}
function menuHtml() {
  return `<h3>⚙️ Меню</h3><div class="sub">Игра сохраняется автоматически в браузере.</div>
  <div class="row"><button class="btn" data-act="help">📖 Как играть</button><button class="btn bad" data-act="reset">🗑 Начать заново</button><button class="btn" data-act="closemodal">Закрыть</button></div>`;
}

/* ---------- общий рендер ---------- */
function renderAll() {
  renderTop(); renderTabs(); renderView(); renderPhone(); renderModal();
  saveGame();
}

/* ---------- действия ---------- */
const ACT = {
  tab: d => { UI.tab = d.tab; },
  nextday: () => { nextDay().forEach(toast); },
  menu: () => openModal(menuHtml()),
  help: () => openModal(helpHtml()),
  reset: () => { if (confirm('Точно стереть весь прогресс?')) { resetGame(); UI.selOrder = null; UI.chat = null; closeModal(); toast('Новая игра!'); } },
  closemodal: () => { UI.modal = null; },
  phone: d => { UI.phone = true; UI.app = d.app || 'home'; },
  closephone: () => { UI.phone = false; },
  app: d => { UI.app = d.app; if (d.shop) { UI.shop = d.shop; UI.q = ''; UI.cat = 'all'; } if (d.app === 'shop' && !d.shop) { /* back-nav */ } },
  cat: d => { UI.cat = d.cat; },
  sort: d => { UI.sort = d.s; },
  buy: d => { const r = buyFromShop(d.shop, d.part); toast(r.msg); },
  buypdd: d => { const r = buyPdd(d.key); toast(r.msg); },
  openchat: d => { UI.chat = Number(d.id); UI.app = 'chat'; },
  chat: d => { UI.phone = true; UI.chat = Number(d.id); UI.app = 'chat'; },
  accept: d => { acceptOrder(Number(d.id)); const o = orderById(d.id); if (o && !UI.selOrder) UI.selOrder = o.id; toast('Заказ взят! Закупай детали 🛒'); },
  decline: d => { declineOrder(Number(d.id)); },
  ask: d => { askQuestion(Number(d.id), d.q); },
  send: () => { const i = $('#chatin'); const t = i && i.value.trim(); if (t) sendText(UI.chat, t); UI.focusChat = true; },
  chataction: d => { const m = chatAction(Number(d.id), Number(d.idx), d.a); if (m) toast(m); },
  build: d => { UI.selOrder = Number(d.id); UI.tab = 'build'; },
  cancelorder: d => { if (confirm('Отказаться от заказа? Репутация −3.')) cancelOrder(Number(d.id)); },
  loan: () => { takeLoan(); toast('Родители дали $300. Стыдно, но ладно.'); },
  invcat: d => { UI.invCat = d.cat; },
  itest: d => { const it = testItem(Number(d.uid)); if (it) toast(it.cond < 20 ? `💀 ${P[it.partId].name} — не работает!` : `Проверено: ${it.cond}%`); },
  sell: d => { const v = sellItem(Number(d.uid)); if (v != null) toast(`Продано за ${money(v)}`); },
  slot: d => {
    const o = orderById(UI.selOrder), sl = SLOTS.find(s => s.k === d.slot);
    const items = slotAvail(sl.cat, o.id, sl.k);
    const rows = items.map(it => {
      const p = P[it.partId], why = slotCompat(o.id, sl.k, p);
      return `<div class="pickrow ${why ? 'dis' : ''}"><div style="flex:1">${partInfo(p)}${condHtml(it)}${why ? `<div class="rsn">⛔ ${esc(why)}</div>` : ''}</div>${why ? '' : `<button class="btn pri sm" data-act="pick" data-slot="${sl.k}" data-uid="${it.uid}">Поставить</button>`}</div>`;
    }).join('');
    openModal(`<h3>${CATS[sl.cat].icon} ${sl.label}</h3><div class="list">${rows || '<div class="empty">На складе нет подходящих деталей</div>'}</div><div class="row"><button class="btn" data-act="closemodal">Закрыть</button></div>`);
    return false;
  },
  pick: d => { setSlot(UI.selOrder, d.slot, Number(d.uid)); UI.modal = null; },
  unslot: d => { setSlot(UI.selOrder, d.slot, null); },
  clearbuild: () => { clearBuild(UI.selOrder); },
  test: () => {
    const R = testStand(UI.selOrder);
    const ls = [];
    if (R.missing.length) ls.push(`<div class="msgbox i">Не хватает: ${esc(R.missing.join(', '))}</div>`);
    R.errors.forEach(e => ls.push(`<div class="msgbox e">⛔ ${esc(e)}</div>`));
    R.warns.forEach(w => ls.push(`<div class="msgbox w">⚠ ${esc(w)}</div>`));
    if (R.unstable.length) ls.push(`<div class="msgbox w">⚠ Нестабильные детали: ${esc(R.unstable.join(', '))}</div>`);
    if (!ls.length) ls.push('<div class="msgbox i">✅ Всё запускается и работает стабильно.</div>');
    openModal(`<h3>🧪 Тест-стенд</h3>${ls.join('')}<div class="sub">Состояние всех установленных деталей теперь известно.</div><div class="row"><button class="btn pri" data-act="closemodal">Ок</button></div>`);
  },
  ship: () => {
    const o = orderById(UI.selOrder), r = shipOrder(o.id);
    let h;
    if (r.ok) {
      h = `<h3>✅ Клиент доволен!</h3><div class="card">Оплата: <b>${money(r.pay)}</b><br><small>Детали стоили ${money(r.cost)} → прибыль <b style="color:${r.profit >= 0 ? 'var(--ok)' : 'var(--bad)'}">${money(r.profit)}</b> · репутация +${r.rep}</small></div>${r.br.map(x => `<div class="msgbox i">${esc(x)}</div>`).join('')}${r.unstable.length ? '<div class="msgbox w">Часть деталей нестабильна — клиент может вернуться с жалобой.</div>' : ''}`;
    } else {
      h = `<h3>${r.stage === 'missing' ? '🧩 Сборка неполная' : '😠 Клиент недоволен'}</h3>${r.lines.map(x => `<div class="msgbox e">${esc(x)}</div>`).join('')}${r.note ? `<div class="msgbox w">${esc(r.note)}</div>` : ''}`;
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
  const r = fn(el.dataset, el);
  if (r !== false) renderAll(); else { renderTop(); renderTabs(); saveGame(); }
});
document.addEventListener('input', e => {
  if (e.target.id === 'shopq') { UI.q = e.target.value; const l = $('#shoplist'); if (l) l.innerHTML = shopListHtml(); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'chatin') { e.preventDefault(); ACT.send(); renderAll(); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'ordsel') { UI.selOrder = Number(e.target.value); renderAll(); }
});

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
