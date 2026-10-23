const fa = new Intl.NumberFormat("fa-IR");
const login = document.querySelector("#login");
const dashboard = document.querySelector("#dashboard");
const settingsForm = document.querySelector("#settingsForm");
const rows = document.querySelector("#rows");
const chatRows = document.querySelector("#chatRows");
const licensePreview = document.querySelector("#licensePreview");
const knowledgeFile = document.querySelector("#knowledgeFile");
const knowledgeFileHint = document.querySelector("#knowledgeFileHint");
const adminTabs = Array.from(document.querySelectorAll(".admin-tab"));
const adminPanels = Array.from(document.querySelectorAll(".admin-panel"));
let licenseImageDataUrl = "";

function showSafbaDialog(message, title = "پیام سافبا") {
  let backdrop = document.querySelector("#safba-dialog-backdrop");
  if (!backdrop) {
    backdrop = document.createElement("div");
    backdrop.id = "safba-dialog-backdrop";
    backdrop.className = "safba-dialog-backdrop";
    backdrop.innerHTML = `
      <section class="safba-dialog" role="alertdialog" aria-modal="true" aria-labelledby="safba-dialog-title" aria-describedby="safba-dialog-message">
        <h2 class="safba-dialog-title" id="safba-dialog-title"></h2>
        <p class="safba-dialog-message" id="safba-dialog-message"></p>
        <div class="safba-dialog-actions"><button class="safba-dialog-ok" type="button">متوجه شدم</button></div>
      </section>`;
    document.body.appendChild(backdrop);
    const closeDialog = () => {
      backdrop.classList.remove("open");
      document.removeEventListener("keydown", handleKeydown);
    };
    const handleKeydown = (event) => {
      if (event.key === "Escape" || event.key === "Enter") closeDialog();
    };
    backdrop.querySelector(".safba-dialog-ok").addEventListener("click", closeDialog);
    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) closeDialog();
    });
    backdrop._open = () => {
      document.addEventListener("keydown", handleKeydown);
      requestAnimationFrame(() => {
        backdrop.classList.add("open");
        backdrop.querySelector(".safba-dialog-ok").focus();
      });
    };
  }
  backdrop.querySelector(".safba-dialog-title").textContent = title;
  backdrop.querySelector(".safba-dialog-message").textContent = String(message || "خطایی رخ داده است.");
  backdrop._open();
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[char]));
}

function showPanel(panelId) {
  adminPanels.forEach((panel) => panel.classList.toggle("active", panel.id === panelId));
  adminTabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.panel === panelId));
}

async function json(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "خطا");
  return data;
}

async function loadSettings() {
  const settings = await json("/api/admin/settings");
  for (const [key, value] of Object.entries(settings)) {
    if (settingsForm.elements[key] && settingsForm.elements[key].type !== "file") {
      settingsForm.elements[key].value = value;
    }
  }
  if (settings.knowledgeBaseFileName && knowledgeFileHint) {
    knowledgeFileHint.textContent = `فایل فعلی: ${settings.knowledgeBaseFileName}`;
  }
  if (settings.licenseImagePath) {
    licensePreview.src = settings.licenseImagePath;
    licensePreview.style.display = "block";
  } else {
    licensePreview.removeAttribute("src");
    licensePreview.style.display = "none";
  }
}

async function loadRows() {
  const data = await json("/api/admin/consultations");
  rows.innerHTML = data.map((item) => `
    <tr>
      <td>${fa.format(item.id)}</td>
      <td>${new Date(item.created_at).toLocaleString("fa-IR")}</td>
      <td>${item.contact_name || "-"}</td>
      <td dir="ltr">${item.phone}</td>
      <td dir="ltr">${item.bill_id || "-"}</td>
      <td>${fa.format(item.consumption_kwh)} kWh</td>
      <td><span class="pill">${fa.format(Math.round(item.calculation.saving))} ریال</span></td>
      <td>${item.source === "solar" ? "خورشیدی" : item.source === "contact" ? "مشاوره" : "محاسبه"}</td>
      <td>
        <select data-id="${item.id}" class="status">
          ${["new","called","contracting","closed"].map((status) => `<option ${item.status === status ? "selected" : ""}>${status}</option>`).join("")}
        </select>
      </td>
      <td><textarea data-id="${item.id}" class="note">${item.note || ""}</textarea></td>
    </tr>
  `).join("");
}

