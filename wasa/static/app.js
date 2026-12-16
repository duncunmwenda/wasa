// Wasa front-end: talks to the Flask API. Colours/layout come from the original prototype CSS.
const CAT = {afrobeats:"🎵",bongo:"🎤",gengetone:"🔥",comedy:"😂",news:"📰",sports:"⚽",tech:"💻",education:"🎓",food:"🍲",travel:"🌍",religion:"🙏",gaming:"🎮"};
const LABEL2KEY = {"Afrobeats":"afrobeats","Bongo Flava":"bongo","Gengetone":"gengetone","Comedy":"comedy","News":"news","Sports":"sports","Tech":"tech","Education":"education","Food":"food","Travel":"travel","Religion":"religion","Gaming":"gaming"};
let videos = [], cur = null, curCat = "all", query = "";
let dataSaver = localStorage.getItem("wasa_ds") === "1";
let liked = JSON.parse(localStorage.getItem("wasa_liked") || "[]");
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = n => n >= 1e6 ? (n/1e6).toFixed(1)+"M" : n >= 1e3 ? (n/1e3).toFixed(1)+"K" : String(n);
const dur = s => { s = Math.round(s || 0); return Math.floor(s/60) + ":" + String(s%60).padStart(2, "0"); };
const initials = n => esc((n || "?").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase());
function ago(ts) {
  const s = Date.now()/1000 - ts;
  if (s < 3600) return Math.max(1, Math.floor(s/60)) + " min ago";
  if (s < 86400) return Math.floor(s/3600) + " hours ago";
  if (s < 2592000) return Math.floor(s/86400) + " days ago";
  return Math.floor(s/2592000) + " months ago";
}
function toast(msg) {
  const t = document.createElement("div");
  t.textContent = msg;
  t.style.cssText = "position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:var(--surface3);color:var(--text);padding:10px 18px;border-radius:20px;z-index:99999;font-size:14px;border:1px solid var(--accent)";
  document.body.appendChild(t); setTimeout(() => t.remove(), 2800);
}
async function api(url, opts) {
  const r = await fetch(url, opts);
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.statusText);
  return r.json();
}
// Thumbnails: real image if available, else orange gradient. Data Saver never downloads thumbnail images.
function thumb(v) {
  if (v.thumb && !dataSaver) return `<img src="${v.thumb}" alt="" loading="lazy">`;
  return `<div style="width:100%;height:100%;min-height:90px;display:flex;align-items:center;justify-content:center;font-size:40px;background:var(--gradient)">${CAT[v.category] || "▶"}</div>`;
}
function card(v) {
  return `<div class="video-card" onclick="openPlayer(${v.id})">
    <div class="video-thumb">${thumb(v)}<div class="video-duration">${dur(v.duration)}</div></div>
    <div class="video-info"><div class="video-avatar">${initials(v.channel)}</div>
    <div class="video-meta"><div class="video-title">${esc(v.title)}</div><div class="video-channel">${esc(v.channel)}</div>
    <div class="video-stats">${fmt(v.views)} views • ${ago(v.created)}</div></div></div></div>`;
}
function filtered() {
  return videos.filter(v => (curCat === "all" || v.category === curCat) &&
    (!query || (v.title + " " + v.channel).toLowerCase().includes(query)));
}
function renderVideos() {
  const list = filtered();
  $("videoGrid").innerHTML = list.length ? list.map(card).join("") :
    `<p style="color:var(--text2);padding:40px 0">No videos found.</p>`;
}
const shortCard = v => `<div class="short-card" onclick="openPlayer(${v.id})">${thumb(v)}
  <div class="short-overlay"><div class="short-title">${esc(v.title)}</div><div class="short-views">${fmt(v.views)} views</div></div></div>`;
