/* =========================================================
   BADUGA VIB — animations.js
   Shared helpers: deterministic per-track colors, staggered
   list entrance animation, and the login/logout transition
   overlay (matches index.html splash look & feel).
   ========================================================= */

// Deterministic HSL color generated from a string (track id/title),
// so every song gets a consistent "custom" color across visits.
function bvHashColor(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 62%, 58%)`;
}

// Applies a CSS custom property --i to each child so the
// .stagger-item animation (defined in style.css) cascades in order.
function bvStagger(container, selector) {
  const items = container.querySelectorAll(selector);
  items.forEach((el, i) => {
    el.style.setProperty("--i", i);
    el.classList.add("stagger-item");
  });
}

// Full-screen branded overlay used for login success / logout,
// mirrors the splash screen so the app feels seamless.
function bvOverlayTransition({ title = "See you soon", subtitle = "Signing you out…", duration = 650 } = {}) {
  return new Promise((resolve) => {
    const overlay = document.createElement("div");
    overlay.className = "bv-overlay";
    overlay.innerHTML = `
      <div class="ov-inner">
        <img src="assets/logo.svg" alt="BADUGA VIB">
        <h2>${title}</h2>
        <p>${subtitle}</p>
        <div class="spin-ring"></div>
      </div>
    `;
    document.body.appendChild(overlay);
    setTimeout(() => resolve(overlay), duration);
  });
}

// Adds a subtle 3D tilt-on-hover effect to elements matching `selector`
// inside `container`. Safe to call repeatedly after re-rendering a list —
// it skips elements that already have the listener attached.
function bvEnable3DTilt(container, selector, maxDeg = 7) {
  const items = container.querySelectorAll(selector);
  items.forEach((el) => {
    if (el.dataset.tiltBound) return;
    el.dataset.tiltBound = "1";
    el.classList.add("tilt-3d");
    el.addEventListener("mousemove", (e) => {
      const rect = el.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      el.style.transform = `rotateY(${x * maxDeg}deg) rotateX(${-y * maxDeg}deg) translateZ(2px)`;
    });
    el.addEventListener("mouseleave", () => { el.style.transform = "rotateY(0) rotateX(0) translateZ(0)"; });
  });
}

// Turns a filename like "arijit_singh-tum_hi_ho.mp3" or "Tum Hi Ho - Arijit Singh.mp3"
// into a clean { title, artist } guess, so drag-and-drop uploads can auto-name themselves.
function bvParseFileName(fileName) {
  let base = fileName.replace(/\.[^/.]+$/, ""); // strip extension
  base = base.replace(/[_]+/g, " ").replace(/\s+/g, " ").trim();

  let title = base, artist = "Unknown Artist";
  if (base.includes(" - ")) {
    const parts = base.split(" - ").map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      // Prefer "Artist - Title" ordering, the most common convention.
      artist = parts[0];
      title = parts.slice(1).join(" - ");
    }
  }
  // Title-case each word for a tidier auto-generated name.
  title = title.replace(/\b\w/g, (c) => c.toUpperCase());
  artist = artist.replace(/\b\w/g, (c) => c.toUpperCase());
  return { title: title || "Untitled Track", artist };
}

// Wires the hamburger button + off-canvas sidebar + backdrop that appear on
// small screens. Safe no-op on pages/screens where the elements don't exist.
function bvWireMobileNav() {
  const btn = document.getElementById("mobileMenuBtn");
  const sidebar = document.querySelector(".sidebar");
  const backdrop = document.getElementById("mobileNavBackdrop");
  if (!btn || !sidebar || !backdrop) return;

  function openNav() { sidebar.classList.add("open"); backdrop.classList.add("open"); }
  function closeNav() { sidebar.classList.remove("open"); backdrop.classList.remove("open"); }

  btn.addEventListener("click", openNav);
  backdrop.addEventListener("click", closeNav);
  sidebar.querySelectorAll("a").forEach((a) => a.addEventListener("click", closeNav));
  window.addEventListener("resize", () => { if (window.innerWidth > 860) closeNav(); });
}

function bvHashHue(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) { hash = (hash << 5) - hash + str.charCodeAt(i); hash |= 0; }
  return Math.abs(hash) % 360;
}

// Auto-generates cover art for a track that has no uploaded image — a colorful
// gradient tile (color matched to the track) with the song's initials, similar
// to how streaming apps auto-generate artwork for singles.
// Returns a Promise<Blob> (image/png), or null if canvas isn't available.
function bvGenerateCoverArt(title, seed) {
  return new Promise((resolve) => {
    try {
      const size = 512;
      const canvas = document.createElement("canvas");
      canvas.width = size; canvas.height = size;
      const ctx = canvas.getContext("2d");

      const baseHue = bvHashHue(seed || title || "BADUGA");
      const c1 = `hsl(${baseHue}, 62%, 46%)`;
      const c2 = `hsl(${(baseHue + 48) % 360}, 70%, 60%)`;

      const grad = ctx.createLinearGradient(0, 0, size, size);
      grad.addColorStop(0, c1);
      grad.addColorStop(1, c2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);

      // Soft decorative waveform bars, echoing the app logo.
      ctx.globalAlpha = 0.18;
      ctx.fillStyle = "#ffffff";
      const barCount = 5, barW = size * 0.06, gap = size * 0.03;
      const totalW = barCount * barW + (barCount - 1) * gap;
      let x = (size - totalW) / 2;
      const heights = [0.28, 0.5, 0.78, 0.42, 0.32];
      heights.forEach((h) => {
        const bh = size * h;
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(x, size * 0.72 - bh, barW, bh, barW / 2);
        else ctx.rect(x, size * 0.72 - bh, barW, bh);
        ctx.fill();
        x += barW + gap;
      });
      ctx.globalAlpha = 1;

      // Initials.
      const words = (title || "").trim().split(/\s+/).filter(Boolean);
      let initials = "\u266A";
      if (words.length === 1) initials = words[0].slice(0, 2).toUpperCase();
      else if (words.length > 1) initials = (words[0][0] + words[1][0]).toUpperCase();

      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.font = `800 ${size * 0.32}px Poppins, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.shadowColor = "rgba(0,0,0,0.25)";
      ctx.shadowBlur = 12;
      ctx.fillText(initials, size / 2, size * 0.4);

      canvas.toBlob((blob) => resolve(blob), "image/png");
    } catch (e) {
      resolve(null);
    }
  });
}

function bvAnimatedLogout(afterLogoutUrl = "login.html") {
  bvOverlayTransition({ title: "See you soon", subtitle: "Signing you out…", duration: 700 }).then(() => {
    BVAuth.logout();
    window.location.href = afterLogoutUrl;
  });
}

function bvAnimatedRedirect(url, opts) {
  bvOverlayTransition(opts).then(() => {
    window.location.href = url;
  });
}
