// Douban2Notion — Service Worker
// Writes scraped Douban data into user's existing Notion databases.

const API = 'https://api.notion.com/v1';
const VERSION = '2022-06-28';

console.log('[Douban2Notion] Service Worker started');

function h(token, extra = {}) {
  return { 'Authorization': `Bearer ${token}`, 'Notion-Version': VERSION, ...extra };
}

// ===== Book save =====

async function saveBook(book, token, databaseId) {
  const props = {};

  props['名称'] = { title: [{ text: { content: book.title || '' } }] };

  if (book.author) {
    const author = book.author.replace(/^[：:\s]+/, '').replace(/\s+/g, ' ').trim();
    if (author) props['作者'] = { select: { name: author } };
  }

  if (book.rating) {
    const n = parseFloat(book.rating);
    if (!isNaN(n)) props['豆瓣评分'] = { number: n };
  }

  if (book.summary) {
    props['简介'] = { rich_text: [{ text: { content: book.summary } }] };
  }

  if (book.publisher) {
    props['出版社'] = { select: { name: book.publisher } };
  }

  if (book.pages) {
    props['页数'] = { number: book.pages };
  }

  if (book.cover) {
    props['封面图片'] = {
      files: [{ type: 'external', name: 'cover', external: { url: book.cover } }]
    };
  }

  const res = await fetch(`${API}/pages`, {
    method: 'POST',
    headers: h(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ parent: { database_id: databaseId }, properties: props }),
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.message || `Notion API: ${res.status}`);
  }
  return res.json();
}

// ===== Film save =====

const REGION_MAP = {
  '中国大陆': '大陆',
  '中国': '大陆',
  '韩国': '韩国',
  '日本': '日本',
  '美国': '美国',
};

function mapRegion(raw) {
  if (!raw) return null;
  for (const [k, v] of Object.entries(REGION_MAP)) {
    if (raw.includes(k)) return v;
  }
  return null;
}

