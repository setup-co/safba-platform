const authLoading = document.querySelector("#authLoading");
const guestArea = document.querySelector("#guestArea");
const userArea = document.querySelector("#userArea");
const loginTab = document.querySelector("#loginTab");
const registerTab = document.querySelector("#registerTab");
const loginForm = document.querySelector("#loginForm");
const registerForm = document.querySelector("#registerForm");
const requestStep = document.querySelector("#requestStep");
const otpStep = document.querySelector("#otpStep");
const otpDescription = document.querySelector("#otpDescription");
const otpCode = document.querySelector("#otpCode");
const authMessage = document.querySelector("#authMessage");
const resendOtp = document.querySelector("#resendOtp");
const resendTimer = document.querySelector("#resendTimer");
let mode = "login";
let challengeId = "";
let pendingPhone = "";
let resendSeconds = 0;
let resendInterval = null;

function toEnglishDigits(value) {
  return String(value || "")
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)));
}

document.querySelectorAll('input[inputmode="numeric"]').forEach((input) => {
  input.addEventListener("input", () => {
    input.value = toEnglishDigits(input.value).replace(/\D/g, "").slice(0, Number(input.maxLength) || 20);
  });
});

async function api(url, options = {}) {
  const response = await fetch(url, {
    cache: "no-store",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "ارتباط با سرور برقرار نشد");
  return data;
}

function showMessage(message, type = "error") {
  authMessage.textContent = message;
  authMessage.className = `auth-message ${type}`;
  authMessage.hidden = false;
}

function clearMessage() {
  authMessage.hidden = true;
  authMessage.textContent = "";
}

function setBusy(form, busy) {
  const button = form.querySelector('button[type="submit"]');
  if (!button) return;
  button.disabled = busy;
  if (busy) {
    button.dataset.label = button.textContent;
    button.textContent = "لطفاً صبر کنید...";
  } else if (button.dataset.label) {
    button.textContent = button.dataset.label;
  }
}

function selectMode(nextMode) {
  mode = nextMode;
  clearMessage();
  loginTab.classList.toggle("active", mode === "login");
  registerTab.classList.toggle("active", mode === "register");
  loginTab.setAttribute("aria-selected", String(mode === "login"));
  registerTab.setAttribute("aria-selected", String(mode === "register"));
  loginForm.hidden = mode !== "login";
  registerForm.hidden = mode !== "register";
}

function startResendTimer() {
  clearInterval(resendInterval);
  resendSeconds = 60;
  resendOtp.disabled = true;
  resendTimer.textContent = `(۶۰ ثانیه)`;
  resendInterval = setInterval(() => {
    resendSeconds -= 1;
    resendTimer.textContent = resendSeconds > 0 ? `(${resendSeconds.toLocaleString("fa-IR")} ثانیه)` : "";
    if (resendSeconds <= 0) {
      clearInterval(resendInterval);
      resendOtp.disabled = false;
    }
  }, 1000);
}

function showOtp(data, phone) {
  challengeId = data.challengeId;
  pendingPhone = phone;
  requestStep.hidden = true;
  otpStep.hidden = false;
  otpDescription.textContent = `کد ارسال‌شده به شماره ${phone} را وارد کنید. این کد تا پنج دقیقه معتبر است.`;
  otpCode.value = data.testCode || "";
  otpCode.focus();
  startResendTimer();
  if (data.testCode) showMessage(`حالت آزمایشی فعال است. کد: ${data.testCode}`, "success");
}

async function requestLogin() {
  const phone = loginForm.elements.phone.value.trim();
  const data = await api("/api/auth/request-login", { method: "POST", body: JSON.stringify({ phone }) });
  showOtp(data, phone);
}

async function requestRegistration() {
  const values = Object.fromEntries(new FormData(registerForm));
  const data = await api("/api/auth/request-registration", { method: "POST", body: JSON.stringify(values) });
  showOtp(data, values.phone.trim());
}

loginTab.addEventListener("click", () => selectMode("login"));
registerTab.addEventListener("click", () => selectMode("register"));
document.querySelector("[data-show-register]").addEventListener("click", () => selectMode("register"));

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage();
  setBusy(loginForm, true);
  try { await requestLogin(); } catch (error) { showMessage(error.message); } finally { setBusy(loginForm, false); }
});

registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage();
  setBusy(registerForm, true);
  try { await requestRegistration(); } catch (error) { showMessage(error.message); } finally { setBusy(registerForm, false); }
});

document.querySelector("#otpBack").addEventListener("click", () => {
  clearInterval(resendInterval);
  challengeId = "";
  otpCode.value = "";
  otpStep.hidden = true;
  requestStep.hidden = false;
  clearMessage();
});

resendOtp.addEventListener("click", async () => {
  clearMessage();
  resendOtp.disabled = true;
  try {
    if (mode === "login") await requestLogin();
    else await requestRegistration();
  } catch (error) {
    showMessage(error.message);
    resendOtp.disabled = false;
  }
});

otpStep.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage();
  setBusy(otpStep, true);
  try {
    const data = await api("/api/auth/verify", {
      method: "POST",
      body: JSON.stringify({ challengeId, code: otpCode.value }),
    });
    showMessage(data.message, "success");
    window.setTimeout(() => showUser(data.user), 700);
  } catch (error) {
    showMessage(error.message);
    otpCode.select();
  } finally {
    setBusy(otpStep, false);
  }
});

function showUser(user) {
  clearInterval(resendInterval);
  authLoading.hidden = true;
  guestArea.hidden = true;
  userArea.hidden = false;
  document.querySelector("#profileName").textContent = user.fullName;
  document.querySelector("#profilePhone").textContent = user.phone;
  document.querySelector("#profileBill").textContent = user.billId;
  document.querySelector("#profileCreated").textContent = new Date(user.createdAt).toLocaleDateString("fa-IR");
}

function showGuest() {
  authLoading.hidden = true;
  userArea.hidden = true;
  guestArea.hidden = false;
  requestStep.hidden = false;
  otpStep.hidden = true;
  selectMode("login");
}

document.querySelector("#userLogout").addEventListener("click", async () => {
  try {
    await api("/api/auth/logout", { method: "POST", body: "{}" });
    showGuest();
  } catch (error) {
    authLoading.hidden = true;
    guestArea.hidden = false;
    showMessage(error.message);
  }
});

api("/api/auth/me")
  .then((data) => data.authenticated ? showUser(data.user) : showGuest())
  .catch(() => showGuest());
