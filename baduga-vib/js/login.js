BVSettings.apply();

// Redirect immediately if already logged in
(function redirectIfSession() {
  const s = BVAuth.currentUser();
  if (s) window.location.href = s.role === "admin" ? "admin.html" : "user.html";
})();

const tabUser = document.getElementById("tabUser");
const tabAdmin = document.getElementById("tabAdmin");
const panelUser = document.getElementById("panelUser");
const panelAdmin = document.getElementById("panelAdmin");

tabUser.onclick = () => {
  tabUser.classList.add("active"); tabAdmin.classList.remove("active");
  panelUser.classList.add("active"); panelAdmin.classList.remove("active");
};
tabAdmin.onclick = () => {
  tabAdmin.classList.add("active"); tabUser.classList.remove("active");
  panelAdmin.classList.add("active"); panelUser.classList.remove("active");
};

bvEnable3DTilt(document.querySelector(".tilt-3d-wrap"), "#authCard", 3);

// Toggle login/register inside listener panel
document.getElementById("showRegister").onclick = (e) => {
  e.preventDefault();
  document.getElementById("userLoginForm").style.display = "none";
  document.getElementById("userRegisterForm").style.display = "block";
};
document.getElementById("showLogin").onclick = (e) => {
  e.preventDefault();
  document.getElementById("userRegisterForm").style.display = "none";
  document.getElementById("userLoginForm").style.display = "block";
};

document.getElementById("userLoginBtn").onclick = () => {
  const name = document.getElementById("userLoginName").value.trim();
  const pass = document.getElementById("userLoginPass").value;
  if (!name || !pass) return bvToast("Enter username and password", "error");
  try {
    const session = BVAuth.login(name, pass);
    bvAnimatedRedirect(session.role === "admin" ? "admin.html" : "user.html", {
      title: `Welcome back, ${session.username}`,
      subtitle: "Tuning up your library…",
    });
  } catch (err) { bvToast(err.message, "error"); }
};

document.getElementById("guestBtn").onclick = () => {
  BVAuth.guest();
  bvAnimatedRedirect("user.html", { title: "Welcome, Guest", subtitle: "Setting up a quick listen…" });
};

document.getElementById("registerBtn").onclick = () => {
  const name = document.getElementById("regName").value.trim();
  const pass = document.getElementById("regPass").value;
  if (!name || pass.length < 4) return bvToast("Username required, password min 4 chars", "error");
  try {
    BVAuth.register(name, pass);
    BVAuth.login(name, pass);
    bvAnimatedRedirect("user.html", { title: `Welcome, ${name}`, subtitle: "Account created — let's vibe…" });
  } catch (err) { bvToast(err.message, "error"); }
};

document.getElementById("adminLoginBtn").onclick = () => {
  const name = document.getElementById("adminLoginName").value.trim();
  const pass = document.getElementById("adminLoginPass").value;
  if (!name || !pass) return bvToast("Enter admin username and password", "error");
  try {
    const session = BVAuth.login(name, pass);
    if (session.role !== "admin") return bvToast("This account is not an admin", "error");
    bvAnimatedRedirect("admin.html", { title: `Welcome back, ${session.username}`, subtitle: "Opening the admin panel…" });
  } catch (err) { bvToast(err.message, "error"); }
};
