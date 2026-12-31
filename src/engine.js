/* 말 → 장면. AI 없이 규칙으로만 움직이고, 말하지 않은 숫자는 만들지 않는다.
   compose(["말한 문장", ...]) → [{ id, kind: 'hero'|'number'|'chart'|'list', ... }] */
const Engine = (() => {
  // ── 한글 글자 다루기
  const isH = c => c >= '가' && c <= '힣';
  const fin = c => (isH(c) ? (c.charCodeAt(0) - 0xac00) % 28 : -1);
  const setFin = (c, f) => String.fromCharCode(c.charCodeAt(0) - fin(c) + f);
  const N_ = 4, B_ = 17, SS_ = 20;
  const last = s => s[s.length - 1] || '';

  // ── 숫자 읽기
  const SINO = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
  const SMALL = { 십: 10, 백: 100, 천: 1000 };
  const BIG = { 만: 1e4, 억: 1e8, 조: 1e12 };
  const TENS = { 열: 10, 스물: 20, 스무: 20, 서른: 30, 마흔: 40, 쉰: 50, 예순: 60, 일흔: 70, 여든: 80, 아흔: 90 };
  const ONES = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9 };
  const UNITS = '킬로그램|킬로미터|퍼센트|페이지|개월|시간|달러|미터|센티|그램|리터|조각|그릇|걸음|마리|킬로|프로|명|원|개|%|배|분|초|건|권|대|살|도|번|회|점|잔|병|곳|장|채|평|톤|년|위|등|판|팀|쪽|통';
  const AFTER = '(?=$|[\\s,.?!]|은|는|이|가|을|를|에|도|만|씩|까지|부터|정도|밖에|으로|로|였|입|예|인|와|과|하고|짜리|쯤|나|의)';
  const D = '[0-9][0-9,]*(?:\\.[0-9]+)?', K = '[일이삼사오육칠팔구십백천만억조]';
  const NUM = new RegExp(`(^|\\s)((?:${D}|${K})(?:\\s?(?:${D}|${K}))*)(?:\\s?(${UNITS})${AFTER}|(?=$|[\\s,.?!]|은|는|이|가|을|를|에|으로|로|입|예|인|였))`, 'g');
  const NATIVE = new RegExp(`(^|\\s)((?:${Object.keys(TENS).join('|')})?(?:${Object.keys(ONES).join('|')})?)\\s?(시간|조각|그릇|마리|명|개|배|번|살|달|잔|병|곳|장|대|권|팀|판|통|건)${AFTER}`, 'g');

  function sino(t) {
    let total = 0, sec = 0, cur = null;
    for (const m of t.matchAll(/[0-9][0-9,]*(?:\.[0-9]+)?|[가-힣]/g)) {
      const x = m[0];
      if (/\d/.test(x)) cur = parseFloat(x.replace(/,/g, ''));
      else if (SINO[x]) cur = SINO[x];
      else if (SMALL[x]) { sec += (cur ?? 1) * SMALL[x]; cur = null; }
      else if (BIG[x]) { total += (sec + (cur ?? 0) || 1) * BIG[x]; sec = 0; cur = null; }
    }
    return total + sec + (cur ?? 0);
  }
  const normUnit = u => ({ 퍼센트: '%', 프로: '%' }[u] || u || '');

  function nums(s) {
    const out = [];
    for (const m of s.matchAll(NUM)) {
      const body = m[2], unit = normUnit(m[3]), start = m.index + m[1].length;
      const digit = /\d/.test(body), scale = /[십백천만억조]/.test(body);
      if (!digit && !m[3]) continue;                          // "이", "만" 같은 우연한 글자
      if (!digit && !scale && body.replace(/\s/g, '').length < 2) continue; // "이 분"
      if (digit && !m[3] && !/[만억조]/.test(body)) continue;   // 단위 없는 숫자는 뜻을 모른다
      const value = sino(body);
      if (unit === '년' && value >= 1900) continue;             // 연도는 값이 아니라 이름
      out.push({ start, end: m.index + m[0].length, value, unit });
    }
    for (const m of s.matchAll(NATIVE)) {
      const w = m[2]; if (!w || (w === '한' && /번|장|개|배/.test(m[3]))) continue;
      const t = Object.keys(TENS).find(k => w.startsWith(k)) || '', o = w.slice(t.length);
      const start = m.index + m[1].length;
      if (out.some(n => start < n.end && start >= n.start)) continue;
      out.push({ start, end: m.index + m[0].length, value: (TENS[t] || 0) + (ONES[o] || 0), unit: m[3] });
    }
    return out.sort((a, b) => a.start - b.start);
  }

  function fmt(v, unit = '') {
    const L = n => n.toLocaleString('ko-KR', { maximumFractionDigits: 2 });
    let t;
    if (v >= 1e8) { const e = Math.floor(v / 1e8), r = Math.round((v % 1e8) / 1e4); t = `${L(e)}억${r ? ` ${L(r)}만` : ''}`; }
    else if (v >= 1e4 && v % 1000 === 0) t = `${L(v / 1e4)}만`;
    else t = L(v);
    return t + (/[억만]$/.test(t) && unit && unit !== '%' ? ' ' : '') + unit;
  }

  // ── 낱말 다듬기
  const KEEP = new Set('고양이 종이 놀이 어린이 떡볶이 먹이 높이 깊이 길이 넓이 호랑이 원숭이 회의 주의 강의 의의 동의 정의 거의 포도 지도 태도 속도 온도 제도 정도 도로 바로 서로 새로 가로 세로 종로 하루 나만 불만 우리 아이 나이 차이 사이 오이 가을 마을 이을 노을 서울 거울 겨울 방울 국가 평가 물가 휴가 작가 효과 결과 성과 사과 학과 치과 내과 은 는 이 가'.split(' '));
  function bare(w) {
    if (KEEP.has(w)) return w;
    for (const p of ['에서는', '에게는', '에서', '에는', '에선', '까지', '부터', '보다', '이랑', '하고', '으로', '엔', '에']) if (w.length > p.length && w.endsWith(p)) return bare(w.slice(0, -p.length));
    const c = last(w), b = w.slice(0, -1); if (!b) return w;
    const closed = fin(last(b)) > 0;
    if ((/[은을과이]/.test(c) && closed) || (/[는를와가]/.test(c) && !closed)) return b;
    if (/[도만의]/.test(c) && b.length > 1) return b;
    return w;
  }
  const TIME = ['재작년', '작년', '올해', '내년', '지난달', '지난주', '이번달', '이번주', '다음달', '어제', '오늘', '내일', '처음', '지금', '예전', '옛날', '현재', '나중', '이제', '오전', '오후', '아침', '점심', '저녁', '평일', '주말', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일', '일요일'];
  const timeOf = t => {
    const j = t.replace(/(지난|이번|다음)\s(달|주)/g, '$1$2');
    const m = j.match(/(?:^|\s)((?:19|20)\d\d년|\d{1,2}월)/); if (m) return m[1];
    const w = j.split(/\s+/).map(x => TIME.find(k => x === k || (x.startsWith(k) && /^(에는|에|엔|은|는|이|의|까지|부터|보다)$/.test(x.slice(k.length))))).filter(Boolean)[0];
    return w ? w.replace(/^(지난|이번|다음)(달|주)$/, '$1 $2') : '';
  };
  const NOISE = new Set('약 거의 무려 딱 총 대략 벌써 제일 가장 잘 건 게 것 거 그리고 또 평균 겨우 다 더 한 그 이 저 좀 막 뭐 음 어 자 네 그런데 근데 그래서 사실 저는 제가 저희 저희는 우리는 우리가 여기 있는 무슨 정말 진짜 아주 매우 약간 하루 하루에 월 매일 전체 합쳐서 모두 원래'.split(' '));
  const verbish = w => /(린|된|한|던|할|될|인|는데|었는데|았는데|지만|니까|해서|어서|아서|면|며|고|다가|었|았)$/.test(w) && w.length > 1 && !/(노인|기한|시한|사면|화면|라면|냉면|광고|사고|창고|참고)$/.test(bare(w));

  const ADV = new Set('우리 결국 많이 계속 다시 바로 특히 아마 그냥 이미 드디어 따로 같이 함께 역시 참고로'.split(' '));
  function labelOf(gap) {                       // 숫자 앞의 말에서 막대 이름과 제목을 고른다
    const time = timeOf(gap), ws = gap.split(/\s+/).filter(Boolean);
    const nouns = ws.map((w, i) => ({ w, b: bare(w), i })).filter(x => !NOISE.has(x.w) && !NOISE.has(x.b) && !verbish(x.w) && !timeOf(x.w) && x.b.length > 0);
    const pick = nouns.find(x => /[은는]$/.test(x.w) && x.b !== x.w) || nouns.find(x => /[이가]$/.test(x.w) && x.b !== x.w) || nouns[nouns.length - 1];
    const pre = pick && nouns.find(x => x.i === pick.i - 1 && x.w === x.b && x.w.length > 1 && !ADV.has(x.w));
    const topic = pick ? (pre && time ? pre.b + ' ' : '') + pick.b : '';
    const per = /(^|\s)하루(에)?\s/.test(gap + ' ') ? '하루 ' : /(^|\s)한 달(에)?\s/.test(gap + ' ') ? '한 달 ' : '';
    return time ? { label: time, title: topic ? per + topic : '' } : { label: topic, title: '' };
  }

  // ── 말끝을 화면 글로: "늘었습니다" → "늘었다", "이야기입니다" → "이야기"
  const ADJ = /(중요|필요|가능|불가능|간단|불편|편|행복|다양|특별|강력|완벽|심각|충분|부족|비슷|정확|확실|분명|위험|안전|조용|복잡|건강|유명|단순|똑똑|답답|미안|솔직|당연|이상|신기|따뜻|깨끗|시원|피곤|대단|착|못|급|친절|훌륭)하$/;
  const polite = stem => {                       // 받침 없는 어간 + 다
    if (/하$/.test(stem)) return ADJ.test(stem) ? stem + '다' : stem.slice(0, -1) + '한다';
    if (/(크|싸|빠르|다르|아니|예쁘|나쁘|바쁘|아프|느리|이르|쓰리|기쁘|슬프|비싸)$/.test(stem)) return stem + '다';
    return stem.slice(0, -1) + setFin(last(stem), N_) + '다';
  };
  const KEEPEND = /(감사합니다|고맙습니다|안녕하세요|축하합니다|사랑합니다|부탁드립니다|환영합니다)$/;
  function plain(s, clause = false) {
    s = s.trim().replace(/[.,!…]+$/, '');
    if (KEEPEND.test(s) || /[?？]$/.test(s)) return s;
    if (/(까요|나요|ㄴ가요|는가요|은가요|인가요|을까|ㄹ까|는가)$/.test(s)) return s + '?';
    let m;
    if ((m = s.match(/^(.*[가-힣])(?:이었습니다|이었어요|이었는데요?|이었죠|이었거든요|이었고요?)$/)) && fin(last(m[1])) > 0) return m[1];
    if (/아닙니다$|아니에요$|아니죠$|아니거든요$/.test(s)) return s.replace(/(아닙니다|아니에요|아니죠|아니거든요)$/, '아니다');
    if (/(겁니다|거예요|거에요)$/.test(s)) return s.replace(/(겁니다|거예요|거에요)$/, '것');
    if ((m = s.match(/^(.*[가-힣A-Za-z0-9%])(?:입니다|이에요|예요|에요|이죠|이거든요|이네요|인데요|이고요|이구요)$/))) return m[1];
    if (clause && (m = s.match(/^(.*[가-힣])이고$/)) && fin(last(m[1])) > 0) return m[1];
    if ((m = s.match(/^(.*[가-힣])(?:습니다|어요|죠|지요|거든요|는데요|네요|고요|구요|더라고요|더라구요)$/)) && fin(last(m[1])) === SS_) return m[1] + '다';
    if (clause && (m = s.match(/^(.*[가-힣])(?:고|는데)$/)) && fin(last(m[1])) === SS_) return m[1] + '다';
    if (/지 않습니다$/.test(s)) return s.replace(/않습니다$/, /(좋|싫|많|크|쉽|어렵|높|낮|중요하|필요하|간단하|나쁘|예쁘|비싸|싸)지 않습니다$/.test(s) ? '않다' : '않는다');
    if (/습니다$/.test(s)) return s.replace(/습니다$/, '다');
    if ((m = s.match(/^(.*[가-힣])니다$/)) && fin(last(m[1])) === B_) return polite(m[1].slice(0, -1) + setFin(last(m[1]), 0));
    if (/해요$/.test(s)) return polite(s.replace(/해요$/, '하'));
    if (/돼요$|되요$/.test(s)) return s.replace(/(돼요|되요)$/, '된다');
    if ((m = s.match(/^(.*[가-힣])는데요$/))) return /[있없]$/.test(m[1]) ? m[1] + '다' : fin(last(m[1])) > 0 ? m[1] + '는다' : polite(m[1]);
    if ((m = s.match(/^(.*[가-힣])(?:거든요|네요|더라고요|더라구요)$/))) return m[1] + '다';
    if ((m = s.match(/^(.*[가-힣])(?:죠|지요)$/))) return m[1] + '다';
    if ((m = s.match(/^(.*[가-힣])[아어]요$/)) && fin(last(m[1])) > 0) return m[1] + '다';
    if (clause && (m = s.match(/^(.*[가-힣])고$/)) && !/(광고|사고|창고|참고|최고|재고|보고|냉장고)$/.test(s)) return m[1] + '다';
    return s;
  }

  const LEAD = /^(?:(?:우?와|음+|어+|아+|그|저기|자|네|이제|그러니까|그니까|근데|그런데|그리고|그래서|그래 가지고|사실은?|일단|뭐|막|좀|여러분|안녕하세요|안녕하십니까|반갑습니다|오늘은|그럼|그러면|아무튼|어쨌든|솔직히|저는)[,.]?\s+)+/;
  const MID = /\s(?:음+|어+|막|뭐랄까|그러니까|이제|약간 좀)(?=\s)/g;
  const clean = s => (' ' + s).replace(MID, ' ').trim().replace(LEAD, '').replace(/\s+/g, ' ').trim();

  function headline(raw, max = 17) {
    const s = clean(raw);
    if (s.replace(/\s/g, '').length > max) {
      const ws = s.split(' ');
      for (let i = ws.length - 2; i >= 1; i--) {
        if (/(는데|은데|지만|니까|어서|아서|해서|라서|면서|다가|으면|하면|되면|려면|하고|했고|었고|았고|이고)$/.test(ws[i])) {
          const tail = ws.slice(i + 1).join(' ');
          if (tail.replace(/\s/g, '').length >= 4) return { kicker: ws.slice(0, i + 1).join(' '), text: plain(tail) };
        }
      }
    }
    return { kicker: '', text: plain(s) };
  }
  function keyword(text) {                       // 화면에서 색을 줄 낱말 하나
    const ws = text.replace(/[?]/g, '').split(' ');
    const no = ws.indexOf('아니라'); if (no >= 0 && ws[no + 1]) return no + 1;
    const n = ws.findIndex(w => /\d/.test(w)); if (n >= 0) return n;
    if (!/다$/.test(ws[ws.length - 1]) && !/\?$/.test(text)) return ws.length - 1;
    const o = ws.findIndex(w => /[을를]$/.test(w) && bare(w) !== w); if (o >= 0) return o;
    const j = ws.findIndex((w, i) => i < ws.length - 1 && /[이가은는]$/.test(w) && bare(w) !== w && !NOISE.has(w)); if (j >= 0) return j;
    return ws.length - 1;
  }

  // ── 말을 문장으로 나누기 (음성 인식 결과에는 마침표가 없다)
  const END = /(니다|[어아해돼예에려져]요|죠|지요|네요|거든요|는데요|까요|나요|가요|세요|게요|고요|구요)[.,!?…]*$/;
  const ORD = [/^첫\s?번째|^첫째/, /^두\s?번째|^둘째/, /^세\s?번째|^셋째/, /^네\s?번째|^넷째/, /^다섯\s?번째|^다섯째/, /^여섯\s?번째|^여섯째/, /^일곱\s?번째|^일곱째/];
  const MARK = /(?:^|\s)(?=(?:첫|두|세|네|다섯|여섯|일곱)\s?번째|첫째|둘째|셋째|넷째|다섯째|여섯째|일곱째|마지막으로|마지막은)/;
  // "방금 거 지워 줘": 바로 앞에 한 말을 없던 것으로 한다. 뒤에 이어 말한 것은 살린다
  const UNDO = /(?:방금|아까|바로 앞)\s?(?:한\s?)?(?:거|것|건|꺼|말|장)?(?:은|는|를|을)?\s?(?:다\s)?(?:지우|지워|취소|빼)(?:고|자|줘|주세요|\s주세요|\s줘|해|해\s?줘|해\s?주세요|하고|\s줄래|\s줄래요)?[.,!?]*(?=\s|$)/;
  function cut(utts) {
    const keep = [];
    utts.forEach((u, ui) => {
      let t = u.replace(/\s+/g, ' ').trim(), m;
      while ((m = t.match(UNDO))) { const own = clean(t.slice(0, m.index)); if (!own || /아니/.test(own) || own.replace(/\s/g, '').length < 6) keep.pop(); t = t.slice(m.index + m[0].length).trim(); }
      if (t) keep.push([ui, t]);
    });
    return keep;
  }
  function sentences(utts) {
    const joined = [];
    for (const [ui, t] of cut(utts)) {
      const p = joined[joined.length - 1]?.t;
      const hang = p && !END.test(p) && /(은|는|이|가|을|를|에|의|와|과|도|로|고|서|데|면|니까|지만|며|번째|첫째|둘째|셋째|넷째|으로)$/.test(p);
      if (hang) joined[joined.length - 1].t = p + ' ' + t; else joined.push({ t, ui });
    }
    const out = [];
    for (const { t: j, ui } of joined) {
      let cur = [], no = 0;
      const flush = () => { if (cur.length) for (const x of cur.join(' ').split(MARK)) if (x.trim()) out.push({ id: `u${ui}.${no++}`, raw: x.trim() }); cur = []; };
      for (const w of j.split(' ')) { cur.push(w); if (END.test(w) || /[.!?]$/.test(w)) flush(); }
      flush();
    }
    return out;
  }

  const COUNT = { 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7 };
  const WORD = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱'];
  function declared(s) {
    const m = s.match(/(?:(\S+)\s)?(?:(?:딱|모두|총|크게|바로)\s)?(두|세|네|다섯|여섯|일곱|[2-7])\s?가지(?:\s(\S+))?/); if (!m) return null;
    const n = COUNT[m[2]] || +m[2];
    const ok = w => w && !NOISE.has(w) && !LEAD.test(w + ' ') && !verbish(w) && !/^(있|입|이|정도|예)/.test(w) && !END.test(w);
    const noun = m[1] && !NOISE.has(m[1]) && !verbish(m[1]) && !END.test(m[1]) ? bare(m[1]) : ok(m[3]) ? bare(m[3]) : '';
    return { n, title: `${noun ? noun + ' ' : ''}${WORD[n]} 가지` };
  }
  const NEXT = { 작년: '올해', 재작년: '올해', '지난 달': '이번 달', '지난 주': '이번 주', 어제: '오늘', 예전: '지금', 옛날: '지금', 처음: '지금' };
  const sameUnit = (a, b) => a === b || (!a && b === '원') || (!b && a === '원');
  const UP = /(늘|증가|올랐|올라|커졌|많아|성장|높아|뛰었)/, DOWN = /(줄|감소|떨어|내려|내렸|낮아|적어)/;

  function compose(utts) {
    const scenes = []; let list = null;
    const push = s => { s.src = [s.id]; scenes.push(s); return s; };
    sentences(utts).forEach(({ raw, id }) => {
      const top = scenes[scenes.length - 1], say = raw;
      const c = clean(raw); if (c.replace(/\s/g, '').length < 2 || /^(안녕하세요|반갑습니다|네|자)$/.test(c)) return;

      // 1) 목록의 몇 번째 항목인가
      let k = ORD.findIndex(r => r.test(c)), rest = c;
      if (k >= 0) rest = c.replace(ORD[k], ''); else if (list && /^마지막(으로|은)/.test(c)) { k = list.n - 1; rest = c.replace(/^마지막(으로|은)/, ''); }
      if (k >= 0 && (list || (k === 0 && /^(로|는|은|\s|$)/.test(rest)))) {
        rest = rest.replace(/^(로|는|은)(?=\s|$)/, '').replace(/^\s*(이유|방법|비결|장점|단점|문제|특징|원칙|단계|조건)(는|은)\s/, '').trim();
        if (!list) list = { n: 1, title: '', items: [] };
        list.n = Math.max(list.n, k + 1);
        list.items[k] = { text: rest ? plain(clean(rest), true) : '', sub: '' }; list.at = k;
        if (top && top.list === list) { top.say += ' ' + say; top.src.push(id); return; }
        push({ id, kind: 'list', list, say }); return;
      }
      // 2) "세 가지" 선언
      const dec = declared(c);
      if (dec) { list = { ...dec, items: [], at: -1 }; push({ id, kind: 'list', list, say }); return; }

      // 3) 숫자
      const all = nums(c), main = all.filter(n => all.filter(o => sameUnit(o.unit, n.unit)).length === Math.max(...all.map(x => all.filter(o => sameUnit(o.unit, x.unit)).length)));
      const vals = main.filter(n => sameUnit(n.unit, main[main.length - 1].unit));
      const ratio = vals.find(n => n.unit === '배') || (vals.length === 1 && vals[0].unit === '%' && (UP.test(c) || DOWN.test(c)) ? vals[0] : null);
      const open = top && (top.kind === 'number' || top.kind === 'chart') ? top : null;
      if (ratio && (vals.length === 1)) {
        const text = ratio.unit === '배' ? fmt(ratio.value, '배') : (DOWN.test(c) ? '−' : '+') + fmt(ratio.value, '%');
        if (open && open.kind === 'chart' && !open.ratio) { open.badge = text; open.say += ' ' + say; open.src.push(id); return; }
        const base = c.match(/(\S+(?:\s(?:달|주))?)보다/);
        if (base) {
          const from = timeOf(base[1]) || bare(base[1]), lab = labelOf(c.slice(0, ratio.start).replace(/\S+보다/, ''));
          const to = NEXT[from] || lab.label || '지금', topic = NEXT[from] ? lab.label : '';
          const to_v = ratio.unit === '배' ? ratio.value : DOWN.test(c) ? 100 - ratio.value : 100 + ratio.value;
          push({ id, kind: 'chart', ratio: true, unit: ratio.unit === '배' ? '배' : '', title: topic, badge: text, bars: [{ label: from, value: ratio.unit === '배' ? 1 : 100 }, { label: to, value: to_v }], say });
          return;
        }
      }
      if (vals.length) {
        const unit = vals.find(v => v.unit)?.unit || '';
        const got = vals.map((v, x) => ({ value: v.value, ...labelOf(c.slice(x ? vals[x - 1].end : 0, v.start).replace(x ? /^\S*/ : /^$/, '')) }));
        const title = got.map(g => g.title).find(Boolean) || '';
        const move = vals.length === 2 && /^(에서|으로부터)/.test(c.slice(vals[0].end));
        if (move && !got[1].label) { if (!title && got[0].label && !timeOf(got[0].label)) got.t = got[0].label; got[0].label = '전'; got[1].label = '후'; }
        const named = got.filter(g => g.label), uniq = new Set(named.map(g => g.label)).size === named.length;
        const bars = named.map(({ label, value }) => ({ label, value }));
        const other = open && title && open.title && open.title !== title;
        if (other && open.bars.length === 1 && bars.length === 1 && open.bars[0].label === bars[0].label && sameUnit(open.unit, unit)) {
          open.kind = 'chart'; open.bars = [{ label: open.title, value: open.bars[0].value }, { label: title, value: bars[0].value }]; open.title = bars[0].label; open.unit ||= unit; open.say += ' ' + say; open.src.push(id); return;
        }
        const apart = other && !open.title.endsWith(title) && !title.endsWith(open.title);
        if (open && !apart && !open.ratio && sameUnit(open.unit, unit) && bars.length === vals.length && open.bars.length && open.bars.every(b => b.label)) {
          for (const b of bars) { const e = open.bars.find(x => x.label === b.label); if (e) e.value = b.value; else if (open.bars.length < 8) open.bars.push(b); }
          if (open.bars.length > 1) { open.kind = 'chart'; open.title ||= title; open.unit ||= unit; }
          open.say += ' ' + say; open.src.push(id); return;
        }
        if (bars.length >= 2 && bars.length === vals.length && uniq) { push({ id, kind: 'chart', unit, title: got.t || title, bars, say }); return; }
        const v = vals[vals.length - 1], g = got[got.length - 1];
        push({ id, kind: 'number', unit, title, bars: [{ label: g.label, value: v.value }], line: headline(c, 99).text, say }); return;
      }
      // 4) 목록 중간의 덧붙이는 말
      const h = headline(c);
      if (top && list && top.list === list && list.at >= 0 && list.items.filter(x => x?.text).length < list.n && !list.items[list.at].sub && !h.text.endsWith('?')) {
        list.items[list.at].sub = h.text; top.say += ' ' + say; top.src.push(id); return;
      }
      // 5) 큰 글자
      push({ id, kind: 'hero', ask: /\?$/.test(h.text), kicker: h.kicker, text: h.text, key: keyword(h.text), say });
    });
    return scenes.map(s => (s.kind === 'list' ? { ...s, title: s.list.title, n: s.list.n, at: s.list.at, items: Array.from({ length: s.list.n }, (_, i) => s.list.items[i] || { text: '', sub: '' }) } : s));
  }
  return { compose, sentences, nums, fmt, plain, headline, bare, clean, fin };
})();
if (typeof module !== 'undefined') module.exports = Engine;
