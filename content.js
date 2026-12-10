(() => {
  if (window.__tweetSecici) return;
  window.__tweetSecici = true;

  const items = new Map();
  let matches = [];
  let running = false;
  let stopRequested = false;
  let scanRequested = false;
  let archiveLoaded = false;
  const scannedTabs = new Set();

  const root = document.createElement('div');
  root.id = 'ts-root';
  root.innerHTML = `
    <section id="ts-panel" aria-label="Tweet Silici" hidden>
      <h2>Tweet Silici</h2>
      <p class="ts-note">Yalnızca kendi gönderi ve yanıtlarınızı silin. Silme geri alınamaz; önce X arşivinizi saklayın.</p>
      <button id="ts-scan" type="button">Açık profil sekmesini tara</button>
      <p class="ts-note">Gönderiler ve Yanıtlar sekmelerini ayrı ayrı açıp tarayın. Bulunan kayıtlar bu sayfada birikir.</p>
      <label for="ts-file">Veya X arşivinden tweets.js seçin</label>
      <input id="ts-file" type="file" accept=".js,.json" multiple>
      <label for="ts-kind">Silinecek tür</label>
      <select id="ts-kind"><option value="all">Gönderiler ve yanıtlar</option><option value="post">Yalnızca gönderiler</option><option value="reply">Yalnızca yanıtlar</option></select>
      <label for="ts-words">Kelimeler (her satıra bir tane)</label>
      <textarea id="ts-words" placeholder="Örnek: eski kampanya"></textarea>
      <label for="ts-from">Başlangıç tarihi (dahil)</label>
      <input id="ts-from" type="date">
      <label for="ts-to">Bitiş tarihi (dahil)</label>
      <input id="ts-to" type="date">
      <button id="ts-preview" type="button">Önizle</button>
      <button id="ts-delete" type="button" disabled>Seçilenleri sil</button>
      <button id="ts-stop" type="button" disabled>Durdur</button>
      <p id="ts-status" role="status">Önce gönderileri veya yanıtları tarayın ya da arşiv dosyası seçin.</p>
      <ul id="ts-list"></ul>
      <p class="ts-note">X'in dahili web isteği kullanılır. X değişiklikleri işlemi bozabilir; API dışı otomasyon hesap riski taşır.</p>
    </section>`;
  document.documentElement.append(root);
  const $ = (id) => root.querySelector(`#${id}`);
  const status = (message) => { $('ts-status').textContent = message; };
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const ownHandle = () => {
    const account = document.querySelector('[data-testid="SideNav_AccountSwitcher_Button"]');
    const fromText = account?.textContent.match(/@([A-Za-z0-9_]{1,15})/)?.[1];
    const fromAvatar = account?.querySelector('[data-testid^="UserAvatar-Container-"]')
      ?.getAttribute('data-testid')?.match(/^UserAvatar-Container-([A-Za-z0-9_]{1,15})$/)?.[1];
    const fromProfileLink = document.querySelector('[data-testid="AppTabBar_Profile_Link"]')
      ?.getAttribute('href')?.match(/^\/([A-Za-z0-9_]{1,15})\/?$/)?.[1];
    return (fromText || fromAvatar || fromProfileLink)?.toLowerCase() || null;
  };
  const localDay = (date) => {
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return null;
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const normalize = (text) => text.toLocaleLowerCase('tr-TR');

  function invalidatePreview() {
    matches = [];
    $('ts-delete').disabled = true;
    $('ts-list').replaceChildren();
  }

  function addItem(item) {
    if (!/^\d+$/.test(item.id) || !item.date) return;
    const previous = items.get(item.id);
    const keepArchiveType = previous?.source === 'archive' && item.source !== 'archive';
    items.set(item.id, {
      ...previous, ...item,
      kind: keepArchiveType ? previous.kind : item.kind,
      source: keepArchiveType ? 'archive' : item.source
    });
  }

  function readVisibleTweets(handle, kind, seen, from, to) {
    let newCount = 0;
    let newestNewDay = null;
    for (const article of document.querySelectorAll('article[data-testid="tweet"]')) {
      const time = article.querySelector('time[datetime]');
      const link = time?.closest('a[href*="/status/"]');
      const match = link?.getAttribute('href')?.match(/^\/([A-Za-z0-9_]+)\/status\/(\d+)/);
      if (!match || match[1].toLowerCase() !== handle) continue;
      if (seen.has(match[2])) continue;
      seen.add(match[2]);
      newCount++;
      const day = localDay(time.getAttribute('datetime'));
      if (day && (!newestNewDay || day > newestNewDay)) newestNewDay = day;
      if (!day || (from && day < from) || (to && day > to)) continue;
      const text = article.querySelector('[data-testid="tweetText"]')?.innerText || '';
      addItem({ id: match[2], date: time.getAttribute('datetime'), text, kind, source: 'page' });
    }
    return { newCount, newestNewDay };
  }

  async function scanProfile() {
    if (running || scanRequested) return false;
    const handle = ownHandle();
    const profile = location.pathname.match(/^\/([A-Za-z0-9_]+)(?:\/(with_replies))?\/?$/);
    if (!handle || !profile || profile[1].toLowerCase() !== handle) {
      status('Önce kendi X profilinizin Gönderiler veya Yanıtlar sekmesine gidin.');
      return false;
    }
    const kind = profile[2] === 'with_replies' ? 'reply' : 'post';
    const from = $('ts-from').value;
    const to = $('ts-to').value;
    if (from && to && from > to) {
      status('Başlangıç tarihi bitiş tarihinden sonra olamaz.');
      return false;
    }
    scanRequested = true;
    invalidatePreview();
    $('ts-scan').disabled = true;
    const startY = window.scrollY;
    let stable = 0;
    const seen = new Set();
    let passedStart = false;
    let step = 0;
    try {
      window.scrollTo(0, 0);
      await sleep(350);
      for (; step < 2000 && stable < 8; step++) {
        const batch = readVisibleTweets(handle, kind, seen, from, to);
        status(`${seen.size} kayıt incelendi, ${items.size} kayıt toplandı; ${kind === 'reply' ? 'Yanıtlar' : 'Gönderiler'} sekmesi taranıyor…`);
        if (from && step > 0 && batch.newestNewDay && batch.newestNewDay < from) {
          passedStart = true;
          break;
        }
        window.scrollBy(0, Math.max(500, window.innerHeight * 0.85));
        await sleep(700);
        stable = batch.newCount === 0 ? stable + 1 : 0;
      }
      if (!passedStart) readVisibleTweets(handle, kind, seen, from, to);
      if (step < 2000) scannedTabs.add(`${handle}:${kind}:${from}:${to}`);
      status(step >= 2000
        ? `${seen.size} kayıt incelendi; tarama güvenlik sınırında durdu. Arşiv dosyası daha eksiksiz sonuç verir.`
        : `${seen.size} kayıt incelendi; seçilen aralıkta ${items.size} kayıt toplandı. Önizle'ye basabilirsiniz.`);
      return true;
    } catch (error) {
      status(`Tarama hatası: ${error.message}`);
      return false;
    } finally {
      window.scrollTo(0, startY);
      scanRequested = false;
      $('ts-scan').disabled = false;
    }
  }

  async function importArchive(files) {
    if (running) return;
    invalidatePreview();
    let count = 0;
    try {
      for (const file of files) {
        const raw = await file.text();
        const json = raw.replace(/^\uFEFF?\s*window\.YTD\.tweets(?:\.part\d+)?\s*=\s*/, '').trim().replace(/;\s*$/, '');
        const rows = JSON.parse(json);
        if (!Array.isArray(rows)) throw new Error(`${file.name}: beklenen tweet listesi bulunamadı`);
        for (const row of rows) {
          const tweet = row.tweet || row;
          const id = String(tweet.id_str || tweet.id || '');
          const date = tweet.created_at;
          const text = tweet.full_text || tweet.text || '';
          const kind = tweet.in_reply_to_status_id_str || tweet.in_reply_to_status_id ? 'reply' : 'post';
          if (id && date) { addItem({ id, date, text, kind, source: 'archive' }); count++; }
        }
      }
      archiveLoaded = true;
      status(`${count} arşiv kaydı okundu; toplam ${items.size} benzersiz gönderi.`);
    } catch (error) {
      status(`Arşiv okunamadı: ${error.message}`);
    }
  }

  async function preview() {
    const from = $('ts-from').value;
    const to = $('ts-to').value;
    if (from && to && from > to) { status('Başlangıç tarihi bitiş tarihinden sonra olamaz.'); return; }
    const handle = ownHandle();
    const profile = location.pathname.match(/^\/([A-Za-z0-9_]+)(?:\/(with_replies))?\/?$/);
    if (!archiveLoaded && handle && profile?.[1]?.toLowerCase() === handle) {
      const kind = profile[2] === 'with_replies' ? 'reply' : 'post';
      if (!scannedTabs.has(`${handle}:${kind}:${from}:${to}`) && !(await scanProfile())) return;
    }
    invalidatePreview();
    const words = $('ts-words').value.split(/\r?\n/).map((w) => normalize(w.trim())).filter(Boolean);
    const kind = $('ts-kind').value;
    matches = [...items.values()].filter((item) => {
      if (kind !== 'all' && item.kind !== kind) return false;
      const day = localDay(item.date);
      if (!day || (from && day < from) || (to && day > to)) return false;
      return !words.length || words.some((word) => normalize(item.text).includes(word));
    }).sort((a, b) => new Date(b.date) - new Date(a.date));
    const list = $('ts-list');
    for (const item of matches.slice(0, 100)) {
      const li = document.createElement('li');
      const a = document.createElement('a');
      a.href = `https://x.com/i/web/status/${item.id}`;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = `${item.kind === 'reply' ? 'Yanıt' : 'Gönderi'} · ${localDay(item.date)} · ${item.text.slice(0, 180) || '(metin yok)'}`;
      li.append(a);
      list.append(li);
    }
    $('ts-delete').disabled = matches.length === 0;
    status(`${matches.length} eşleşme bulundu (${items.size} kayıt tarandı). İlk ${Math.min(matches.length, 100)} tanesi listeleniyor.`);
  }

  function cookie(name) {
    const part = document.cookie.split('; ').find((entry) => entry.startsWith(`${name}=`));
    return part ? decodeURIComponent(part.slice(name.length + 1)) : null;
  }

  function transactionId() {
    const bytes = new Uint8Array(70);
    crypto.getRandomValues(bytes);
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, 'A').replace(/\//g, 'B').replace(/=/g, '').slice(0, 95);
  }

  async function findDeleteConfig() {
    const scripts = [...document.querySelectorAll('script[src]')].map((s) => s.src).filter((src) => /(?:abs\.)?twimg\.com.*\.js(?:\?|$)/.test(src));
    let queryId = null;
    let bearer = null;
    for (const src of scripts.slice(0, 30)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3500);
      try {
        const response = await fetch(src, { signal: controller.signal, credentials: 'omit' });
        const source = await response.text();
        if (!queryId) {
          queryId = source.match(/queryId:"([A-Za-z0-9_-]{8,})"[^}]{0,100}operationName:"DeleteTweet"/)?.[1]
            || source.match(/operationName:"DeleteTweet"[^}]{0,200}queryId:"([A-Za-z0-9_-]{8,})"/)?.[1]
            || null;
        }
        if (!bearer) {
          const token = source.match(/["'`](?:Bearer\s+)?(A{15,}[A-Za-z0-9%_-]{40,})["'`]/)?.[1];
          if (token) bearer = `Bearer ${token}`;
        }
        if (queryId && bearer) return { queryId, bearer };
      } catch { /* try next script */ } finally {
        clearTimeout(timer);
      }
    }
    if (!queryId) throw new Error('X silme sorgu kimliği bulunamadı. Sayfayı yenileyip tekrar deneyin.');
    throw new Error('X yetkilendirme belirteci bulunamadı. Sayfayı yenileyip tekrar deneyin.');
  }

  async function deleteTweet(id, { queryId, bearer }) {
    const csrf = cookie('ct0');
    if (!csrf) throw new Error('X oturumu bulunamadı. Sayfayı yenileyip giriş yapın.');
    const response = await fetch(`https://${location.host}/i/api/graphql/${queryId}/DeleteTweet`, {
      method: 'POST', credentials: 'include',
      headers: {
        authorization: bearer,
        'x-csrf-token': csrf,
        'x-client-transaction-id': transactionId(),
        'x-twitter-active-user': 'yes',
        'x-twitter-auth-type': 'OAuth2Session',
        'content-type': 'application/json'
      },
      body: JSON.stringify({ variables: { tweet_id: id, dark_request: false }, queryId })
    });
    let body;
    try { body = await response.json(); } catch { body = null; }
    if (response.status === 429) throw new Error('X hız sınırına ulaşıldı. Daha sonra yeniden deneyin.');
    if (response.status === 401 || response.status === 403) throw new Error('X isteği reddetti. Oturum veya yetkiyi kontrol edin.');
    if (response.status === 404) throw new Error('X silme uç noktası değişmiş olabilir.');
    if (!response.ok || body?.errors?.length || !body?.data?.delete_tweet) {
      throw new Error(body?.errors?.map((e) => e.message).join('; ') || `Silme başarısız: HTTP ${response.status}`);
    }
  }

  async function deleteMatches() {
    if (running || !matches.length) return;
    if (!window.confirm(`${matches.length} gönderi kalıcı olarak silinecek. Devam edilsin mi?`)) return;
    running = true;
    stopRequested = false;
    $('ts-delete').disabled = true;
    $('ts-stop').disabled = false;
    $('ts-scan').disabled = true;
    let deleted = 0;
    try {
      status('X silme isteği hazırlanıyor…');
      const deleteConfig = await findDeleteConfig();
      for (const item of [...matches]) {
        if (stopRequested) break;
        await deleteTweet(item.id, deleteConfig);
        items.delete(item.id);
        deleted++;
        status(`${deleted}/${matches.length} gönderi silindi…`);
        if (!stopRequested) await sleep(1800);
      }
      status(stopRequested ? `${deleted} gönderi silindi; işlem durduruldu.` : `${deleted} gönderi silindi. İşlem tamamlandı.`);
    } catch (error) {
      status(`${deleted} gönderi silindi. İşlem durdu: ${error.message}`);
    } finally {
      running = false;
      $('ts-stop').disabled = true;
      $('ts-scan').disabled = false;
      matches = [];
      $('ts-delete').disabled = true;
      $('ts-list').replaceChildren();
    }
  }

  function togglePanel() { $('ts-panel').hidden = !$('ts-panel').hidden; }
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type === 'TOGGLE_PANEL') togglePanel();
  });
  $('ts-scan').addEventListener('click', scanProfile);
  $('ts-file').addEventListener('change', (event) => importArchive([...event.target.files]));
  $('ts-preview').addEventListener('click', preview);
  $('ts-delete').addEventListener('click', deleteMatches);
  $('ts-stop').addEventListener('click', () => { stopRequested = true; status('Mevcut istekten sonra durdurulacak…'); });
  for (const id of ['ts-kind', 'ts-words', 'ts-from', 'ts-to']) $(id).addEventListener('input', invalidatePreview);
})();
