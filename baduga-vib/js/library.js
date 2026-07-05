BVSettings.apply();
const session = bvRequireAuth();
const isAdmin = session.role === "admin";

document.getElementById("sideUsername").textContent = session.username;
document.getElementById("sideRole").textContent = isAdmin ? "Administrator" : session.guest ? "Guest" : "Listener";
document.getElementById("avatarInitial").textContent = session.username[0].toUpperCase();
document.getElementById("backLink").href = isAdmin ? "admin.html" : "user.html";
document.getElementById("logoutBtn").onclick = () => bvAnimatedLogout();
bvWireMobileNav();
document.getElementById("libEmptyMsg").textContent = isAdmin
  ? "Add a track from the admin panel to see it here."
  : "Songs added by an admin will show up here.";

let allTracks = [];
let queue = [];
let queueIndex = -1;

async function loadLibrary() {
  allTracks = await BVDB.getAllTracks();
  applyFilter();
}

const libList = document.getElementById("libList");
const libEmpty = document.getElementById("libEmpty");

function applyFilter() {
  const q = document.getElementById("searchInput").value.trim().toLowerCase();
  const list = q
    ? allTracks.filter((t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q))
    : allTracks;
  renderList(list);
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function renderList(list) {
  libList.innerHTML = "";
  libEmpty.style.display = list.length === 0 ? "" : "none";

  list.forEach((track, i) => {
    const color = bvHashColor(track.id);
    const row = document.createElement("div");
    row.className = "lib-row stagger-item";
    row.style.setProperty("--i", i);
    row.style.setProperty("--lib-color", color);
    if (queue[queueIndex] && queue[queueIndex].id === track.id) row.classList.add("playing");

    const coverUrl = track.coverBlob ? URL.createObjectURL(track.coverBlob) : "";
    const initials = track.title.slice(0, 2).toUpperCase();

    row.innerHTML = `
      <div class="lib-swatch">${coverUrl ? `<img src="${coverUrl}">` : initials}</div>
      <div class="lib-info">
        <div class="lib-title">${escapeHtml(track.title)}</div>
        <div class="lib-sub">${escapeHtml(track.artist)} • ${bvFormatTime(track.duration)}</div>
      </div>
      <div class="lib-actions">
        <button class="btn-icon" data-action="play" data-id="${track.id}" title="Play">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
        </button>
        ${!isAdmin ? `
          <button class="btn-icon" data-action="like" data-id="${track.id}" title="Like">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="${track.liked ? 'var(--danger)' : 'none'}" stroke="${track.liked ? 'var(--danger)' : 'currentColor'}" stroke-width="2"><path d="M20.8 4.6a5.5 5.5 0 00-7.8 0L12 5.6l-1-1a5.5 5.5 0 00-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 000-7.8z"/></svg>
          </button>
          <button class="btn-icon" data-action="download" data-id="${track.id}" title="Download">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12"/><path d="M7 10l5 5 5-5"/><path d="M5 21h14"/></svg>
          </button>
        ` : `
          <button class="btn-icon" data-action="edit" data-id="${track.id}" title="Edit">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>
          </button>
          <button class="btn-icon" data-action="delete" data-id="${track.id}" title="Delete">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="var(--danger)" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>
          </button>
        `}
      </div>
    `;
    libList.appendChild(row);
  });

  libList.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      const id = btn.dataset.id;
      const action = btn.dataset.action;
      if (action === "play") playFromList(id, list);
      if (action === "like") toggleLike(id);
      if (action === "download") downloadTrack(id);
      if (action === "edit") openEditModal(id);
      if (action === "delete") openDeleteModal(id);
    });
  });

  bvEnable3DTilt(libList, ".lib-row", 3);
}

document.getElementById("searchInput").addEventListener("input", applyFilter);

async function toggleLike(id) {
  const track = allTracks.find((t) => t.id === id);
  if (!track) return;
  await BVDB.updateTrack(id, { liked: !track.liked });
  bvToast(!track.liked ? "Added to Liked Songs" : "Removed from Liked Songs");
  loadLibrary();
}

