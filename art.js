/* ===== РИСУНКИ ДЕТАЛЕЙ: линейная векторная графика, цвета берутся из CSS (.art, .a) ===== */
const ART = (() => {
  const W = (b) => `<svg class="art" viewBox="0 0 64 48" width="64" height="48" aria-hidden="true" focusable="false">${b}</svg>`;
  const fan = (cx, cy, r, n) => {
    let s = `<circle cx="${cx}" cy="${cy}" r="${r}"/><circle cx="${cx}" cy="${cy}" r="${(r * .22).toFixed(1)}" class="f"/>`;
    for (let i = 0; i < (n || 5); i++) {
      const a = i * 2 * Math.PI / (n || 5), x1 = cx + Math.cos(a) * r * .25, y1 = cy + Math.sin(a) * r * .25;
      const x2 = cx + Math.cos(a + .9) * r * .85, y2 = cy + Math.sin(a + .9) * r * .85;
      s += `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)}Q${(cx + Math.cos(a + .2) * r * .8).toFixed(1)} ${(cy + Math.sin(a + .2) * r * .8).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}"/>`;
    }
    return s;
  };
  const rep = (n, f) => { let s = ''; for (let i = 0; i < n; i++) s += f(i); return s; };
  const draw = {
    cpu(p) {
      const pins = rep(7, i => `<path d="M${16 + i * 5.5} 4v3M${16 + i * 5.5} 41v3M10 ${10 + i * 4.5}h-3M54 ${10 + i * 4.5}h3"/>`);
      const big = p.cores >= 12;
      return W(`<rect x="12" y="8" width="40" height="32" rx="3"/>${pins}<rect x="17" y="13" width="30" height="22" rx="2"/>${big ? '<path d="M17 24h30M32 13v22"/>' : '<path d="M24 20h16v8H24z"/>'}<path class="a" d="M12 8l6 0-6 6z"/>`);
    },
    gpu(p) {
      const n = p.watts < 75 ? 1 : p.watts < 200 ? 2 : 3, long = n === 1 ? 40 : n === 2 ? 50 : 58;
      const x0 = 4, x1 = x0 + long, r = n === 3 ? 7 : 9;
      let fans = '';
      for (let i = 0; i < n; i++) fans += fan(x0 + 6 + r + i * (2 * r + 2), 22, r, 5);
      return W(`<rect x="${x0}" y="9" width="${long}" height="26" rx="3"/>${fans}<path d="M${x0 + 4} 35v5h${Math.min(long - 8, 24)}v-5"/><path d="M${x0} 12h-3v22h3"/><path class="a" d="M${x1 - 14} 9v-3h12v3"/>`);
    },
    mobo(p) {
      const slots = p.ram && /DDR5|DDR4|DDR3/.test(String(p.ram)) ? 4 : 2;
      return W(`<rect x="8" y="3" width="48" height="42" rx="2"/><rect x="14" y="9" width="14" height="14" rx="1.5"/><circle cx="21" cy="16" r="3.2" class="a"/>${rep(slots, i => `<path d="M${36 + i * 4.5} 6v18"/>`)}${rep(Math.min(p.vrm || 1, 3), i => `<rect x="12" y="${26 + i * 5}" width="10" height="3.5" rx="1"/>`)}<path d="M26 33h26M26 38h26"/>`);
    },
    ram(p) {
      const n = p.kit === 2 ? 2 : 1;
      return W(rep(n, i => {
        const y = n === 2 ? 8 + i * 17 : 17;
        return `<rect x="5" y="${y}" width="54" height="13" rx="1.5"/>${rep(4, j => `<rect x="${10 + j * 9}" y="${y + 3}" width="6" height="6" rx="1"/>`)}<path d="M5 ${y + 13}v2M59 ${y + 13}v2" /><path class="a" d="M${46} ${y + 13}v2.5M${48} ${y + 13}v2.5M${50} ${y + 13}v2.5M${52} ${y + 13}v2.5"/>`;
      }));
    },
    storage(p) {
      const t = String(p.type || '');
      if (/HDD/i.test(t)) return W(`<rect x="10" y="4" width="44" height="40" rx="3"/><circle cx="29" cy="24" r="14"/><circle cx="29" cy="24" r="4" class="f"/><path class="a" d="M50 10l-14 12"/><path d="M14 40h8"/>`);
      if (/NVMe|M\.?2/i.test(t)) return W(`<rect x="4" y="16" width="56" height="16" rx="2"/><rect x="14" y="19" width="14" height="10" rx="1"/><rect x="32" y="19" width="10" height="10" rx="1"/><path d="M4 20v8" /><path class="a" d="M56 18v12"/><circle cx="8" cy="24" r="1.6"/>`);
      return W(`<rect x="8" y="5" width="48" height="38" rx="4"/><rect x="14" y="11" width="36" height="18" rx="2"/><path d="M18 17h14M18 22h8"/><path class="a" d="M16 36h10M30 36h4M38 36h4"/>`);
    },
    psu(p) {
      return W(`<rect x="6" y="6" width="52" height="36" rx="3"/>${fan(26, 24, 12, 7)}<path d="M44 14h8M44 20h8M44 26h8"/><path class="a" d="M58 30h4v8h-4"/>`);
    },
    case(p) {
      const light = p.color === 'white', n = Math.max(1, Math.min(3, p.airflow || 1));
      return W(`<rect x="16" y="3" width="32" height="42" rx="3" class="${light ? 'lt' : ''}"/><path d="M16 9h32"/>${rep(n, i => fan(32, 18 + i * 9.5 - (n === 1 ? 4 : 0), 4, 5)).replace(/class="f"/g, 'class="f"')}<path d="M24 41h16"/>${p.rgb ? '<path class="a" d="M20 6v36M44 6v36" />' : ''}${p.silent ? '<path d="M19 12h4M19 14h4" />' : ''}`);
    },
    cooler(p) {
      if (p.watts <= 95) return W(`<rect x="12" y="4" width="40" height="40" rx="4"/>${fan(32, 24, 14, 7)}<circle cx="16" cy="8" r="1.2"/><circle cx="48" cy="8" r="1.2"/><circle cx="16" cy="40" r="1.2"/><circle cx="48" cy="40" r="1.2"/>`);
      const dual = p.watts >= 200;
      const fins = (x, w) => `<rect x="${x}" y="6" width="${w}" height="30" rx="2"/>${rep(Math.floor(w / 3), i => `<path d="M${x + 2.5 + i * 3} 8v26"/>`)}`;
      return W(`${dual ? fins(6, 20) + fins(38, 20) : fins(10, 30)}${dual ? '<rect x="26" y="10" width="12" height="22" rx="2" class="a"/>' : fan(50, 21, 10, 5)}<path d="M6 40h52"/><path d="M12 40v4M52 40v4"/>`);
    }
  };
  return p => (draw[p.cat] || (() => ''))(p);
})();
function partArt(p) { try { return ART(p); } catch (e) { return ''; } }