function renderShorts() {
  const s = videos.filter(v => v.is_short);
  $("shortsContainer").innerHTML = s.length ? s.map(shortCard).join("") : `<p style="color:var(--text2)">Upload a video under 60 seconds to see it here.</p>`;
  $("page-shorts").innerHTML = `<div style="padding:24px"><h2 style="margin-bottom:16px">⚡ Wasa Shorts</h2>
    <div style="display:flex;flex-wrap:wrap;gap:12px">${s.map(shortCard).join("") || "<p style='color:var(--text2)'>No shorts yet.</p>"}</div></div>`;
}
function renderLive() {
  $("liveContainer").innerHTML = `<p style="color:var(--text2);padding:8px 0">Live streaming needs a streaming server (RTMP) and is not built yet.</p>`;
}
function renderTrending() {
  const sorted = [...videos].sort((a, b) => b.views - a.views);
  $("trendingContainer").innerHTML = sorted.map((v, i) => `
    <div class="trending-item" onclick="openPlayer(${v.id})"><div class="trending-rank ${i < 3 ? "top" : ""}">${i+1}</div>
    <div class="trending-thumb">${thumb(v)}</div><div class="trending-info"><div class="trending-title">${esc(v.title)}</div>
    <div class="trending-channel">${esc(v.channel)}</div><div class="trending-views">${fmt(v.views)} views • ${ago(v.created)}</div></div></div>`).join("");
}
function renderUpNext(id) {
  $("upNextContainer").innerHTML = videos.filter(v => v.id !== id).slice(0, 6).map(v => `
    <div class="video-card" style="margin-bottom:12px" onclick="openPlayer(${v.id})"><div style="display:flex;gap:10px">
    <div class="video-thumb" style="width:160px;height:90px;flex-shrink:0">${thumb(v)}<div class="video-duration">${dur(v.duration)}</div></div>
    <div style="flex:1;min-width:0"><div class="video-title" style="font-size:13px;margin-bottom:4px">${esc(v.title)}</div>
    <div class="video-channel" style="font-size:12px">${esc(v.channel)}</div><div class="video-stats" style="font-size:11px">${fmt(v.views)} views</div></div></div></div>`).join("");
}
function renderAll() { renderVideos(); renderShorts(); renderLive(); }
async function load() { videos = await api("/api/videos"); renderAll(); }

// ===== navigation =====
function showPage(p) {
  document.querySelectorAll('[id^="page-"]').forEach(e => e.classList.add("hidden"));
  $("page-" + p).classList.remove("hidden");
  document.querySelectorAll(".sidebar-item").forEach(s => s.classList.remove("active"));
  const si = document.querySelector(`.sidebar-item[onclick*="'${p}'"]`); if (si) si.classList.add("active");
  if (p === "trending") renderTrending();
  if (p === "studio") loadStudio();
  window.scrollTo(0, 0);
}
function filterCategory(cat) {
  document.querySelectorAll(".category-chip").forEach(c => c.classList.remove("active"));
  if (event && event.target) event.target.classList.add("active");
  curCat = cat; renderVideos();
}
function handleSearch() { query = $("searchInput").value.toLowerCase().trim(); renderVideos(); }

