/* Firebase: Google sign-in and songs shared between devices. The config is public by design;
   access is limited by the Firestore rules. Songs stored in this browser are copied up, never deleted. */
const FIREBASE = {
  apiKey: 'AIzaSyCW1MEV_NTtp29HbKOV74Ygy_3p2k3XYzM',
  authDomain: 'guitar-score.firebaseapp.com',
  projectId: 'guitar-score',
  storageBucket: 'guitar-score.firebasestorage.app',
  messagingSenderId: '1057164831307',
  appId: '1:1057164831307:web:c72bf495a7f51ccce7bbce'
};
/* AI conversion (Firebase AI Logic). App Check with this public reCAPTCHA key keeps others off the quota. */
const RECAPTCHA_KEY = '6LeXFFEuAAAAAAipk6XvgwaEnix982mI4cowDfUJ';
const MODEL = 'gemini-3.8-flash';
const CHUNK = 900000; /* a Firestore document holds at most 1 MiB, so photos are split */

/* Same call shape as the Claude version the app already uses: ai(prompt, {images}) and ai.limits(). */
function geminiAI() {
  let model = null;
  const load = async () => {
    const base = 'https://www.gstatic.com/firebasejs/13.5.1/firebase-';
    const [app, check, ai] = await Promise.all(['app', 'app-check', 'ai'].map(n => import(base + n + '.js')));
    const own = app.initializeApp(FIREBASE, 'ai');
    check.initializeAppCheck(own, { provider: new check.ReCaptchaEnterpriseProvider(RECAPTCHA_KEY), isTokenAutoRefreshEnabled: true });
    /* Long thinking ran past the server deadline (503), so keep it short. */
    return ai.getGenerativeModel(ai.getAI(own, { backend: new ai.GoogleAIBackend() }),
      { model: MODEL, generationConfig: { thinkingConfig: { thinkingLevel: 'LOW' } } }, { timeout: 600000 });
  };
  const part = blob => new Promise((ok, no) => {
    const r = new FileReader();
    r.onload = () => ok({ inlineData: { mimeType: blob.type, data: r.result.split(',')[1] } });
    r.onerror = () => no(r.error);
    r.readAsDataURL(blob);
  });
  const run = async (prompt, { images, onText }) => {
    model ??= load().catch(e => { model = null; throw e; });
    /* streamed: the reply arrives piece by piece instead of in one long wait */
    const result = await (await model).generateContentStream([prompt, ...await Promise.all(images.map(part))]);
    let text = '';
    for await (const chunk of result.stream) { text += chunk.text(); onText?.(text); }
    const response = await result.response;
    return { text, truncated: response.candidates?.[0]?.finishReason === 'MAX_TOKENS' };
  };
  run.limits = async () => ({ images: { maxCount: 8 } });
  return run;
}

