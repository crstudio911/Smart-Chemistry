window.Community = (() => {
  const PAGE_SIZE = 10;
  const CATS = [
    { id: 'all', label: 'الكل' },
    { id: 'question', label: 'أسئلة' },
    { id: 'summary', label: 'ملخصات' },
    { id: 'poll', label: 'استطلاعات رأي' },
    { id: 'post', label: 'منشورات عادية' }
  ];
  const CAT_LABEL = { question: 'سؤال', summary: 'ملخص', poll: 'استطلاع رأي', post: 'منشور عادي' };
  const REACTIONS = [
    { id: 'like', label: 'لايك', color: '#3b82f6', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v12"/><path d="M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z"/></svg>' },
    { id: 'love', label: 'لاف', color: '#ef4444', svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>' },
    { id: 'haha', label: 'هاها', color: '#f59e0b', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 3 4 3 4-3 4-3Z"/><path d="M8 9l2 1-2 1M16 9l-2 1 2 1"/></svg>' },
    { id: 'angry', label: 'أغضبني', color: '#dc2626', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M16 16s-1.5-2-4-2-4 2-4 2"/><path d="m7.5 8 3 1.5M16.5 8l-3 1.5"/><circle cx="9" cy="11" r=".8" fill="currentColor"/><circle cx="15" cy="11" r=".8" fill="currentColor"/></svg>' },
    { id: 'adore', label: 'أحببت', color: '#ec4899', svg: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/><path d="M19 2v4M17 4h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' },
    { id: 'agree', label: 'موافقة', color: '#10b981', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m8.5 12.5 2.5 2.5 5-5"/></svg>' },
    { id: 'refuse', label: 'أرفض', color: '#f43f5e', svg: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/></svg>' }
  ];
  const REACT_MAP = Object.fromEntries(REACTIONS.map(r => [r.id, r]));

  let ctx = null;
  let posts = [];
  let comments = [];
  let filterCat = 'all';
  let sortBy = 'newest';
  let searchQ = '';
  let hasMore = false;
  let totalCount = 0;
  let loaded = false;
  let loading = false;
  let loadingMore = false;
  let imageB64 = '';
  let imageBusy = false;
  let imageVersion = 0;
  let pageSeq = 0;
  const pendingReactions = new Set();
  const pendingVotes = new Set();
  const pendingLoves = new Set();
  const storageKey = key => 'community:' + (ctx?.user?.studentPhone || ctx?.user?.id || '') + ':' + key;
  const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  async function request(action, payload) {
    try {
      const r = await ctx.api(action, payload);
      return r && typeof r === 'object' ? r : { ok: false, code: 'server' };
    } catch { return { ok: false, code: 'network' }; }
  }
  const showError = (node, code) => {
    if (!node || ctx.expired(code)) return;
    node.textContent = ctx.message(code);
    node.dataset.type = 'error';
    node.hidden = false;
  };
  const kvPut = (key, value) => ctx.DB ? ctx.DB.put('kv', value, storageKey(key)).catch(() => {}) : Promise.resolve();
  const kvDel = key => ctx.DB ? ctx.DB.del('kv', storageKey(key)).catch(() => {}) : Promise.resolve();
  const kvGet = key => ctx.DB ? ctx.DB.get('kv', storageKey(key)).catch(() => undefined) : Promise.resolve(undefined);
  let pollOpts = ['', ''];
  let openComments = new Set();
  let observer = null;
  const localReacts = new Map();
  const localPolls = new Map();
  const localCloves = new Map();

  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  };
  const reactSvg = (id, size = 18) => {
    const r = REACT_MAP[id] || REACT_MAP.like;
    const span = el('span', 'comm-ico');
    span.style.color = r.color;
    span.style.width = size + 'px';
    span.style.height = size + 'px';
    span.innerHTML = r.svg;
    return span;
  };
  const fullTime = v => {
    const d = v ? new Date(v) : null;
    return d && !Number.isNaN(d.getTime()) ? d.toLocaleString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  };
  const fmtTime = v => {
    const d = v ? new Date(v) : null;
    if (!d || Number.isNaN(d.getTime())) return '';
    const diff = Math.floor((Date.now() - d.getTime()) / 1000);
    if (diff < 60) return 'الآن';
    if (diff < 3600) return `منذ ${Math.floor(diff / 60)} د`;
    if (diff < 86400) return `منذ ${Math.floor(diff / 3600)} س`;
    if (diff < 172800) return 'أمس';
    return d.toLocaleString('ar-EG', { day: 'numeric', month: 'short' });
  };
  const nameBadge = name => {
    const letter = Array.from(String(name || 'ط').trim())[0] || 'ط';
    return el('span', 'comm-avatar', letter);
  };

  function compressImage(file, max = 1280) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * s);
        c.height = Math.round(img.height * s);
        const g = c.getContext('2d');
        if (!g) { URL.revokeObjectURL(url); reject(new Error('canvas')); return; }
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        let out = c.toDataURL('image/jpeg', 0.84);
        if (out.length > 2600000) out = c.toDataURL('image/jpeg', 0.68);
        if (out.length > 2600000) out = c.toDataURL('image/jpeg', 0.5);
        if (out.length >= 3400000) { reject(new Error('size')); return; }
        resolve(out);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(); };
      img.src = url;
    });
  }

  function openLightbox(src, alt) {
    let box = document.getElementById('comm-lightbox');
    if (box) box.remove();
    box = el('div', 'comm-lightbox');
    box.id = 'comm-lightbox';
    const close = el('button', 'icon-btn comm-lb-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', 'إغلاق الصورة');
    const img = el('img');
    img.src = src;
    img.alt = alt || 'صورة';
    const dismiss = () => box.remove();
    close.addEventListener('click', dismiss);
    box.addEventListener('click', e => { if (e.target === box) dismiss(); });
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { dismiss(); document.removeEventListener('keydown', esc); } });
    box.append(close, img);
    document.body.append(box);
  }

  async function hydrateLocal(newPosts, newComments) {
    if (!ctx?.DB) return;
    await Promise.all([
      ...newPosts.map(async p => {
        if (!localReacts.has(p.id)) {
          const r = await kvGet('comm_react_' + p.id);
          localReacts.set(p.id, typeof r === 'string' && REACT_MAP[r] ? r : '');
        }
        if (p.category === 'poll' && !localPolls.has(p.id)) {
          const v = await kvGet('comm_poll_' + p.id);
          localPolls.set(p.id, Number.isInteger(v) ? v : -1);
        }
      }),
      ...newComments.map(async c => {
        if (!localCloves.has(c.id)) {
          const v = await kvGet('comm_clove_' + c.id);
          localCloves.set(c.id, v === true);
        }
      })
    ]);
  }

  async function fetchPage(reset = false) {
    if (!ctx || (!reset && (loading || loadingMore))) return;
    const seq = ++pageSeq;
    if (reset) { loading = true; posts = []; comments = []; hasMore = false; renderFeed(); }
    else { loadingMore = true; updateLoadMore(); }
    const offset = reset ? 0 : posts.length;
    const r = await request('communityList', {
      token: ctx.token, offset, limit: PAGE_SIZE, category: filterCat, sort: sortBy, q: searchQ
    });
    if (seq !== pageSeq) return;
    loading = false;
    loadingMore = false;
    if (!r.ok) {
      showError(ctx.el.querySelector('#comm-feedback'), r.code);
      renderFeed();
      return;
    }
    const fbOk = ctx.el.querySelector('#comm-feedback');
    if (fbOk && fbOk.dataset.type === 'error') fbOk.hidden = true;
    const incomingPosts = Array.isArray(r.posts) ? r.posts : [];
    const incomingComments = Array.isArray(r.comments) ? r.comments : [];
    totalCount = Number(r.total) || incomingPosts.length;
    hasMore = !!r.hasMore;
    await hydrateLocal(incomingPosts, incomingComments);
    if (seq !== pageSeq) return;
    if (reset) {
      posts = incomingPosts;
      comments = incomingComments;
      loaded = true;
      renderFeed(true);
    } else {
      const seenP = new Set(posts.map(p => p.id));
      const added = incomingPosts.filter(p => !seenP.has(p.id));
      posts.push(...added);
      const seenC = new Set(comments.map(c => c.id));
      comments.push(...incomingComments.filter(c => !seenC.has(c.id)));
      appendPostsProgressive(added);
    }
    updateLoadMore();
  }

  async function load(force = false) {
    if (loaded && !force) { renderFeed(); return; }
    await fetchPage(true);
  }

  function renderShell() {
    const root = ctx.el;
    if (root.dataset.ready) return;
    root.dataset.ready = '1';

    const head = el('div', 'panel-head');
    const hInfo = el('div');
    hInfo.append(el('span', 'profile-eyebrow', 'تفاعل وشارك مع زمايلك'), el('h2', '', 'المجتمع'), el('p', '', 'اسأل، شارك ملخصاتك، وتفاعل مع زمايلك في الكيمياء.'));
    const refreshBtn = el('button', 'btn outline small', 'تحديث');
    refreshBtn.type = 'button';
    refreshBtn.addEventListener('click', () => load(true));
    head.append(hInfo, refreshBtn);

    const rules = el('div', 'comm-rules');
    const ul = el('ul', 'comm-rules-list');
    [
      'حافظ على الاحترام المتبادل بينك وبين زملائك.',
      'لو عندك سؤال انشره وهتلاقي إجابة من زمايلك أو الفريق.',
      'لو عندك ملخصات أو صور السبورة انشرها وفيد زمايلك.'
    ].forEach(t => ul.append(el('li', '', t)));
    const safeNote = el('p', 'comm-privacy-note');
    safeNote.textContent = 'صورتك الشخصية في أمان ومش بتظهر لما تنزل منشور أو تعمل تعليق.';
    rules.append(ul, safeNote);

    const trigger = el('button', 'comm-trigger');
    trigger.type = 'button';
    const trigIco = el('span', 'comm-trigger-ico');
    trigIco.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
    const trigTxt = el('span', 'comm-trigger-text', 'بماذا تفكر؟ إنشاء منشور…');
    const trigTags = el('span', 'comm-trigger-tags');
    ['سؤال', 'ملخص', 'استطلاع'].forEach(t => trigTags.append(el('small', '', t)));
    trigger.append(trigIco, trigTxt, trigTags);

    const modal = el('dialog', 'comm-modal');
    modal.setAttribute('aria-labelledby', 'comm-modal-title');
    const composer = el('form', 'comm-modal-form');
    composer.noValidate = true;

    const mHead = el('div', 'comm-modal-head');
    const mTitle = el('h3', '', 'إنشاء منشور جديد');
    mTitle.id = 'comm-modal-title';
    const mClose = el('button', 'icon-btn comm-modal-close', '×');
    mClose.type = 'button';
    mClose.setAttribute('aria-label', 'إغلاق');
    let posting = false;
    mClose.addEventListener('click', () => { if (!posting) modal.close(); });
    mHead.append(mTitle, mClose);

    const catRow = el('div', 'comm-modal-cats');
    let chosenCat = 'post';
    const catBtns = [];
    [['post', 'منشور عادي'], ['question', 'سؤال'], ['summary', 'ملخص'], ['poll', 'استطلاع رأي']].forEach(([v, l]) => {
      const b = el('button', 'chip' + (v === chosenCat ? ' active' : ''), l);
      b.type = 'button';
      b.dataset.val = v;
      b.addEventListener('click', () => {
        chosenCat = v;
        catBtns.forEach(x => x.classList.toggle('active', x.dataset.val === chosenCat));
        pollBox.hidden = chosenCat !== 'poll';
        if (!pollBox.hidden) renderPollBuilder();
      });
      catBtns.push(b);
      catRow.append(b);
    });

    const hookInput = el('input', 'comm-hook-input');
    hookInput.id = 'comm-hook';
    hookInput.maxLength = 120;
    hookInput.placeholder = 'عنوان رئيسي HOOK (اختياري — بيظهر بخط أكبر)';

    const bodyInput = el('textarea', 'comm-body-input');
    bodyInput.id = 'comm-body';
    bodyInput.rows = 4;
    bodyInput.maxLength = 3000;
    bodyInput.placeholder = 'اكتب سؤالك أو ملخصك أو منشورك هنا…';

    if (ctx.DB) {
      kvGet('comm_draft').then(d => {
        if (d && typeof d === 'object') {
          if (d.hook && !hookInput.value) hookInput.value = d.hook;
          if (d.body && !bodyInput.value) bodyInput.value = d.body;
        }
      });
      let draftTimer = 0;
      const saveDraft = () => { clearTimeout(draftTimer); draftTimer = setTimeout(() => kvPut('comm_draft', { hook: hookInput.value, body: bodyInput.value }), 300); };
      hookInput.addEventListener('input', saveDraft);
      bodyInput.addEventListener('input', saveDraft);
    }

    const pollBox = el('div', 'comm-poll-builder');
    pollBox.hidden = true;
    const renderPollBuilder = () => {
      pollBox.replaceChildren(el('small', 'muted', 'اختيارات استطلاع الرأي (من 2 إلى 6 اختيارات):'));
      pollOpts.forEach((val, idx) => {
        const r = el('div', 'comm-poll-opt-row');
        const inp = el('input');
        inp.maxLength = 100;
        inp.value = val;
        inp.placeholder = `الاختيار ${idx + 1}`;
        inp.addEventListener('input', () => { pollOpts[idx] = inp.value; });
        r.append(inp);
        if (pollOpts.length > 2) {
          const rm = el('button', 'btn outline small', 'حذف');
          rm.type = 'button';
          rm.addEventListener('click', () => { pollOpts.splice(idx, 1); renderPollBuilder(); });
          r.append(rm);
        }
        pollBox.append(r);
      });
      if (pollOpts.length < 6) {
        const addBtn = el('button', 'btn outline small', '+ إضافة اختيار');
        addBtn.type = 'button';
        addBtn.addEventListener('click', () => { pollOpts.push(''); renderPollBuilder(); });
        pollBox.append(addBtn);
      }
    };

    const imgPreview = el('div', 'comm-img-preview');
    imgPreview.hidden = true;
    const compActions = el('div', 'comm-comp-actions');
    const fileInput = el('input');
    fileInput.type = 'file';
    fileInput.accept = IMAGE_TYPES.join(',');
    fileInput.hidden = true;
    const imgBtn = el('button', 'btn outline small', 'إرفاق صورة');
    imgBtn.type = 'button';
    imgBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      postFb.hidden = true;
      if (!IMAGE_TYPES.includes(f.type)) { fileInput.value = ''; postFb.textContent = 'اختار صورة بصيغة JPG أو PNG أو WEBP أو GIF.'; postFb.dataset.type = 'error'; postFb.hidden = false; return; }
      if (f.size > 15 * 1024 * 1024) { fileInput.value = ''; postFb.textContent = 'حجم الصورة كبير جدًا (الحد الأقصى 15 ميجا).'; postFb.dataset.type = 'error'; postFb.hidden = false; return; }
      const version = ++imageVersion;
      imageBusy = true;
      imgBtn.disabled = true;
      submitBtn.disabled = true;
      imgBtn.textContent = 'جاري تجهيز الصورة…';
      try {
        const dataUrl = await compressImage(f);
        if (version !== imageVersion) return;
        imageB64 = dataUrl.split(',')[1] || '';
        const previewImg = el('img');
        previewImg.src = dataUrl;
        const rmImg = el('button', 'btn outline small', 'إزالة الصورة');
        rmImg.type = 'button';
        rmImg.addEventListener('click', () => { imageVersion++; imageB64 = ''; fileInput.value = ''; imgPreview.hidden = true; imgPreview.replaceChildren(); });
        imgPreview.replaceChildren(previewImg, rmImg);
        imgPreview.hidden = false;
      } catch {
        if (version !== imageVersion) return;
        imageB64 = '';
        fileInput.value = '';
        postFb.textContent = 'تعذر تجهيز الصورة. اختار صورة تانية أو أصغر.';
        postFb.dataset.type = 'error';
        postFb.hidden = false;
      } finally {
        if (version === imageVersion) {
          imageBusy = false;
          imgBtn.disabled = false;
          submitBtn.disabled = false;
          imgBtn.textContent = 'إرفاق صورة';
        }
      }
    });
    const submitBtn = el('button', 'btn primary', 'نشر الآن');
    submitBtn.type = 'submit';
    compActions.append(fileInput, imgBtn, submitBtn);

    const postFb = el('p', 'alert');
    postFb.id = 'comm-post-fb';
    postFb.hidden = true;

    const modalSafe = el('small', 'muted', 'هيظهر باسمك فقط (بدون صورتك) — الصورة والمنشور بيتنشروا عند الضغط على «نشر الآن».');
    composer.append(mHead, catRow, hookInput, bodyInput, pollBox, imgPreview, modalSafe, postFb, compActions);
    modal.append(composer);
    modal.addEventListener('click', e => { if (e.target === modal && !posting) modal.close(); });
    modal.addEventListener('cancel', e => { if (posting) e.preventDefault(); });
    trigger.addEventListener('click', () => {
      postFb.hidden = true;
      modal.showModal();
      bodyInput.focus();
    });

    composer.addEventListener('submit', async e => {
      e.preventDefault();
      if (submitBtn.disabled || imageBusy) return;
      postFb.hidden = true;
      const category = chosenCat;
      const hook = hookInput.value.trim();
      const body = bodyInput.value.trim();
      const poll = category === 'poll' ? pollOpts.map(x => x.trim()).filter(Boolean) : [];
      if (category === 'poll' && poll.length < 2) {
        postFb.textContent = 'اكتب اختيارين على الأقل لاستطلاع الرأي.';
        postFb.dataset.type = 'error'; postFb.hidden = false; return;
      }
      if (!hook && !body && !imageB64 && !poll.length) {
        postFb.textContent = 'اكتب محتوى المنشور أو أضف صورة أو استطلاع.';
        postFb.dataset.type = 'error'; postFb.hidden = false; return;
      }
      submitBtn.disabled = true;
      submitBtn.textContent = imageB64 ? 'جاري رفع الصورة ونشر المنشور…' : 'جاري النشر…';
      imgBtn.disabled = true;
      posting = true;
      const r = await request('communityPost', { token: ctx.token, category, hook, body, image: imageB64, poll });
      posting = false;
      submitBtn.disabled = false;
      imgBtn.disabled = false;
      submitBtn.textContent = 'نشر الآن';
      if (!r.ok) {
        if (r.code === 'upload') { postFb.textContent = 'الصورة ما اترفعتش، والمنشور ما اتنشرش. حاول تاني أو اختار صورة تانية.'; postFb.dataset.type = 'error'; postFb.hidden = false; }
        else showError(postFb, r.code);
        return;
      }
      hookInput.value = '';
      bodyInput.value = '';
      kvDel('comm_draft');
      imageB64 = '';
      fileInput.value = '';
      imgPreview.hidden = true; imgPreview.replaceChildren();
      pollOpts = ['', ''];
      if (category === 'poll') renderPollBuilder();
      if (r.post) {
        const firstNormal = posts.findIndex(p => p.priority !== 'important');
        if (firstNormal === -1) posts.push(r.post);
        else posts.splice(firstNormal, 0, r.post);
      }
      modal.close();
      const fb = root.querySelector('#comm-feedback');
      if (fb) { fb.textContent = 'تم نشر منشورك في المجتمع بنجاح!'; fb.dataset.type = 'success'; fb.hidden = false; setTimeout(() => { fb.hidden = true; }, 3500); }
      renderFeed();
    });

    const toolbar = el('div', 'comm-toolbar');
    const chips = el('div', 'comm-chips');
    CATS.forEach(c => {
      const b = el('button', 'chip' + (c.id === filterCat ? ' active' : ''), c.label);
      b.type = 'button';
      b.dataset.cat = c.id;
      b.addEventListener('click', () => {
        filterCat = c.id;
        chips.querySelectorAll('.chip').forEach(x => x.classList.toggle('active', x.dataset.cat === filterCat));
        fetchPage(true);
      });
      chips.append(b);
    });
    const toolsRight = el('div', 'comm-tools-right');
    const searchInp = el('input', 'comm-search');
    searchInp.type = 'search';
    searchInp.maxLength = 60;
    searchInp.placeholder = 'ابحث في المنشورات…';
    let searchTimer = 0;
    searchInp.addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => { searchQ = searchInp.value.trim(); fetchPage(true); }, 350);
    });
    const sortSel = el('select', 'comm-sort');
    [['newest', 'الأحدث'], ['oldest', 'الأقدم'], ['top', 'الأكثر تفاعلًا']].forEach(([v, l]) => sortSel.append(new Option(l, v)));
    sortSel.addEventListener('change', () => { sortBy = sortSel.value; fetchPage(true); });
    toolsRight.append(searchInp, sortSel);
    toolbar.append(chips, toolsRight);

    const fb = el('p', 'alert');
    fb.id = 'comm-feedback';
    fb.hidden = true;
    const feed = el('div', 'comm-feed');
    feed.id = 'comm-feed';
    const moreWrap = el('div', 'comm-more-wrap');
    moreWrap.id = 'comm-more-wrap';
    moreWrap.hidden = true;
    const moreBtn = el('button', 'btn outline', 'تحميل منشورات تانية');
    moreBtn.type = 'button';
    moreBtn.id = 'comm-more-btn';
    moreBtn.addEventListener('click', () => fetchPage(false));
    moreWrap.append(moreBtn);

    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(e => e.isIntersecting) && hasMore && !loading && !loadingMore) fetchPage(false);
      }, { rootMargin: '220px' });
      observer.observe(moreWrap);
    }

    root.replaceChildren(head, rules, trigger, modal, toolbar, fb, feed, moreWrap);
  }

  async function toggleReaction(post, chosen) {
    if (pendingReactions.has(post.id) || !REACT_MAP[chosen]) return;
    pendingReactions.add(post.id);
    post.reactions = post.reactions && typeof post.reactions === 'object' ? post.reactions : {};
    const prev = localReacts.get(post.id) || '';
    const next = prev === chosen ? '' : chosen;
    const snapshot = { ...post.reactions };
    localReacts.set(post.id, next);
    if (prev && post.reactions[prev] > 0) post.reactions[prev]--;
    if (next) post.reactions[next] = (post.reactions[next] || 0) + 1;
    refreshCard(post);
    const r = await request('communityReact', { token: ctx.token, postId: post.id, add: next, remove: prev });
    pendingReactions.delete(post.id);
    if (r.ok) {
      if (next) kvPut('comm_react_' + post.id, next); else kvDel('comm_react_' + post.id);
      if (r.reactions && typeof r.reactions === 'object' && JSON.stringify(r.reactions) !== JSON.stringify(post.reactions)) { post.reactions = r.reactions; refreshCard(post); }
      return;
    }
    localReacts.set(post.id, prev);
    post.reactions = snapshot;
    showError(ctx.el.querySelector('#comm-feedback'), r.code);
    refreshCard(post);
  }

  async function votePoll(post, idx) {
    if (pendingVotes.has(post.id) || !Array.isArray(post.poll) || !post.poll[idx]) return;
    pendingVotes.add(post.id);
    const prev = localPolls.has(post.id) ? localPolls.get(post.id) : -1;
    const next = prev === idx ? -1 : idx;
    const snapshot = post.poll.map(o => ({ ...o }));
    localPolls.set(post.id, next);
    if (prev >= 0 && post.poll[prev] && post.poll[prev].count > 0) post.poll[prev].count--;
    if (next >= 0 && post.poll[next]) post.poll[next].count = (Number(post.poll[next].count) || 0) + 1;
    refreshCard(post);
    const r = await request('communityVote', { token: ctx.token, postId: post.id, index: next, prev });
    pendingVotes.delete(post.id);
    if (r.ok) {
      if (next >= 0) kvPut('comm_poll_' + post.id, next); else kvDel('comm_poll_' + post.id);
      if (Array.isArray(r.poll) && JSON.stringify(r.poll) !== JSON.stringify(post.poll)) { post.poll = r.poll; refreshCard(post); }
      return;
    }
    localPolls.set(post.id, prev);
    post.poll = snapshot;
    showError(ctx.el.querySelector('#comm-feedback'), r.code);
    refreshCard(post);
  }

  async function toggleCommentLove(c, post) {
    if (pendingLoves.has(c.id)) return;
    pendingLoves.add(c.id);
    const had = localCloves.get(c.id) === true;
    const delta = had ? -1 : 1;
    const before = c.loves || 0;
    localCloves.set(c.id, !had);
    c.loves = Math.max(0, before + delta);
    refreshCard(post);
    const r = await request('communityLoveComment', { token: ctx.token, commentId: c.id, delta });
    pendingLoves.delete(c.id);
    if (r.ok) {
      if (!had) kvPut('comm_clove_' + c.id, true); else kvDel('comm_clove_' + c.id);
      if (typeof r.loves === 'number' && r.loves !== c.loves) { c.loves = r.loves; refreshCard(post); }
      return;
    }
    localCloves.set(c.id, had);
    c.loves = before;
    showError(ctx.el.querySelector('#comm-feedback'), r.code);
    refreshCard(post);
  }

  let openPicker = null;
  function closePicker() {
    if (!openPicker) return;
    const p = openPicker;
    openPicker = null;
    clearTimeout(p.hideTimer);
    p.picker.hidden = true;
    p.main.setAttribute('aria-expanded', 'false');
    p.picker.querySelectorAll('.comm-pick-btn.hover').forEach(x => x.classList.remove('hover'));
  }
  document.addEventListener('pointerdown', e => {
    if (openPicker && !openPicker.wrap.contains(e.target)) closePicker();
  }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && openPicker) { const m = openPicker.main; closePicker(); m.focus(); } });

  function buildReactionControl(post) {
    const wrap = el('div', 'comm-react-wrap');
    const active = localReacts.get(post.id) || '';
    const mainBtn = el('button', 'comm-react-main' + (active ? ' active' : ''));
    mainBtn.type = 'button';
    mainBtn.setAttribute('aria-haspopup', 'true');
    mainBtn.setAttribute('aria-expanded', 'false');
    const show = REACT_MAP[active || 'like'];
    mainBtn.append(reactSvg(show.id, 18), el('span', '', show.label));
    mainBtn.title = 'اضغط للايك، أو استنى عليه لاختيار تفاعل تاني';
    if (active) mainBtn.style.color = show.color;

    const picker = el('div', 'comm-picker');
    picker.setAttribute('role', 'menu');
    picker.setAttribute('aria-label', 'اختر تفاعل');
    picker.hidden = true;
    const state = { wrap, picker, main: mainBtn, hideTimer: 0, touch: false };
    const choose = id => { closePicker(); toggleReaction(post, id); };
    REACTIONS.forEach(rx => {
      const b = el('button', 'comm-pick-btn' + (active === rx.id ? ' active' : ''));
      b.type = 'button';
      b.title = rx.label;
      b.dataset.reaction = rx.id;
      b.setAttribute('role', 'menuitem');
      b.setAttribute('aria-label', rx.label);
      b.style.color = rx.color;
      b.append(reactSvg(rx.id, 24), el('span', 'comm-pick-label', rx.label));
      b.addEventListener('click', e => { e.stopPropagation(); choose(rx.id); });
      picker.append(b);
    });
    picker.addEventListener('keydown', e => {
      const items = [...picker.querySelectorAll('.comm-pick-btn')];
      const i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();
        const dir = (e.key === 'ArrowLeft') === (getComputedStyle(picker).direction === 'rtl') ? 1 : -1;
        items[(i + dir + items.length) % items.length].focus();
      }
    });

    const openNow = touch => {
      if (openPicker && openPicker !== state) closePicker();
      clearTimeout(state.hideTimer);
      state.touch = touch;
      openPicker = state;
      picker.hidden = false;
      mainBtn.setAttribute('aria-expanded', 'true');
    };
    const scheduleHide = () => {
      clearTimeout(state.hideTimer);
      state.hideTimer = setTimeout(() => { if (openPicker === state && !state.touch) closePicker(); }, 450);
    };

    let hoverTimer = 0, pressTimer = 0, longPressed = false, startX = 0, startY = 0, tracking = false;
    wrap.addEventListener('pointerenter', e => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(state.hideTimer);
      if (openPicker === state) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => openNow(false), 380);
    });
    wrap.addEventListener('pointerleave', e => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(hoverTimer);
      if (openPicker === state) scheduleHide();
    });
    const pickAt = (x, y) => {
      const t = document.elementFromPoint(x, y);
      const b = t && t.closest ? t.closest('.comm-pick-btn') : null;
      return b && picker.contains(b) ? b : null;
    };
    mainBtn.addEventListener('contextmenu', e => { if (longPressed || pressTimer) e.preventDefault(); });
    mainBtn.addEventListener('touchstart', e => {
      const t = e.touches[0];
      startX = t.clientX; startY = t.clientY;
      longPressed = false;
      tracking = true;
      clearTimeout(pressTimer);
      pressTimer = setTimeout(() => {
        pressTimer = 0;
        if (!tracking) return;
        longPressed = true;
        openNow(true);
        if (navigator.vibrate) try { navigator.vibrate(12); } catch {}
      }, 420);
    }, { passive: true });
    mainBtn.addEventListener('touchmove', e => {
      const t = e.touches[0];
      if (!longPressed) {
        if (Math.abs(t.clientX - startX) > 10 || Math.abs(t.clientY - startY) > 10) { tracking = false; clearTimeout(pressTimer); pressTimer = 0; }
        return;
      }
      e.preventDefault();
      const b = pickAt(t.clientX, t.clientY);
      picker.querySelectorAll('.comm-pick-btn').forEach(x => x.classList.toggle('hover', x === b));
    }, { passive: false });
    mainBtn.addEventListener('touchend', e => {
      clearTimeout(pressTimer);
      pressTimer = 0;
      tracking = false;
      if (!longPressed) return;
      e.preventDefault();
      const t = e.changedTouches[0];
      const b = t ? pickAt(t.clientX, t.clientY) : null;
      if (b) choose(b.dataset.reaction);
      else picker.querySelectorAll('.comm-pick-btn.hover').forEach(x => x.classList.remove('hover'));
      setTimeout(() => { longPressed = false; }, 50);
    });
    mainBtn.addEventListener('touchcancel', () => { clearTimeout(pressTimer); pressTimer = 0; tracking = false; });
    mainBtn.addEventListener('click', () => {
      if (longPressed) return;
      clearTimeout(hoverTimer);
      closePicker();
      toggleReaction(post, active || 'like');
    });
    mainBtn.addEventListener('keydown', e => {
      if (e.key === 'ArrowUp' || (e.key === 'Enter' && e.shiftKey)) {
        e.preventDefault();
        openNow(true);
        const first = picker.querySelector('.comm-pick-btn');
        if (first) first.focus();
      }
    });

    wrap.append(picker, mainBtn);
    return wrap;
  }

  function renderCommentNode(c, post, isReply = false) {
    const item = el('div', 'comm-comment' + (isReply ? ' reply' : ''));
    const top = el('div', 'comm-comment-head');
    const cAuthor = el('div', 'comm-c-author');
    cAuthor.append(nameBadge(c.authorName), el('strong', '', c.authorName));
    const ctEl = el('small', 'muted', fmtTime(c.createdAt));
    ctEl.title = fullTime(c.createdAt);
    top.append(cAuthor, ctEl);
    const text = el('p', 'comm-comment-body', c.body);
    const actions = el('div', 'comm-comment-actions');
    const loved = localCloves.get(c.id) === true;
    const loveBtn = el('button', 'comm-clove-btn' + (loved ? ' active' : ''));
    loveBtn.type = 'button';
    loveBtn.append(reactSvg('love', 15), el('span', '', `لاف (${c.loves || 0})`));
    loveBtn.setAttribute('aria-pressed', loved ? 'true' : 'false');
    loveBtn.addEventListener('click', () => toggleCommentLove(c, post));
    actions.append(loveBtn);

    let replyForm = null;
    if (!isReply) {
      const replyBtn = el('button', 'comm-reply-toggle', 'رد');
      replyBtn.type = 'button';
      replyForm = el('form', 'comm-reply-form');
      replyForm.hidden = true;
      const rInp = el('textarea', 'comm-r-input');
      rInp.rows = 1;
      rInp.maxLength = 1000;
      rInp.placeholder = 'اكتب ردك على التعليق…';
      rInp.setAttribute('aria-label', 'ردك على التعليق');
      const rSend = el('button', 'btn primary small', 'إرسال');
      rSend.type = 'submit';
      const rFb = el('small', 'comm-form-fb');
      rFb.hidden = true;
      autoGrow(rInp, replyForm);
      replyForm.append(rInp, rSend, rFb);
      replyBtn.addEventListener('click', () => { replyForm.hidden = !replyForm.hidden; if (!replyForm.hidden) rInp.focus(); });
      replyForm.addEventListener('submit', async e => {
        e.preventDefault();
        const body = rInp.value.trim();
        if (!body || rSend.disabled) return;
        rSend.disabled = true;
        rFb.hidden = true;
        const r = await request('communityComment', { token: ctx.token, postId: post.id, parentId: c.id, body });
        rSend.disabled = false;
        if (r.ok && r.comment) {
          comments.push(r.comment);
          post.commentsCount = r.commentsCount || ((post.commentsCount || 0) + 1);
          refreshCard(post);
        } else showError(rFb, r.code);
      });
      actions.append(replyBtn);
    }

    item.append(top, text, actions);
    if (replyForm) item.append(replyForm);
    return item;
  }

  function buildPostCard(post, staggerIdx = 0, animate = true) {
    const card = el('article', 'comm-card' + (post.priority === 'important' ? ' important' : '') + (animate ? '' : ' no-anim'));
    card.dataset.id = post.id;
    if (animate) card.style.animationDelay = Math.min(staggerIdx * 45, 360) + 'ms';
    const meta = el('div', 'comm-card-head');
    const author = el('div', 'comm-author-row');
    const aMeta = el('div', 'comm-author');
    const tEl = el('small', 'muted', fmtTime(post.createdAt));
    tEl.title = fullTime(post.createdAt);
    aMeta.append(el('strong', '', post.authorName), tEl);
    author.append(nameBadge(post.authorName), aMeta);
    const badges = el('div', 'comm-badges');
    if (post.priority === 'important') badges.append(el('span', 'badge comm-badge-imp', 'مهم'));
    badges.append(el('span', 'badge', CAT_LABEL[post.category] || 'منشور'));
    meta.append(author, badges);
    card.append(meta);

    if (post.hook) card.append(el('h3', 'comm-hook', post.hook));
    if (post.body) card.append(el('p', 'comm-body', post.body));
    const imgSrc = post.imageUrl || (post.image && /^https:\/\/i\.ibb\.co\//.test(post.image) ? post.image : '');
    if (imgSrc) {
      const img = el('img', 'comm-post-img');
      img.src = imgSrc;
      img.alt = post.hook || 'صورة منشور';
      img.loading = 'lazy';
      img.decoding = 'async';
      const frame = el('div', 'comm-img-frame');
      const retry = el('button', 'btn outline small comm-img-retry', 'إعادة تحميل الصورة');
      retry.type = 'button';
      retry.hidden = true;
      let tries = 0;
      img.addEventListener('error', () => { frame.classList.add('failed'); retry.hidden = false; });
      img.addEventListener('load', () => { frame.classList.remove('failed'); retry.hidden = true; });
      retry.addEventListener('click', () => { tries++; retry.hidden = true; img.src = imgSrc + (imgSrc.includes('?') ? '&' : '?') + 'r=' + tries; });
      img.addEventListener('click', () => { if (!frame.classList.contains('failed')) openLightbox(img.src, img.alt); });
      frame.append(img, retry);
      card.append(frame);
    }

    if (post.category === 'poll' && Array.isArray(post.poll) && post.poll.length) {
      const pBox = el('div', 'comm-poll');
      const totalVotes = post.poll.reduce((a, o) => a + (Number(o.count) || 0), 0);
      const myVote = localPolls.has(post.id) ? localPolls.get(post.id) : -1;
      post.poll.forEach((opt, idx) => {
        const pct = totalVotes ? Math.round((opt.count || 0) * 100 / totalVotes) : 0;
        const b = el('button', 'comm-poll-opt' + (myVote === idx ? ' active' : ''));
        b.type = 'button';
        const fill = el('span', 'comm-poll-fill');
        fill.style.width = pct + '%';
        const lbl = el('span', 'comm-poll-txt', opt.text);
        const stat = el('small', 'comm-poll-stat', `${pct}% (${opt.count || 0})`);
        b.append(fill, lbl, stat);
        b.addEventListener('click', () => votePoll(post, idx));
        pBox.append(b);
      });
      card.append(pBox);
    }

    const countsRow = el('div', 'comm-counts');
    REACTIONS.forEach(rx => {
      const n = Number(post.reactions?.[rx.id] || 0);
      if (n > 0) {
        const chip = el('span', 'comm-count-pill');
        chip.append(reactSvg(rx.id, 14), el('span', '', `${rx.label} ${n}`));
        countsRow.append(chip);
      }
    });
    if (countsRow.children.length) card.append(countsRow);

    const bar = el('div', 'comm-actions');
    bar.append(buildReactionControl(post));
    const cBtn = el('button', 'comm-c-toggle', `التعليقات (${post.commentsCount || 0})`);
    cBtn.type = 'button';
    cBtn.addEventListener('click', () => {
      if (openComments.has(post.id)) openComments.delete(post.id);
      else openComments.add(post.id);
      refreshCard(post);
    });
    bar.append(cBtn);
    card.append(bar);

    if (openComments.has(post.id)) {
      const cBox = el('div', 'comm-comments');
      const postComments = comments.filter(c => c.postId === post.id);
      const topLevel = postComments.filter(c => !c.parentId);
      const repliesMap = new Map();
      postComments.filter(c => c.parentId).forEach(r => {
        if (!repliesMap.has(r.parentId)) repliesMap.set(r.parentId, []);
        repliesMap.get(r.parentId).push(r);
      });
      topLevel.forEach(c => {
        cBox.append(renderCommentNode(c, post, false));
        (repliesMap.get(c.id) || []).forEach(rep => cBox.append(renderCommentNode(rep, post, true)));
      });
      const cForm = el('form', 'comm-c-form');
      const cInp = el('textarea', 'comm-c-input');
      cInp.rows = 1;
      cInp.maxLength = 1000;
      cInp.placeholder = 'اكتب تعليقك (اسمك بس اللي بيظهر)…';
      cInp.setAttribute('aria-label', 'تعليقك');
      const cSend = el('button', 'btn primary small', 'تعليق');
      cSend.type = 'submit';
      const cFb = el('small', 'comm-form-fb');
      cFb.hidden = true;
      autoGrow(cInp, cForm);
      cForm.append(cInp, cSend, cFb);
      cForm.addEventListener('submit', async e => {
        e.preventDefault();
        const body = cInp.value.trim();
        if (!body || cSend.disabled) return;
        cSend.disabled = true;
        cFb.hidden = true;
        const r = await request('communityComment', { token: ctx.token, postId: post.id, parentId: '', body });
        cSend.disabled = false;
        if (r.ok && r.comment) {
          comments.push(r.comment);
          post.commentsCount = r.commentsCount || ((post.commentsCount || 0) + 1);
          refreshCard(post);
        } else showError(cFb, r.code);
      });
      cBox.append(cForm);
      card.append(cBox);
    }
    return card;
  }

  function autoGrow(input, form) {
    const fit = () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 180) + 'px'; };
    input.addEventListener('input', fit);
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && window.matchMedia('(hover: hover)').matches) { e.preventDefault(); form.requestSubmit(); }
    });
  }

  function refreshCard(post) {
    const feed = ctx?.el?.querySelector('#comm-feed');
    const old = feed ? [...feed.children].find(n => n.dataset && n.dataset.id === post.id) : null;
    if (!old) { renderFeed(); return; }
    if (openPicker && old.contains(openPicker.wrap)) closePicker();
    const focusSel = document.activeElement && old.contains(document.activeElement) ? document.activeElement.className : '';
    const next = buildPostCard(post, 0, false);
    old.replaceWith(next);
    if (focusSel) {
      const f = next.querySelector('.' + String(focusSel).trim().split(/\s+/)[0]);
      if (f) f.focus({ preventScroll: true });
    }
  }

  function updateLoadMore() {
    const wrap = ctx?.el?.querySelector('#comm-more-wrap');
    const btn = ctx?.el?.querySelector('#comm-more-btn');
    if (!wrap || !btn) return;
    wrap.hidden = !hasMore;
    btn.disabled = loadingMore;
    btn.textContent = loadingMore ? 'جاري التحميل…' : `تحميل المزيد (${posts.length} / ${totalCount})`;
  }

  function appendPostsProgressive(batch) {
    const feed = ctx?.el?.querySelector('#comm-feed');
    if (!feed || !batch.length) return;
    let idx = 0;
    function step() {
      if (idx >= batch.length) return;
      feed.append(buildPostCard(batch[idx], idx));
      idx++;
      if (idx < batch.length) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function renderFeed(animate = false) {
    const feed = ctx?.el?.querySelector('#comm-feed');
    if (!feed) return;
    closePicker();
    if (loading) {
      feed.replaceChildren(el('p', 'muted', 'جاري تحميل منشورات المجتمع…'));
      updateLoadMore();
      return;
    }
    if (!posts.length) {
      feed.replaceChildren(el('p', 'empty', 'مفيش منشورات مطابقة دلوقتي. كن أول واحد يشارك!'));
      updateLoadMore();
      return;
    }
    if (animate) {
      feed.replaceChildren();
      appendPostsProgressive(posts);
    } else {
      feed.replaceChildren(...posts.map((p, i) => buildPostCard(p, i, false)));
    }
    updateLoadMore();
  }

  function open(opts) {
    ctx = opts;
    renderShell();
    load(false);
  }

  return { open };
})();
