/* 纯静态博客：数据来自 data/posts.json，无任何云端依赖 */
/* 正文支持 Markdown 与 assets/ 下的媒体文件，见 README.md */

let POSTS = []
const LS_POSTS = "blog_local_posts"
const LS_DELETED = "blog_deleted_ids"

function readLs(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch (err) { return fallback }
}

function writeLs(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) }
  catch (err) { toast("本地存储写入失败") }
}

function allPosts() {
  const added = readLs(LS_POSTS, [])
  const deleted = readLs(LS_DELETED, [])
  const base = POSTS.filter(function (p) { return deleted.indexOf(String(p.id)) === -1 })
  return base.concat(added).sort(function (a, b) {
    const ta = new Date(a.published_at || a.created_at || 0).getTime()
    const tb = new Date(b.published_at || b.created_at || 0).getTime()
    return tb - ta
  })
}

function toast(message) {
  const el = document.getElementById("toast")
  if (!el) return
  el.textContent = message
  el.hidden = false
  clearTimeout(toast._timer)
  toast._timer = setTimeout(function () { el.hidden = true }, 3000)
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, function (ch) {
    return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]
  })
}

function fmtDate(value) {
  if (!value) return ""
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ""
  return d.toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric" })
}

function parseRoute() {
  const raw = location.hash || "#/"
  const parts = raw.replace(/^#\/?/, "").split("/")
  return { name: parts[0] || "home", param: parts[1] }
}

/* ---------- 轻量 Markdown 渲染 ---------- */
function isMediaUrl(url) {
  return /\.(mp4|webm|ogg|mov|m4v)(\?.*)?$/i.test(url)
}

function inlineMarkdown(text) {
  let s = escapeHtml(text)
  // 行内代码
  s = s.replace(/`([^`]+)`/g, function (m, code) { return '<code class="inline-code">' + code + "</code>" })
  // 图片 ![alt](url)
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (m, alt, url) {
    return '<img class="md-img" src="' + url + '" alt="' + alt + '" loading="lazy">'
  })
  // 链接 [text](url)
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (m, label, url) {
    const external = /^https?:\/\//i.test(url)
    return '<a href="' + url + '"' + (external ? ' target="_blank" rel="noopener"' : "") + ">" + label + "</a>"
  })
  // 粗体
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  // 斜体
  s = s.replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>")
  return s
}

function markdownToHtml(src) {
  const lines = String(src ?? "").replace(/\r\n?/g, "\n").split("\n")
  const out = []
  let i = 0
  let inCode = false
  let codeBuf = []
  let listType = null

  function closeList() {
    if (listType) { out.push("</" + listType + ">"); listType = null }
  }

  while (i < lines.length) {
    const line = lines[i]

    // 代码块 ```
    if (/^\s*```/.test(line)) {
      closeList()
      if (!inCode) { inCode = true; codeBuf = [] }
      else { out.push('<pre class="md-code"><code>' + escapeHtml(codeBuf.join("\n")) + "</code></pre>"); inCode = false }
      i++; continue
    }
    if (inCode) { codeBuf.push(line); i++; continue }

    // 空行
    if (/^\s*$/.test(line)) { closeList(); i++; continue }

    // 分割线
    if (/^\s*(---+|\*\*\*+|___+)\s*$/.test(line)) { closeList(); out.push("<hr>"); i++; continue }

    // 标题 # ~ ######
    const h = line.match(/^\s*(#{1,6})\s+(.*)$/)
    if (h) {
      closeList()
      const level = h[1].length
      out.push("<h" + level + ' class="md-h' + level + '">' + inlineMarkdown(h[2]) + "</h" + level + ">")
      i++; continue
    }

    // 引用 >
    if (/^\s*>\s?/.test(line)) {
      closeList()
      const quote = []
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quote.push(lines[i].replace(/^\s*>\s?/, ""))
        i++
      }
      out.push('<blockquote class="md-quote">' + inlineMarkdown(quote.join("<br>")) + "</blockquote>")
      continue
    }

    // 无序列表 - / * / +
    const ul = line.match(/^\s*[-*+]\s+(.*)$/)
    if (ul) {
      if (listType !== "ul") { closeList(); out.push("<ul>"); listType = "ul" }
      out.push("<li>" + inlineMarkdown(ul[1]) + "</li>")
      i++; continue
    }

    // 有序列表 1.
    const ol = line.match(/^\s*\d+\.\s+(.*)$/)
    if (ol) {
      if (listType !== "ol") { closeList(); out.push("<ol>"); listType = "ol" }
      out.push("<li>" + inlineMarkdown(ol[1]) + "</li>")
      i++; continue
    }

    // 独占一行的图片 → 视频/文件/图片组件
    const soloImg = line.trim().match(/^!\[([^\]]*)\]\(([^)\s]+)\)$/)
    if (soloImg) {
      closeList()
      const alt = soloImg[1], url = soloImg[2]
      if (isMediaUrl(url)) {
        out.push('<video class="md-video" src="' + url + '" controls preload="metadata"></video>')
      } else {
        out.push('<figure class="md-figure"><img class="md-img" src="' + url + '" alt="' + alt + '" loading="lazy">' +
          (alt ? "<figcaption>" + escapeHtml(alt) + "</figcaption>" : "") + "</figure>")
      }
      i++; continue
    }

    // 独占一行的外链文件（下载）
    const soloFile = line.trim().match(/^\[([^\]]+)\]\(([^)\s]+\.(?:pdf|zip|rar|7z|doc|docx|xls|xlsx|txt|md)(\?.*)?)\)$/i)
    if (soloFile) {
      closeList()
      out.push('<a class="md-file" href="' + soloFile[2] + '" target="_blank" rel="noopener">📎 ' + escapeHtml(soloFile[1]) + "</a>")
      i++; continue
    }

    // 普通段落：连续非空行合并
    closeList()
    const para = [line]
    i++
    while (i < lines.length && !/^\s*$/.test(lines[i]) &&
           !/^\s*(#{1,6})\s|^\s*>\s?|^\s*[-*+]\s|^\s*\d+\.\s|^\s*```/.test(lines[i])) {
      para.push(lines[i]); i++
    }
    out.push('<p class="md-p">' + inlineMarkdown(para.join("<br>")) + "</p>")
  }

  closeList()
  if (inCode) out.push('<pre class="md-code"><code>' + escapeHtml(codeBuf.join("\n")) + "</code></pre>")
  return out.join("\n")
}