// ===== player =====
async function openPlayer(id) {
  const v = await api("/api/videos/" + id).catch(() => null);
  if (!v) return toast("Video not found");
  cur = v; viewed = false;
  const el = $("wasaVideo");
  el.preload = dataSaver ? "none" : "metadata";
  el.poster = dataSaver ? "" : (v.thumb || "");
  el.src = v.src;
  $("playerTitle").textContent = v.title;
  $("playerViews").textContent = fmt(v.views) + " views";
  $("playerDate").textContent = ago(v.created);
  $("playerOverlay").classList.add("active");
  document.body.style.overflow = "hidden";
  history.replaceState(null, "", "#v" + id);
  updateLike(); renderComments(v.comments); renderUpNext(id);
  if (!dataSaver) el.play().catch(() => {});   // Data Saver: no autoplay
}
let viewed = false;
function closePlayer() {
  const el = $("wasaVideo"); el.pause(); el.removeAttribute("src"); el.load();
  $("playerOverlay").classList.remove("active"); document.body.style.overflow = "";
  history.replaceState(null, "", location.pathname); load();
}
function updateLike() {
  const b = $("likeBtn"); const on = liked.includes(cur.id);
  b.classList.toggle("active", on); b.textContent = "👍 " + fmt(cur.likes);
}
async function toggleLike() {
  const on = liked.includes(cur.id);
  const r = await api(`/api/videos/${cur.id}/like`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({delta: on ? -1 : 1})});
  liked = on ? liked.filter(x => x !== cur.id) : [...liked, cur.id];
  localStorage.setItem("wasa_liked", JSON.stringify(liked)); cur.likes = r.likes; updateLike();
}
function shareVideo() {
  const url = location.origin + "/#v" + cur.id;
  (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast("Link copied"), () => prompt("Copy link:", url));
}
function renderComments(list) {
  $("commentCount").textContent = list.length + " Comments";
  $("commentList").innerHTML = list.map(c => `<div class="comment"><div class="comment-avatar">${initials(c.name)}</div>
    <div class="comment-body"><div class="comment-author">${esc(c.name)} <span class="comment-time">• ${ago(c.created)}</span></div>
    <div class="comment-text">${esc(c.text)}</div></div></div>`).join("");
  cur.comments = list;
}
async function postComment() {
  const inp = $("commentInput"), text = inp.value.trim(); if (!text) return;
  let name = localStorage.getItem("wasa_name");
  if (!name) { name = (prompt("Your name for comments:") || "Guest").trim(); localStorage.setItem("wasa_name", name); }
  const c = await api(`/api/videos/${cur.id}/comments`, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify({name, text})});
  inp.value = ""; renderComments([c, ...cur.comments]);
}

// ===== upload (shows real progress, captures a thumbnail in the browser) =====
function openUploadModal() { $("uploadModal").classList.add("active"); }
function closeModal(id) { $(id).classList.remove("active"); }
function grabThumb(file) {
  return new Promise(res => {
    const v = document.createElement("video"); v.muted = true; v.preload = "metadata"; v.src = URL.createObjectURL(file);
    v.onloadedmetadata = () => { v.currentTime = Math.min(1, v.duration / 2); };
    v.onseeked = () => {
      const c = document.createElement("canvas"); c.width = 640; c.height = 360;
      c.getContext("2d").drawImage(v, 0, 0, 640, 360);
      c.toBlob(b => { URL.revokeObjectURL(v.src); res({blob: b, duration: v.duration}); }, "image/jpeg", 0.7);
    };
    v.onerror = () => res({blob: null, duration: 0});
  });
}
async function doUpload() {
  const f = $("upFile").files[0], title = $("upTitle").value.trim();
  if (!f) return toast("Choose a video file first");
  if (!title) return toast("Add a title");
  const btn = $("upBtn"); btn.disabled = true; btn.textContent = "Preparing...";
  const {blob, duration} = await grabThumb(f);
  const fd = new FormData();
  fd.append("file", f); fd.append("title", title); fd.append("descr", $("upDesc").value);
  fd.append("category", LABEL2KEY[$("upCat").value] || "education"); fd.append("visibility", $("upVis").value);
  fd.append("duration", duration || 0); if (blob) fd.append("thumb", blob, "t.jpg");
  const x = new XMLHttpRequest(); x.open("POST", "/api/upload");
  x.upload.onprogress = e => { if (e.lengthComputable) btn.textContent = "Uploading " + Math.round(e.loaded / e.total * 100) + "%"; };
  x.onload = async () => {
    btn.disabled = false; btn.textContent = "Upload Video";
    if (x.status === 200) { closeModal("uploadModal"); $("upFile").value = ""; $("upTitle").value = ""; $("upDesc").value = ""; toast("Uploaded! 🎉"); await load(); showPage("studio"); }
    else toast((JSON.parse(x.responseText || "{}").error) || "Upload failed");
  };
  x.onerror = () => { btn.disabled = false; btn.textContent = "Upload Video"; toast("Network error"); };
  x.send(fd);
}

