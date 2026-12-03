/* 纯静态博客：数据来自 data/posts.json，无任何云端依赖 */
/* 正文支持 Markdown 与 assets/ 下的媒体文件，见 README.md */

let POSTS = []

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
  if (POSTS.length === 0) {
    app.innerHTML =
      '<section class="hero"><h1>博客</h1><p>把读过的、想过的、做过的，留在这里。</p></section>' +
      '<div class="empty"><div class="empty-icon">✎</div><h2>还没有已发布的文章</h2><p>内容准备中</p></div>'
    return
  }
  app.innerHTML =
    '<section class="hero"><h1>博客</h1><p>把读过的、想过的、做过的，留在这里。</p></section>' +
    '<div class="section-title"><h2>最新文章</h2><span>' + POSTS.length + ' 篇</span></div>' +
    '<div class="post-grid">' + POSTS.map(postCard).join("") + "</div>"
}

function renderPost(app, id) {
  const post = POSTS.find(function (p) { return String(p.id) === String(id) })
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
    POSTS.sort(function (a, b) {
      const ta = new Date(a.published_at || a.created_at || 0).getTime()
      const tb = new Date(b.published_at || b.created_at || 0).getTime()
      return tb - ta
    })
  } catch (err) {
    document.getElementById("app").innerHTML =
      '<div class="empty"><h2>数据加载失败</h2><p>' + escapeHtml(err.message) + "</p></div>"
    return
  }
  window.addEventListener("hashchange", render)
  render()
}

bootstrap()