/* ---------- 页面渲染 ---------- */
function postCard(post) {
  const date = fmtDate(post.published_at || post.created_at)
  const tags = (post.tags || "").split(/[,，]/).map(function (t) { return t.trim() }).filter(Boolean)
  const cover = post.cover_url
    ? '<div class="card-cover"><img src="' + escapeHtml(post.cover_url) + '" alt=""></div>'
    : '<div class="card-cover card-cover-placeholder">✎</div>'
  return '<a class="post-card" href="#/post/' + post.id + '">' +
    cover +
    '<div class="card-body">' +
      '<div class="card-meta">' + escapeHtml(date) + (post.owner_name ? " · " + escapeHtml(post.owner_name) : "") + "</div>" +
      '<h3>' + escapeHtml(post.title) + "</h3>" +
      '<p>' + escapeHtml(post.summary || "") + "</p>" +
      (tags.length ? '<div class="tags">' + tags.map(function (t) { return '<span class="tag">' + escapeHtml(t) + "</span>" }).join("") + "</div>" : "") +
    "</div>" +
  "</a>"
}

function renderHome(app) {
  const posts = allPosts()
  if (posts.length === 0) {
    app.innerHTML =
      '<section class="hero"><h1>博客</h1><p>把读过的、想过的、做过的，留在这里。</p></section>' +
      '<div class="empty"><div class="empty-icon">✎</div><h2>还没有已发布的文章</h2><p>到「管理」页添加第一篇</p></div>'
    return
  }
  app.innerHTML =
    '<section class="hero"><h1>博客</h1><p>把读过的、想过的、做过的，留在这里。</p></section>' +
    '<div class="section-title"><h2>最新文章</h2><span>' + posts.length + ' 篇</span></div>' +
    '<div class="post-grid">' + posts.map(postCard).join("") + "</div>"
}