// ===== data saver =====
function applyDataSaver() {
  const b = $("dataSaver"); b.classList.toggle("active", dataSaver);
  b.innerHTML = dataSaver ? "✅ Data Saver On" : "📶 Data Saver";
}
function toggleDataSaver() {
  dataSaver = !dataSaver; localStorage.setItem("wasa_ds", dataSaver ? "1" : "0");
  applyDataSaver(); renderAll();
  toast(dataSaver ? "Data Saver on: no thumbnails, no autoplay, video loads only when you press play" : "Data Saver off");
}

// ===== studio =====
async function loadStudio() {
  const s = await api("/api/studio"), max = Math.max(1, ...s.weekly.map(w => w.count));
  const stat = (l, v) => `<div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:16px;flex:1;min-width:120px">
    <div style="color:var(--text2);font-size:12px">${l}</div><div style="font-size:24px;font-weight:700;margin-top:4px">${v}</div></div>`;
  $("studioContent").innerHTML = `<div style="display:flex;gap:12px;flex-wrap:wrap;margin-bottom:20px">
    ${stat("Views", fmt(s.views))}${stat("Likes", fmt(s.likes))}${stat("Comments", s.comments)}${stat("Est. earnings", "KES " + s.est_kes)}</div>
    <p style="color:var(--text3);font-size:12px;margin-bottom:16px">Earnings are a demo estimate (KES ${50} per 1,000 views). Real payouts need ads and M-Pesa, which are not built yet.</p>
    <div style="background:var(--surface);border:1px solid var(--border);border-radius:12px;padding:16px;margin-bottom:20px">
    <div style="font-weight:600;margin-bottom:12px">Views, last 7 days</div>
    <div style="display:flex;align-items:flex-end;gap:10px;height:120px">${s.weekly.map(w => `<div style="flex:1;text-align:center;font-size:11px;color:var(--text2)">
    <div style="height:${Math.max(3, w.count / max * 90)}px;background:var(--gradient);border-radius:4px 4px 0 0"></div>${w.day}<br>${w.count}</div>`).join("")}</div></div>
    <div style="font-weight:600;margin-bottom:8px">Your videos</div>
    ${s.videos.length ? s.videos.map(v => `<div style="display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--border);cursor:pointer" onclick="openPlayer(${v.id})">
    <span>${esc(v.title)}</span><span style="color:var(--text2)">${fmt(v.views)} views • ${v.likes} likes • ${esc(v.visibility)}</span></div>`).join("")
    : `<p style="color:var(--text2)">No uploads yet. Press ➕ Create to upload your first video.</p>`}`;
}

// ===== init =====
document.addEventListener("keydown", e => { if (e.key === "Escape") { closePlayer(); closeModal("uploadModal"); } });
document.querySelectorAll(".modal-overlay").forEach(m => m.addEventListener("click", function (e) { if (e.target === this) this.classList.remove("active"); }));
const ua = $("uploadArea");
["dragover", "drop"].forEach(ev => ua.addEventListener(ev, e => {
  e.preventDefault();
  if (ev === "drop" && e.dataTransfer.files[0]) { $("upFile").files = e.dataTransfer.files; ua.querySelector("h3").textContent = e.dataTransfer.files[0].name; }
}));
$("upFile").addEventListener("change", () => { if ($("upFile").files[0]) ua.querySelector("h3").textContent = $("upFile").files[0].name; });
document.querySelectorAll(".comment-section .comment").forEach(e => e.remove());
applyDataSaver();
load().then(() => { const m = location.hash.match(/^#v(\d+)/); if (m) openPlayer(+m[1]); });

function showStudioTab(tab) {
  document.querySelectorAll(".studio-nav-item").forEach(s => s.classList.remove("active"));
  if (event && event.currentTarget) event.currentTarget.classList.add("active");
  if (tab !== "dashboard") toast("Only the Dashboard is built so far");
}
