/* =========================================================
   BADUGA VIB — db.js
   IndexedDB wrapper. Stores MP3 blobs + cover images locally
   in the browser so everything works fully offline (no server).
   ========================================================= */

const BVDB = (() => {
  const DB_NAME = "baduga_vib_db";
  const DB_VERSION = 1;
  const STORE_TRACKS = "tracks";
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_TRACKS)) {
          const store = db.createObjectStore(STORE_TRACKS, { keyPath: "id" });
          store.createIndex("addedAt", "addedAt");
          store.createIndex("title", "title");
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  function tx(storeName, mode) {
    return open().then((db) => db.transaction(storeName, mode).objectStore(storeName));
  }

  function uid() {
    return "t_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  // track = { title, artist, coverBlob (optional), audioBlob, duration }
  async function addTrack(track) {
    const store = await tx(STORE_TRACKS, "readwrite");
    const record = {
      id: uid(),
      title: track.title,
      artist: track.artist || "Unknown Artist",
      coverBlob: track.coverBlob || null,
      audioBlob: track.audioBlob,
      duration: track.duration || 0,
      addedAt: Date.now(),
      liked: false,
    };
    return new Promise((resolve, reject) => {
      const req = store.add(record);
      req.onsuccess = () => resolve(record);
      req.onerror = () => reject(req.error);
    });
  }

  async function updateTrack(id, changes) {
    const store = await tx(STORE_TRACKS, "readwrite");
    return new Promise((resolve, reject) => {
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const record = getReq.result;
        if (!record) return reject(new Error("Track not found"));
        Object.assign(record, changes);
        const putReq = store.put(record);
        putReq.onsuccess = () => resolve(record);
        putReq.onerror = () => reject(putReq.error);
      };
      getReq.onerror = () => reject(getReq.error);
    });
  }

  async function deleteTrack(id) {
    const store = await tx(STORE_TRACKS, "readwrite");
    return new Promise((resolve, reject) => {
      const req = store.delete(id);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  }

  async function getAllTracks() {
    const store = await tx(STORE_TRACKS, "readonly");
    return new Promise((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result.sort((a, b) => b.addedAt - a.addedAt));
      req.onerror = () => reject(req.error);
    });
  }

  async function getTrack(id) {
    const store = await tx(STORE_TRACKS, "readonly");
    return new Promise((resolve, reject) => {
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function clearAll() {
    const store = await tx(STORE_TRACKS, "readwrite");
    return new Promise((resolve, reject) => {
      const req = store.clear();
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error);
    });
  }

  return { addTrack, updateTrack, deleteTrack, getAllTracks, getTrack, clearAll };
})();

/* =========================================================
   Simple local auth + settings, stored in localStorage.
   Default admin account: username "admin" / password "admin123"
   ========================================================= */
const BVAuth = (() => {
  const USERS_KEY = "baduga_users";
  const SESSION_KEY = "baduga_session";

  function seedUsers() {
    let users = JSON.parse(localStorage.getItem(USERS_KEY) || "null");
    if (!users) {
      users = [{ username: "admin", password: "admin123", role: "admin" }];
      localStorage.setItem(USERS_KEY, JSON.stringify(users));
    }
    return users;
  }

  function getUsers() {
    return JSON.parse(localStorage.getItem(USERS_KEY) || "[]");
  }

  function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  }

  function register(username, password) {
    const users = getUsers();
    if (users.find((u) => u.username.toLowerCase() === username.toLowerCase())) {
      throw new Error("Username already exists");
    }
    users.push({ username, password, role: "user" });
    saveUsers(users);
    return { username, role: "user" };
  }

  function login(username, password) {
    const users = getUsers();
    const found = users.find(
      (u) => u.username.toLowerCase() === username.toLowerCase() && u.password === password
    );
    if (!found) throw new Error("Invalid username or password");
    const session = { username: found.username, role: found.role };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  }

  function guest() {
    const session = { username: "Guest", role: "user", guest: true };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
  }

  function currentUser() {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  }

  function updateUsername(newName) {
    const session = currentUser();
    if (!session) return;
    if (!session.guest) {
      const users = getUsers();
      const found = users.find((u) => u.username === session.username);
      if (found) found.username = newName;
      saveUsers(users);
    }
    session.username = newName;
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  function changePassword(oldPass, newPass) {
    const session = currentUser();
    if (!session || session.guest) throw new Error("Guests cannot change password");
    const users = getUsers();
    const found = users.find((u) => u.username === session.username);
    if (!found || found.password !== oldPass) throw new Error("Current password is incorrect");
    found.password = newPass;
    saveUsers(users);
  }

  seedUsers();
  return { register, login, guest, logout, currentUser, updateUsername, changePassword };
})();

const BVSettings = (() => {
  const KEY = "baduga_settings";
  const defaults = { theme: "dark", accent: "amber", defaultVolume: 0.8, autoplay: true };

  function get() {
    return Object.assign({}, defaults, JSON.parse(localStorage.getItem(KEY) || "{}"));
  }
  function set(changes) {
    const merged = Object.assign(get(), changes);
    localStorage.setItem(KEY, JSON.stringify(merged));
    return merged;
  }
  function apply() {
    const s = get();
    document.documentElement.setAttribute("data-theme", s.theme);
    document.documentElement.setAttribute("data-accent", s.accent);
  }
  return { get, set, apply };
})();

function bvFormatTime(sec) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function bvToast(message, type = "") {
  let root = document.getElementById("toast-root");
  if (!root) {
    root = document.createElement("div");
    root.id = "toast-root";
    document.body.appendChild(root);
  }
  const el = document.createElement("div");
  el.className = "toast " + type;
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => el.remove(), 2600);
}

function bvRequireAuth(requiredRole) {
  const session = BVAuth.currentUser();
  if (!session) {
    window.location.href = "login.html";
    return null;
  }
  if (requiredRole && session.role !== requiredRole) {
    window.location.href = session.role === "admin" ? "admin.html" : "user.html";
    return null;
  }
  return session;
}