async function loadChats() {
  const data = await json("/api/admin/chat-sessions");
  chatRows.innerHTML = data.length ? data.map((item) => `
    <tr>
      <td>${fa.format(item.id)}</td>
      <td dir="ltr">${escapeHtml(item.phone)}</td>
      <td>${new Date(item.created_at).toLocaleString("fa-IR")}</td>
      <td>${item.last_message_at ? new Date(item.last_message_at).toLocaleString("fa-IR") : "-"}</td>
      <td>${fa.format(Number(item.message_count || 0))}</td>
      <td><a class="btn secondary small" href="/api/admin/chat-sessions/${item.id}.txt">دانلود متن چت</a></td>
    </tr>
  `).join("") : `<tr><td colspan="6">هنوز چتی ثبت نشده است.</td></tr>`;
}

async function showDashboard() {
  await loadSettings();
  await loadRows();
  await loadChats();
  login.style.display = "none";
  dashboard.style.display = "block";
  showPanel("formsPanel");
}

adminTabs.forEach((tab) => {
  tab.addEventListener("click", async () => {
    showPanel(tab.dataset.panel);
    if (tab.dataset.panel === "chatPanel") await loadChats();
  });
});

document.querySelectorAll("[data-switch-panel]").forEach((button) => {
  button.addEventListener("click", () => showPanel(button.dataset.switchPanel));
});

login.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(login));
  try {
    await json("/api/admin/login", { method: "POST", body: JSON.stringify(data) });
    await showDashboard();
  } catch (error) {
    showSafbaDialog(error.message);
  }
});

settingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(settingsForm));
  delete data.licenseImage;
  data.licenseImageDelete = settingsForm.elements.licenseImageDelete.checked;
  if (licenseImageDataUrl) data.licenseImageDataUrl = licenseImageDataUrl;
  const updated = await json("/api/admin/settings", { method: "PUT", body: JSON.stringify(data) });
  licenseImageDataUrl = "";
  settingsForm.elements.licenseImage.value = "";
  settingsForm.elements.licenseImageDelete.checked = false;
  if (updated.licenseImagePath) {
    licensePreview.src = updated.licenseImagePath;
    licensePreview.style.display = "block";
  } else {
    licensePreview.removeAttribute("src");
    licensePreview.style.display = "none";
  }
  if (updated.knowledgeBaseFileName && knowledgeFileHint) {
    knowledgeFileHint.textContent = `فایل فعلی: ${updated.knowledgeBaseFileName}`;
  }
  showSafbaDialog("تنظیمات ذخیره شد.");
});

knowledgeFile.addEventListener("change", () => {
  const file = knowledgeFile.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    settingsForm.elements.knowledgeBaseText.value = reader.result || "";
    settingsForm.elements.knowledgeBaseFileName.value = file.name;
    knowledgeFileHint.textContent = `فایل آماده ذخیره: ${file.name}`;
  };
  reader.readAsText(file, "utf-8");
});

settingsForm.elements.licenseImage.addEventListener("change", () => {
  const file = settingsForm.elements.licenseImage.files[0];
  if (!file) {
    licenseImageDataUrl = "";
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    licenseImageDataUrl = reader.result;
    licensePreview.src = licenseImageDataUrl;
    licensePreview.style.display = "block";
    settingsForm.elements.licenseImageDelete.checked = false;
  };
  reader.readAsDataURL(file);
});

document.querySelector("#logout").addEventListener("click", async () => {
  await json("/api/admin/logout", { method: "POST", body: "{}" });
  location.reload();
});

rows.addEventListener("change", async (event) => {
  if (!event.target.classList.contains("status")) return;
  await json(`/api/admin/consultations/${event.target.dataset.id}`, {
    method: "PATCH",
    body: JSON.stringify({ status: event.target.value })
  });
});

rows.addEventListener("blur", async (event) => {
  if (!event.target.classList.contains("note")) return;
  await json(`/api/admin/consultations/${event.target.dataset.id}`, {
    method: "PATCH",
    body: JSON.stringify({ note: event.target.value })
  });
}, true);

showDashboard().catch(() => {});
