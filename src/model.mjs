// 저장한 자료(GenRank.com, 공고)를 화면 자료로 엮는다.
const stageName = (label) => /특별|기관추천/.test(label) ? '특별공급' : /^일반공급|우선공급/.test(label) ? '일반공급' : /순위/.test(label) ? label : '접수';
// 같은 날짜의 단계는 한 줄로 합친다. '1순위 해당지역'과 '1순위 기타지역'이 같은 날이면 '1순위'.
export const stages = (list) => {
  const by = new Map();
  for (const w of list) { const k = `${w.start}~${w.end}`; if (!by.has(k)) by.set(k, { start: w.start, end: w.end, set: new Set() }); by.get(k).set.add(stageName(w.label)); }
  return [...by.values()].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end)).map(({ start, end, set }) => {
    let names = [...set];
    for (const n of ['1순위', '2순위']) if (names.filter((v) => v.startsWith(n)).length > 1) names = [...new Set(names.map((v) => (v.startsWith(n) ? n : v)))];
    if (names.length === 1 && names[0] === '2순위 해당지역') names = ['2순위'];
    return { label: names.join('·'), start, end };
  });
};
const SPECIAL = /신혼부부특별/;
export const view = (x, today, only) => {
  const w = x.windows.filter((v) => !only || only.test(v.label)), next = w.filter((v) => v.end >= today), use = next.length ? next : w;
  return {
    id: only ? `${x.id}:special` : x.id, name: x.name, spot: x.spot, source: x.source, kind: x.kind, url: x.url, on: x.announced, ...(x.note && { note: x.note }), ...(x.wait && { wait: true }),
    start: use.map((v) => v.start).sort()[0], end: use.map((v) => v.end).sort().pop(),
    stages: only ? [{ label: '신혼부부 특별공급', start: use[0].start, end: use[0].end }] : stages(use),
  };
};
export const soon = (a, b) => a.stages[0].end.localeCompare(b.stages[0].end) || a.end.localeCompare(b.end); // 바로 다음 단계의 마감이 빠른 순서

// AI 가 말한 이름을 주소에서 찾는 규칙으로 바꾼다. 적어 둔 규칙이 없으면 '…시·군·구'로 끝나는 이름만 찾는다.
export const rule = (name, areas) => {
  const r = areas[name], last = name.split(' ').pop();
  if (!r && !/^[가-힣]{2,}[시군구]$/.test(last)) return null;
  const seoul = Boolean(r?.gu) || Boolean(r && /구$/.test(name));
  return {
    name, page: r?.page || `area-${Buffer.from(name).toString('hex')}`, seoul, gu: r?.gu || (seoul ? name : null),
    find: new RegExp(r?.find || (seoul ? `서울특별시 ${name}` : `(^|[\\s\\n])${last}(?=\\s|$)`)), dong: r?.dong ? new RegExp(r.dong) : null,
  };
};
export const areaNotices = (r, notices, today) => {
  const hit = [];
  for (const x of notices) {
    if (x.gu) { // 서울 전체에서 모집하는 공고: 원문에서 확인한 구와 동으로 맞춘다
      if (!r.gu || !x.gu.includes(r.gu)) continue;
      const dong = (x.places[r.gu] || []).filter((d) => !r.dong || r.dong.test(d));
      if (r.dong && !dong.length) continue;
      hit.push({ ...view(x, today), spot: `서울 ${r.gu} ${dong.join(', ')}`.trim() });
    } else if (r.find.test(`${x.fullName}\n${x.address}`)) hit.push(view(x, today));
  }
  return {
    items: hit.filter((v) => v.end >= today).sort(soon),
    past: hit.filter((v) => v.end < today).sort((a, b) => b.end.localeCompare(a.end) || b.start.localeCompare(a.start)),
    // 서울 어디인지 아직 확인하지 못한 공고가 있으면 0건이라고 단정하지 않는다
    unsure: r.seoul ? notices.filter((x) => x.unplaced && x.region === '서울' && x.windows.some((w) => w.end >= today)).length : 0,
  };
};
const NEAR = ['서울', '경기', '인천'];
export const nearby = (pick, notices, today) => notices.filter((x) => NEAR.includes(x.region) && x.windows.some((w) => w.end >= today)).flatMap((x) => {
  if (pick === 'all' || x.who.includes(pick)) return [view(x, today)];
  return pick === 'newlywed' && x.windows.some((w) => SPECIAL.test(w.label) && w.end >= today) ? [view(x, today, SPECIAL)] : [];
}).sort(soon);

