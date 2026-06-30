# Book2Notion 封面方案尝试记录

## 最终可用方案

```
豆瓣页面(content.js)                Service Worker(background.js)         Notion API
  │                                       │                                  │
  ├─ 同源 fetch 封面图                     │                                  │
  ├─ 获得 Blob (257KB)                    │                                  │
  ├─ await blob.arrayBuffer()             │                                  │
  ├─ Array.from(new Uint8Array(buf))      │                                  │
  │   → 纯数字数组 [255,216,...]            │                                  │
  │                                       │                                  │
  │── chrome.runtime.sendMessage ────────►│                                  │
  │   { coverBuffer: [255,216,...] }      │                                  │
  │                                       ├─ new Uint8Array(bytes)           │
  │                                       ├─ new Blob([u8a], {type})        │
  │                                       │                                  │
  │                                       ├─ POST /v1/file_uploads ────────►│
  │                                       │   ← { id, upload_url }          │
  │                                       ├─ POST /v1/file_uploads/{id}/send►│
  │                                       │   FormData multipart            │
  │                                       │   ← 200                         │
  │                                       ├─ POST /v1/pages ───────────────►│
  │                                       │   ← page created                │
  │                                       ├─ PATCH /v1/pages/{id} cover ───►│
  │                                       │   cover.file_upload={id}        │
  │                                       │   ← S3 URL                      │
  │                                       ├─ PATCH /v1/pages/{id} 封面属性 ─►│
  │                                       │   files=[{external: S3 URL}]    │
  │                                       │                                  │
  │◄── result ────────────────────────────│                                  │
```

**关键设计决策：**
- Blob 在 content script（page context）下载，绕过豆瓣防盗链
- 跨进程传输用 `ArrayBuffer → Uint8Array → Array.from` → JSON 序列化，不用 base64（避免数据膨胀）
- Service Worker 中 `new Uint8Array(bytes) → new Blob` 精准还原
- 上传走 Notion 官方 API：`POST /v1/file_uploads` → `POST .../send` (multipart FormData)
- 封面用 `PATCH /v1/pages/{id}` 挂载（不能在创建页面时一步完成）

---

## 失败方案

### 1. 直接外链 Douban URL

```
Notion 封面属性 ← https://img1.doubanio.com/view/subject/l/public/xxx.jpg
```

**失败原因：** Douban 有防盗链（Referer 检查），Notion 服务器请求豆瓣图片时被拒绝，Notion 里只显示链接无法预览。

---

### 2. weserv.nl 图片代理

```
Douban URL → https://images.weserv.nl/?url=<douban-url> → Notion
```

**失败原因：** weserv.nl 的服务器 IP 被 Douban 封禁，返回 `418 I'm a teapot`（豆瓣反爬虫幽默拒答）。

---

### 3. SM.MS 免费图床中转

```
content.js → 同源下载 → base64 → background.js → POST sm.ms/api/v2/upload → 外链 URL → Notion
```

**失败原因：** 此方案编写后未实际测试就被放弃：
- SM.MS 在中国大陆可能不可用
- base64 序列化/反序列化在 Service Worker 中不可靠
- 依赖第三方图床，稳定性无保障

---

### 4. Notion File Upload API — PUT upload_url

```
POST /v1/file_uploads → { upload_url }
PUT {upload_url} body=blob ← 错误！
```

**失败原因：** Notion File Upload API 的正确用法不是 PUT 原始二进制到 `upload_url`，而是 `POST /v1/file_uploads/{id}/send` + multipart FormData。`upload_url` 返回值不能用 `PUT` 方式上传。

（对比来自用户本地 agent 的成功经验：curl `-F "file=@cover.jpg"` 走 multipart）

---

### 5. 创建页面的同时设 cover

```
POST /v1/pages
{
  "cover": { "type": "file_upload", "file_upload": { "id": "..." } },
  "properties": { ... }
}
```

**失败原因：** `file_upload` 类型的 cover 不能在创建页面时一步设置。必须：
1. 先 `POST /v1/pages` 创建页面
2. 再 `PATCH /v1/pages/{id}` 挂载 cover

---

### 6. content script 直接调 Notion API

```
content.js (douban.com origin) → fetch(api.notion.com) ← CORS block
```

**失败原因：** Manifest V3 中 content script 的 `fetch` 受页面 CORS 策略限制，`douban.com` 到 `api.notion.com` 是跨域请求。`host_permissions` 只对 Service Worker 生效，不豁免 content script 的 CORS。

---