function renderManage(app) {
  const posts = allPosts()
  app.innerHTML =
    '<section class="manage">' +
      '<a class="back-link" href="#/">← 返回首页</a>' +
      '<h1>内容管理</h1>' +
      '<p class="manage-note">新增和删除只保存在本浏览器，不会同步到其他人，也不会改变站点源文件。</p>' +
      '<div class="manage-form">' +
        '<label class="field"><span>标题</span><input type="text" id="new-title" placeholder="文章标题"></label>' +
        '<label class="field"><span>摘要</span><input type="text" id="new-summary" placeholder="一句话介绍"></label>' +
        '<label class="field"><span>正文</span><textarea id="new-content" rows="8" placeholder="支持 Markdown"></textarea></label>' +
        '<label class="field"><span>标签（逗号分隔）</span><input type="text" id="new-tags" placeholder="技术, 生活"></label>' +
        '<button type="button" class="btn btn-primary" id="btn-add-post">添加内容</button>' +
      '</div>' +
      '<div class="batch-bar"><label class="select-all"><input type="checkbox" id="manage-select-all"> 全选</label>' +
      '<button type="button" class="btn btn-danger btn-sm" id="manage-delete-selected">删除选中</button>' +
      '<span class="batch-hint" id="manage-hint">共 ' + posts.length + ' 条</span></div>' +
      '<div class="manage-list">' + posts.map(function (p) {
        return '<div class="manage-item"><input type="checkbox" class="manage-check" value="' + escapeHtml(String(p.id)) + '">' +
          '<div class="manage-main"><a href="#/post/' + escapeHtml(String(p.id)) + '">' + escapeHtml(p.title) + "</a>" +
          '<div class="card-meta">' + fmtDate(p.published_at || p.created_at) + "</div></div>" +
          '<button type="button" class="btn btn-danger btn-sm manage-del" data-id="' + escapeHtml(String(p.id)) + '">删除</button></div>'
      }).join("") + "</div>" +
    "</section>"
  document.getElementById("btn-add-post").addEventListener("click", addPost)
  document.querySelectorAll(".manage-del").forEach(function (btn) {
    btn.addEventListener("click", function () { deletePosts([btn.getAttribute("data-id")]) })
  })
  const all = document.getElementById("manage-select-all")
  const hint = document.getElementById("manage-hint")
  function refreshHint() {
    const n = document.querySelectorAll(".manage-check:checked").length
    hint.textContent = n ? "已选 " + n + " 条 / 共 " + posts.length + " 条" : "共 " + posts.length + " 条"
    all.checked = n > 0 && n === posts.length
  }
  all.addEventListener("change", function () {
    const checked = all.checked
    document.querySelectorAll(".manage-check").forEach(function (c) { c.checked = checked })
    refreshHint()
  })
  document.querySelectorAll(".manage-check").forEach(function (c) { c.addEventListener("change", refreshHint) })
  document.getElementById("manage-delete-selected").addEventListener("click", function () {
    const ids = Array.from(document.querySelectorAll(".manage-check:checked")).map(function (c) { return c.value })
    if (!ids.length) { toast("请先选中要删除的内容"); return }
    deletePosts(ids)
  })
}