async function downloadTrack(id) {
  const track = await BVDB.getTrack(id);
  if (!track) return;
  const url = URL.createObjectURL(track.audioBlob);
  const a = document.createElement("a");
  a.href = url;
  a.download = track.title.replace(/[\\/:*?"<>|]/g, "").trim() + ".mp3";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  bvToast("Downloading " + track.title, "success");
}

/* ---------- Admin: edit / delete ---------- */
const editModal = document.getElementById("editModal");
const deleteModal = document.getElementById("deleteModal");
let editingId = null;
let deletingId = null;

function openEditModal(id) {
  const track = allTracks.find((t) => t.id === id);
  if (!track) return;
  editingId = id;
  document.getElementById("editTitle").value = track.title;
  document.getElementById("editArtist").value = track.artist;
  document.getElementById("editCover").value = "";
  editModal.style.display = "flex";
}
document.getElementById("editCancelBtn").onclick = () => (editModal.style.display = "none");
editModal.addEventListener("click", (e) => { if (e.target === editModal) editModal.style.display = "none"; });

let editAutoCover = null;
document.getElementById("editAutoCoverBtn").onclick = async () => {
  const title = document.getElementById("editTitle").value.trim() || "Track";
  const artist = document.getElementById("editArtist").value.trim();
  editAutoCover = await bvGenerateCoverArt(title, title + artist);
  document.getElementById("editCover").value = "";
  bvToast("New cover generated — click Save changes to apply", "success");
};

document.getElementById("editSaveBtn").onclick = async () => {
  const title = document.getElementById("editTitle").value.trim();
  const artist = document.getElementById("editArtist").value.trim();
  const coverFile = document.getElementById("editCover").files[0];
  if (!title) return bvToast("Title cannot be empty", "error");
  const changes = { title, artist: artist || "Unknown Artist" };
  if (coverFile) changes.coverBlob = coverFile;
  else if (editAutoCover) changes.coverBlob = editAutoCover;
  await BVDB.updateTrack(editingId, changes);
  bvToast("Track updated", "success");
  editModal.style.display = "none";
  editAutoCover = null;
  loadLibrary();
};

function openDeleteModal(id) { deletingId = id; deleteModal.style.display = "flex"; }
document.getElementById("cancelDeleteBtn").onclick = () => (deleteModal.style.display = "none");
deleteModal.addEventListener("click", (e) => { if (e.target === deleteModal) deleteModal.style.display = "none"; });
document.getElementById("confirmDeleteBtn").onclick = async () => {
  await BVDB.deleteTrack(deletingId);
  bvToast("Track deleted", "success");
  deleteModal.style.display = "none";
  loadLibrary();
};

/* ================= PLAYER ================= */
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

const s = BVSettings.get();
audioEl.volume = s.defaultVolume;
pbVolume.value = s.defaultVolume;
if (isAdmin) pbLike.style.display = "none";

let pbCurrentId = null;

function playFromList(id, list) {
  queue = list;
  queueIndex = list.findIndex((t) => t.id === id);
  loadAndPlay(queue[queueIndex]);
}

function loadAndPlay(track) {
  if (!track) return;
  playerBar.style.display = "flex";
  audioEl.src = URL.createObjectURL(track.audioBlob);
  audioEl.play();
  pbTitle.textContent = track.title;
  pbArtist.textContent = track.artist;
  pbCover.src = track.coverBlob ? URL.createObjectURL(track.coverBlob) : "assets/logo.svg";
  if (!isAdmin) updateLikeIcon(track.liked);
  pbCurrentId = track.id;
  applyFilter();
}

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
  const cur = BVSettings.get();
  if (cur.autoplay) playNext(); else { iconPlay.style.display = ""; iconPause.style.display = "none"; }
});

document.getElementById("pbNext").onclick = playNext;
document.getElementById("pbPrev").onclick = playPrev;
function playNext() { if (!queue.length) return; queueIndex = (queueIndex + 1) % queue.length; loadAndPlay(queue[queueIndex]); }
function playPrev() {
  if (!queue.length) return;
  if (audioEl.currentTime > 3) { audioEl.currentTime = 0; return; }
  queueIndex = (queueIndex - 1 + queue.length) % queue.length;
  loadAndPlay(queue[queueIndex]);
}
pbVolume.addEventListener("input", () => { audioEl.volume = parseFloat(pbVolume.value); BVSettings.set({ defaultVolume: audioEl.volume }); });
pbLike.onclick = async () => { if (pbCurrentId) { await toggleLike(pbCurrentId); const t = await BVDB.getTrack(pbCurrentId); updateLikeIcon(t.liked); } };
document.getElementById("pbDownload").onclick = () => { if (pbCurrentId) downloadTrack(pbCurrentId); };

loadLibrary();
