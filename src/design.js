/* 장면 → 설계도. 1280×720 위에 놓을 네모·원·글자·그림 목록을 돌려준다.
   화면과 PPT가 같은 설계도를 쓰므로 모양이 같다. */
const Design = (() => {
  const DICT = {/*DICT*/}, ICON = {/*ICON*/};
  const SAFE = new Set(['빵', '밥', '돈', '책', '꽃', '집', '술', '옷', '약', '산']);     // 다른 낱말 끝에 붙어도 뜻이 같은 한 글자
  const bareOf = w => (typeof Engine !== 'undefined' ? Engine : require('./engine.js')).bare(w.replace(/[?!.,]/g, ''));
  function iconFor(text, first) {
    const ws = text.split(' ').map(bareOf); if (first >= 0) ws.unshift(ws[first]);
    for (const w of ws) if (DICT[w]) return DICT[w];
    for (const w of ws) for (let n = w.length - 1; n >= 2; n--) if (DICT[w.slice(-n)]) return DICT[w.slice(-n)];   // "단골손님" → 손님
    for (const w of ws) if (w.length > 1 && w !== '고집' && w !== '수집' && w !== '모집' && w !== '계산' && w !== '예산' && w !== '생산' && w !== '재산' && w !== '부산' && w !== '기술' && w !== '예술' && w !== '정책' && w !== '산책' && w !== '예약' && w !== '계약' && SAFE.has(w.slice(-1))) return DICT[w.slice(-1)];
    return '';
  }

  // ── 글자 크기와 줄: 낱말이 잘리지 않는 가장 큰 크기를 찾는다
  const em = t => [...t].reduce((n, c) => n + (/[가-힣一-龥]/.test(c) ? .95 : c === ' ' ? .3 : /[0-9A-Z%]/.test(c) ? .64 : /[.,:;'!|]/.test(c) ? .3 : .56), 0);
  function wrap(ws, room) {
    const fill = max => { const out = [[]]; let w = 0; ws.forEach((x, i) => { const k = em(x); if (w && w + .3 + k > max) { out.push([]); w = 0; } w += (w ? .3 : 0) + k; out[out.length - 1].push(i); }); return out; };
    const n = fill(room).length, wide = Math.max(...ws.map(em)); let max = room; while (max - .25 >= wide && fill(max - .25).length === n) max -= .25;
    return fill(max);
  }
  function fit(text, w, h, max, min = 20, lh = 1.12) {
    const ws = text.split(' ').filter(Boolean), wide = Math.max(...ws.map(em), .5);
    const best = []; for (let s = Math.min(max, w / wide); s > min; s -= 2) { const n = wrap(ws, w / s).length; if (n * s * lh <= h) best[n] ??= s; }
    const top = Math.max(min, ...best.filter(Boolean)); let s = best.find(x => x >= top * .74) || Math.min(min, w / wide);   // 조금 작아져도 줄 수가 적은 쪽을 고른다
    return { size: Math.floor(s), ws, lines: wrap(ws, w / s) };
  }
  // 글 상자. hot: 색을 줄 낱말 번호, k: 다음 장면에서 이어질 이름표
  function T(text, x, y, w, h, o = {}) {
    const f = fit(text, w, h, o.max || 40, o.min || 16, o.lh || 1.12), seen = {};
    return { t: 'text', x, y, w, h, size: f.size, lh: o.lh || 1.12, font: o.font || 'sans', bold: o.bold !== false, align: o.align || 'left', va: o.va || 'top', k: o.k, n: o.n, u: o.u,
      lines: f.lines.map(l => l.map(i => { const s = f.ws[i]; seen[s] = (seen[s] || 0) + 1; const hot = i === o.hot; return { s, c: hot && o.hotColor ? o.hotColor : o.c, hi: hot ? o.hi : undefined, k: o.words ? `w${s}${seen[s]}` : undefined }; })) };
  }
  const R = (x, y, w, h, c, k) => ({ t: 'rect', x, y, w, h, c, k }), O = (x, y, w, h, c, k, line) => ({ t: 'oval', x, y, w, h, c, k, line });
  const I = (name, x, y, s, c) => ({ t: 'icon', name, x, y, s, c, k: 'ic' + name });
  const val = (b, u) => (typeof Engine !== 'undefined' ? Engine : require('./engine.js')).fmt(b.value, u);
  const numLab = s => [s.title, s.bars[0].label].filter(Boolean).join(', ');
  const pct = s => s.unit === '%' && s.bars[0].value <= 100;
  const icOf = s => (s.kind === 'hero' ? iconFor(s.text, s.key) : iconFor([s.title, s.bars?.[0].label, s.line].filter(Boolean).join(' '), -1));
  const N = (s, x, y, w, h, o) => T(val(s.bars[0], s.unit).replace(/ /g, '\u00a0'), x, y, w, h, { ...o, k: 'v' + s.bars[0].label, n: s.bars[0].value, u: s.unit, lh: 1 });
  const bars = (s, x, y, w, h, o) => ({ t: 'bars', x, y, w, h, bars: s.bars.map(b => ({ ...b, text: val(b, s.unit) })), unit: s.unit, name: s.title, ...o });

  const THEMES = {
    // 1. 포스터: 단색 면과 아주 큰 글자
    poster: { name: '포스터', font: 'sans',
      hero(s, i, A) {
        const bg = s.ask ? '#FFE53B' : '#1B36F5', fg = s.ask ? '#0B0E1F' : '#FFFFFF', hot = s.ask ? '#1B36F5' : '#FFE53B', ic = icOf(s), w = ic ? 690 : 1100;
        if (ic) A.push(I(ic, 800, 150, 420, hot));
        if (s.kicker) A.push(T(s.kicker, 90, 84, w, 90, { max: 34, c: fg, bold: false, k: 'kick', lh: 1.35 }));
        A.push(T(s.text, 90, s.kicker ? 180 : 80, w, s.kicker ? 470 : 560, { max: ic ? 170 : 210, c: fg, hot: s.key, hotColor: hot, words: true, va: 'middle' }));
        return bg;
      },
      number(s, i, A) {
        const ic = icOf(s); if (ic) A.push(I(ic, 890, 84, 300, '#8E9BFF'));
        const lab = numLab(s); if (lab) A.push(T(lab, 90, 100, 760, 70, { max: 52, c: '#FFFFFF', k: 't' }));
        A.push(N(s, 90, 180, ic ? 780 : 1100, 290, { max: 280, c: '#FFE53B', va: 'middle' }));
        if (pct(s)) A.push(R(90, 490, 1100, 30, '#3A3E55'), R(90, 490, 11 * s.bars[0].value, 30, '#FFE53B', 'track'));
        A.push(T(s.line, 90, 550, 1100, 100, { max: 36, c: '#FFFFFF', bold: false, k: 'ln', lh: 1.35 })); return '#0B0E1F';
      },
      chart(s, i, A) {
        if (s.title) A.push(T(s.title, 90, 60, 800, 74, { max: 56, c: '#FFFFFF', k: 't' }));
        if (s.badge) A.push(T(s.badge, 890, 52, 300, 100, { max: 88, c: '#FFE53B', align: 'right', k: 'badge' }));
        A.push(bars(s, 90, s.title || s.badge ? 160 : 90, 1100, s.title || s.badge ? 500 : 570, { c: ['#8E9BFF'], top: '#FFE53B', text: '#FFFFFF', topText: '#FFE53B', base: '#FFFFFF', gap: 40 })); return '#0B0E1F';
      },
      list(s, i, A) {
        A.push(T(s.title || '하나씩', 90, 70, 1100, 80, { max: 58, c: '#0B0E1F', k: 't' }), R(90, 164, 1100, 5, '#0B0E1F'));
        const rh = Math.min(160, 480 / s.n);
        s.items.forEach((x, j) => {
          const y = 169 + rh * j; A.push(T(String(j + 1), 90, y, 100, rh, { max: rh * .62, c: x.text ? '#1B36F5' : '#D3D5DE', va: 'middle', k: 'o' + j }));
          item(A, x, j, 210, y, 980, rh, { max: Math.min(58, rh * .46), c: '#0B0E1F', sub: '#3B4059' }); A.push(R(90, y + rh - 1, 1100, 2, '#C4C7D2'));
        }); return '#FFFFFF';
      } },

    // 2. 신문: 명조 큰 제목, 검정 줄, 세로 단
    paper: { name: '신문', font: 'serif',
      rules(A, c = '#111111') { A.push(R(70, 52, 1140, 8, c, 'r1'), R(70, 66, 1140, 2, c, 'r2')); },
      hero(s, i, A) {
        const bg = s.ask ? '#D0021B' : '#FFFFFF', fg = s.ask ? '#FFFFFF' : '#111111', ic = icOf(s), left = i % 2; this.rules(A, fg);
        const x = ic && left ? 500 : 70, w = ic ? 710 : 1140;
        if (ic) A.push(I(ic, left ? 90 : 850, 190, 340, fg), R(left ? 464 : 815, 100, 2, 560, fg, 'col'));
        if (s.kicker) A.push(T(s.kicker, x, 104, w, 90, { max: 32, c: fg, font: 'serif', bold: false, k: 'kick', lh: 1.4 }));
        A.push(T(s.text, x, s.kicker ? 200 : 100, w, s.kicker ? 460 : 560, { max: 158, c: fg, font: 'serif', hot: s.key, hotColor: s.ask ? '#FFFFFF' : '#D0021B', words: true, va: s.kicker ? 'top' : 'middle', lh: 1.2 }));
        return bg;
      },
      number(s, i, A) {
        this.rules(A); const ic = icOf(s), lab = numLab(s); if (ic) A.push(I(ic, 910, 130, 280, '#111111'));
        if (lab) A.push(T(lab, 70, 104, 800, 70, { max: 48, c: '#111111', font: 'serif', k: 't' }));
        A.push(N(s, 70, 180, ic ? 800 : 1140, 300, { max: 290, c: '#D0021B', font: 'serif', va: 'middle' }), R(70, 520, 1140, 2, '#111111', 'r3'));
        if (pct(s)) A.push(R(70, 512, 11.4 * s.bars[0].value, 18, '#D0021B', 'track'));
        A.push(T(s.line, 70, 550, 1140, 110, { max: 38, c: '#111111', font: 'serif', bold: false, k: 'ln', lh: 1.4 })); return '#FFFFFF';
      },
      chart(s, i, A) {
        this.rules(A); if (s.title) A.push(T(s.title, 70, 92, 820, 90, { max: 64, c: '#111111', font: 'serif', k: 't' }));
        if (s.badge) A.push(T(s.badge, 890, 88, 320, 100, { max: 88, c: '#D0021B', font: 'serif', align: 'right', k: 'badge' }));
        A.push(bars(s, 70, s.title || s.badge ? 200 : 110, 1140, s.title || s.badge ? 470 : 560, { c: ['#111111'], top: '#D0021B', text: '#111111', topText: '#D0021B', base: '#111111', gap: 90, font: 'serif' })); return '#FFFFFF';
      },
      list(s, i, A) {
        this.rules(A); A.push(T(s.title || '하나씩', 70, 92, 1140, 100, { max: 72, c: '#111111', font: 'serif', k: 't' }));
        if (s.n > 4) { const rh = 460 / s.n; s.items.forEach((x, j) => { const y = 205 + rh * j; A.push(R(70, y, 1140, 1.5, '#111111'), T(String(j + 1), 70, y, 80, rh, { max: rh * .6, c: x.text ? '#D0021B' : '#CCCCCC', font: 'serif', va: 'middle', k: 'o' + j })); item(A, x, j, 170, y, 1040, rh, { max: rh * .46, c: '#111111', sub: '#444444', font: 'serif' }); }); return '#FFFFFF'; }
        const gap = 36, w = (1140 - gap * (s.n - 1)) / s.n;                 // 신문 단처럼 세로로 나란히
        s.items.forEach((x, j) => {
          const px = 70 + (w + gap) * j; if (j) A.push(R(px - gap / 2 - 1, 230, 2, 420, '#111111'));
          A.push(T(String(j + 1), px, 215, w, 130, { max: 120, c: x.text ? '#D0021B' : '#CCCCCC', font: 'serif', k: 'o' + j }));
          item(A, x, j, px, 360, w, 290, { max: 46, c: '#111111', sub: '#444444', font: 'serif', lh: 1.3, top: true });
        }); return '#FFFFFF';
      } },

    // 3. 색종이: 오려 붙인 큰 도형이 장면마다 자리를 옮긴다
    cut: { name: '색종이', font: 'sans', ink: '#231942',
      set: [['#FFB9D6', '#E8432E', '#FFD02E'], ['#FFD02E', '#1F9E6E', '#FF7F50'], ['#A9DDF7', '#FF5C8A', '#FFD02E'], ['#FF8A5C', '#5B3FD6', '#FFE27A'], ['#B8E8B0', '#F0467A', '#3557E8']],
      hero(s, i, A) {
        const [bg, a, b] = this.set[i % 5], ic = icOf(s), m = i % 3;
        const [cx, cy, d] = [[790, 110, 620], [830, -150, 640], [760, 240, 660]][m];
        A.push(O(cx, cy, d, d, a, 'p1'), m === 1 ? R(980, 520, 300, 200, b, 'p2') : m === 0 ? O(700, 560, 260, 260, b, 'p2') : R(1040, 0, 240, 190, b, 'p2'));
        if (ic) A.push(I(ic, [900, 920, 880][m], [225, 80, 370][m], 320, '#FFFFFF'));
        if (s.kicker) A.push(T(s.kicker, 80, 80, 640, 100, { max: 32, c: this.ink, bold: false, k: 'kick', lh: 1.35 }));
        A.push(T(s.text, 80, s.kicker ? 180 : 70, ic ? 640 : 690, s.kicker ? 460 : 580, { max: 150, c: this.ink, words: true, va: 'middle' })); return bg;
      },
      number(s, i, A) {
        const [bg, a, b] = this.set[i % 5], lab = numLab(s), ic = icOf(s);
        A.push(R(0, 560, 420, 160, b, 'p2'), O(560, -40, 800, 800, a, 'p1'), N(s, 640, 200, 600, 320, { max: 250, c: '#FFFFFF', align: 'center', va: 'middle' }));
        if (ic) A.push(I(ic, 80, 90, 170, this.ink)); if (lab) A.push(T(lab, 80, ic ? 280 : 120, 450, 130, { max: 62, c: this.ink, k: 't' }));
        A.push(T(s.line, 80, ic ? 420 : 270, 440, 130, { max: 30, c: this.ink, bold: false, k: 'ln', lh: 1.4 })); return bg;
      },
      chart(s, i, A) {
        A.push(O(1010, -170, 420, 420, '#FFD02E', 'p1')); if (s.title) A.push(T(s.title, 80, 56, 820, 84, { max: 62, c: this.ink, k: 't' }));
        if (s.badge) A.push(T(s.badge, 1030, 40, 200, 110, { max: 84, c: this.ink, align: 'center', va: 'middle', k: 'badge' }));
        A.push(bars(s, 80, s.title || s.badge ? 170 : 90, 1120, s.title || s.badge ? 490 : 570, { c: ['#5B3FD6', '#E8432E', '#1F9E6E', '#FF8A5C', '#F0467A', '#3557E8', '#231942', '#C98A00'], text: this.ink, topText: this.ink, base: this.ink, gap: 0 })); return '#FFF1F6';
      },
      list(s, i, A) {
        const col = ['#E8432E', '#1F7F5C', '#5B3FD6', '#C2255C', '#2B4BD0', '#8A4B00', '#231942'];
        A.push(T(s.title || '하나씩', 80, 50, 1100, 90, { max: 66, c: this.ink, k: 't' })); const rh = 520 / s.n;
        s.items.forEach((x, j) => {                                              // 종이띠를 조금씩 어긋나게
          const y = 160 + rh * j, px = 80 + (j % 3) * 44, h = rh - 16; A.push(R(px, y, 1280 - px, h, x.text ? col[j % 7] : '#E9D27A', 'st' + j));
          A.push(T(String(j + 1), px + 30, y, 90, h, { max: h * .66, c: x.text ? '#FFD02E' : '#C9AE4C', va: 'middle', k: 'o' + j }));
          item(A, x, j, px + 140, y, 1000 - (j % 3) * 44, h, { max: Math.min(60, h * .5), c: '#FFFFFF', sub: '#FFFFFF' });
        }); return '#FFD9E6';
      } },

    // 4. 형광펜: 모눈 공책에 적고 밑줄 친 느낌
    marker: { name: '형광펜', font: 'sans', ink: '#17212B', pen: ['#FFF04A', '#9DF5A0', '#FFB3DA', '#9FE3FF'],
      hero(s, i, A) {
        const p = this.pen[i % 4], ic = icOf(s); if (ic) A.push(I(ic, 510, 70, 260, this.ink));
        if (s.kicker) A.push(T(s.kicker, 140, ic ? 340 : 110, 1000, 60, { max: 32, c: this.ink, bold: false, align: 'center', k: 'kick' }));
        const y = ic ? (s.kicker ? 400 : 345) : s.kicker ? 180 : 80; A.push(T(s.text, 100, y, 1080, 660 - y, { max: ic ? 116 : 160, c: this.ink, hot: s.key, hi: s.ask ? '#FFB3DA' : p, words: true, align: 'center', va: 'middle', lh: 1.25 })); return 'grid';
      },
      number(s, i, A) {
        const lab = numLab(s), t = val(s.bars[0], s.unit); if (lab) A.push(T(lab, 140, 70, 1000, 80, { max: 56, c: this.ink, align: 'center', k: 't' }));
        const n = N(s, 240, 190, 800, 300, { max: 220, c: this.ink, align: 'center', va: 'middle' }), w = Math.min(1100, em(t) * n.size * 1.28 + 90);
        A.push(O(640 - w / 2, 175, w, 330, null, 'ring', '#E3262E'), n, T(s.line, 140, 550, 1000, 100, { max: 36, c: this.ink, bold: false, align: 'center', k: 'ln', lh: 1.35 })); return 'grid';
      },
      chart(s, i, A) {
        if (s.title) A.push(T(s.title, 100, 60, 760, 84, { max: 60, c: this.ink, hot: 0, hi: this.pen[i % 4], k: 't' }));
        if (s.badge) A.push(O(950, 44, 250, 120, null, 'ring', '#E3262E'), T(s.badge, 960, 50, 230, 108, { max: 72, c: '#E3262E', align: 'center', va: 'middle', k: 'badge' }));
        A.push(bars(s, 100, s.title || s.badge ? 180 : 90, 1080, s.title || s.badge ? 480 : 570, { c: ['#9FE3FF'], top: '#FFE53B', text: this.ink, topText: this.ink, base: this.ink, gap: 70, line: this.ink })); return 'grid';
      },
      list(s, i, A) {
        A.push(T(s.title || '하나씩', 100, 60, 1080, 90, { max: 64, c: this.ink, hot: 0, hi: this.pen[i % 4], k: 't' })); const rh = Math.min(160, 480 / s.n);
        s.items.forEach((x, j) => {
          const y = 175 + rh * j, b = Math.min(64, rh * .56), by = y + (rh - b) / 2; A.push({ ...R(100, by, b, b, '#FFFFFF', 'bx' + j), line: this.ink });
          if (x.text) A.push({ t: 'check', x: 100 + b * .16, y: by - b * .2, s: b * 1.05, c: '#E3262E', k: 'ck' + j });
          item(A, x, j, 200, y, 980, rh, { max: Math.min(58, rh * .46), c: this.ink, sub: '#3D4B59' });
        }); return 'grid';
      } },
  };
  function item(A, x, j, px, y, w, h, o) {
    if (!x.text) return; const sub = x.sub ? Math.min(h * .34, o.top ? 110 : 44) : 0, t = T(x.text, px, y, w, h - sub, { ...o, k: 'i' + j, va: o.top ? 'top' : x.sub ? 'bottom' : 'middle' });
    A.push(t); if (sub) A.push(T(x.sub, px, o.top ? y + t.lines.length * t.size * t.lh + 14 : y + h - sub, w, sub, { max: 26, min: 14, c: o.sub, bold: false, font: o.font, k: 's' + j, lh: 1.25 }));
  }
  // 말이 늘어나도 배치가 흔들리지 않도록 장면 번호로만 모양을 정한다
  function lay(s, i, look) { const th = THEMES[look] || THEMES.poster, A = [], bg = th[s.kind](s, i, A); return { bg: bg === 'grid' ? '#FFFFFF' : bg, grid: bg === 'grid', items: A }; }
  return { lay, THEMES, ICON, iconFor };
})();
if (typeof module !== 'undefined') module.exports = Design;
