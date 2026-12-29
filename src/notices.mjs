// 청약홈·LH 공고를 화면에 쓰는 한 가지 모양으로 바꾼다. SH 공고는 이용 허락을 확인하지 못해 넣지 않는다.
const SKIP = /사전청약당첨자|협의양도인/; // 정해진 사람만 넣는 단계
const windows = (x) => {
  const s = x.schedule || {}, out = [];
  const add = (label, w) => w && (w.start || w.end) && out.push({ label, start: w.start || w.end, end: w.end || w.start });
  (x.receptions || []).forEach((r) => add(r.label, r));
  add('특별공급', s.special);
  for (const [k, n] of [['firstPriority', '1순위'], ['secondPriority', '2순위']]) for (const [g, t] of [['local', ' 해당지역'], ['gyeonggi', ' 경기'], ['other', ' 기타지역']]) add(n + t, s[k]?.[g]);
  if (!out.length) add('접수', s.application);
  return out.filter((w) => !SKIP.test(w.label));
};
const isSale = (x) => x.source === 'HOME' ? !/임대/.test(x.houseType + x.name) : /분양/.test(x.houseType);
export const tidy = (n) => n.replace(/^(\[정정공고\]|\[서울지역본부\])\s*/, '').replace(/\(20\d\d\.\s?\d+\.\s?\d+\.?\)/, '').replace(/\s*(예비)?입주자\s*모집(\s*공고.*)?$/, '').replace(/_?\(공임(\d+년)\)/, ' 공공임대($1)').replace(/\(([^()]{16,})\)/g, (_, s) => { const b = s.match(/[A-Z]+-?\d+\s*(블록|BL)/); return b ? ` ${b[0]}` : ''; }).replace(/\s*입주자모집공고.*$/, '').trim();
// '서울 중랑구 망우동' 처럼 시·도 짧은 이름 + 시군구 + 동. 여러 곳이면 모두 적는다.
export const spot = (region, address) => {
  const one = (line) => {
    const gu = [...line.matchAll(/(?<=\s)[가-힣]+[시군구](?=\s)/g)].map((m) => m[0]).filter((n) => !n.endsWith('지구')).slice(0, 2);
    const dong = line.match(/(?<=[\s(])[가-힣]+\d*[동리](?=[\s,)\d]|$)/)?.[0] || line.match(/[가-힣]+동\d가/)?.[0] || line.match(/(?<=\s)[가-힣]+[읍면](?=\s)/)?.[0] || '';
    return [...gu, dong].filter(Boolean).join(' ');
  };
  return [region, [...new Set((address || '').split('\n').map(one).filter(Boolean))].join(', ')].filter(Boolean).join(' ');
};
const blockKey = (x) => { const m = x.name.replace(/\s/g, '').match(/([가-힣]{2,4}?)\d*(?:지구)?([A-Z]+-?\d+)(?:블록|BL)/); return m && isSale(x) ? m[1] + m[2].replace('-', '') : null; };

export const normalize = (raw, { places = [], types = [], myhome = [] } = {}) => {
  const place = new Map(places.map((p) => [p.externalId, p])), type = new Map(types.map((t) => [t.externalId, t]));
  const all = (raw.data || raw).announcements.filter((x) => (x.source === 'HOME' || x.source === 'LH') && !/오피스텔/.test(x.name));
  for (const m of myhome) all.push({
    source: 'MYHOME', externalId: m.externalId, name: m.name, title: m.title, houseType: '임대주택', region: { name: m.region }, address: m.address, note: m.note, for: m.for,
    receptions: [{ label: '접수', start: m.start, end: m.end }], schedule: { announcement: m.announcement }, announcementUrl: `https://www.myhome.go.kr/hws/portal/sch/selectRsdtRcritNtcDetailView.do?pblancId=${m.externalId}`,
  });
  // 같은 단지가 LH 와 청약홈에 함께 올라왔으면 단계가 자세한 LH 를, 한 곳에 여러 번 올라왔으면 최근 공고와 정정 공고를 쓴다
  const day = (x) => x.schedule?.announcement || '', fixed = (x) => Number(x.name.includes('정정'));
  all.sort((a, b) => (b.source === 'LH') - (a.source === 'LH') || day(b).localeCompare(day(a)) || fixed(b) - fixed(a));
  // 블록이 같아도 공고일이 14일 넘게 떨어졌으면 잔여 세대처럼 따로 낸 공고다
  const near = (a, b) => !a || !b || Math.abs(Date.parse(a) - Date.parse(b)) <= 14 * 864e5;
  const seen = new Set(), blocks = new Map(), out = [];
  for (const x of all) {
    const key = x.source + tidy(x.name) + (x.address || ''), block = blockKey(x);
    if (seen.has(key) || (block && blocks.get(block)?.some((b) => b.source !== x.source && near(day(b), day(x))))) continue;
    seen.add(key);
    if (block) blocks.set(block, [...(blocks.get(block) || []), x]);
    const w = windows(x);
    if (!w.length) continue;
    // 지역이 '전국'으로 온 공고는 이름에 적힌 곳으로 본다
    const region = x.region?.name === '전국' ? (/서울지역본부/.test(x.name) ? '서울' : x.name.match(/(경기|인천)(?=도|광역시)/)?.[0] || '전국') : x.region?.name || '';
    const t = type.get(x.externalId), p = place.get(x.externalId), who = new Set(x.for || []);
    if (/신혼|신생아/.test(x.name) || t?.newlywed.length) who.add('newlywed');
    if (/청년|기숙사/.test(x.name) && !x.for || t?.youth.length) who.add('youth');
    out.push({
      id: `${x.source}:${x.externalId}`, source: { HOME: '청약홈', LH: 'LH', MYHOME: '마이홈' }[x.source], kind: isSale(x) ? '분양' : '임대', name: x.title || tidy(x.name), fullName: x.name,
      region, spot: spot(region, x.address), address: x.address || '', ...(p && { places: p.dong, gu: p.gu }), ...(!x.address && !p && { unplaced: true }),
      ...(x.source === 'LH' && !isSale(x) && !t && { untyped: true }), ...(x.note && { note: x.note }), ...(/예비\s*입주자/.test(x.name) && { wait: true }),
      who: [...who], windows: w, announced: x.schedule?.announcement || null, url: x.announcementUrl,
    });
  }
  return out;
};