function firebaseStore(uid) {
  const fs = firebase.firestore(), root = fs.collection('users').doc(uid);
  const songDoc = id => root.collection('songs').doc(id), fileDoc = id => root.collection('files').doc(id);
  const urls = new Map();
  /* offline, Firestore keeps the write and sends it later, so do not wait for the server */
  const sent = p => navigator.onLine ? p : (p.catch(() => {}), Promise.resolve());
  async function putFile(id, blob) {
    const bytes = new Uint8Array(await blob.arrayBuffer()), n = Math.ceil(bytes.length / CHUNK);
    for (let i = 0; i < n; i++) await sent(fileDoc(id).collection('chunks').doc(String(i))
      .set({ data: firebase.firestore.Blob.fromUint8Array(bytes.subarray(i * CHUNK, (i + 1) * CHUNK)) }));
    await sent(fileDoc(id).set({ type: blob.type || 'image/jpeg', n }));
    urls.set(id, URL.createObjectURL(blob));
  }
  async function loadFile(id) {
    if (urls.has(id)) return;
    const info = (await fileDoc(id).get()).data();
    if (!info) return;
    const parts = await Promise.all([...Array(info.n).keys()].map(async i =>
      (await fileDoc(id).collection('chunks').doc(String(i)).get()).data().data.toUint8Array()));
    urls.set(id, URL.createObjectURL(new Blob(parts, { type: info.type })));
  }
  async function dropFile(id) {
    const info = (await fileDoc(id).get()).data();
    for (let i = 0; i < (info?.n ?? 0); i++) await sent(fileDoc(id).collection('chunks').doc(String(i)).delete());
    await sent(fileDoc(id).delete());
  }
  let stop = null, latest = 0;
  return {
    watch(cb, fail) {
      stop = songDoc('_').parent.onSnapshot(async snap => {
        const turn = ++latest, list = snap.docs.map(d => ({ ...d.data(), id: d.id }));
        await Promise.all(list.flatMap(s => s.pages).map(p => loadFile(p).catch(() => {})));
        if (turn === latest) cb(list);
      }, fail);
    },
    stop() { latest++; stop?.(); },
    put(id, data) { return sent(songDoc(id).set(data)); },
    async remove(song) {
      await sent(songDoc(song.id).delete());
      for (const p of song.pages) await dropFile(p).catch(() => {});
    },
    async upload(blob) { const id = crypto.randomUUID(); await putFile(id, blob); return id; },
    drop(id) { return dropFile(id).catch(() => {}); },
    url: id => urls.get(id) || '',
    /* copy each song of this browser up once: never overwrite, and do not bring back a deleted one */
    async copyFrom(local) {
      const key = 'guitar-copied-' + uid, done = new Set(JSON.parse(localStorage.getItem(key) || '[]'));
      let count = 0;
      for (const { id, ...song } of await local.all()) {
        if (done.has(id)) continue;
        if (!(await songDoc(id).get({ source: 'server' })).exists) {
          for (const p of song.pages) {
            const blob = await local.file(p);
            if (!blob) throw new Error('사진을 읽지 못했습니다');
            await putFile(p, blob);
          }
          await songDoc(id).set(song);
          count++;
        }
        done.add(id);
        localStorage.setItem(key, JSON.stringify([...done]));
      }
      return count;
    }
  };
}

/* Shows the sign-in button and tells the app which user is signed in (null = none). */
function watchLogin(onChange, say) {
  if (!window.firebase?.auth) return onChange(null);
  firebase.initializeApp(FIREBASE);
  firebase.firestore().enablePersistence({ synchronizeTabs: true }).catch(() => {});
  const auth = firebase.auth(), btn = el('button', { id: 'login', textContent: '구글 로그인' });
  $('addBtn').before(btn);
  btn.onclick = () => {
    if (auth.currentUser) return auth.signOut();
    auth.signInWithPopup(new firebase.auth.GoogleAuthProvider())
      .catch(e => say('로그인하지 못했습니다. (' + (e.code || e.message) + ')'));
  };
  auth.onAuthStateChanged(user => { btn.textContent = user ? '로그아웃' : '구글 로그인'; onChange(user); });
}

/* 취미노트 보관함(samhwan-tennis Firestore, garcia/{열쇠}/data/)에 곡을 둔다. 2026-12-26 guitar-score에서 옮겨 옴.
   gs_songs = 곡 id 목록, gs_s_{id} = 곡 하나, gs_f_{id} = 사진 정보 {type,n}, gs_f_{id}_{i} = 사진 조각(base64).
   보관함 규칙상 문서에는 json(문자열) 칸 하나만 쓴다. */
