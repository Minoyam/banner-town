// 저장한 자료를 다시 받는다. 3초가 넘으면 늦어진다고 알리고, 15초가 넘거나 응답이 잘못되면 던진다.
export const get = async (url, onSlow) => {
  const timer = setTimeout(onSlow, 3000);
  try {
    const res = await fetch(url, { cache: 'no-cache', signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`자료 ${res.status}`);
    return await res.json();
  } finally { clearTimeout(timer); }
};
// 한 줄 알림. 다시 할 일이 있으면 단추를 붙인다.
export const say = (el, words, retry) => {
  el.textContent = words;
  if (!retry) return;
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = '다시 확인'; b.onclick = retry;
  el.append(' ', b);
};
