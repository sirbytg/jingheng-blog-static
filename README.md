# 博客（纯静态版）

这是一个**纯静态博客**，数据烘焙在 `data/posts.json` 里，不依赖任何云端服务或账号登录。

## 本地预览

在目录下运行任意静态服务器，例如：

```bash
python -m http.server 8000
```

然后打开 http://localhost:8000

直接双击 `index.html` 也能看（部分浏览器对 `file://` 的 fetch 有限制，建议用本地服务器）。

## 部署

这是标准静态站点，可部署到任何静态托管服务：
- GitHub Pages
- Gitee Pages
- Vercel / Netlify / Cloudflare Pages
- 任意 Nginx / Apache 静态目录

无需构建步骤，把整个目录传上去即可。

## 更新内容

编辑 `data/posts.json`，按 `published_at` 倒序排列。字段说明：

- `id`：文章唯一编号
- `title`：标题
- `summary`：摘要（列表页显示）
- `content`：正文（支持 Markdown + `\n` 换行；图片/视频/文件放 `assets/` 后引用，详见博客内容维护教程.md）
- `cover_url`：封面图 URL，留空显示占位符
- `tags`：标签，逗号分隔
- `published_at`：发布时间
- `owner_name`：作者名

## 与完整版的区别

完整版（含登录、写文章、笔记管理、云端存储）在另一个仓库：
- 在线地址：https://jingheng-blog.app.workbuddy.host/?sharecode=W6NP7BCBCT
- Gitee：https://gitee.com/style-of-painting/jingheng-blog
- GitHub：https://github.com/sirbytg/dsh-mnemon-sync 的 `jingheng-blog/` 子目录

完整版的数据走 WorkBuddy Cloud，接口有域名白名单，只能在发布域名下使用；本静态版是把公开文章导出后的只读快照，任何域名都能访问。
