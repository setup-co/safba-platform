const fa = new Intl.NumberFormat("fa-IR");
const login = document.querySelector("#login");
const dashboard = document.querySelector("#dashboard");
const settingsForm = document.querySelector("#settingsForm");
const rows = document.querySelector("#rows");
const userRows = document.querySelector("#userRows");
const chatRows = document.querySelector("#chatRows");
const licensePreview = document.querySelector("#licensePreview");
const knowledgeFile = document.querySelector("#knowledgeFile");
const knowledgeFileHint = document.querySelector("#knowledgeFileHint");
const regulationsForm = document.querySelector("#regulationsForm");
const regulationsAdminList = document.querySelector("#regulationsAdminList");
const regulationSubmit = document.querySelector("#regulationSubmit");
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
      <td>${escapeHtml(item.contact_name || "-")}</td>
      <td dir="ltr">${escapeHtml(item.phone)}</td>
      <td dir="ltr">${escapeHtml(item.bill_id || "-")}</td>
      <td>${fa.format(item.consumption_kwh)} kWh</td>
      <td>${item.source === "landing" ? "—" : `<span class="pill">${fa.format(Math.round(item.calculation.saving))} ریال</span>`}</td>
      <td>${item.source === "solar" ? "خورشیدی" : ["contact", "landing"].includes(item.source) ? "مشاوره" : "محاسبه"}</td>
      <td>
        <select data-id="${item.id}" class="status">
          ${["new","called","contracting","closed"].map((status) => `<option ${item.status === status ? "selected" : ""}>${status}</option>`).join("")}
        </select>
      </td>
      <td><textarea data-id="${item.id}" class="note">${escapeHtml(item.note || "")}</textarea></td>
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

async function loadUsers() {
  const data = await json("/api/admin/users");
  userRows.innerHTML = data.length ? data.map((user) => `
    <tr>
      <td>${fa.format(user.id)}</td>
      <td>${escapeHtml(user.fullName)}</td>
      <td dir="ltr">${escapeHtml(user.phone)}</td>
      <td dir="ltr">${escapeHtml(user.billId)}</td>
      <td>${new Date(user.createdAt).toLocaleString("fa-IR")}</td>
      <td>${user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString("fa-IR") : "-"}</td>
      <td><span class="pill ${user.isActive ? "active-user" : "inactive-user"}">${user.isActive ? "فعال" : "غیرفعال"}</span></td>
      <td><div class="user-actions">
        <button class="btn secondary small" type="button" data-toggle-user="${user.id}" data-user-active="${user.isActive}">${user.isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}</button>
        <button class="btn danger small" type="button" data-delete-user="${user.id}">حذف</button>
      </div></td>
    </tr>
  `).join("") : '<tr><td colspan="8">هنوز کاربری عضو نشده است.</td></tr>';
}

