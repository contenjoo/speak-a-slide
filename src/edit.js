/* 말로 고치기. 뜻이 분명한 지시는 여기서 처리하고, 나머지는 문맥 모델에 넘긴다.
   lines: 한 줄에 한 문장. run(lines, 지시, 지금 보이는 장) → { lines, show, did } | { ask: true } | { fail } | null(지시가 아님) */
const Edit = (() => {
  const E = typeof Engine !== 'undefined' ? Engine : require('./engine.js');
  const VERB = '(?:바꿔|바꾸어|고쳐|수정해?|변경해?|지워|삭제해?|빼|없애|넣어|추가해?|붙여|옮겨|이동해?|보내|줄여|늘려|합쳐|나눠|다듬어|정리해)';
  const CMD = new RegExp(`${VERB}\\s?(?:줘요?|주세요|줄래요?|주라|봐요?|버려)$`), SHOW = /(보여\s?(줘요?|주세요)|로\s?가\s?(줘|주세요|자)?|열어\s?(줘|주세요))$/;
  const UNDO = /^(방금\s?(고친|바꾼|수정한)?\s?(거|것|건)?\s?)?(되돌려|원래대로( 해| 돌려)?|원상복구해?|수정 취소해?)\s?(줘요?|주세요)?$/;
  const ORD = { 첫: 1, 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 }, ITEM = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째'], CNT = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱'];
  const PAGE = '(?:장|화면|슬라이드|페이지)', NTH = `(?:(${Object.keys(ORD).join('|')}|\\d+)\\s?번째\\s?${PAGE}|(첫)\\s?${PAGE}|(\\d+)\\s?번?\\s?${PAGE}|(마지막|맨 끝|맨 뒤|끝)\\s?${PAGE}|(이|지금|현재|여기)\\s?${PAGE}|(앞|바로 앞|이전)\\s?${PAGE}|(다음)\\s?${PAGE})`;
  const tidy = t => E.clean(t.trim().replace(/[.,!?…]+$/, '')).replace(/\s+/g, ' ');
  const isCmd = t => { t = tidy(t); return CMD.test(t) || UNDO.test(t) || (SHOW.test(t) && new RegExp(NTH).test(t)); };
  const maybe = t => new RegExp(`^${NTH}`).test(tidy(t)) || isCmd(t) || /^\S+(을|를)\s\S+(으로|로)(\s(다|모두|바꿔|고쳐))?$/.test(tidy(t)) || new RegExp(`\\s${VERB}$`).test(tidy(t));        // 말하는 도중: 화면에 띄우지 않을 말인가
  function page(m, n, cur) {                                    // 몇 번째 장인가 (0부터)
    const [, a, b, c, d, e, f, g] = m; const i = a ? (ORD[a] || +a) - 1 : b ? 0 : c ? +c - 1 : d ? n - 1 : e ? cur : f ? cur - 1 : g ? cur + 1 : -1; return i >= 0 && i < n ? i : -1;
  }
  const deckOf = lines => E.compose(lines).map(s => ({ ...s, at: s.src.map(x => +x.slice(1).split('.')[0]) }));
  // 낱말을 바꾸고 뒤에 붙은 조사도 맞춘다: 빵집을 → 카페를
  const JOSA = [['은', '는'], ['이', '가'], ['을', '를'], ['과', '와'], ['으로', '로'], ['이에요', '예요'], ['이었', '였'], ['이랑', '랑']];
  const closed = w => { const c = w[w.length - 1]; if (/[0-9]/.test(c)) return /[013678]/.test(c); if (c === '%') return false; return E.fin(c) > 0; };
  function swap(line, a, b) {
    const esc = a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), was = closed(a), now = closed(b);
    return line.replace(new RegExp((a.length < 2 ? '(^|\\s)' : '()') + esc + '(이에요|예요|이었|으로|이랑|은|는|이|가|을|를|과|와|로|랑|였)?(?=([가-힣]?))', 'g'), (m, pre, j, next) => {
      if (!j || (next && !/^(이에요|예요|이었|였)$/.test(j))) return pre + b + (j || '');
      const p = JOSA.find(x => x[was ? 0 : 1] === j); if (!p) return pre + b + j; const l = b[b.length - 1];
      return pre + b + (p[1] === '로' ? (now && E.fin(l) !== 8 ? '으로' : '로') : p[now ? 0 : 1]);
    });
  }
  const jo = (w, a, b) => w + (closed(w.replace(/["”]$/, '')) ? a : b), q = w => jo(`"${w}"`, '을', '를');
  const recount = (line, n) => (n > 0 && n < 8 ? line.replace(/(두|세|네|다섯|여섯|일곱|한|[1-7])(\s?가지)/, (m, a, b) => CNT[n] + b) : line);
  const ordOf = l => ITEM.findIndex((x, i) => new RegExp(`^(?:${x}|${Object.keys(ORD)[i ? i + 1 : 0]}\\s?번째)(?=\\s|$|는|로)`).test(E.clean(l)));
  function dropItem(lines, sc, k) {                              // 목록에서 하나를 빼고 번호와 "세 가지"를 다시 맞춘다
    const rows = sc.at.filter(i => ordOf(lines[i]) >= 0), hit = rows.find(i => ordOf(lines[i]) === k); if (hit === undefined) return null;
    const next = sc.at[sc.at.indexOf(hit) + 1], kill = new Set([hit]); if (next !== undefined && ordOf(lines[next]) < 0) kill.add(next);
    return lines.map((l, i) => { if (!sc.at.includes(i)) return l; const o = ordOf(l); return o > k ? l.replace(/^\S+(\s?번째)?/, ITEM[o - 1]) : i === sc.at[0] ? recount(l, sc.n - 1) : l; }).filter((l, i) => !kill.has(i));
  }

  function run(lines, said, cur) {
    let t = tidy(said); if (!isCmd(t)) return null; if (UNDO.test(t)) return { undo: true };
    const deck = deckOf(lines), n = deck.length; if (cur == null || cur >= n) cur = n - 1; if (!n) return { fail: '아직 고칠 화면이 없습니다.' };
    if (/^(방금|아까|바로 앞에?)\s?(한\s?)?(거|것|건|꺼|말|장)?(은|는|를|을)?\s?(다\s)?(지워|삭제해?|빼|취소해?)/.test(t)) { const ls = lines.slice(0, -1); return { lines: ls, did: '방금 한 말을 지웠습니다.', show: Math.max(0, deckOf(ls).length - 1) }; }
    const all = [...t.matchAll(new RegExp(NTH, 'g'))], m = all[0], p = m ? page(m, n, cur) : -1;
    if (m && p < 0) return { fail: `그런 장이 없습니다. 지금은 ${n}장입니다.` };
    const done = (ls, did, line) => { const d = deckOf(ls); let show = line == null ? Math.min(cur, d.length - 1) : d.findIndex(s => s.at.includes(line)); return { lines: ls, did, show: show < 0 ? d.length - 1 : show }; };
    if (SHOW.test(t)) return { show: p };
    const rest = m ? (t.slice(0, m.index) + ' ' + t.slice(m.index + m[0].length)).trim().replace(/^(에서|에|의|은|는|을|를)(?=\s)\s*/, '') : t;
    const del = /(?:지워|삭제해?|빼|없애)\s?(?:줘요?|주세요|줄래요?|버려|봐요?)$/, body = rest.replace(new RegExp(`(?:\\s(?:다|모두|전부|싹|좀|통째로))?\\s?${VERB}\\s?(?:줘요?|주세요|줄래요?|주라|봐요?|버려)$`), '').trim();
    // 장 옮기기
    if (m && /(옮겨|이동|보내)/.test(t)) {
      let to; const m2 = all[1], tail = t.slice(m.index + m[0].length);
      if (m2) { const q = page(m2, n, cur); if (q < 0) return { fail: `그런 장이 없습니다. 지금은 ${n}장입니다.` }; to = q + (/^\s?(뒤|다음)/.test(t.slice(m2.index + m2[0].length)) ? 1 : /^\s?앞/.test(t.slice(m2.index + m2[0].length)) || q < p ? 0 : 1); }
      else if (/(맨|제일|가장)\s?앞|처음/.test(tail)) to = 0; else if (/(맨|제일|가장)\s?뒤|끝|마지막/.test(tail)) to = n; else if (/앞/.test(tail)) to = p - 1; else if (/뒤/.test(tail)) to = p + 2; else return { ask: true };
      const mine = deck[p].at.map(i => lines[i]), key = new Set(deck[p].at), pivot = to >= n ? lines.length : to < 0 ? 0 : deck[to].at[0], ls = [];
      lines.forEach((l, i) => { if (i === pivot) ls.push(...mine); if (!key.has(i)) ls.push(l); }); if (pivot >= lines.length) ls.push(...mine);
      return done(ls, '장을 옮겼습니다.', ls.indexOf(mine[0]));
    }
    // 지우기
    if (del.test(t)) {
      if (m && !body) return done(lines.filter((l, i) => !deck[p].at.includes(i)), `${p + 1}번째 장을 지웠습니다.`);
      const im = body.match(/^(첫|둘|셋|넷|다섯|여섯|일곱)째(?:\s?(?:항목|줄|거|것|번))?(?:은|는|을|를)?$|^(?:(\S+)\s?번째|(\d)\s?번)\s?(?:항목|줄|거|것)?(?:은|는|을|를)?$/);
      if (im) {
        const k = im[1] ? ['첫', '둘', '셋', '넷', '다섯', '여섯', '일곱'].indexOf(im[1]) : (ORD[im[2]] || +(im[2] || im[3])) - 1, sc = m ? deck[p] : deck[cur].kind === 'list' ? deck[cur] : [...deck].reverse().find(s => s.kind === 'list');
        const ls = sc?.kind === 'list' && dropItem(lines, sc, k); return ls ? done(ls, `${ITEM[k]}를 지웠습니다.`, sc.at[0]) : { fail: '그 항목을 찾지 못했습니다.' };
      }
      const named = /(이라는|라는) (말|낱말|글자)(은|는|을|를)?$/, w = (named.test(body) ? body.replace(named, '') : body.replace(/[은는을를도]$/, x => (body.length > 2 ? '' : x))).trim(), pool = m ? [deck[p]] : [deck[cur], ...[...deck].reverse()];
      for (const sc of w ? pool : []) for (const i of sc.at) {
        const l = lines[i]; if (!l.includes(w)) continue;
        if (E.plain(E.clean(l)) === E.plain(w) || l === w) return done(lines.filter((x, j) => j !== i), q(w) + ' 지웠습니다.');
        if (sc.kind === 'list' && ordOf(l) >= 0) { const ls = dropItem(lines, sc, ordOf(l)); if (ls) return done(ls, `${ITEM[ordOf(l)]}를 지웠습니다.`, sc.at[0]); }
        if (sc.kind === 'chart' && sc.bars.length > 1 && !named.test(body)) {                          // 막대 하나만 빼기
          const at = l.indexOf(w), ns = E.nums(l), v = ns.find(x => x.start >= at); if (!v) continue; const b = sc.bars.find(x => x.value === v.value && (x.label.includes(w) || w.includes(x.label))); if (!b) continue;
          if (ns.length === 1) return done(lines.filter((x, j) => j !== i), jo(b.label, '을', '를') + ' 뺐습니다.', sc.at.find(j => j !== i));
          const end = v.end + (l.slice(v.end).match(/^(이었는데요?|였는데요?|이었고요?|였고요?|인데요?|이고요?|고요|하고|이랑|에서|,|은|는)?\s?/)?.[0].length || 0), ls = [...lines], keepW = l.slice(at, v.start).trim().split(' ').filter(x => !(x.includes(w) || w.includes(x) || b.label.split(' ').some(y => x.includes(y)))).join(' ');
          const lastOne = v === ns[ns.length - 1] && at > 0, head = l.slice(0, at).trim();
          ls[i] = lastOne && /(는데요?|인데요?|이고요?|였고요?|었고요?|에서)$/.test(head) ? head.replace(/(이었|였)(는데|고)요?$/, '$1습니다').replace(/(인데|이고)요?$/, '입니다').replace(/에서$/, '입니다') : (l.slice(0, at) + (keepW ? keepW + ' ' : '') + l.slice(end)).trim(); if (/^(이에요|예요|입니다|이었어요|이었습니다)$/.test(ls[i].split(' ').pop())) ls[i] = ls[i].replace(/\s(\S+)$/, '$1');
          return done(ls, jo(b.label, '을', '를') + ' 뺐습니다.', i);
        }
      }
      for (const sc of w ? pool : []) for (const i of sc.at) {                    // 문장 가운데 그대로 있는 말 빼기
        const ws = lines[i].split(' '), key = w.split(' '), k = ws.findIndex((x, j) => key.every((y, z) => (ws[j + z] || '').replace(/,$/, '') === y)); if (k < 0 || k + key.length >= ws.length || ws.length - key.length < 2) continue;
        const ls = [...lines]; ls[i] = [...ws.slice(0, k), ...ws.slice(k + key.length)].join(' ');
        if (key.length > 1 && i && /가지/.test(lines[i - 1])) { const c = CNT.findIndex((x, j) => j && new RegExp('(^|\\s)(' + x + '|' + j + ')\\s?가지').test(lines[i - 1])); if (c > 1) ls[i - 1] = recount(lines[i - 1], c - 1); }
        return done(ls, q(w) + ' 뺐습니다.', i);
      }
      return { ask: true };
    }
    // 넣기
    if (/(넣어|추가|붙여)/.test(t)) {
      const say = body.replace(/(이라고|라고|이라는 말|라는 말)(을|를)?$/, '').trim();
      const edge = say.match(/^(?:(맨|제일|가장)\s?)?(끝|뒤|마지막|앞|처음)에\s(.+)$/), txt = x => x.replace(/(?<=[가-힣]{2})[을를도]$/, '');
      if (edge && !m) { const front = /앞|처음/.test(edge[2]), x = txt(edge[3]), ls = front ? [x, ...lines] : [...lines, x]; return done(ls, q(x) + ' 넣었습니다.', front ? 0 : ls.length - 1); }
      if (m && /끝|뒤|마지막/.test(m[4] || '') && /^에\s/.test(t.slice(m.index + m[0].length).trim() + ' ')) { const x = txt(say); return done([...lines, x], q(x) + ' 넣었습니다.', lines.length); }
      const v = E.nums(say), sc = m ? deck[p] : [deck[cur], ...[...deck].reverse()].find(s => (s.kind === 'chart' || s.kind === 'number') && !s.ratio && v[0] && (s.unit === v[0].unit));
      if (v.length === 1 && sc && sc.bars && E.bare(say.slice(0, v[0].start).trim())) { const x = E.bare(say.slice(0, v[0].start).trim()) + ' ' + say.slice(v[0].start, v[0].end), i = sc.at[sc.at.length - 1], ls = [...lines]; ls.splice(i + 1, 0, x); return done(ls, jo(x, '을', '를') + ' 넣었습니다.', i); }
      const im = say.match(/^(?:(첫|둘|셋|넷|다섯|여섯|일곱)째(?:로|에|는)?|목록에|항목에|비결에|이유에)\s(.+)$/), li = m ? deck[p] : deck[cur].kind === 'list' ? deck[cur] : [...deck].reverse().find(s => s.kind === 'list');
      if (im && li?.kind === 'list') { const used = li.items.filter(x => x.text).length, x = `${ITEM[used]} ${txt(im[2])}`; if (used < 7) { const ls = lines.map((l, i) => (i === li.at[0] ? recount(l, Math.max(li.n, used + 1)) : l)), i = li.at[li.at.length - 1]; ls.splice(i + 1, 0, x); return done(ls, q(txt(im[2])) + ' 넣었습니다.', li.at[0]); } }
      return { ask: true };
    }
    // 바꾸기: "A를 B로"
    const r = body.match(/^(.+?)(?:이라는 말|라는 말|이란 말)?(?:을|를|은|는)\s(.+?)(?:이라고|라고|으로|로)$/) || body.match(/^(.+?)\s말고\s(.+?)(?:이라고|라고|으로|로)$/);
    if (/(바꿔|바꾸어|고쳐|수정|변경)/.test(t) && r) {
      const b = r[2].trim(), sc = m ? deck[p] : null; let a = r[1].trim();
      if (/^(제목|글자|글|내용|문구|말)$/.test(a) && (sc || deck[cur]).kind === 'hero') { const i = (sc || deck[cur]).at[0], ls = [...lines]; ls[i] = b; return done(ls, '바꿨습니다.', i); }
      const im = a.match(/^(첫|둘|셋|넷|다섯|여섯|일곱)째(?:\s?항목)?$/), li = sc || (deck[cur].kind === 'list' ? deck[cur] : [...deck].reverse().find(s => s.kind === 'list'));
      if (im && li?.kind === 'list') { const k = ITEM.indexOf(im[1] + '째'), i = li.at.find(j => ordOf(lines[j]) === k); if (i !== undefined) { const ls = [...lines]; ls[i] = `${ITEM[k]} ${b}`; return done(ls, `${ITEM[k]}를 바꿨습니다.`, i); } }
      for (; a; a = a.includes(' ') ? a.slice(a.indexOf(' ') + 1) : '') {                       // "지금 손님 340명" → "340명"
        const range = sc ? sc.at : lines.map((x, i) => i), hits = range.filter(i => lines[i].includes(a)); if (!hits.length) continue;
        const only = /^\d/.test(a) && !/(다|모두|전부|싹)\s?\S+\s?\S+$/.test(t) ? [deck[cur].at.find(i => hits.includes(i)) ?? hits[hits.length - 1]] : hits, ls = lines.map((l, i) => (only.includes(i) ? swap(l, a, b) : l));
        return done(ls, `${q(a)} ${jo(`"${b}"`, E.fin(b[b.length - 1]) === 8 ? '로' : '으로', '로')} ${only.length > 1 ? only.length + '곳 ' : ''}바꿨습니다.`, only[only.length - 1]);
      }
    }
    return { ask: true };
  }

  // ── 문맥 모델이 낸 답을 검사한다. 말하지 않은 숫자가 들어오면 받지 않는다
  const figs = t => [...E.nums(t).map(x => x.value), ...(t.match(/\d[\d,.]*/g) || []).map(x => parseFloat(x.replace(/,/g, '')))];
  function applyAI(lines, cmd, out, cur) {
    const ops = []; for (const l of out.split('\n')) { let m; const s = l.trim(); if ((m = s.match(/^바꿈 (\d+): (.+)$/))) ops.push(['s', +m[1] - 1, m[2]]); else if ((m = s.match(/^지움 (\d+)$/))) ops.push(['d', +m[1] - 1]); else if ((m = s.match(/^추가 (\d+): (.+)$/))) ops.push(['a', +m[1] - 1, m[2]]); else if ((m = s.match(/^옮김 (\d+) > (\d+)$/))) ops.push(['m', +m[1] - 1, +m[2] - 1]); }
    const whole = /(장|화면|슬라이드|페이지|문장|줄|이야기|얘기|내용|부분|항목|합쳐)(?![가-힣]*\S*라는)|째|\d번/.test(cmd), wantsDel = /(지워|삭제|빼|없애|합쳐|줄여|정리)/.test(cmd), ok = []; const has = (t, src) => { const f = figs(src); return figs(t).every(v => f.includes(v)); };
    for (const o of ops) { const old = lines[o[1]]; if (o[0] === 'a') { if (o[2] && has(o[2], cmd)) ok.push([o[0], Math.min(o[1], lines.length - 1), o[2]]); continue; } if (old === undefined) continue; if (o[0] === 's' && o[2] !== old && has(o[2], old + ' ' + cmd)) ok.push(o); if (o[0] === 'd' && wantsDel && whole) ok.push(o); if (o[0] === 'm' && lines[o[2]] !== undefined) ok.push(o); }
    if (!ok.length || (ok.length > 5 && !/(다|모두|전부|싹)/.test(cmd))) return null;
    const box = lines.map((x, i) => ({ x, i })), at = i => box.findIndex(b => b.i === i); let mark;
    for (const [k, i, v] of ok) { const j = at(i); if (j < 0) continue; if (k === 's') mark = Object.assign(box[j], { x: v }); if (k === 'd') box.splice(j, 1); if (k === 'a') { mark = { x: v, i: -1 }; box.splice(j + 1, 0, mark); } if (k === 'm') { mark = box.splice(j, 1)[0]; box.splice(at(v) + 1, 0, mark); } }
    const ls = box.map(b => b.x), d = deckOf(ls), li = box.indexOf(mark), show = li < 0 ? Math.min(cur ?? 0, d.length - 1) : d.findIndex(s => s.at.includes(li)); return { lines: ls, did: '고쳤습니다.', show: show < 0 ? d.length - 1 : show };
  }
  const view = lines => { const d = deckOf(lines); return d.map((s, i) => `[${i + 1}장]\n` + s.at.map(j => `${j + 1}. ${lines[j]}`).join('\n')).join('\n'); };

  // ── 잘못 들은 이름 고치기: 자모가 거의 같으면 등록한 철자로
  const CH = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'; const jamo = t => [...t].flatMap(c => { const k = c.charCodeAt(0) - 0xac00; return k >= 0 && k < 11172 ? [CH[Math.floor(k / 588)], 'v' + Math.floor((k % 588) / 28), ...(k % 28 ? ['f' + (k % 28)] : [])] : [c.toLowerCase()]; });
  function dist(a, b) { let p = b.map((x, i) => i + 1); p.unshift(0); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; }
  const TAIL = /^(은|는|이|가|을|를|과|와|의|에|도|만|로|으로|랑|이랑|에서|하고|까지|부터|보다|처럼|입니다|이에요|예요)?$/;
  function names(text, list) {
    return text.split(' ').map(w => {
      if (list.some(n => w.startsWith(n) && TAIL.test(w.slice(n.length)) && !(w.slice(n.length) === '이' && !closed(n)))) return w;
      for (const n of list) { const head = w.slice(0, n.length), tail = w.slice(n.length); if (head.length < 2 || !TAIL.test(tail)) continue; const jn = jamo(n); if (dist(jamo(head), jn) / jn.length < .25) return n + (tail === '이' && !closed(n) ? '' : tail); }
      return w;
    }).join(' ');
  }
  // 문맥 모델이 고친 문장을 받아들일지: 숫자가 같고, 소리가 비슷하고, 낱말이 사라지지 않았을 때만
  function accept(old, neu) {
    neu = neu.split('\n')[0].trim().replace(/^문장:\s*/, '').replace(/[.]+$/, ''); if (!neu || neu === old) return old; const f = t => figs(t).join(); if (f(old) !== f(neu)) return old;
    const a = jamo(old.replace(/[\s.,]/g, '')), b = jamo(neu.replace(/[\s.,]/g, '')); return Math.abs(a.length - b.length) <= Math.max(3, a.length * .1) && dist(a, b) <= Math.max(3, a.length * .16) ? neu : old;
  }
  return { run, isCmd, maybe, applyAI, view, names, accept, deckOf };
})();
if (typeof module !== 'undefined') module.exports = Edit;
