BVSettings.apply();
const session = bvRequireAuth("user");

document.getElementById("sideUsername").textContent = session.username;
document.getElementById("sideRole").textContent = session.guest ? "Guest" : "Listener";
document.getElementById("avatarInitial").textContent = session.username[0].toUpperCase();
document.getElementById("logoutBtn").onclick = () => bvAnimatedLogout();
bvWireMobileNav();

// ---------- View state ----------
const navLinks = document.querySelectorAll(".nav a[data-view]");
let currentView = "allView"; // allView | likedView
navLinks.forEach((a) => {
  a.addEventListener("click", (e) => {
    e.preventDefault();
    navLinks.forEach((x) => x.classList.remove("active"));
    a.classList.add("active");
    currentView = a.dataset.view;
    document.getElementById("viewTitle").textContent = currentView === "likedView" ? "Liked Songs" : "All Songs";
    document.getElementById("viewSub").textContent = currentView === "likedView" ? "Songs you've hearted" : "Everything in your offline library";
    applyFilter();
  });
});

let allTracks = [];
let queue = [];
let queueIndex = -1;

async function loadLibrary() {
  allTracks = await BVDB.getAllTracks();
  applyFilter();
}

const trackGrid = document.getElementById("trackGrid");
const emptyState = document.getElementById("emptyState");

function applyFilter() {
  const q = document.getElementById("searchInput").value.trim().toLowerCase();
  let list = currentView === "likedView" ? allTracks.filter((t) => t.liked) : allTracks;
  if (q) list = list.filter((t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q));
  renderGrid(list);
}

function renderGrid(list) {
  trackGrid.innerHTML = "";
  emptyState.style.display = list.length === 0 ? "" : "none";
  document.getElementById("emptyMsg").textContent =
    currentView === "likedView" ? "Tap the heart on any song to save it here." : "Ask an admin to add some tracks to the library.";

  list.forEach((track) => {
    const card = document.createElement("div");
    card.className = "track-card";
    if (queue[queueIndex] && queue[queueIndex].id === track.id) card.classList.add("playing");
    const coverUrl = track.coverBlob ? URL.createObjectURL(track.coverBlob) : "";
    card.innerHTML = `
      <div class="cover-wrap">
        ${coverUrl ? `<img src="${coverUrl}">` : `<div class="cover-fallback"><svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg></div>`}
        <button class="play-fab" data-action="play" data-id="${track.id}">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
        </button>
      </div>
      <div class="t-title">${escapeHtml(track.title)}</div>
      <div class="t-artist">${escapeHtml(track.artist)}</div>
      <div class="t-actions">
        <button class="btn-icon" data-action="like" data-id="${track.id}" title="Like">
          <svg viewBox="0 0 24 24" fill="${track.liked ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2" style="color:${track.liked ? 'var(--danger)' : 'inherit'}"><path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.6l-1-1a5.5 5.5 0 00-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 000-7.8z"/></svg>
        </button>
        <button class="btn-icon" data-action="download" data-id="${track.id}" title="Download">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/></svg>
        </button>
      </div>
    `;
    card.classList.add("stagger-item");
    card.style.setProperty("--i", trackGrid.children.length);
    trackGrid.appendChild(card);
  });

  trackGrid.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      const action = btn.dataset.action;
      if (action === "play") playFromList(id, list);
      if (action === "like") toggleLike(id);
      if (action === "download") downloadTrack(id);
    });
  });

  bvEnable3DTilt(trackGrid, ".track-card", 8);
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

async function toggleLike(id) {
  const track = allTracks.find((t) => t.id === id);
  if (!track) return;
  await BVDB.updateTrack(id, { liked: !track.liked });
  bvToast(!track.liked ? "Added to Liked Songs" : "Removed from Liked Songs");
  await loadLibrary();
}

