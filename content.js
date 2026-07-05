// Douban2Notion — Content Script
// Scrapes Douban book and film pages.

let cachedData = null;
const url = window.location.href;
const isBookPage = /^https?:\/\/book\.douban\.com\/subject\/\d+/i.test(url);
const isFilmPage = /^https?:\/\/movie\.douban\.com\/subject\/\d+/i.test(url);

// ===== Book Scraper =====

function scrapeBook() {
  const data = { pageType: 'book' };

  const titleEl = document.querySelector('#wrapper h1 span[property="v:itemreviewed"]');
  data.title = titleEl ? titleEl.textContent.trim() : '';

  const coverEl = document.querySelector('#mainpic img');
  let coverUrl = coverEl ? (coverEl.getAttribute('data-src') || coverEl.src || '') : '';
  if (coverUrl && coverUrl.startsWith('//')) coverUrl = 'https:' + coverUrl;
  coverUrl = coverUrl.replace(/\/view\/subject\/[ms]\/public\//, '/view/subject/l/public/');
  data.cover = coverUrl;

  data.rating = (document.querySelector('strong.ll.rating_num')?.textContent || '').trim();

  data.summary = scrapeBookSummary();

  const infoMap = parseInfoBlock(document.getElementById('info'));
  data.author = infoMap['作者'] || '';
  data.publisher = infoMap['出版社'] || '';
  data.pubDate = infoMap['出版年'] || infoMap['出版时间'] || '';
  data.pages = parseInt(infoMap['页数']) || 0;
  data.isbn = infoMap['ISBN'] || '';

  data.doubanUrl = url;
  cachedData = data;
  return data;
}

function scrapeBookSummary() {
  const selectors = [
    '#link-report .intro p',
    '#link-report .all .intro p',
    '#link-report .intro',
    '.related_info .intro p',
    '.indent .intro',
  ];
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el) {
      const text = el.textContent.trim();
      if (text.length > 10) return text.replace(/\s+/g, ' ').substring(0, 2000);
    }
  }
  return '';
}

// ===== Film Scraper =====

function scrapeFilm() {
  const data = { pageType: 'film' };

  const titleEl = document.querySelector('#wrapper h1 span[property="v:itemreviewed"]');
  data.title = titleEl ? titleEl.textContent.trim() : '';

  const coverEl = document.querySelector('#mainpic img');
  let coverUrl = coverEl ? (coverEl.getAttribute('data-src') || coverEl.src || '') : '';
  if (coverUrl && coverUrl.startsWith('//')) coverUrl = 'https:' + coverUrl;
  coverUrl = coverUrl.replace(/\/view\/subject\/[ms]\/public\//, '/view/subject/l/public/');
  data.cover = coverUrl;

  data.rating = (document.querySelector('strong.ll.rating_num')?.textContent || '').trim();

  data.summary = scrapeFilmSummary();

  const infoMap = parseInfoBlock(document.getElementById('info'));
  data.director = infoMap['导演'] || '';
  data.genre = infoMap['类型'] || '';
  data.region = infoMap['制片国家/地区'] || '';
  data.releaseDate = infoMap['上映日期'] || '';
  data.episodes = parseInt(infoMap['集数']) || 0;
  data.category = determineCategory(infoMap);

  data.doubanUrl = url;
  cachedData = data;
  return data;
}

function scrapeFilmSummary() {
  const selectors = [
    '#link-report .intro p',
    '#link-report .all .intro p',
    '#link-report .intro',
    '#link-report span[property="v:summary"]',
    '.related_info .intro p',
    '.indent .intro',
    '.indent > span[property="v:summary"]',
  ];
  for (const sel of selectors) {
    const el = document.querySelector(sel);
    if (el) {
      const text = el.textContent.trim();
      if (text.length > 10) return text.replace(/\s+/g, ' ').substring(0, 2000);
    }
  }
  return '';
}

function determineCategory(infoMap) {
  const genre = infoMap['类型'] || '';
  const hasEpisodes = !!infoMap['集数'];

  if (hasEpisodes) {
    if (/真人秀|脱口秀|歌舞|纪录片/.test(genre)) return '综艺';
    if (/动画/.test(genre)) return '动漫';
    return '电视剧';
  }
  if (/动画/.test(genre)) return '动漫';
  return '电影';
}

// ===== Shared =====

function parseInfoBlock(infoEl) {
  const map = {};
  if (!infoEl) return map;
  infoEl.querySelectorAll('span.pl').forEach((labelEl) => {
    const key = labelEl.textContent.trim().replace(/[：:]\s*$/, '').trim();
    if (!key) return;
    let value = '', node = labelEl.nextSibling;
    while (node) {
      if (node.nodeType === Node.TEXT_NODE) { value += node.textContent; }
      else if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.classList?.contains('pl')) break;
        if (node.tagName === 'BR') break;
        value += node.textContent || '';
      }
      node = node.nextSibling;
    }
    map[key] = value.replace(/^[：:\s]+/, '').replace(/\s+/g, ' ').trim();
  });
  return map;
}

// ===== Message Handlers =====

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'SCRAPE_BOOK') {
    try { sendResponse({ success: true, data: scrapeBook() }); }
    catch (err) { sendResponse({ success: false, error: err.message }); }
    return false;
  }

  if (message.type === 'SCRAPE_FILM') {
    try { sendResponse({ success: true, data: scrapeFilm() }); }
    catch (err) { sendResponse({ success: false, error: err.message }); }
    return false;
  }

  if (message.type === 'SAVE_TO_NOTION') {
    chrome.runtime.sendMessage({ type: 'DO_SAVE', data: message.book })
      .then((r) => sendResponse(r))
      .catch((err) => sendResponse({ success: false, error: err.message }));
    return true;
  }
});
