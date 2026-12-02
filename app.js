/* 纯静态博客：数据来自 data/posts.json，无任何云端依赖 */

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
      '<div class="post-content">' + escapeHtml(post.content).replace(/\n/g, "<br>") + "</div>" +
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
    // 按发布时间倒序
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