function formatFileSize(value) {
  const bytes = Number(value || 0);
  if (bytes < 1024) return `${fa.format(bytes)} بایت`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toLocaleString("fa-IR", { maximumFractionDigits: 1 })} کیلوبایت`;
  return `${(bytes / (1024 * 1024)).toLocaleString("fa-IR", { maximumFractionDigits: 1 })} مگابایت`;
}

function createAdminRegulation(item) {
  const article = document.createElement("article");
  article.className = "admin-regulation-item";

  const head = document.createElement("div");
  head.className = "admin-regulation-head";
  const title = document.createElement("h4");
  title.textContent = item.title;
  const date = document.createElement("span");
  date.className = "admin-regulation-meta";
  date.textContent = new Date(item.createdAt).toLocaleString("fa-IR", { dateStyle: "long", timeStyle: "short" });
  head.append(title, date);

  const description = document.createElement("p");
  description.textContent = item.description;
  const fileMeta = document.createElement("div");
  fileMeta.className = "admin-regulation-meta";
  fileMeta.textContent = `${item.originalName} - ${formatFileSize(item.fileSize)}`;

  const actions = document.createElement("div");
  actions.className = "admin-regulation-actions";
  const download = document.createElement("a");
  download.className = "btn secondary small";
  download.href = item.downloadUrl;
  download.textContent = "دانلود فایل";
  download.setAttribute("download", item.originalName);
  const remove = document.createElement("button");
  remove.className = "btn danger small";
  remove.type = "button";
  remove.dataset.deleteRegulation = item.id;
  remove.textContent = "حذف";
  actions.append(download, remove);

  article.append(head, description, fileMeta, actions);
  return article;
}

async function loadRegulations() {
  regulationsAdminList.innerHTML = '<div class="admin-regulations-empty">در حال دریافت فایل‌ها...</div>';
  const items = await json("/api/admin/regulations");
  regulationsAdminList.replaceChildren();
  if (!items.length) {
    regulationsAdminList.innerHTML = '<div class="admin-regulations-empty">هنوز فایلی منتشر نشده است.</div>';
    return;
  }
  items.forEach((item) => regulationsAdminList.appendChild(createAdminRegulation(item)));
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("خواندن فایل ممکن نشد."));
    reader.readAsDataURL(file);
  });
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
    try {
      if (tab.dataset.panel === "chatPanel") await loadChats();
      if (tab.dataset.panel === "regulationsPanel") await loadRegulations();
      if (tab.dataset.panel === "usersPanel") await loadUsers();
    } catch (error) {
      showSafbaDialog(error.message);
    }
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

regulationsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(regulationsForm);
  const file = formData.get("file");
  const allowedExtensions = /\.(pdf|doc|docx|xls|xlsx|jpe?g|png|zip)$/i;
  if (!(file instanceof File) || !file.size) {
    showSafbaDialog("فایل مربوط به سند را انتخاب کنید.");
    return;
  }
  if (!allowedExtensions.test(file.name)) {
    showSafbaDialog("فرمت این فایل مجاز نیست.");
    return;
  }
  if (file.size > 20 * 1024 * 1024) {
    showSafbaDialog("حجم فایل نباید بیشتر از ۲۰ مگابایت باشد.");
    return;
  }

  regulationSubmit.disabled = true;
  regulationSubmit.textContent = "در حال بارگذاری...";
  try {
    const fileDataUrl = await readFileAsDataUrl(file);
    await json("/api/admin/regulations", {
      method: "POST",
      body: JSON.stringify({
        title: String(formData.get("title") || "").trim(),
        description: String(formData.get("description") || "").trim(),
        fileName: file.name,
        fileDataUrl,
      }),
    });
    regulationsForm.reset();
    await loadRegulations();
    showSafbaDialog("فایل قوانین و مقررات با موفقیت منتشر شد.");
  } catch (error) {
    showSafbaDialog(error.message);
  } finally {
    regulationSubmit.disabled = false;
    regulationSubmit.textContent = "بارگذاری و انتشار";
  }
});

regulationsAdminList.addEventListener("click", async (event) => {
  const button = event.target.closest("[data-delete-regulation]");
  if (!button) return;
  if (button.dataset.confirming !== "true") {
    button.dataset.confirming = "true";
    button.classList.add("confirming");
    button.textContent = "تأیید حذف";
    window.setTimeout(() => {
      if (!button.isConnected) return;
      button.dataset.confirming = "false";
      button.classList.remove("confirming");
      button.textContent = "حذف";
    }, 4000);
    return;
  }

  button.disabled = true;
  try {
    await json(`/api/admin/regulations/${button.dataset.deleteRegulation}`, { method: "DELETE" });
    await loadRegulations();
    showSafbaDialog("فایل با موفقیت حذف شد.");
  } catch (error) {
    button.disabled = false;
    showSafbaDialog(error.message);
  }
});

userRows.addEventListener("click", async (event) => {
  const toggleButton = event.target.closest("[data-toggle-user]");
  if (toggleButton) {
    toggleButton.disabled = true;
    try {
      await json(`/api/admin/users/${toggleButton.dataset.toggleUser}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: toggleButton.dataset.userActive !== "true" }),
      });
      await loadUsers();
      showSafbaDialog("وضعیت کاربر با موفقیت تغییر کرد.");
    } catch (error) {
      toggleButton.disabled = false;
      showSafbaDialog(error.message);
    }
    return;
  }

  const deleteButton = event.target.closest("[data-delete-user]");
  if (!deleteButton) return;
  if (deleteButton.dataset.confirming !== "true") {
    deleteButton.dataset.confirming = "true";
    deleteButton.classList.add("confirming");
    deleteButton.textContent = "تأیید حذف";
    window.setTimeout(() => {
      if (!deleteButton.isConnected) return;
      deleteButton.dataset.confirming = "false";
      deleteButton.classList.remove("confirming");
      deleteButton.textContent = "حذف";
    }, 4000);
    return;
  }
  deleteButton.disabled = true;
  try {
    await json(`/api/admin/users/${deleteButton.dataset.deleteUser}`, { method: "DELETE" });
    await loadUsers();
    showSafbaDialog("کاربر با موفقیت حذف شد.");
  } catch (error) {
    deleteButton.disabled = false;
    showSafbaDialog(error.message);
  }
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
