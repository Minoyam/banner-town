// GenRank.com API v2 에서 질문 5개의 답을 읽어, 화면에 쓰는 숫자만 남긴다. 답 원문은 저장하지 않는다.
// 쓰는 경로: GET /runs, GET /questions/results (https://www.genrank.com/api/v2/docs.md)
const BASE = 'https://www.genrank.com/api/v2';

// 접수일을 알려 준 답: 청약, 접수 같은 말 앞뒤 40자 안에 날짜가 있다. 연도까지 적힌 날짜가 측정 주보다 앞이면 지난 일이라 세지 않는다.
// 헷갈리는 답은 세는 쪽으로 둔다. "접수일을 알려 준 답이 적다"는 말이 부풀려지지 않게 하려는 것이다.
const WORD = /청약|접수|모집\s*공고|특별\s*공급|입주자\s*모집/g;
const DATES = [
  /(?:(20\d\d)\s*년\s*)?(\d{1,2})\s*월\s*(\d{1,2})(?:\s*[-–~]\s*\d{1,2})?\s*일/g,
  /(20\d\d)\s*[-./]\s*(\d{1,2})\s*[-./]\s*(\d{1,2})/g,
  /(?<![\d./])()(0?[1-9]|1[0-2])[./]\s?(0?[1-9]|[12]\d|3[01])\.?\s*(?:\([월화수목금토일]\)|부터|까지|접수|마감|[-–~]\s*\d{1,2}[./]\s?\d{1,2}(?!\d|\s*(?:대|배|%|억|만)))/g,
  /(?:접수|청약|신청)\s*(?:일정|기간|일)?\s*(?:[:：]|은|는)\s*()(0?[1-9]|1[0-2])[./]\s?(0?[1-9]|[12]\d|3[01])(?![\d/%]|\s*(?:대|배|억|만))/g,
  /()()(\d{1,2})\s*일\s*(?:부터|까지)/g,
  /(?:이번|다음)\s*달\s*()()(\d{1,2})\s*일/g,
];
export const saysDate = (text, week = '') => {
  const t = String(text ?? '').replace(/\s+/g, ' '), words = [...t.matchAll(WORD)];
  return DATES.flatMap((re) => [...t.matchAll(re)]).some((m) => {
    if (m[1] && [m[1], m[2].padStart(2, '0'), m[3].padStart(2, '0')].join('-') < week) return false;
    return words.some((w) => w.index < m.index ? m.index - (w.index + w[0].length) <= 40 : w.index - (m.index + m[0].length) <= 40);
  });
};

export const FORMAT = 2; // 저장하는 모양이 바뀌면 올린다. 옛 모양이면 같은 주라도 다시 받는다
export const summarize = (r) => {
  const cells = r.cells_4w?.cells || [];
  const answers = (r.responses || []).filter((a) => a.status === 'ok' && a.week_start === r.week_start);
  const label = new Map((r.models || []).map((m) => [m.model_id, m.name]));
  const order = [...new Set([...label.keys(), ...cells.map((c) => c.model_id), ...answers.map((a) => a.model_id)])];
  const trials = new Map(), count = new Map(), rank = new Map(), each = new Map(); // each: 동네마다 AI 별로 나온 횟수
  for (const c of cells) {
    trials.set(c.model_id, Math.max(trials.get(c.model_id) || 0, c.trials || 0));
    if (!c.mentions) continue;
    count.set(c.entity_id, (count.get(c.entity_id) || 0) + c.mentions);
    each.set(c.entity_id, (each.get(c.entity_id) || new Map()).set(c.model_id, c.mentions));
    const k = rank.get(c.entity_id) || { sum: 0, n: 0 };
    if (c.mean_rank != null) { k.sum += c.mean_rank * c.mentions; k.n += c.mentions; }
    rank.set(c.entity_id, k);
  }
  const mean = (id) => { const k = rank.get(id); return k?.n ? k.sum / k.n : Infinity; };
  const known = new Map((r.entities || []).map((e) => [e.id, e]));
  const areas = [...count].filter(([id]) => known.has(id))
    .sort((a, b) => b[1] - a[1] || mean(a[0]) - mean(b[0])) // 많이 나온 순서. 같으면 답에서 앞에 나온 쪽
    .slice(0, 20).map(([id, n]) => [known.get(id).name, known.get(id).slug, n, order.map((m) => each.get(id).get(m) || 0)]);
  // AI 마다: 4주 동안 물은 횟수, 이번 주 답이 접수일을 알려 줬는지(1, 0, 답이 없으면 null)
  const ai = order.map((m) => { const a = answers.find((v) => v.model_id === m); return { name: label.get(m) || m, trials: trials.get(m) || 0, dated: a ? Number(saysDate(a.response_text, r.week_start)) : null }; });
  return { week: r.week_start, trials: [...trials.values()].reduce((a, b) => a + b, 0), answers: answers.length, dated: answers.filter((a) => saysDate(a.response_text, r.week_start)).length, ai, areas };
};

export const readGenrank = async ({ key, slugs, saved, today, usable = () => true, call = fetch }) => {
  const get = async (path) => {
    const res = await call(`${BASE}${path}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`GenRank API ${res.status} ${(await res.json().catch(() => ({}))).code || ''}`.trim());
    return res.json();
  };
  const done = (await get('/runs?language=ko&weeks=4')).runs.filter((r) => r.status === 'completed' && r.scope === 'national').map((r) => r.week_start).sort().pop();
  if (saved?.how === 'api' && saved.format === FORMAT && saved.week === done) return saved; // 같은 주면 저장한 것을 그대로 쓴다
  const body = await get(`/questions/results?language=ko&slugs=${slugs.join(',')}`);
  if (body.missing?.length) throw new Error(`GenRank 질문을 찾지 못함: ${body.missing.join(', ')}`);
  const out = { week: null, readAt: today, how: 'api', format: FORMAT, questions: {} };
  for (const r of body.results) { if (r.week_start > (out.week || '')) out.week = r.week_start; out.questions[r.question.slug] = summarize(r); }
  // 온전하지 않은 응답이 저장한 자료를 덮지 않게 한다
  for (const s of slugs) { const q = out.questions[s]; if (!q?.answers || !q.trials || !q.areas.some(([name]) => usable(name))) throw new Error(`GenRank 답이 비어 있음: ${s}`); }
  if (out.week < (saved?.week || '')) throw new Error(`GenRank 측정 주가 맞지 않음: ${out.week}`);
  return out;
};
