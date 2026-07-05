const session = bvRequireAuth();
BVSettings.apply();

document.getElementById("sideUsername").textContent = session.username;
document.getElementById("sideRole").textContent = session.role === "admin" ? "Administrator" : session.guest ? "Guest" : "Listener";
document.getElementById("avatarInitial").textContent = session.username[0].toUpperCase();
document.getElementById("backLink").href = session.role === "admin" ? "admin.html" : "user.html";
document.getElementById("logoutBtn").onclick = () => bvAnimatedLogout();
bvWireMobileNav();

// ---------- Appearance ----------
const s = BVSettings.get();

function paintThemeButtons() {
  document.querySelectorAll(".theme-btn").forEach((b) => b.classList.toggle("active", b.dataset.theme === BVSettings.get().theme));
}
function paintSwatches() {
  document.querySelectorAll(".swatch").forEach((sw) => sw.classList.toggle("active", sw.dataset.accent === BVSettings.get().accent));
}
paintThemeButtons();
paintSwatches();

document.querySelectorAll(".theme-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    BVSettings.set({ theme: btn.dataset.theme });
    BVSettings.apply();
    paintThemeButtons();
    bvToast("Theme updated");
  });
});

document.querySelectorAll(".swatch").forEach((sw) => {
  sw.addEventListener("click", () => {
    BVSettings.set({ accent: sw.dataset.accent });
    BVSettings.apply();
    paintSwatches();
    bvToast("Accent color updated");
  });
});

// ---------- Playback ----------
const autoplayToggle = document.getElementById("autoplayToggle");
autoplayToggle.checked = s.autoplay;
autoplayToggle.addEventListener("change", () => {
  BVSettings.set({ autoplay: autoplayToggle.checked });
});

const volSlider = document.getElementById("volSlider");
const volValue = document.getElementById("volValue");
volSlider.value = s.defaultVolume;
volValue.textContent = Math.round(s.defaultVolume * 100) + "%";
volSlider.addEventListener("input", () => {
  volValue.textContent = Math.round(volSlider.value * 100) + "%";
  BVSettings.set({ defaultVolume: parseFloat(volSlider.value) });
});

// ---------- Account ----------
document.getElementById("nameInput").value = session.username;
if (session.guest) {
  document.getElementById("passwordSection").style.display = "none";
}

document.getElementById("saveNameBtn").onclick = () => {
  const newName = document.getElementById("nameInput").value.trim();
  if (!newName) return bvToast("Name cannot be empty", "error");
  BVAuth.updateUsername(newName);
  document.getElementById("sideUsername").textContent = newName;
  document.getElementById("avatarInitial").textContent = newName[0].toUpperCase();
  bvToast("Name updated", "success");
};

document.getElementById("changePassBtn").onclick = () => {
  const cur = document.getElementById("curPass").value;
  const next = document.getElementById("newPass").value;
  if (next.length < 4) return bvToast("New password must be at least 4 characters", "error");
  try {
    BVAuth.changePassword(cur, next);
    document.getElementById("curPass").value = "";
    document.getElementById("newPass").value = "";
    bvToast("Password updated", "success");
  } catch (err) {
    bvToast(err.message, "error");
  }
};

// ---------- Storage ----------
(async function showStorageInfo() {
  try {
    const tracks = await BVDB.getAllTracks();
    document.getElementById("storageDesc").textContent =
      `${tracks.length} track${tracks.length === 1 ? "" : "s"} stored offline in this browser.`;
  } catch (e) {}
})();

document.getElementById("clearLibraryBtn").onclick = async () => {
  if (session.role !== "admin") return bvToast("Only admins can clear the library", "error");
  if (!confirm("This will permanently delete every track in the offline library. Continue?")) return;
  await BVDB.clearAll();
  bvToast("Library cleared", "success");
};
