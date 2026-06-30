const $ = (sel) => document.querySelector(sel);

const loadingEl = $('#loading');
const notDoubanEl = $('#not-douban');
const errorEl = $('#error');
const errorMsgEl = $('#errorMsg');
const contentEl = $('#content');
const savedEl = $('#saved');
const saveBtn = $('#saveBtn');
const saveStatusEl = $('#saveStatus');

let pageData = null;
let activeTabId = null;

function showState(state) {
  [loadingEl, notDoubanEl, errorEl, contentEl, savedEl].forEach((el) => {
    el.classList.toggle('hidden', true);
  });
  const map = { loading: loadingEl, notDouban: notDoubanEl, error: errorEl, content: contentEl, saved: savedEl };
  if (map[state]) map[state].classList.remove('hidden');
}

async function init() {
  showState('loading');

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTabId = tab?.id;
  if (!tab || !tab.url) {
    showState('notDouban');
    return;
  }

  const url = tab.url;
  const isBookPage = /^https?:\/\/book\.douban\.com\/subject\/\d+/i.test(url);
  const isFilmPage = /^https?:\/\/movie\.douban\.com\/subject\/\d+/i.test(url);

  if (!isBookPage && !isFilmPage) {
    showState('notDouban');
    return;
  }

  const msgType = isFilmPage ? 'SCRAPE_FILM' : 'SCRAPE_BOOK';

  try {
    const res = await chrome.tabs.sendMessage(tab.id, { type: msgType });
    if (!res || !res.success) {
      throw new Error(res?.error || '无法获取信息');
    }
    pageData = res.data;
    renderData(pageData);
    showState('content');
  } catch (err) {
    if (err.message.includes('Could not establish connection') ||
        err.message.includes('Receiving end does not exist')) {
      setTimeout(() => {
        chrome.tabs.sendMessage(tab.id, { type: msgType }).then((res2) => {
          if (res2 && res2.success) {
            pageData = res2.data;
            renderData(pageData);
            showState('content');
          } else {
            showError('请在豆瓣页面刷新后再试');
          }
        }).catch(() => showError('请在豆瓣页面刷新后再试'));
      }, 500);
      return;
    }
    showError(err.message);
  }
}

function renderData(data) {
  $('#title').textContent = data.title || '未知';

  if (data.cover) {
    $('#coverImg').src = data.cover;
  } else {
    $('#coverImg').style.display = 'none';
  }

  const meta = $('#meta');
  meta.innerHTML = '';

  let fields = [];

  if (data.pageType === 'film') {
    fields = [
      { label: '评分', value: data.rating ? `${data.rating} 分` : '' },
      { label: '导演', value: data.director },
      { label: '类型', value: data.genre },
      { label: '地区', value: data.region },
      { label: '上映日期', value: data.releaseDate },
    ];
  } else {
    fields = [
      { label: '评分', value: data.rating ? `${data.rating} 分` : '' },
      { label: '作者', value: data.author },
      { label: '出版社', value: data.publisher },
      { label: '出版时间', value: data.pubDate },
      { label: '页数', value: data.pages || '' },
      { label: 'ISBN', value: data.isbn },
    ];
  }

  fields.forEach((f) => {
    if (f.value) {
      const row = document.createElement('div');
      row.className = 'meta-row';
      row.innerHTML = `<span class="label">${f.label}</span><span class="value">${f.value}</span>`;
      meta.appendChild(row);
    }
  });
}

function showError(msg) {
  errorMsgEl.textContent = msg;
  showState('error');
}

saveBtn.addEventListener('click', async () => {
  if (!pageData) return;
  saveBtn.disabled = true;
  saveBtn.textContent = '保存中...';
  saveStatusEl.textContent = '';
  saveStatusEl.className = 'save-status';

  try {
    const res = await chrome.tabs.sendMessage(activeTabId, {
      type: 'SAVE_TO_NOTION',
      book: pageData,
    });
    if (res.success) {
      saveStatusEl.textContent = '保存成功！';
      saveStatusEl.className = 'save-status success';
      saveBtn.textContent = '已保存';
    } else {
      throw new Error(res.error);
    }
  } catch (err) {
    saveStatusEl.textContent = `保存失败: ${err.message}`;
    saveStatusEl.className = 'save-status error';
    saveBtn.textContent = '保存到 Notion';
    saveBtn.disabled = false;
  }
});

$('#retryBtn').addEventListener('click', init);

init();
