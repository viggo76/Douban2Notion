document.addEventListener('DOMContentLoaded', () => {
  const tokenInput = document.getElementById('token');
  const modeAutoBtn = document.getElementById('modeAuto');
  const modeManualBtn = document.getElementById('modeManual');
  const autoSection = document.getElementById('autoSection');
  const manualSection = document.getElementById('manualSection');
  const parentPageIdInput = document.getElementById('parentPageId');
  const createBtn = document.getElementById('createBtn');
  const createStatusEl = document.getElementById('createStatus');
  const createdIds = document.getElementById('createdIds');
  const autoBookDbId = document.getElementById('autoBookDbId');
  const autoFilmDbId = document.getElementById('autoFilmDbId');
  const bookDbInput = document.getElementById('bookDatabaseId');
  const filmDbInput = document.getElementById('filmDatabaseId');
  const saveBtn = document.getElementById('saveBtn');
  const statusEl = document.getElementById('status');

  let currentMode = 'manual';

  function setMode(mode) {
    currentMode = mode;
    modeAutoBtn.classList.toggle('active', mode === 'auto');
    modeManualBtn.classList.toggle('active', mode === 'manual');
    autoSection.classList.toggle('hidden', mode !== 'auto');
    manualSection.classList.toggle('hidden', mode !== 'manual');
  }

  modeAutoBtn.addEventListener('click', () => setMode('auto'));
  modeManualBtn.addEventListener('click', () => setMode('manual'));

  // Load saved settings
  chrome.storage.sync.get(['notionToken', 'bookDatabaseId', 'filmDatabaseId', 'autoCreated'], (items) => {
    if (items.notionToken) tokenInput.value = items.notionToken;
    if (items.bookDatabaseId) {
      bookDbInput.value = items.bookDatabaseId;
      autoBookDbId.value = items.bookDatabaseId;
    }
    if (items.filmDatabaseId) {
      filmDbInput.value = items.filmDatabaseId;
      autoFilmDbId.value = items.filmDatabaseId;
    }
    // Show created IDs if they were auto-created
    if (items.autoCreated && items.bookDatabaseId && items.filmDatabaseId) {
      createdIds.classList.remove('hidden');
      setMode('auto');
    } else {
      setMode('manual');
    }
  });

  // Auto-create databases
  createBtn.addEventListener('click', async () => {
    const token = tokenInput.value.trim();
    const parentPageId = parentPageIdInput.value.trim();

    if (!token) { showCreateStatus('请先填写 Token', 'error'); return; }
    if (!parentPageId) { showCreateStatus('请填写父页面 ID', 'error'); return; }

    createBtn.disabled = true;
    createBtn.textContent = '创建中...';
    createStatusEl.textContent = '';
    createStatusEl.className = '';

    try {
      const res = await chrome.runtime.sendMessage({
        type: 'DO_CREATE_DATABASES',
        token,
        parentPageId,
      });
      if (!res.success) throw new Error(res.error);

      autoBookDbId.value = res.result.bookDatabaseId;
      autoFilmDbId.value = res.result.filmDatabaseId;
      bookDbInput.value = res.result.bookDatabaseId;
      filmDbInput.value = res.result.filmDatabaseId;
      createdIds.classList.remove('hidden');

      // Auto-save to storage
      chrome.storage.sync.set({
        notionToken: token,
        bookDatabaseId: res.result.bookDatabaseId,
        filmDatabaseId: res.result.filmDatabaseId,
        autoCreated: true,
      });

      showCreateStatus('数据库创建成功！ID 已自动填入，点击"保存设置"确认', 'success');
      createBtn.textContent = '创建数据库';
      createBtn.disabled = false;
    } catch (err) {
      showCreateStatus(`创建失败: ${err.message}`, 'error');
      createBtn.textContent = '创建数据库';
      createBtn.disabled = false;
    }
  });

  function showCreateStatus(msg, type) {
    createStatusEl.textContent = msg;
    createStatusEl.className = type;
  }

  // Save settings
  saveBtn.addEventListener('click', () => {
    const token = tokenInput.value.trim();
    let bookDatabaseId, filmDatabaseId;

    if (currentMode === 'auto') {
      bookDatabaseId = autoBookDbId.value.trim();
      filmDatabaseId = autoFilmDbId.value.trim();
    } else {
      bookDatabaseId = bookDbInput.value.trim();
      filmDatabaseId = filmDbInput.value.trim();
    }

    if (!token) { showStatus('请填写 Token', 'error'); return; }

    chrome.storage.sync.set({ notionToken: token, bookDatabaseId, filmDatabaseId }, () => {
      showStatus('保存成功！', 'success');
    });
  });

  function showStatus(msg, type) {
    statusEl.textContent = msg;
    statusEl.className = type;
    setTimeout(() => { statusEl.textContent = ''; statusEl.className = ''; }, 3000);
  }
});