function parseReleaseDate(raw) {
  if (!raw) return null;
  const m = raw.match(/(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
}

function splitMultiSelect(raw) {
  if (!raw) return [];
  return raw.split('/').map((s) => s.trim()).filter(Boolean);
}

async function saveFilm(film, token, databaseId) {
  const props = {};

  props['名称'] = { title: [{ text: { content: film.title || '' } }] };

  // 导演 (multi_select) — split by /
  const directors = splitMultiSelect(film.director);
  if (directors.length > 0) {
    props['导演'] = { multi_select: directors.map((d) => ({ name: d })) };
  }

  // 类型 (multi_select) — split by /
  const genres = splitMultiSelect(film.genre);
  if (genres.length > 0) {
    props['类型'] = { multi_select: genres.map((g) => ({ name: g })) };
  }

  // 地区 (select)
  const region = mapRegion(film.region);
  if (region) {
    props['地区'] = { select: { name: region } };
  }

  // 豆瓣评分 (number)
  if (film.rating) {
    const n = parseFloat(film.rating);
    if (!isNaN(n)) props['豆瓣评分'] = { number: n };
  }

  // 上映日期 (date)
  const releaseDate = parseReleaseDate(film.releaseDate);
  if (releaseDate) {
    props['上映日期'] = { date: { start: releaseDate } };
  }

  // 集数 (number)
  if (film.episodes) {
    props['集数'] = { number: film.episodes };
  }

  // 种类 (select) — 电影/电视剧/综艺/动漫
  if (film.category) {
    props['种类'] = { select: { name: film.category } };
  }

  // 简介 (rich_text)
  if (film.summary) {
    props['简介'] = { rich_text: [{ text: { content: film.summary } }] };
  }

  // 封面 (files)
  if (film.cover) {
    props['封面'] = {
      files: [{ type: 'external', name: 'cover', external: { url: film.cover } }]
    };
  }

  const res = await fetch(`${API}/pages`, {
    method: 'POST',
    headers: h(token, { 'Content-Type': 'application/json' }),
    body: JSON.stringify({ parent: { database_id: databaseId }, properties: props }),
  });
  if (!res.ok) {
    const e = await res.json().catch(() => ({}));
    throw new Error(e.message || `Notion API: ${res.status}`);
  }
  return res.json();
}

// ===== Auto-create databases =====

const BOOK_DB_SCHEMA = {
  '名称': { title: {} },
  '作者': { select: {} },
  '简介': { rich_text: {} },
  '出版社': { select: {} },
  '豆瓣评分': { number: { format: 'number' } },
  '封面图片': { files: {} },
  '页数': { number: { format: 'number' } },
};

const FILM_DB_SCHEMA = {
  '名称': { title: {} },
  '导演': { multi_select: {} },
  '类型': { multi_select: {} },
  '地区': { select: {
    options: [
      { name: '大陆', color: 'red' },
      { name: '韩国', color: 'gray' },
      { name: '日本', color: 'blue' },
      { name: '美国', color: 'brown' },
    ]
  }},
  '豆瓣评分': { number: { format: 'number' } },
  '上映日期': { date: {} },
  '集数': { number: { format: 'number' } },
  '种类': { select: {
    options: [
      { name: '电影', color: 'blue' },
      { name: '电视剧', color: 'green' },
      { name: '综艺', color: 'orange' },
      { name: '动漫', color: 'purple' },
    ]
  }},
  '简介': { rich_text: {} },
  '封面': { files: {} },
};

async function createDatabases(token, parentPageId) {
  const [bookRes, filmRes] = await Promise.all([
    fetch(`${API}/databases`, {
      method: 'POST',
      headers: h(token, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        parent: { type: 'page_id', page_id: parentPageId },
        title: [{ type: 'text', text: { content: '图书' } }],
        properties: BOOK_DB_SCHEMA,
      }),
    }),
    fetch(`${API}/databases`, {
      method: 'POST',
      headers: h(token, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        parent: { type: 'page_id', page_id: parentPageId },
        title: [{ type: 'text', text: { content: '影视库' } }],
        properties: FILM_DB_SCHEMA,
      }),
    }),
  ]);

  if (!bookRes.ok) {
    const e = await bookRes.json().catch(() => ({}));
    throw new Error('图书 ' + (e.message || `API ${bookRes.status}`));
  }
  if (!filmRes.ok) {
    const e = await filmRes.json().catch(() => ({}));
    throw new Error('影视库 ' + (e.message || `API ${filmRes.status}`));
  }

  const bookData = await bookRes.json();
  const filmData = await filmRes.json();
  return { bookDatabaseId: bookData.id, filmDatabaseId: filmData.id };
}

// ===== Router =====

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'DO_CREATE_DATABASES') {
    (async () => {
      const { parentPageId, token } = message;
      if (!token) throw new Error('请先填写 Notion Token');
      if (!parentPageId) throw new Error('请填写父页面 ID');
      return createDatabases(token, parentPageId);
    })()
      .then((r) => sendResponse({ success: true, result: r }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }

  if (message.type === 'DO_SAVE') {
    (async () => {
      const { notionToken, bookDatabaseId, filmDatabaseId } =
        await chrome.storage.sync.get(['notionToken', 'bookDatabaseId', 'filmDatabaseId']);
      if (!notionToken) throw new Error('请先在设置页配置 Notion Token');

      const data = message.data;
      const pageType = data.pageType;

      let targetDbId;
      if (pageType === 'film') {
        targetDbId = filmDatabaseId;
        if (!targetDbId) throw new Error('请先在设置页配置影视库 Database ID');
        return saveFilm(data, notionToken, targetDbId);
      } else {
        targetDbId = bookDatabaseId;
        if (!targetDbId) throw new Error('请先在设置页配置图书 Database ID');
        return saveBook(data, notionToken, targetDbId);
      }
    })()
      .then((r) => sendResponse({ success: true, result: r }))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }
});
