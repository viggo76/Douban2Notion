document.addEventListener('DOMContentLoaded', () => {
  const tokenInput = document.getElementById('token');
  const bookDbInput = document.getElementById('bookDatabaseId');
  const filmDbInput = document.getElementById('filmDatabaseId');
  const saveBtn = document.getElementById('saveBtn');
  const statusEl = document.getElementById('status');

  chrome.storage.sync.get(['notionToken', 'bookDatabaseId', 'filmDatabaseId'], (items) => {
    if (items.notionToken) tokenInput.value = items.notionToken;
    if (items.bookDatabaseId) bookDbInput.value = items.bookDatabaseId;
    if (items.filmDatabaseId) filmDbInput.value = items.filmDatabaseId;
  });

  saveBtn.addEventListener('click', () => {
    const token = tokenInput.value.trim();
    const bookDatabaseId = bookDbInput.value.trim();
    const filmDatabaseId = filmDbInput.value.trim();

    if (!token) {
      showStatus('请填写 Token', 'error');
      return;
    }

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