const HOBBY = 'https://firestore.googleapis.com/v1/projects/samhwan-tennis/databases/(default)/documents/garcia/';
const HOBBY_KEY = 'AIzaSyD7PvURX0UsnvUD6sLomP568HShphiFSFE';
const hobbyKey = () => { const k = localStorage.getItem('my_cloud') || ''; return /^[A-Za-z0-9]{24,64}$/.test(k) ? k : ''; };
function hobbyStore(key) {
  const doc = name => HOBBY + key + '/data/' + name + '?key=' + HOBBY_KEY;
  const get = async name => {
    const r = await fetch(doc(name), { cache: 'no-store' });
    if (r.status === 404) return null;
    if (!r.ok) throw new Error('보관함 읽기 ' + r.status);
    return JSON.parse((await r.json()).fields.json.stringValue);
  };
  const set = async (name, v) => {
    const r = await fetch(doc(name), { method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { json: { stringValue: JSON.stringify(v) } } }) });
    if (!r.ok) throw new Error('보관함 저장 ' + r.status);
  };
  const del = async name => { const r = await fetch(doc(name), { method: 'DELETE' }); if (!r.ok && r.status !== 404) throw new Error('보관함 지우기 ' + r.status); };
  const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
  const urls = new Map();
  let notify = () => {}, list = [], index = null;
  async function putFile(id, blob) {
    const s = await b64(blob), n = Math.ceil(s.length / CHUNK) || 1;
    for (let i = 0; i < n; i++) await set('gs_f_' + id + '_' + i, s.slice(i * CHUNK, (i + 1) * CHUNK));
    await set('gs_f_' + id, { type: blob.type || 'image/jpeg', n });
    urls.set(id, URL.createObjectURL(blob));
  }
  async function loadFile(id) {
    if (urls.has(id)) return;
    const info = await get('gs_f_' + id); if (!info) return;
    const parts = await Promise.all([...Array(info.n).keys()].map(i => get('gs_f_' + id + '_' + i)));
    const bin = atob(parts.join('')), bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    urls.set(id, URL.createObjectURL(new Blob([bytes], { type: info.type })));
  }
  async function dropFile(id) {
    const info = await get('gs_f_' + id).catch(() => null);
    for (let i = 0; i < (info?.n ?? 0); i++) await del('gs_f_' + id + '_' + i);
    await del('gs_f_' + id);
  }
  const show = () => notify(list.slice());
  return {
    /* 옮겨 온 적이 있는지(gs_songs 문서가 있는지) */
    async ready() { index = await get('gs_songs'); return !!index; },
    async watch(cb, fail) {
      notify = cb;
      try {
        index ??= await get('gs_songs') || { ids: [] };
        list = (await Promise.all(index.ids.map(id => get('gs_s_' + id)))).filter(Boolean);
        await Promise.all(list.flatMap(s => s.pages).map(p => loadFile(p).catch(() => {})));
        show();
      } catch (e) { fail?.(e); }
    },
    stop() { notify = () => {}; },
    async put(id, data) {
      await set('gs_s_' + id, { ...data, id });
      index ??= await get('gs_songs') || { ids: [] };
      if (!index.ids.includes(id)) { index.ids.push(id); await set('gs_songs', index); }
      list = list.filter(s => s.id !== id).concat({ ...data, id }); show();
    },
    async remove(song) {
      index.ids = index.ids.filter(x => x !== song.id); await set('gs_songs', index);
      await del('gs_s_' + song.id);
      for (const p of song.pages) await dropFile(p).catch(() => {});
      list = list.filter(s => s.id !== song.id); show();
    },
    async upload(blob) { const id = crypto.randomUUID(); await putFile(id, blob); return id; },
    drop(id) { return dropFile(id).catch(() => {}); },
    url: id => urls.get(id) || '',
    /* 예전 곡 옮기기: 원본은 지우지 않고 복사만 한다. 사진 하나라도 못 읽으면 멈추고, 끝까지 되면 gs_songs를 적어 "옮김"으로 한다. */
    async copyAll(items, say) {
      const old = await get('gs_songs') || { ids: [] }, ids = [...old.ids];
      for (const [i, { song, read }] of items.entries()) {
        say('옮기는 중 ' + (i + 1) + '/' + items.length + ' · ' + (song.title || ''));
        if (ids.includes(song.id) && await get('gs_s_' + song.id)) continue;
        for (const p of song.pages) {
          const blob = await Promise.resolve(read(p)).catch(() => null);
          if (!blob) throw new Error('"' + (song.title || '제목 없음') + '"의 사진을 읽지 못했습니다');
          await putFile(p, blob);
        }
        const { id, ...rest } = song;
        await set('gs_s_' + id, { ...rest, id });
        if (!ids.includes(id)) ids.push(id);
      }
      index = { ids, moved: new Date().toISOString() };
      await set('gs_songs', index);
      const back = await get('gs_songs');
      return back?.ids?.length ?? 0;
    }
  };
}
