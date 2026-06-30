# Douban2Notion：将豆瓣图书/影视信息同步到Notion的Chrome插件

## 背景

在 [Book2Notion](https://github.com/lyh081/Book2Notion) 的基础上扩展而来。原插件仅支持豆瓣图书，考虑到豆瓣影视（电影/电视剧/综艺/动漫）的爬取流程几乎一致，于是将其升级为同时支持图书和影视的版本。

## 安装

1. 下载源码

   ```shell
   git clone <repo-url>
   ```

2. 安装拓展

   由于Chrome禁止安装未上传Chrome商店的crx格式插件，所以需要在开发者模式中加载已经解压的扩展程序。

   1. 在扩展程序界面（地址栏输入 `chrome://extensions/`）点击右上角按钮打开 **开发者模式**；
   2. 选择左上角 **加载已解压的扩展程序**，在弹出的文件夹选择框中选择 `book2notion` 文件夹。

## 使用

### 1. 创建Notion机器人

在 [我的机器人](https://www.notion.so/my-integrations) 页面创建机器人（integration）。创建完成后，页面会显示 **Internal Integration Secret**（即 Bearer Token），点击 Show 可查看和复制。

这个 Token 后续会用到，请妥善保存。

### 2. 准备Notion数据库

插件需要两个已存在的 Notion Database，分别存放图书和影视信息。需要将机器人添加到这两个 Database 的 Connections 中（在 Database 页面右上角 `...` → Connections → 选择你的机器人）。

**图书 Database** 需要以下属性：

| 属性名 | 类型 |
|--------|------|
| 名称 | Title |
| 作者 | Select |
| 简介 | Rich text |
| 出版社 | Select |
| 豆瓣评分 | Number |
| 封面图片 | Files |
| 页数 | Number |

**影视库 Database** 需要以下属性：

| 属性名 | 类型 |
|--------|------|
| 名称 | Title |
| 导演 | Multi-select |
| 类型 | Multi-select |
| 地区 | Select（选项：大陆、韩国、日本、美国） |
| 豆瓣评分 | Number |
| 上映日期 | Date |
| 简介 | Rich text |
| 封面 | Files |

Database ID 就是该 Database 页面 URL 中最后的一串字符。例如：`https://www.notion.so/19**********************77`，ID 就是 `19**********************77`。

### 3. 设置插件

在扩展程序页面（`chrome://extensions/`）找到 Douban2Notion，点击 **详情** → **扩展程序选项**，进入设置页：

- **Notion Integration Token**：填入第1步获取的 Token（图书和影视共用）
- **图书 Database ID**：填入图书 Database 的 ID
- **影视库 Database ID**：填入影视库 Database 的 ID

点击 **保存设置** 即可。

### 4. 保存图书信息

打开任意豆瓣图书详情页（如 `book.douban.com/subject/*******/`），点击右上角插件图标，弹窗将展示当前图书信息（书名、封面、评分、作者、出版社等）。

点击 **保存到 Notion** 按钮，图书信息即写入你在设置页填写的「图书」Database。

### 5. 保存影视信息

打开任意豆瓣影视详情页（如 `movie.douban.com/subject/*******/`），点击右上角插件图标，弹窗将展示当前影视信息（名称、封面、评分、导演、类型、地区等）。

点击 **保存到 Notion** 按钮，影视信息即写入你在设置页填写的「影视库」Database。

## 支持的字段

### 图书

书名、封面图片、豆瓣评分、作者、出版社、出版时间、页数、ISBN、简介

### 影视

名称、封面图片、豆瓣评分、导演、类型、地区、上映日期、简介

## 注意事项

1. 请勿删除或重命名 Database 中的上述必要属性，否则保存会失败。
2. 用户可以在 Database 中**添加**任意额外属性，不影响插件使用。
3. 封面图片以外部链接形式存储（图片仍托管在豆瓣 CDN），如豆瓣限制外链可能无法正常显示。
4. 地区字段仅当豆瓣标注的制片国家/地区为「中国大陆/韩国/日本/美国」时才会自动填充，其他地区暂不映射。
5. 影视类型和导演以 Multi-select 形式存储，豆瓣中用 `/` 分隔的多个值会自动拆分。