async function downloadTrack(id) {
  const track = await BVDB.getTrack(id);
  if (!track) return;
  const url = URL.createObjectURL(track.audioBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = sanitizeFileName(track.title) + ".mp3";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  bvToast("Downloading " + track.title, "success");
}

function sanitizeFileName(name) {
  return name.replace(/[\\/:*?"<>|]/g, "").trim() || "track";
}

document.getElementById("searchInput").addEventListener("input", applyFilter);

// ================= PLAYER =================
const audioEl = document.getElementById("audioEl");
const playerBar = document.getElementById("playerBar");
const pbCover = document.getElementById("pbCover");
const pbTitle = document.getElementById("pbTitle");
const pbArtist = document.getElementById("pbArtist");
const pbLike = document.getElementById("pbLike");
const pbPlayPause = document.getElementById("pbPlayPause");
const iconPlay = document.getElementById("iconPlay");
const iconPause = document.getElementById("iconPause");
const pbSeek = document.getElementById("pbSeek");
const pbCurTime = document.getElementById("pbCurTime");
const pbDurTime = document.getElementById("pbDurTime");
const pbVolume = document.getElementById("pbVolume");

const settings = BVSettings.get();
audioEl.volume = settings.defaultVolume;
pbVolume.value = settings.defaultVolume;

function playFromList(id, list) {
  queue = list;
  queueIndex = list.findIndex((t) => t.id === id);
  loadAndPlay(queue[queueIndex]);
}

function loadAndPlay(track) {
  if (!track) return;
  playerBar.style.display = "flex";
  const url = URL.createObjectURL(track.audioBlob);
  audioEl.src = url;
  audioEl.play();
  pbTitle.textContent = track.title;
  pbArtist.textContent = track.artist;
  pbCover.src = track.coverBlob ? URL.createObjectURL(track.coverBlob) : "assets/logo.svg";
  updateLikeIcon(track.liked);
  pbLike.dataset.id = track.id;
  pbCurrentId = track.id;
  applyFilter(); // refresh "playing" highlight
}

let pbCurrentId = null;

function updateLikeIcon(liked) {
  pbLike.classList.toggle("liked", !!liked);
  pbLike.querySelector("svg").setAttribute("fill", liked ? "currentColor" : "none");
}

pbPlayPause.onclick = () => {
  if (!audioEl.src) return bvToast("Pick a song first");
  if (audioEl.paused) audioEl.play(); else audioEl.pause();
};
audioEl.addEventListener("play", () => { iconPlay.style.display = "none"; iconPause.style.display = ""; });
audioEl.addEventListener("pause", () => { iconPlay.style.display = ""; iconPause.style.display = "none"; });

audioEl.addEventListener("loadedmetadata", () => {
  pbSeek.max = Math.floor(audioEl.duration) || 0;
  pbDurTime.textContent = bvFormatTime(audioEl.duration);
});
audioEl.addEventListener("timeupdate", () => {
  pbSeek.value = Math.floor(audioEl.currentTime);
  pbCurTime.textContent = bvFormatTime(audioEl.currentTime);
});
pbSeek.addEventListener("input", () => { audioEl.currentTime = pbSeek.value; });

audioEl.addEventListener("ended", () => {
  const s = BVSettings.get();
  if (s.autoplay) playNext(); else { iconPlay.style.display = ""; iconPause.style.display = "none"; }
});

document.getElementById("pbNext").onclick = playNext;
document.getElementById("pbPrev").onclick = playPrev;

function playNext() {
  if (!queue.length) return;
  queueIndex = (queueIndex + 1) % queue.length;
  loadAndPlay(queue[queueIndex]);
}
function playPrev() {
  if (!queue.length) return;
  if (audioEl.currentTime > 3) { audioEl.currentTime = 0; return; }
  queueIndex = (queueIndex - 1 + queue.length) % queue.length;
  loadAndPlay(queue[queueIndex]);
}

pbVolume.addEventListener("input", () => {
  audioEl.volume = parseFloat(pbVolume.value);
  BVSettings.set({ defaultVolume: audioEl.volume });
});

pbLike.onclick = () => { if (pbCurrentId) toggleLikeAndSync(pbCurrentId); };
async function toggleLikeAndSync(id) {
  await toggleLike(id);
  const track = await BVDB.getTrack(id);
  updateLikeIcon(track.liked);
}

document.getElementById("pbDownload").onclick = () => { if (pbCurrentId) downloadTrack(pbCurrentId); };

loadLibrary();