function addPost() {
  const title = document.getElementById("new-title").value.trim()
  const content = document.getElementById("new-content").value.trim()
  const summary = document.getElementById("new-summary").value.trim()
  const tags = document.getElementById("new-tags").value.trim()
  if (!title) { toast("请填写标题"); return }
  if (!content) { toast("请填写正文"); return }
  const now = new Date().toISOString()
  const added = readLs(LS_POSTS, [])
  added.push({
    id: "local-" + Date.now(),
    title: title,
    summary: summary,
    content: content,
    tags: tags,
    cover_url: null,
    published_at: now,
    created_at: now,
    owner_name: "本地",
  })
  writeLs(LS_POSTS, added)
  toast("已添加，仅本浏览器可见")
  renderManage(document.getElementById("app"))
}

function deletePosts(ids) {
  if (!window.confirm("确定删除选中的 " + ids.length + " 条内容？本地数据会一并清除。")) return
  const added = readLs(LS_POSTS, []).filter(function (p) { return ids.indexOf(String(p.id)) === -1 })
  const deleted = readLs(LS_DELETED, [])
  ids.forEach(function (id) {
    if (String(id).indexOf("local-") !== 0 && deleted.indexOf(String(id)) === -1) deleted.push(String(id))
  })
  writeLs(LS_POSTS, added)
  writeLs(LS_DELETED, deleted)
  toast("已删除 " + ids.length + " 条")
  renderManage(document.getElementById("app"))
}

function renderPost(app, id) {
  const post = allPosts().find(function (p) { return String(p.id) === String(id) })
  if (!post) {
    app.innerHTML = '<div class="empty"><h2>文章不存在</h2><a href="#/">返回首页</a></div>'
    return
  }
  const tags = (post.tags || "").split(/[,，]/).map(function (t) { return t.trim() }).filter(Boolean)
  app.innerHTML =
    '<article class="post-detail">' +
      '<a class="back-link" href="#/">← 返回列表</a>' +
      '<h1>' + escapeHtml(post.title) + "</h1>" +
      '<div class="detail-meta">' + fmtDate(post.published_at || post.created_at) +
        (post.owner_name ? " · " + escapeHtml(post.owner_name) : "") +
      "</div>" +
      (post.cover_url ? '<img class="detail-cover" src="' + escapeHtml(post.cover_url) + '" alt="">' : "") +
      (tags.length ? '<div class="tags">' + tags.map(function (t) { return '<span class="tag">' + escapeHtml(t) + "</span>" }).join("") + "</div>" : "") +
      (post.summary ? '<div class="post-summary">' + escapeHtml(post.summary) + "</div>" : "") +
      '<div class="post-content markdown-body">' + markdownToHtml(post.content) + "</div>" +
    "</article>"
}

function render() {
  const route = parseRoute()
  document.querySelectorAll("[data-nav]").forEach(function (el) {
    el.classList.toggle("active", el.getAttribute("data-nav") === route.name)
  })
  const app = document.getElementById("app")
  try {
    if (route.name === "home") renderHome(app)
    else if (route.name === "post") renderPost(app, route.param)
    else if (route.name === "manage") renderManage(app)
    else app.innerHTML = '<div class="empty"><h2>页面不存在</h2><a href="#/">返回首页</a></div>'
  } catch (err) {
    app.innerHTML = '<div class="empty"><h2>加载失败</h2><p>' + escapeHtml(err && err.message ? err.message : "未知错误") + "</p></div>"
  }
  window.scrollTo(0, 0)
}

async function bootstrap() {
  try {
    const resp = await fetch("data/posts.json", { cache: "no-cache" })
    if (!resp.ok) throw new Error("HTTP " + resp.status)
    POSTS = await resp.json()
  } catch (err) {
    document.getElementById("app").innerHTML =
      '<div class="empty"><h2>数据加载失败</h2><p>' + escapeHtml(err.message) + "</p></div>"
    return
  }
  window.addEventListener("hashchange", render)
  render()
}

bootstrap()