export const picks = (g, areas) => g.areas.filter(([name]) => rule(name, areas)).slice(0, 3); // 질문마다 화면에 거는 동네
// 한 번 화면을 만든 동네는 순위에서 빠져도 이름을 남긴다. 주소와 달력 구독이 끊기지 않게 하려는 것이다
export const remember = (areas, ...sets) => [...new Map(sets.flatMap((s) => [...(s?.kept || []), ...Object.values(s?.questions || {}).flatMap((g) => picks(g, areas).map(([name, slug]) => [name, slug]))]))];
const lit = (g, by) => g.ai && by ? g.ai.map((m, i) => [by[i] || 0, m.trials]) : null; // AI 마다 [동네를 말한 답, 물은 답]
export const model = ({ genrank, notices, questions, areas }) => {
  const today = notices.checked, pages = new Map(), dropped = [];
  const qs = questions.map((q) => {
    const g = genrank.questions[q.genrank], picked = [], skipped = [];
    for (const [name, slug, n, by] of g.areas) {
      if (picked.length === 3) break;
      const r = rule(name, areas);
      if (!r) { skipped.push(name); dropped.push(`${q.label}: ${name}`); continue; }
      if (!pages.has(r.page)) pages.set(r.page, { name, page: r.page, slug, seoul: r.seoul, ...areaNotices(r, notices.notices, today), asked: [] });
      pages.get(r.page).asked.push({ q: q.id, n, said: lit(g, by) });
      picked.push({ page: r.page, n, by });
    }
    if (!picked.length) throw new Error(`한국 동네가 하나도 없는 질문: ${q.label}`);
    return { id: q.id, label: q.label, text: q.text, slug: q.genrank, pick: q.pick, week: g.week || genrank.week, trials: g.trials, answers: g.answers, talk: g.talk, dated: g.dated, ai: g.ai, areas: picked, skipped, near: nearby(q.pick, notices.notices, today),
      // 주택형을 아직 보지 못한 LH 임대 공고는 신혼·청년 목록에서 빠지므로 몇 건인지 알린다
      untyped: q.pick === 'all' ? 0 : notices.notices.filter((x) => x.untyped && !x.who.includes(q.pick) && NEAR.includes(x.region) && x.windows.some((w) => w.end >= today)).length };
  });
  for (const [name, slug] of genrank.kept || []) {
    const r = rule(name, areas);
    if (!r || pages.has(r.page)) continue;
    const asked = questions.flatMap((q) => genrank.questions[q.genrank].areas.filter(([v]) => v === name).map(([, , n, by]) => ({ q: q.id, n, said: lit(genrank.questions[q.genrank], by) })));
    pages.set(r.page, { name, page: r.page, slug, seoul: r.seoul, ...areaNotices(r, notices.notices, today), asked });
  }
  // 붙여 넣은 답의 동네를 찾을 때 쓴다: 서울·경기·인천에 남은 청약과 주소, 그 동네를 말한 AI 답
  const open = notices.notices.filter((x) => NEAR.includes(x.region) && x.windows.some((w) => w.end >= today)).map((x) => ({ ...view(x, today), at: x.gu ? x.gu.flatMap((g) => (x.places[g]?.length ? x.places[g] : ['']).map((d) => `서울특별시 ${g} ${d}`)).join('\n') : `${x.fullName}\n${x.address}`, ...(x.unplaced && { lost: x.region }) })).sort(soon);
  const heard = {};
  for (const q of questions) { const g = genrank.questions[q.genrank]; for (const [name, slug, n, by] of g.areas) if (!heard[name] || heard[name].n < n) heard[name] = { slug, n, said: lit(g, by) }; }
  return { open, heard, readAt: genrank.readAt, checked: today, week: genrank.week, since: notices.since, failed: { genrank: genrank.failed || null, notices: notices.failed || null }, questions: qs, areas: Object.fromEntries(pages), dropped };
};
