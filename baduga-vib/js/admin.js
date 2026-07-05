BVSettings.apply();
const session = bvRequireAuth("admin");

document.getElementById("sideUsername").textContent = session.username;
document.getElementById("avatarInitial").textContent = session.username[0].toUpperCase();
document.getElementById("logoutBtn").onclick = () => bvAnimatedLogout();
bvWireMobileNav();

// ---------- View switching ----------
const libraryView = document.getElementById("libraryView");
const uploadView = document.getElementById("uploadView");
const navLinks = document.querySelectorAll(".nav a[data-view]");

function showView(id) {
  [libraryView, uploadView].forEach((v) => (v.style.display = v.id === id ? "" : "none"));
  navLinks.forEach((a) => a.classList.toggle("active", a.dataset.view === id));
}
navLinks.forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); showView(a.dataset.view); }));
document.getElementById("goUploadBtn").onclick = () => showView("uploadView");
document.getElementById("emptyUploadBtn").onclick = () => showView("uploadView");
document.getElementById("cancelUploadBtn").onclick = () => { clearForm(); showView("libraryView"); };

// ---------- Upload / Save track ----------
const fAudio = document.getElementById("fAudio");
const fCover = document.getElementById("fCover");
const audioDropzone = document.getElementById("audioDropzone");
const coverDropzone = document.getElementById("coverDropzone");
const uploadQueue = document.getElementById("uploadQueue");
let pendingCoverFile = null;

function clearForm() {
  document.getElementById("fTitle").value = "";
  document.getElementById("fArtist").value = "";
  fAudio.value = "";
  fCover.value = "";
  pendingCoverFile = null;
  document.getElementById("coverDzHint").textContent = "Applies to single-file uploads only";
}

// --- Dropzone wiring (click-to-browse + drag & drop) ---
function wireDropzone(zone, input, onFiles) {
  zone.addEventListener("click", (e) => { if (e.target !== input) input.click(); });
  ["dragenter", "dragover"].forEach((evt) =>
    zone.addEventListener(evt, (e) => { e.preventDefault(); zone.classList.add("drag-over"); })
  );
  ["dragleave", "drop"].forEach((evt) =>
    zone.addEventListener(evt, (e) => { e.preventDefault(); zone.classList.remove("drag-over"); })
  );
  zone.addEventListener("drop", (e) => onFiles(Array.from(e.dataTransfer.files || [])));
  input.addEventListener("change", () => onFiles(Array.from(input.files || [])));
}

wireDropzone(audioDropzone, fAudio, (files) => {
  const audioFiles = files.filter((f) => f.type.startsWith("audio/") || /\.mp3$/i.test(f.name));
  if (!audioFiles.length) return bvToast("Please drop MP3 / audio files", "error");
  processAudioFiles(audioFiles);
});

wireDropzone(coverDropzone, fCover, (files) => {
  const imgFile = files.find((f) => f.type.startsWith("image/"));
  if (!imgFile) return bvToast("Please drop an image file", "error");
  pendingCoverFile = imgFile;
  document.getElementById("coverDzHint").textContent = `Selected: ${imgFile.name}`;
  bvToast("Cover ready — it'll attach to a single-file upload");
});

// --- Auto-name + queued upload for one or many dropped/selected files ---
async function processAudioFiles(files) {
  const manualTitle = document.getElementById("fTitle").value.trim();
  const manualArtist = document.getElementById("fArtist").value.trim();
  const useManualName = files.length === 1 && manualTitle;

  const items = files.map((file) => {
    const guess = bvParseFileName(file.name);
    return {
      file,
      title: useManualName ? manualTitle : guess.title,
      artist: useManualName ? manualArtist || guess.artist : guess.artist,
      el: null,
      status: "pending",
    };
  });

  uploadQueue.innerHTML = "";
  items.forEach((item) => {
    const row = document.createElement("div");
    row.className = "uq-item";
    row.innerHTML = `
      <div class="uq-spinner"></div>
      <div class="uq-name">${escapeHtml(item.title)} <span style="color:var(--text-faint);">— ${escapeHtml(item.artist)}</span></div>
      <div class="uq-status">Waiting…</div>
    `;
    uploadQueue.appendChild(row);
    item.el = row;
  });

  let successCount = 0;
  for (const item of items) {
    item.el.querySelector(".uq-status").textContent = "Uploading…";
    try {
      const duration = await getAudioDuration(item.file);
      const explicitCover = files.length === 1 ? pendingCoverFile : null;
      const coverBlob = explicitCover || (await bvGenerateCoverArt(item.title, item.title + item.artist));
      await BVDB.addTrack({
        title: item.title,
        artist: item.artist || "Unknown Artist",
        audioBlob: item.file,
        coverBlob,
        duration,
      });
      item.el.classList.add("done");
      item.el.querySelector(".uq-spinner").outerHTML =
        `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent-2-soft)" stroke-width="3"><path d="M20 6L9 17l-5-5"/></svg>`;
      item.el.querySelector(".uq-status").textContent = "Added";
      successCount++;
    } catch (err) {
      item.el.classList.add("error");
      item.el.querySelector(".uq-spinner").outerHTML =
        `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--danger-soft)" stroke-width="3"><path d="M18 6L6 18M6 6l12 12"/></svg>`;
      item.el.querySelector(".uq-status").textContent = "Failed";
    }
  }

  if (successCount) {
    bvToast(`Added ${successCount} track${successCount === 1 ? "" : "s"} to the library`, "success");
    renderLibrary();
  }
  clearForm();
}

document.getElementById("saveTrackBtn").onclick = async () => {
  const title = document.getElementById("fTitle").value.trim();
  const artist = document.getElementById("fArtist").value.trim();
  const audioFile = fAudio.files[0];
  if (!title) return bvToast("Please enter a song title", "error");
  if (!audioFile) return bvToast("Please choose an MP3 file first", "error");

  const btn = document.getElementById("saveTrackBtn");
  btn.disabled = true; btn.textContent = "Saving...";
  try {
    const duration = await getAudioDuration(audioFile);
    const coverBlob = pendingCoverFile || (await bvGenerateCoverArt(title, title + artist));
    await BVDB.addTrack({ title, artist: artist || "Unknown Artist", audioBlob: audioFile, coverBlob, duration });
    bvToast("Track added to library", "success");
    clearForm();
    showView("libraryView");
    renderLibrary();
  } catch (err) {
    bvToast("Failed to save track: " + err.message, "error");
  } finally {
    btn.disabled = false; btn.textContent = "Save track";
  }
};

function getAudioDuration(file) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.src = url;
    audio.addEventListener("loadedmetadata", () => {
      resolve(audio.duration || 0);
      URL.revokeObjectURL(url);
    });
    audio.addEventListener("error", () => resolve(0));
  });
}

// ---------- Render library list ----------
const libraryList = document.getElementById("libraryList");
const libraryEmpty = document.getElementById("libraryEmpty");
let allTracks = [];
let previewAudio = null;
let previewingId = null;

async function renderLibrary() {
  allTracks = await BVDB.getAllTracks();
  applyFilter();
}

function applyFilter() {
  const q = document.getElementById("searchInput").value.trim().toLowerCase();
  const filtered = q
    ? allTracks.filter((t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q))
    : allTracks;

  document.getElementById("trackCountSub").textContent = `${allTracks.length} track${allTracks.length === 1 ? "" : "s"} in library`;

  libraryList.innerHTML = "";
  libraryEmpty.style.display = filtered.length === 0 ? "" : "none";

  filtered.forEach((track) => {
    const row = document.createElement("div");
    row.className = "track-row";
    const coverUrl = track.coverBlob ? URL.createObjectURL(track.coverBlob) : "";
    row.innerHTML = `
      ${coverUrl ? `<img class="cover-sm" src="${coverUrl}">` : `<div class="cover-sm" style="display:flex;align-items:center;justify-content:center;color:var(--text-faint);">♪</div>`}
      <div class="info">
        <div class="row-title">${escapeHtml(track.title)}</div>
        <div class="row-sub">${escapeHtml(track.artist)} • ${bvFormatTime(track.duration)}</div>
      </div>
      <div class="row-actions">
        <button class="btn-icon" title="Preview" data-action="preview" data-id="${track.id}">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
        </button>
        <button class="btn-icon" title="Edit" data-action="edit" data-id="${track.id}">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>
        </button>
        <button class="btn-icon" title="Delete" data-action="delete" data-id="${track.id}">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="var(--danger)" stroke-width="2"><path d="M3 6h18"/><path d="M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2"/><path d="M19 6l-1 14a2 2 0 01-2 2H8a2 2 0 01-2-2L5 6"/></svg>
        </button>
      </div>
    `;
    row.classList.add("stagger-item");
    row.style.setProperty("--i", libraryList.children.length);
    libraryList.appendChild(row);
  });

  libraryList.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      const action = btn.dataset.action;
      if (action === "preview") togglePreview(id, btn);
      if (action === "edit") openEditModal(id);
      if (action === "delete") openDeleteModal(id);
    });
  });

  bvEnable3DTilt(libraryList, ".track-row", 4);
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

async function togglePreview(id, btn) {
  if (previewingId === id && previewAudio && !previewAudio.paused) {
    previewAudio.pause();
    previewingId = null;
    return;
  }
  const track = await BVDB.getTrack(id);
  if (!track) return;
  if (previewAudio) previewAudio.pause();
  previewAudio = new Audio(URL.createObjectURL(track.audioBlob));
  previewAudio.play();
  previewingId = id;
  bvToast("Previewing: " + track.title);
}

document.getElementById("searchInput").addEventListener("input", applyFilter);

// ---------- Edit modal ----------
const editModal = document.getElementById("editModal");
let editingId = null;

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

  try {
    await BVDB.updateTrack(editingId, changes);
    bvToast("Track updated", "success");
    editModal.style.display = "none";
    editAutoCover = null;
    renderLibrary();
  } catch (err) {
    bvToast("Update failed: " + err.message, "error");
  }
};

// ---------- Delete modal ----------
const deleteModal = document.getElementById("deleteModal");
let deletingId = null;

function openDeleteModal(id) {
  deletingId = id;
  deleteModal.style.display = "flex";
}
document.getElementById("cancelDeleteBtn").onclick = () => (deleteModal.style.display = "none");
deleteModal.addEventListener("click", (e) => { if (e.target === deleteModal) deleteModal.style.display = "none"; });

document.getElementById("confirmDeleteBtn").onclick = async () => {
  try {
    await BVDB.deleteTrack(deletingId);
    bvToast("Track deleted", "success");
    deleteModal.style.display = "none";
    renderLibrary();
  } catch (err) {
    bvToast("Delete failed: " + err.message, "error");
  }
};

renderLibrary();
