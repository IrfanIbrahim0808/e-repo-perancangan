
(function () {
  // e-Repo Perancangan — PPD Muar
  // Versi ujian tanpa paparan log masuk.
  // Akses database masih tertakluk kepada polisi Supabase RLS.

const supabaseUrl = "https://pqukdhyuxhitusvbevnc.supabase.co";
const supabaseKey = "sb_publishable_ZfthgGwzgijXsj-1iEL9kg__e-thY1R";

const sb = window.supabase.createClient(
  supabaseUrl,
  supabaseKey
);

  const CATEGORIES = [
    "Data & Unjuran Sekolah",
    "Pelan Strategik & Pemantauan",
    "Infrastruktur & Pembangunan",
    "Pentadbiran Am",
    "Kualiti & Maklum Balas"
  ];

  const root = document.getElementById("spm-app");

  let view = {
  screen: "home",
  category: null,
  folderId: null
  };
  let resources = [];
  let searchQuery = "";
  let searchYear = "";
  let editingResource = null;
  let pendingDeleteId = null;
  let loading = false;
  let loadToken = 0;
  let saving = false;
  let deleting = false;
  let session = null;
  let sortBy = "new";
  let homeStats = null;
  let movingResource = null;
  let activityRows = null;
  let profile = null;
  let adminTab = "ringkasan";
  let adminUsers = null;
  let adminLog = null;
  let adminError = "";
  let afterLogin = false;
  let wantAdmin = location.hash === "#admin";
  let loginAs = "user";
  let loginMsg = "";

  // ---------- Helpers ----------

  const esc = s =>
    String(s ?? "").replace(/[&<>"']/g, m => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[m]));

  // Hanya benarkan URL http dan https.
  const safeUrl = u => {
    try {
      const x = new URL(String(u).trim());
      return /^https?:$/.test(x.protocol) ? x.href : null;
    } catch {
      return null;
    }
  };

  function getDriveThumbnailUrl(driveUrl) {
    if (!safeUrl(driveUrl)) return null;

    const match =
      driveUrl.match(/[?&]id=([^&]+)/) ||
      driveUrl.match(
        /\/(?:file|document|spreadsheets|presentation)\/d\/([^/?#]+)/
      );

    return match && match[1]
      ? `https://drive.google.com/thumbnail?id=${encodeURIComponent(match[1])}&sz=w600`
      : null;
  }

  // Build a direct download/export URL for common Google Drive file types.
  // The file must be shared with the person attempting to download it.
  function getDriveDownloadUrl(driveUrl) {
    const validUrl = safeUrl(driveUrl);
    if (!validUrl) return null;

    let parsed;
    try {
      parsed = new URL(validUrl);
    } catch {
      return null;
    }

    const path = parsed.pathname;
    const match =
      validUrl.match(/[?&]id=([^&]+)/) ||
      validUrl.match(/\/(?:file|document|spreadsheets|presentation)\/d\/([^/?#]+)/);

    if (path.includes("/folders/") || !match || !match[1]) return null;

    const fileId = decodeURIComponent(match[1]);

    if (path.includes("/document/d/")) {
      return `https://docs.google.com/document/d/${encodeURIComponent(fileId)}/export?format=docx`;
    }

    if (path.includes("/spreadsheets/d/")) {
      return `https://docs.google.com/spreadsheets/d/${encodeURIComponent(fileId)}/export?format=xlsx`;
    }

    if (path.includes("/presentation/d/")) {
      return `https://docs.google.com/presentation/d/${encodeURIComponent(fileId)}/export?format=pptx`;
    }

    return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`;
  }

  // ---------- Helper tambahan ----------

  // Label jenis fail Google Drive berdasarkan URL.
  function driveType(url, override) {
    const orig = url || "";
    const u = override ? "" : orig;
    let path = orig.toLowerCase();
    try { path = new URL(orig).pathname.toLowerCase(); } catch {}
    if (override === "pdf") path = ".pdf";
    else if (override === "word") path = ".docx";
    else if (override === "excel") path = ".xlsx";
    else if (override === "powerpoint") path = ".pptx";

    const page = (c, fold, inner) =>
      `<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">` +
      `<path fill="${c}" d="M12 4h17l9 9v29a2 2 0 0 1-2 2H12a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/>` +
      `<path fill="${fold}" d="M29 4l9 9h-7a2 2 0 0 1-2-2z"/>${inner}</svg>`;
    const letter = t =>
      `<text x="24" y="36" text-anchor="middle" font-size="${t.length > 1 ? 10 : 17}" font-weight="800" fill="#fff" font-family="Inter,Arial,sans-serif">${t}</text>`;

    if (u.includes("/document/")) return {
      label: "GOOGLE DOCS", sub: "Dokumen", bg: "linear-gradient(135deg,#eef4ff,#dbe8fd)",
      icon: page("#4285F4", "#A1C2FA", '<path fill="#fff" d="M15 22h18v2.5H15zm0 6h18v2.5H15zm0 6h12v2.5H15z"/>')
    };
    if (u.includes("/spreadsheets/")) return {
      label: "GOOGLE SHEETS", sub: "Hamparan", bg: "linear-gradient(135deg,#ecf8f1,#d5efe0)",
      icon: page("#0F9D58", "#87CEAC", '<path fill="#fff" d="M15 21h18v15H15z"/><path fill="#0F9D58" d="M16.5 22.5h6v3h-6zm8 0h7.5v3h-7.5zm-8 5h6v3h-6zm8 0h7.5v3h-7.5zm-8 5h6v2.5h-6zm8 0h7.5v2.5h-7.5z"/>')
    };
    if (u.includes("/presentation/")) return {
      label: "GOOGLE SLIDES", sub: "Pembentangan", bg: "linear-gradient(135deg,#fff8e1,#fdeebd)",
      icon: page("#F4B400", "#FADA80", '<path fill="#fff" d="M15 21h18v14H15z"/><path fill="#F4B400" d="M17 23h14v10H17z"/>')
    };
    if (u.includes("/forms/")) return {
      label: "GOOGLE FORMS", sub: "Borang", bg: "linear-gradient(135deg,#f3eefb,#e4d9f5)",
      icon: page("#7248B9", "#B39DDB", '<path fill="#fff" d="M16 22h3v3h-3zm6 .25h11v2.5H22zM16 28h3v3h-3zm6 .25h11v2.5H22z"/>')
    };
    if (u.includes("/folders/")) return {
      label: "FOLDER DRIVE", sub: "Google Drive", bg: "linear-gradient(135deg,#f1f3f4,#e2e6e9)",
      icon: '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><path fill="#5F6368" d="M4 12a4 4 0 0 1 4-4h12l4 5h16a4 4 0 0 1 4 4v19a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path fill="#9AA0A6" d="M4 19h40l-5 17a4 4 0 0 1-4 3H8a4 4 0 0 1-4-4z"/></svg>'
    };
    if (override === "image" || /\.(png|jpe?g|gif|webp|svg)$/.test(path)) return {
      label: "GAMBAR", sub: "Imej", bg: "linear-gradient(135deg,#e6f6f7,#cfeaed)",
      icon: page("#00897B", "#80CBC4", letter("IMG"))
    };
    if (override === "video" || /\.(mp4|mov|webm)$/.test(path)) return {
      label: "VIDEO", sub: "Video", bg: "linear-gradient(135deg,#fbe9f0,#f4cfdd)",
      icon: page("#C2185B", "#F48FB1", letter("VID"))
    };
    if (path.endsWith(".pdf")) return {
      label: "PDF", sub: "Dokumen PDF", bg: "linear-gradient(135deg,#fdeeee,#f9d6d6)",
      icon: page("#E53935", "#EF9A9A", letter("PDF"))
    };
    if (/\.docx?$/.test(path)) return {
      label: "MICROSOFT WORD", sub: "Dokumen", bg: "linear-gradient(135deg,#ecf1fa,#d9e3f5)",
      icon: page("#2B579A", "#8FA9D6", letter("W"))
    };
    if (/\.xlsx?$/.test(path)) return {
      label: "MICROSOFT EXCEL", sub: "Hamparan", bg: "linear-gradient(135deg,#e9f5ee,#d2eadb)",
      icon: page("#217346", "#8CC4A3", letter("X"))
    };
    if (/\.pptx?$/.test(path)) return {
      label: "MICROSOFT POWERPOINT", sub: "Pembentangan", bg: "linear-gradient(135deg,#fcede8,#f6d6cc)",
      icon: page("#D24726", "#EDA391", letter("P"))
    };
    // Pautan fail Drive biasa tidak mendedahkan jenis fail dalam URL.
    return {
      label: "GOOGLE DRIVE", sub: "Fail", bg: "",
      icon: '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true"><path fill="#4285F4" d="M16 6h10L11 33H1z"/><path fill="#34A853" d="M16 6h10l16 27H31z"/><path fill="#FBBC04" d="M1 33h30l-5 9H6z"/><path fill="#188038" d="M31 33h11l-5 9H26z"/></svg>'
    };
  }

  // ID folder ini + semua item di dalamnya (rekursif).
  function descendantIds(id) {
    const ids = [id];
    for (let i = 0; i < ids.length; i++) {
      resources.forEach(r => {
        if (
          r.parent_id != null &&
          String(r.parent_id) === String(ids[i]) &&
          !ids.some(x => String(x) === String(r.id))
        ) ids.push(r.id);
      });
    }
    return ids;
  }

  // Laluan folder bagi sesuatu item, contoh: "2026 / Laporan".
  function pathOf(r) {
    const names = [];
    let p = resources.find(x => String(x.id) === String(r.parent_id));
    while (p && names.length < 20) {
      names.unshift(p.title);
      p = resources.find(x => String(x.id) === String(p.parent_id));
    }
    return names.join(" / ");
  }

  // ---------- System messages ----------

  window.showSiscAlert = msg => {
    const text = document.getElementById("siscAlertText");
    const box = document.getElementById("siscSystemAlert");

    if (text) text.innerText = msg;
    if (box) box.classList.add("show");
  };

  window.closeSiscAlert = () => {
    const box = document.getElementById("siscSystemAlert");
    if (box) box.classList.remove("show");
  };

  const requestDelete = id => {
    pendingDeleteId = id;
    const item = resources.find(x => String(x.id) === String(id));
    const isFolder = item && item.item_type === "folder";
    const extra = isFolder ? descendantIds(id).length - 1 : 0;
    document.getElementById("confirmTitle").textContent =
      isFolder ? "PADAM FOLDER?" : "PADAM PAUTAN?";
    document.getElementById("confirmText").textContent = isFolder
      ? "Folder ini" + (extra ? ` dan ${extra} item di dalamnya` : "") + " akan dipadam secara kekal."
      : "Adakah anda pasti ingin memadam pautan ini secara kekal?";
    document.getElementById("siscConfirmModal").classList.add("show");
  };

  window.closeConfirmModal = () => {
    pendingDeleteId = null;
    document.getElementById("siscConfirmModal").classList.remove("show");
  };

  // ---------- Delete resource ----------

  window.executeDelete = async () => {
    if (pendingDeleteId === null || deleting) return;

    const id = pendingDeleteId;
    const delItem = resources.find(x => String(x.id) === String(id));
    deleting = true;
    window.closeConfirmModal();

    try {
      const { data, error } = await sb
        .from("resources")
        .delete()
        .in("id", descendantIds(id))
        .select();

      if (error) {
        showSiscAlert("Gagal memadam: " + error.message);
        return;
      }

      if (!data || data.length === 0) {
        showSiscAlert(
          "Tiada rekod dipadam. Semak polisi kebenaran Supabase (RLS) atau pastikan rekod masih wujud."
        );
        return;
      }

      logActivity("padam", delItem ? delItem.title : "");

      await loadResources(view.category);
      render();
    } catch (error) {
      showSiscAlert(
        "Ralat semasa memadam: " +
        (error.message || "Sila cuba lagi.")
      );
    } finally {
      deleting = false;
    }
  };

  // ---------- Database ----------

  async function loadResources(category) {
    if (!category) return;

    const token = ++loadToken;
    loading = true;
    render();

    try {
      const { data, error } = await sb
        .from("resources")
        .select("*")
        .eq("category", category)
        .order("created_at", { ascending: false });

      if (token !== loadToken) return;

      if (error) {
        resources = [];
        showSiscAlert("Ralat pangkalan data: " + error.message);
        return;
      }

      resources = data || [];
    } catch (error) {
      if (token === loadToken) {
        resources = [];
        showSiscAlert(
          "Tidak dapat memuatkan rekod: " +
          (error.message || "Semak sambungan internet anda.")
        );
      }
    } finally {
      if (token === loadToken) {
        loading = false;
      }
    }
  }

  
function friendlyDbError(m) {
  m = String(m || "");
  return /row-level security|permission denied/i.test(m)
    ? m + " (Pangkalan data menolak tindakan ini. Sila maklumkan admin.)"
    : m;
}

async function saveResource(fields) {
  const payload = {
    category: view.category,
    title: fields.title,
    link: fields.link || "",
    year: fields.year ? Number(fields.year) : null,
    uploaded_by: fields.author || "Staf Perancangan",
    ...(fields.item_type === "document"
      ? { file_type: fields.file_type || null, tags: fields.tags || [], description: fields.description || null }
      : {}),
    item_type: fields.item_type || editingResource?.item_type || "document",
    parent_id: editingResource
      ? editingResource.parent_id
      : (view.folderId ?? null)
  };

  try {
    let query;

    if (editingResource) {
      query = sb
        .from("resources")
        .update(payload)
        .eq("id", editingResource.id);
    } else {
      query = sb
        .from("resources")
        .insert(payload);
    }

    const { data, error } = await query.select();

    if (error) {
      showSiscAlert(
        (editingResource
          ? "Gagal mengemaskini: "
          : "Gagal menambah: ") + friendlyDbError(error.message)
      );
      return false;
    }

    if (!data || data.length === 0) {
      showSiscAlert(
        "Tiada rekod disimpan. Semak polisi kebenaran Supabase (RLS)."
      );
      return false;
    }

    return true;
  } catch (error) {
    showSiscAlert(
      "Ralat semasa menyimpan: " +
      (error.message || "Sila cuba lagi.")
    );
    return false;
  }
}

  // ---------- Navigation ----------

  async function openFolder(folder) {
    view = {
      ...view,
      screen: "dashboard",
      folderId: folder.id
    };
  
    searchQuery = "";
    resources = [];
    loading = true;
    render();
  
    await loadResources(view.category);
  
    if (String(view.folderId) === String(folder.id)) {
      render();
    }
  }

  
  async function goCategory(cat) {
    view = {
  screen: "dashboard",
  category: cat,
  folderId: null
};

    searchQuery = "";
    searchYear = "";
    resources = [];
    loading = true;
    render();

    await loadResources(cat);

    if (view.category === cat) render();
  }

  // ---------- Add / Edit ----------

  async function onSave(btn) {
    if (saving) return;
  
    const titleInput = document.getElementById("f-title");
    const title = titleInput ? titleInput.value.trim() : "";
  
    if (!title) {
      showSiscAlert("Sila masukkan tajuk atau nama folder.");
      return;
    }
  
    const isFolder = editingResource
      ? editingResource.item_type === "folder"
      : view.formType === "folder";
  
    let fields;
  
    if (isFolder) {
      fields = {
        title: title,
        link: "",
        year: "",
        author: editingResource?.uploaded_by || "Staf Perancangan",
        item_type: "folder"
      };
    } else {
      const linkInput = document.getElementById("f-link");
      const yearInput = document.getElementById("f-year");
      const authorInput = document.getElementById("f-author");
  
      const link = linkInput ? linkInput.value.trim() : "";
      const year = yearInput ? yearInput.value.trim() : "";
      const author = authorInput ? authorInput.value.trim() : "";
  
      if (!link) {
        showSiscAlert("Sila masukkan pautan Google Drive.");
        return;
      }
  
      const url = safeUrl(link);
  
      if (!url) {
        showSiscAlert(
          "Pautan mesti bermula dengan https:// atau http://"
        );
        return;
      }
  
      if (year && (!Number.isInteger(Number(year)) || Number(year) < 1990 || Number(year) > 2100)) {
        showSiscAlert("Sila masukkan tahun yang sah (1990–2100).");
        return;
      }
  
      fields = {
        title: title,
        link: url,
        year: year,
        author: author,
        item_type: "document",
        file_type: document.getElementById("f-ftype")?.value || null,
        tags: parseTags(document.getElementById("f-tags")?.value),
        description: (document.getElementById("f-desc")?.value || "").trim().slice(0, 300)
      };
    }
  
    saving = true;
    btn.disabled = true;
    btn.textContent = "Menyimpan...";
  
    try {
      const ok = await saveResource(fields);
  
      if (!ok) return;

      logActivity(editingResource ? "kemas kini" : "tambah", fields.title);
  
      view.showModal = false;
      view.formType = null;
      editingResource = null;
  
      await loadResources(view.category);
      render();
    } finally {
      saving = false;
  
      const saveButton = document.querySelector(
        '[data-action="save"]'
      );
  
      if (saveButton) {
        saveButton.disabled = false;
        saveButton.textContent = "Simpan";
      }
    }
  }
  
  // ---------- Event delegation ----------

  root.addEventListener("click", e => {
    const el = e.target.closest("[data-action]");
    if (!el) return;

    const action = el.dataset.action;

    if (action === "overlay") {
      if (e.target === el) {
        view.showModal = false;
        render();
      }
      return;
    }

    if (action !== "sb-open") root.classList.remove("sb-open");
    if (action === "sb-open" || action === "sb-close" || action === "sb-toggle") {
      sidebarAction(action);
      return;
    }
    if (action === "admin") {
      openAdmin();
      return;
    }
    if (action === "lp-login") {
      doLoginPage(el);
      return;
    }
    if (action === "lp-tab") {
      loginAs = el.dataset.role;
      loginMsg = "";
      document.querySelectorAll(".lg-tab").forEach(b => {
        const on = b.dataset.role === loginAs;
        b.classList.toggle("on", on);
        b.setAttribute("aria-selected", on);
      });
      const tabs = document.querySelector(".lg-tabs");
      if (tabs) tabs.dataset.on = loginAs;
      const e = document.getElementById("lp-err");
      if (e) e.textContent = "";
      return;
    }
    if (action === "lp-eye") {
      const i = document.getElementById("lp-pass");
      const show = i.type === "password";
      i.type = show ? "text" : "password";
      el.textContent = show ? "Sembunyi" : "Papar";
      return;
    }
    if (action.startsWith("adm-")) {
      adminAction(action, el);
      return;
    }
    if (action === "goto") {
      gotoSection(el.dataset.target);
      return;
    }

    if (action === "home") {
      loadToken++;
      loading = false;
      view = { screen: "home" };
      loadHome();
      searchQuery = "";
      searchYear = "";
      render();
    }
    else if (action === "cat") {
      goCategory(CATEGORIES[Number(el.dataset.i)]);
    } 
   
else if (action === "folder") {
  const folder = resources.find(
    r => String(r.id) === el.dataset.id
  );

  if (folder && folder.item_type === "folder") {
    openFolder(folder);
  }

} else if (action === "parent") {
  const currentFolder = resources.find(
    r => String(r.id) === String(view.folderId)
  );

  if (currentFolder) {
    const parentId = currentFolder.parent_id;

    view.folderId = parentId ?? null;
    searchQuery = "";
    searchYear = "";
    render();
  } else {
    view.folderId = null;
    searchQuery = "";
    searchYear = "";
    render();
  }

} else if (action === "open-crumb") {
  const folder = resources.find(
    r => String(r.id) === el.dataset.id
  );

  if (folder && folder.item_type === "folder") {
    view.folderId = folder.id;
    searchQuery = "";
    searchYear = "";
    render();
  }

}
 
    else if (action === "add") {
      editingResource = null;
      view.showModal = true;
      view.formType = "choose";
      render();
    } else if (action === "add-folder") {
      editingResource = null;
      view.showModal = true;
      view.formType = "folder";
      render();
    } else if (action === "add-document") {
      editingResource = null;
      view.showModal = true;
      view.formType = "document";
      render();
    } else if (action === "edit") {
      editingResource =
        resources.find(r => String(r.id) === el.dataset.id) || null;

      if (!editingResource) {
        showSiscAlert("Rekod tidak dijumpai. Sila muat semula halaman.");
        return;
      }

      view.showModal = true;
      render();
    } else if (action === "del") {
      requestDelete(el.dataset.id);
    } else if (action === "close-modal") {
      view.showModal = false;
      editingResource = null;
      render();
    } else if (action === "save") {
      onSave(el);
    } else if (action === "login") {
      openLogin();
    } else if (action === "do-login") {
      doLogin(el);
    } else if (action === "logout") {
      sb.auth.signOut();
    } else if (action === "move") {
      movingResource = resources.find(r => String(r.id) === el.dataset.id) || null;
      if (movingResource) {
        editingResource = null;
        view.showModal = true;
        view.formType = "move";
        render();
      }
    } else if (action === "do-move") {
      doMove();
    } else if (action === "export") {
      exportCsv();
    } else if (action === "tag") {
      searchQuery = el.dataset.tag || "";
      render();
    } else if (action === "log") {
      openLog();
    }
  });

  // ---------- Login, pindah, eksport, laluan URL ----------

  async function doLogin(btn) {
    const email = document.getElementById("f-email").value.trim();
    const password = document.getElementById("f-pass").value;
    if (!email || !password) {
      showSiscAlert("Sila masukkan emel dan kata laluan.");
      return;
    }
    btn.disabled = true;
    const { error } = await sb.auth.signInWithPassword({ email, password });
    btn.disabled = false;
    if (error) {
      showSiscAlert("Log masuk gagal: " + error.message);
      return;
    }
    afterLogin = true;
    view.showModal = false;
    render();
  }

  async function doMove() {
    if (!movingResource) return;
    const dest = document.getElementById("f-dest").value;
    const target = resources.find(x => String(x.id) === dest);
    const { data, error } = await sb
      .from("resources")
      .update({ parent_id: target ? target.id : null })
      .eq("id", movingResource.id)
      .select();
    if (error || !data || !data.length) {
      showSiscAlert("Gagal memindah: " + (error ? error.message : "Semak kebenaran Supabase (RLS)."));
      return;
    }
    view.showModal = false;
    logActivity("pindah", movingResource.title);
    movingResource = null;
    await loadResources(view.category);
    render();
  }

  function exportCsv() {
    const rows = resources.filter(r => r.item_type !== "folder");
    if (!rows.length) {
      showSiscAlert("Tiada rekod untuk dieksport.");
      return;
    }
    const cell = v => {
      let t = String(v ?? "");
      if (/^[=+\-@]/.test(t)) t = "'" + t;
      return '"' + t.replace(/"/g, '""') + '"';
    };
    const head = ["Tajuk", "Kategori", "Folder", "Tahun", "Dimuat naik oleh", "Pautan", "Tag", "Penerangan", "Tarikh ditambah"];
    const lines = [head.map(cell).join(",")].concat(
      rows.map(r => [r.title, r.category, pathOf(r), r.year, r.uploaded_by, r.link, (r.tags || []).join("; "), r.description, r.created_at].map(cell).join(","))
    );
    const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "e-repo-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function loadHome() {
    try {
      const { data, error } = await sb
        .from("resources")
        .select("id,category,title,link,year,item_type,created_at")
        .order("created_at", { ascending: false });
      if (!error && data) homeStats = data;
    } catch (e) {}
    if (view.screen === "home") render();
  }

  // URL boleh dikongsi: #c=<kategori>&f=<folder>
  function syncHash() {
    const h = view.screen === "admin" ? "#admin" : view.screen === "login" ? "#login" : view.screen === "home" || !view.category
      ? ""
      : "#c=" + CATEGORIES.indexOf(view.category) +
        (view.folderId != null ? "&f=" + encodeURIComponent(view.folderId) : "");
    if (location.hash !== h) {
      history.pushState(null, "", h || location.pathname + location.search);
    }
  }

  async function routeFromHash() {
    if (location.hash === "#login" && !session) { openLogin(); return; }
    if (location.hash === "#admin" && isAdmin()) { openAdmin(); return; }
    const m = location.hash.match(/^#c=(\d+)(?:&f=(.+))?$/);
    const cat = m ? CATEGORIES[Number(m[1])] : null;
    if (!cat) {
      loadToken++;
      loading = false;
      view = { screen: "home" };
      render();
      loadHome();
      return;
    }
    view = { screen: "dashboard", category: cat, folderId: null };
    searchQuery = "";
    searchYear = "";
    resources = [];
    loading = true;
    render();
    await loadResources(cat);
    if (m[2]) {
      const id = decodeURIComponent(m[2]);
      const f = resources.find(r => String(r.id) === id && r.item_type === "folder");
      if (f) view.folderId = f.id;
    }
    render();
  }

  function recentHtml() {
    if (!homeStats) return "";
    const recent = homeStats.filter(r => r.item_type !== "folder" && safeUrl(r.link)).slice(0, 6);
    if (!recent.length) return "";
    return `<section class="spm-recent" id="dm-recent">
      <h2>Terkini ditambah</h2>
      <ul>${recent.map(r => `<li>
        <a href="${esc(safeUrl(r.link))}" target="_blank" rel="noopener noreferrer">${esc(r.title)}</a>
        <span>${esc(r.category)}${r.year ? ", " + esc(r.year) : ""}</span>
      </li>`).join("")}</ul>
    </section>`;
  }

  // ---------- Tag, jenis fail, log aktiviti ----------

  const FILE_TYPES = [
    ["", "Auto-kesan"], ["pdf", "PDF"], ["word", "Word"], ["excel", "Excel"],
    ["powerpoint", "PowerPoint"], ["image", "Gambar"], ["video", "Video"]
  ];

  function parseTags(text) {
    const out = [];
    String(text || "").split(",").forEach(t => {
      const v = t.trim().slice(0, 30);
      if (v && !out.some(x => x.toLowerCase() === v.toLowerCase())) out.push(v);
    });
    return out.slice(0, 8);
  }

  async function logActivity(action, title) {
    if (!isStaff()) return;
    try {
      await sb.from("activity_log").insert({
        user_email: session.user.email,
        action: action,
        item_title: title || "",
        category: view.category || ""
      });
    } catch (e) {}
  }

  async function openLog() {
    activityRows = null;
    editingResource = null;
    view.showModal = true;
    view.formType = "log";
    render();
    const { data, error } = await sb
      .from("activity_log")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50);
    activityRows = error ? [] : data;
    if (error) showSiscAlert("Log tidak dapat dimuatkan. Pastikan SQL telah dijalankan: " + error.message);
    if (view.formType === "log" && view.showModal) render();
  }

  // ---------- Bar sisi ----------

  function ico(name) {
    const P = {
      home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
      chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
      target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
      building: '<path d="M4 21V5l8-3 8 3v16"/><path d="M9 21v-5h6v5M9 9h2M13 9h2M9 12h2M13 12h2"/>',
      users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 5a3.5 3.5 0 010 6.5M18.5 14c1.9.8 3 2.6 3 5"/>',
      clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
      log: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
      login: '<path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4"/><path d="M10 17l5-5-5-5M15 12H3"/>',
      logout: '<path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
      chevron: '<path d="M15 6l-6 6 6 6"/>',
      menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
      clipboard: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9 4h6v3H9zM9 12h6M9 16h4"/>',
      award: '<circle cx="12" cy="9" r="6"/><path d="M8.5 14.5L7 21l5-3 5 3-1.5-6.5"/><path d="M9.5 9l2 2 3-3.5"/>',
      shield: '<path d="M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
      folder: '<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>'
    };
    return `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || P.folder}</svg>`;
  }

  function sidebarHtml() {
    const item = (act, label, icon, o = {}) =>
      `<button type="button" class="sb-item${o.active ? " active" : ""}" data-action="${act}" ${o.attrs || ""} title="${esc(label)}"${o.active ? ' aria-current="page"' : ""}>${ico(icon)}<span class="sb-label">${esc(label)}</span></button>`;
    const icons = ["chart", "target", "building", "clipboard", "award"];
    const cats = CATEGORIES.map((c, i) =>
      item("cat", c, icons[i] || "folder", { active: view.screen !== "home" && view.category === c, attrs: `data-i="${i}"` })
    ).join("");
    return `<div class="sb-brand">
        <img src="logo-ppd.png?v=3" alt="">
        <div class="sb-brand-text"><strong>e-Repo</strong><span>Sektor Perancangan</span></div>
        <button type="button" class="sb-collapse" data-action="sb-toggle" aria-label="Kecilkan atau besarkan menu">${ico("chevron")}</button>
      </div>
      <nav class="sb-nav" aria-label="Menu utama">
        ${item("home", "Utama", "home", { active: view.screen === "home" })}
        <div class="sb-group">Repositori</div>
        ${cats}
        <div class="sb-group">Maklumat</div>
        ${item("goto", "Demografi", "users", { attrs: 'data-target="dm-title"' })}
        ${item("goto", "Terkini", "clock", { attrs: 'data-target="dm-recent"' })}
      </nav>
      <div class="sb-foot">${session
        ? `<div class="sb-user" title="${esc(session.user.email)}"><span class="sb-avatar">${esc(session.user.email.charAt(0).toUpperCase())}</span><span class="sb-label">${esc(session.user.email)}</span></div>` +
          (isAdmin() ? item("admin", "Panel admin", "shield", { active: view.screen === "admin" }) : "") + item("logout", "Log keluar", "logout")
        : item("login", "Log masuk", "login", { active: view.screen === "login" })}</div>`;
  }

  function sidebarAction(a) {
    if (a === "sb-open") root.classList.add("sb-open");
    else if (a === "sb-close") root.classList.remove("sb-open");
    else {
      const c = root.classList.toggle("sb-collapsed");
      try { localStorage.setItem("sb-collapsed", c ? "1" : "0"); } catch (e) {}
    }
  }

  // Pergi ke bahagian di laman utama (dari mana-mana skrin).
  function gotoSection(id) {
    if (view.screen !== "home") {
      loadToken++;
      loading = false;
      view = { screen: "home" };
      searchQuery = "";
      searchYear = "";
      loadHome();
      render();
    }
    let tries = 0;
    const go = () => {
      const t = document.getElementById(id);
      if (t) t.scrollIntoView({ behavior: "smooth", block: "start" });
      else if (tries++ < 25) setTimeout(go, 120);
    };
    go();
  }

  // ---------- Peranan & Panel Admin ----------

  function isStaff() {
    return !!session && !!profile && profile.active !== false && (profile.role === "admin" || profile.role === "staff");
  }
  function isAdmin() { return isStaff() && profile.role === "admin"; }

  async function loadProfile() {
    if (!session) return;
    const { data, error } = await sb.from("profiles").select("*").eq("id", session.user.id).maybeSingle();
    if (error) {
      profile = { role: "staff", active: true };   // jadual profiles belum dicipta: berfungsi seperti sebelum ini
    } else if (!data || data.active === false) {
      profile = null;
      showSiscAlert(!data ? "Akaun " + session.user.email + " belum didaftarkan dalam sistem. Sila minta admin mendaftarkan akaun anda." : "Akaun anda telah dinyahaktifkan. Sila hubungi admin.");
      sb.auth.signOut();
      return;
    } else {
      profile = data;
    }
    if (afterLogin && loginAs === "admin" && !isAdmin()) {
      loginMsg = "Akaun ini bukan akaun pentadbir. Sila gunakan tab Pengguna.";
      afterLogin = false;
      sb.auth.signOut();
      return;
    }
    const go = (wantAdmin || (afterLogin && loginAs === "admin")) && isAdmin();
    wantAdmin = false;
    afterLogin = false;
    if (go) { openAdmin(); return; }
    if (view.screen === "login") { view = { screen: "home" }; loadHome(); }
    render();
  }

  function openAdmin() {
    if (!isAdmin()) return;
    loadToken++;
    loading = false;
    view = { screen: "admin" };
    searchQuery = "";
    searchYear = "";
    render();
    loadAdminData();
  }

  async function adminApi(body) {
    const { data, error } = await sb.functions.invoke("admin-users", { body });
    if (error) {
      let msg = error.message;
      try { const j = await error.context.json(); if (j.error) msg = j.error; } catch (e) {}
      throw new Error(msg);
    }
    if (data && data.error) throw new Error(data.error);
    return data;
  }

  async function loadAdminData() {
    adminUsers = null;
    adminLog = null;
    adminError = "";
    if (view.screen === "admin") render();
    try { adminUsers = (await adminApi({ action: "list" })).users || []; }
    catch (e) { adminUsers = []; adminError = e.message; }
    if (!homeStats) await loadHome();
    const { data } = await sb.from("activity_log").select("*").order("created_at", { ascending: false }).limit(100);
    adminLog = data || [];
    if (view.screen === "admin") render();
  }

  function genPassword() {
    const a = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    return Array.from(crypto.getRandomValues(new Uint32Array(12)), n => a[n % a.length]).join("");
  }

  function adminSummary() {
    const docs = (homeStats || []).filter(r => r.item_type !== "folder");
    const cut = Date.now() - 30 * 864e5;
    const recent = docs.filter(r => new Date(r.created_at).getTime() > cut).length;
    const users = adminUsers || [];
    const tiles = [
      [users.filter(u => u.active).length, "Pengguna aktif"],
      [users.filter(u => u.active && u.role === "admin").length, "Admin"],
      [docs.length, "Dokumen"],
      [recent, "Ditambah 30 hari"]
    ];
    const counts = CATEGORIES.map(c => docs.filter(r => r.category === c).length);
    const max = Math.max(1, ...counts);
    return `<div class="adm-tiles">${tiles.map(([n, l]) => `<div><strong>${n}</strong><span>${l}</span></div>`).join("")}</div>
      <h3 class="adm-h3">Dokumen mengikut kategori</h3>
      ${CATEGORIES.map((c, i) => `<div class="adm-bar"><span>${esc(c)}</span><div><i style="width:${(counts[i] / max) * 100}%"></i></div><b>${counts[i]}</b></div>`).join("")}`;
  }

  function adminUsersHtml() {
    const form = `<div class="adm-form">
      <h3 class="adm-h3">Tambah pengguna</h3>
      <div class="adm-fields">
        <input id="adm-name" placeholder="Nama penuh" autocomplete="off">
        <input id="adm-email" type="email" placeholder="Emel" autocomplete="off">
        <input id="adm-pass" placeholder="Kata laluan sementara (min 8)" autocomplete="off">
        <select id="adm-role"><option value="staff">Pengguna</option><option value="admin">Admin</option></select>
        <button type="button" data-action="adm-gen">Jana kata laluan</button>
        <button type="button" class="btn-save" data-action="adm-create">Cipta pengguna</button>
      </div>
      <p class="adm-hint">Berikan kata laluan sementara kepada pengguna secara terus. Mereka log masuk dengan emel ini.</p>
    </div>`;
    if (adminUsers === null) return form + "<p>Memuatkan...</p>";
    const err = adminError ? `<p class="adm-err">Senarai pengguna tidak dapat dimuatkan: ${esc(adminError)}</p>` : "";
    const rows = adminUsers.map(u => {
      const self = session && u.id === session.user.id;
      const last = u.last_sign_in_at ? new Date(u.last_sign_in_at).toLocaleDateString("ms-MY") : "Belum log masuk";
      return `<div class="adm-row">
        <div class="adm-who"><strong>${esc(u.full_name || "-")}${self ? " (anda)" : ""}</strong><span>${esc(u.email)}</span></div>
        <select data-adm-role="${esc(u.id)}" data-email="${esc(u.email)}" ${self ? "disabled" : ""} aria-label="Peranan">
          <option value="staff" ${u.role === "staff" ? "selected" : ""}>Pengguna</option>
          <option value="admin" ${u.role === "admin" ? "selected" : ""}>Admin</option>
        </select>
        <span class="adm-badge ${u.active ? "ok" : "off"}">${u.active ? "Aktif" : "Tidak aktif"}</span>
        <span class="adm-hint">${esc(last)}</span>
        <div class="adm-acts">
          <button type="button" data-action="adm-reset" data-id="${esc(u.id)}" data-email="${esc(u.email)}">Kata laluan</button>
          ${self ? "" : `<button type="button" data-action="adm-toggle" data-id="${esc(u.id)}" data-email="${esc(u.email)}" data-active="${u.active ? 0 : 1}">${u.active ? "Nyahaktif" : "Aktifkan"}</button>`}
        </div>
      </div>`;
    }).join("");
    return form + err + `<h3 class="adm-h3">Senarai pengguna (${adminUsers.length})</h3>` + (rows || "<p>Tiada pengguna.</p>");
  }

  function adminLogHtml() {
    if (adminLog === null) return "<p>Memuatkan...</p>";
    if (!adminLog.length) return "<p>Tiada rekod.</p>";
    return adminLog.map(a => `<div class="log-row"><strong>${esc(a.action)}</strong> ${esc(a.item_title)}<span>${esc(a.user_email)}, ${esc(new Date(a.created_at).toLocaleString("ms-MY"))}${a.category ? ", " + esc(a.category) : ""}</span></div>`).join("");
  }

  function adminHtml() {
    if (!isAdmin()) return '<div class="adm"><p>Akses ditolak. Halaman ini untuk admin sahaja.</p></div>';
    const tabs = [["ringkasan", "Ringkasan"], ["pengguna", "Pengguna"], ["log", "Log aktiviti"]];
    const body = adminTab === "pengguna" ? adminUsersHtml() : adminTab === "log" ? adminLogHtml() : adminSummary();
    return `<section class="adm">
      <div class="adm-head"><h2>Panel Admin</h2><p>Urus pengguna dan pantau aktiviti repositori.</p></div>
      <div class="adm-tabs" role="tablist">${tabs.map(([k, t]) =>
        `<button type="button" role="tab" aria-selected="${adminTab === k}" class="adm-tab${adminTab === k ? " on" : ""}" data-action="adm-tab" data-tab="${k}">${t}</button>`).join("")}</div>
      ${body}
    </section>`;
  }

  async function adminAction(act, el) {
    if (act === "adm-tab") { adminTab = el.dataset.tab; render(); return; }
    if (act === "adm-gen") { document.getElementById("adm-pass").value = genPassword(); return; }
    const val = id => document.getElementById(id).value.trim();
    try {
      if (act === "adm-create") {
        const body = { action: "create", full_name: val("adm-name"), email: val("adm-email"), password: val("adm-pass"), role: val("adm-role") };
        if (!body.email || body.password.length < 8) { showSiscAlert("Sila isi emel dan kata laluan sementara (min 8 aksara)."); return; }
        el.disabled = true;
        await adminApi(body);
        logActivity("cipta pengguna", body.email);
        showSiscAlert("Pengguna dicipta: " + body.email + ". Berikan kata laluan sementara kepada mereka.");
      } else if (act === "adm-toggle") {
        const on = el.dataset.active === "1";
        await adminApi({ action: "update", id: el.dataset.id, active: on });
        logActivity(on ? "aktifkan pengguna" : "nyahaktif pengguna", el.dataset.email);
      } else if (act === "adm-reset") {
        const pw = prompt("Kata laluan baharu untuk " + el.dataset.email + " (min 8 aksara):");
        if (!pw) return;
        if (pw.length < 8) { showSiscAlert("Kata laluan terlalu pendek (min 8 aksara)."); return; }
        await adminApi({ action: "reset_password", id: el.dataset.id, password: pw });
        logActivity("tukar kata laluan", el.dataset.email);
        showSiscAlert("Kata laluan telah ditukar.");
      }
      await loadAdminData();
    } catch (e) {
      showSiscAlert("Gagal: " + e.message);
      el.disabled = false;
    }
  }

  root.addEventListener("change", async e => {
    const id = e.target.dataset && e.target.dataset.admRole;
    if (!id) return;
    try {
      await adminApi({ action: "update", id, role: e.target.value });
      logActivity("ubah peranan", e.target.dataset.email + " kepada " + e.target.value);
    } catch (err) { showSiscAlert("Gagal: " + err.message); }
    loadAdminData();
  });

  // ---------- Halaman Log Masuk ----------

  function loginPageHtml() {
    const sch = window.DEMOGRAFI ? window.DEMOGRAFI.sekolah.jumlah : 131;
    const tab = (role, label) =>
      `<button type="button" role="tab" class="lg-tab${loginAs === role ? " on" : ""}" aria-selected="${loginAs === role}" data-action="lp-tab" data-role="${role}">${label}</button>`;
    return `<section class="lg">
      <aside class="lg-left">
        <div class="lg-brand"><img class="lg-logo" src="logo-ppd.png?v=3" alt="Kementerian Pendidikan Malaysia, Pejabat Pendidikan Daerah Muar"></div>
        <div class="lg-hero">
          <span class="lg-eyebrow">Pusat repositori digital</span>
          <h1 class="lg-title">e-Repo</h1>
          <h2>Repositori Fail<br>Sektor Perancangan</h2>
          <p>Pusat repositori berpusat untuk pengurusan data, pelan strategik dan infrastruktur pendidikan PPD Muar.</p>
          <div class="lg-stats">
            <div><strong data-lgcount="${sch}">${sch}</strong><span>Sekolah</span></div>
            <div><strong data-lgcount="${CATEGORIES.length}">${CATEGORIES.length}</strong><span>Kategori repositori</span></div>
          </div>
        </div>
        <small>© ${new Date().getFullYear()} PPD Muar. Hak cipta terpelihara.</small>
      </aside>
      <main class="lg-right">
        <div class="lg-card${loginMsg ? " shake" : ""}">
          <span class="lg-kicker">Portal rasmi e-Repo</span>
          <h2>Selamat Datang</h2>
          <p class="lg-sub">Sila log masuk untuk mengakses sistem.</p>
          <div class="lg-tabs" role="tablist" data-on="${loginAs}">${tab("user", "Pengguna")}${tab("admin", "Pentadbir")}</div>
          <label for="lp-email">Emel</label>
          <input id="lp-email" type="email" autocomplete="username" placeholder="CONTOH: nama@contoh.com">
          <label for="lp-pass">Kata Laluan</label>
          <div class="lg-pw">
            <input id="lp-pass" type="password" autocomplete="current-password" placeholder="Masukkan kata laluan">
            <button type="button" class="lg-eye" data-action="lp-eye" aria-label="Papar atau sembunyi kata laluan">Papar</button>
          </div>
          <p class="lg-err" id="lp-err" role="alert">${esc(loginMsg)}</p>
          <button type="button" class="lg-btn" data-action="lp-login">Log Masuk</button>
          <p class="lg-help">Lupa kata laluan?<br>Sila hubungi pentadbir e-Repo.</p>
          <button type="button" class="lg-visitor" data-action="home">Teruskan sebagai pelawat (baca sahaja)</button>
          <div class="lg-foot">E-REPO V2.0 &nbsp;&bull;&nbsp; PPD MUAR</div>
        </div>
      </main>
    </section>`;
  }

  function openLogin() {
    loadToken++;
    loading = false;
    if (session) { view = { screen: "home" }; loadHome(); render(); return; }
    loginMsg = "";
    view = { screen: "login" };
    render();
    lgAnimate();
    setTimeout(() => { const e = document.getElementById("lp-email"); if (e) e.focus(); }, 50);
  }

  async function doLoginPage(btn) {
    const email = document.getElementById("lp-email").value.trim();
    const password = document.getElementById("lp-pass").value;
    const err = document.getElementById("lp-err");
    err.textContent = "";
    loginMsg = "";
    if (!email || !password) { err.textContent = "Sila masukkan emel dan kata laluan."; shakeCard(); return; }
    btn.disabled = true;
    btn.textContent = "Sedang log masuk...";
    btn.classList.add("loading");
    afterLogin = true;
    const { error } = await sb.auth.signInWithPassword({ email, password });
    if (error) {
      afterLogin = false;
      btn.disabled = false;
      btn.textContent = "Log Masuk";
      btn.classList.remove("loading");
      shakeCard();
      err.textContent = /invalid login/i.test(error.message) ? "Emel atau kata laluan tidak betul." : "Log masuk gagal: " + error.message;
    }
  }

  function topActHtml() {
    return session
      ? `<span class="tp-user">${esc(session.user.email)}</span><button type="button" class="tp-btn" data-action="logout">Log keluar</button>`
      : `<button type="button" class="tp-btn primary" data-action="login">Log masuk</button>`;
  }

  // ---------- Animasi ----------

  const reduceMotion = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function shakeCard() {
    const c = document.querySelector(".lg-card");
    if (!c) return;
    c.classList.remove("shake");
    void c.offsetWidth;
    c.classList.add("shake");
  }

  function lgAnimate() {
    if (reduceMotion) return;
    document.querySelectorAll("[data-lgcount]").forEach(el => {
      const end = Number(el.dataset.lgcount), t0 = performance.now() + 700, dur = 1300;
      el.textContent = "0";
      const step = now => {
        const k = Math.min(Math.max((now - t0) / dur, 0), 1);
        el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  // Kesan riak bila butang ditekan
  document.addEventListener("pointerdown", e => {
    const b = e.target.closest(".btn-add, .btn-save, .btn-nav, .tp-btn, .lg-btn, .lg-tab, .adm-fields button, .adm-acts button, .activity-actions button");
    if (!b || b.disabled || reduceMotion) return;
    const r = b.getBoundingClientRect();
    const d = Math.max(r.width, r.height) * 2;
    const dot = document.createElement("span");
    dot.className = "ripple";
    dot.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.appendChild(dot);
    setTimeout(() => dot.remove(), 650);
  });

  // ---------- Keyboard ----------

  document.addEventListener("keydown", e => {
    if (e.key === "Escape") {
      if (document.getElementById("siscConfirmModal").classList.contains("show")) {
        window.closeConfirmModal();
      } else if (document.getElementById("siscSystemAlert").classList.contains("show")) {
        window.closeSiscAlert();
      } else if (view.showModal) {
        view.showModal = false;
        editingResource = null;
        render();
      }
    } else if (e.key === "Enter" && e.target.tagName === "INPUT" && (view.showModal || view.screen === "login")) {
      const saveBtn = root.querySelector('[data-action="save"], [data-action="do-login"], [data-action="lp-login"]');
      if (saveBtn) saveBtn.click();
    }
  });

  root.addEventListener("change", e => {
    if (e.target.id !== "sort-select") return;
    sortBy = e.target.value;
    const g = document.getElementById("gallery");
    if (g) g.innerHTML = galleryHtml();
  });

  // ---------- Search ----------

  root.addEventListener("input", e => {
    if (e.target.id !== "search") return;

    searchQuery = e.target.value;

    const gallery = document.getElementById("gallery");
    if (gallery) gallery.innerHTML = galleryHtml();
  });

  root.addEventListener("change", e => {
    if (e.target.id !== "year-filter") return;

    searchYear = e.target.value;
    const gallery = document.getElementById("gallery");
    if (gallery) gallery.innerHTML = galleryHtml();
  });

  // Thumbnail rosak: paparkan teks G-DRIVE.
  root.addEventListener("error", e => {
    if (
      e.target.tagName === "IMG" &&
      e.target.dataset.thumb
    ) {
      e.target.parentNode.textContent = "G-DRIVE";
    }
  }, true);

  // ---------- UI ----------

  function header() {
    return `<header class="header">
      <div class="carousel-slide" style="background-image: url('bg-1.jpg'); animation-delay: 0s;"></div>
      <div class="carousel-slide" style="background-image: url('bg-2.jpg'); animation-delay: 5s;"></div>
      <div class="carousel-slide" style="background-image: url('bg-3.jpg'); animation-delay: 10s;"></div>
      <div class="carousel-overlay"></div>
      <div class="header-content">
        <img src="logo-ppd.png?v=3" alt="Logo Rasmi PPD Muar" class="header-logo">
        <h1>SEKTOR PERANCANGAN</h1>
        <p>Pejabat Pendidikan Daerah Muar</p>
      </div>
    </header>`;
  }

  // Tiada bar log masuk dalam versi ujian ini.
  function authBar() {
    return "";
  }

  
function crumb() {
    if (view.screen === "admin" || view.screen === "login") return "";
  if (view.screen === "home") return "";

  // Find the current folder and its parent folders.
  const folderPath = [];
  let currentFolder = resources.find(
    r => String(r.id) === String(view.folderId)
  );

  while (currentFolder) {
    folderPath.unshift(currentFolder);

    if (currentFolder.parent_id == null) break;

    currentFolder = resources.find(
      r => String(r.id) === String(currentFolder.parent_id)
    );
  }

  const categoryIndex = CATEGORIES.indexOf(view.category);

    return `
      <div class="spm-crumb">
        <div class="crumb-navigation">
          ${
            view.folderId != null
              ? `<button class="btn-nav" data-action="parent">
                   ← Kembali
                 </button>`
              : ""
          }
  
          <button class="btn-nav" data-action="home">
            🏠 Utama
          </button>
  
          <span class="sep">/</span>
  
          <button
            class="crumb-link"
            data-action="cat"
            data-i="${categoryIndex}">
            ${esc(view.category)}
          </button>
  
          ${folderPath.map(folder => `
            <span class="sep">/</span>
            <button
              class="crumb-link"
              data-action="open-crumb"
              data-id="${esc(folder.id)}">
              ${esc(folder.title)}
            </button>
          `).join("")}
        </div>
      </div>
    `;
  }

  function screenHome() {
    return screenHomeCards() + (window.renderDemografi ? window.renderDemografi() : "") + recentHtml();
  }

  function screenHomeCards() {
    return `<div class="spm-main">
      <div class="hero-about">
        <h2>SEKTOR PERANCANGAN</h2>
        <p>Pusat repositori fail berpusat untuk pengurusan data, pelan strategik, dan infrastruktur pendidikan PPD Muar.</p>
      </div>
      <div class="cards-grid">
        ${CATEGORIES.map((category, i) => `
          <button
            type="button"
            class="branch-card"
            data-action="cat"
            data-i="${i}">
            <span class="bc-ico">${ico(["chart", "target", "building", "clipboard", "award"][i] || "folder")}</span><h3>${esc(category)}</h3>${homeStats ? `<span class="card-count">${homeStats.filter(r => r.category === category && r.item_type !== "folder").length} dokumen</span>` : ""}
          <span class="bc-go" aria-hidden="true">Buka &rarr;</span>
          </button>
        `).join("")}
      </div>
    </div>`;
  }

  
function galleryHtml() {
  if (loading) {
    return `<div class="activity-empty">Memuatkan...</div>`;
  }

  const q = searchQuery.toLowerCase();

  const globalSearch = Boolean(q || searchYear);

  const filtered = resources.filter(r =>
    [r.title, r.description, (r.tags || []).join(" ")].join(" ").toLowerCase().includes(q) &&
    (!searchYear || String(r.year ?? "") === searchYear) &&
    (
      globalSearch ||
      (r.parent_id == null
        ? view.folderId == null
        : String(r.parent_id) === String(view.folderId))
    )
  );

  const byDate = (a, b) => String(a.created_at).localeCompare(String(b.created_at));
  filtered.sort((a, b) => {
    const f = (b.item_type === "folder") - (a.item_type === "folder");
    if (f) return f;
    if (sortBy === "az") return String(a.title).localeCompare(String(b.title), "ms");
    if (sortBy === "year") return (Number(b.year) || 0) - (Number(a.year) || 0);
    return sortBy === "old" ? byDate(a, b) : byDate(b, a);
  });

  if (!filtered.length) {
    return `<div class="activity-empty">Tiada rekod dijumpai.</div>`;
  }

  return filtered.map(r => {
    const id = esc(r.id);
    const title = esc(r.title);
    const manage = isStaff()
      ? `<button type="button" data-action="edit" data-id="${id}">Edit</button>` +
        `<button type="button" data-action="move" data-id="${id}">Pindah</button>` +
        (isStaff() ? `<button type="button" class="btn-del" data-action="del" data-id="${id}">Padam</button>` : "")
      : "";

    // Folder cards open inside e-Repo.
    if (r.item_type === "folder") {
      return `
        <div class="activity-card folder-card">
          <button
            type="button"
            class="folder-open"
            data-action="folder"
            data-id="${id}"
            aria-label="Buka folder ${title}">
            <div class="activity-image">
              <div class="drive-preview">
                <div class="drive-icon" aria-hidden="true">
                  <svg viewBox="0 0 48 48" width="48" height="48">
                    <path fill="#4285F4"
                      d="M4 12a4 4 0 0 1 4-4h12l4 5h16a4 4 0 0 1 4 4v19a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/>
                    <path fill="#A1C2FA"
                      d="M4 19h40l-5 17a4 4 0 0 1-4 3H8a4 4 0 0 1-4-4z"/>
                  </svg>
                </div>
                <span class="drive-label">FOLDER</span>
                <span class="drive-subtitle">Klik untuk buka</span>
              </div>
            </div>
            <div class="activity-body">
              <h3>${title}</h3>
              <div class="activity-meta">
                ${r.year ? `Tahun: ${esc(r.year)}<br>` : ""}
                Folder
              </div>
            </div>
          </button>

          <div class="activity-actions">
            ${manage}
          </div>
        </div>`;
    }

    // Document cards retain the existing Google Drive link.
    const href = safeUrl(r.link);
    const downloadHref = href ? getDriveDownloadUrl(href) : null;
    const typeInfo = driveType(href, r.file_type);

    return `
      <div class="activity-card">
        <div class="activity-image"${typeInfo.bg ? ` style="background:${typeInfo.bg}"` : ""}>
          <div class="drive-preview">
            <div class="drive-icon" aria-hidden="true">
              ${typeInfo.icon}
            </div>
            <span class="drive-label">${esc(typeInfo.label)}</span>
            <span class="drive-subtitle">${esc(typeInfo.sub)}</span>
          </div>
        </div>

        <div class="activity-body">
          <h3>
            ${href
              ? `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${title}</a>`
              : title}
          </h3>
          ${r.description ? `<p class="activity-desc">${esc(r.description)}</p>` : ""}
          ${(r.tags || []).length ? `<div class="tag-row">${r.tags.map(t => `<button type="button" class="tag-chip" data-action="tag" data-tag="${esc(t)}">#${esc(t)}</button>`).join("")}</div>` : ""}

          <div class="activity-meta">
            ${r.year ? `Tahun: ${esc(r.year)}<br>` : ""}
            Oleh: ${esc(r.uploaded_by || "Staf Perancangan")}${globalSearch ? `<br>Lokasi: ${esc(pathOf(r) || "Utama")}` : ""}
          </div>

          <div class="activity-actions">
            ${manage}
            ${downloadHref ? `<a class="btn-download" href="${esc(downloadHref)}" target="_blank" rel="noopener noreferrer">↓ Muat Turun</a>` : ""}
          </div>
        </div>
      </div>`;
  }).join("");
}


  function screenDashboard() {
    return `<div class="spm-main">
      <div class="toolbar">
        <div class="toolbar-title">
          <h2>${esc(view.category)}</h2>
        </div>

        <div class="toolbar-controls">
          <input
            id="search"
            class="search-input"
            placeholder="Cari tajuk..."
            value="${esc(searchQuery)}"
            aria-label="Cari tajuk">

          <select id="year-filter" class="filter-select" aria-label="Tapis mengikut tahun">
            <option value="">Semua Tahun</option>
            ${[...new Set(resources.map(r => r.year).filter(y => y !== null && y !== undefined && String(y).trim() !== ""))]
              .sort((a, b) => Number(b) - Number(a))
              .map(y => `<option value="${esc(y)}" ${String(y) === searchYear ? "selected" : ""}>${esc(y)}</option>`)
              .join("")}
          </select>

          <select id="sort-select" class="filter-select" aria-label="Susun">
            ${[["new", "Terbaru"], ["old", "Terlama"], ["az", "A–Z"], ["year", "Tahun"]]
              .map(([v, t]) => `<option value="${v}" ${v === sortBy ? "selected" : ""}>${t}</option>`).join("")}
          </select>
          <button type="button" class="btn-nav" data-action="export">⬇ CSV</button>
          ${isStaff() ? `<button type="button" class="btn-add" data-action="add">+ Tambah</button>` : ""}
        </div>
      </div>

      <div class="activity-gallery" id="gallery">
        ${galleryHtml()}
      </div>
    </div>`;
  }

 
function modal() {
  const r = editingResource;
  const formType = editingResource
    ? (editingResource.item_type === "folder" ? "folder" : "document")
    : (view.formType || "choose");

  // Choose what to add
  if (view.formType === "move" && movingResource && !editingResource) {
    const blocked = descendantIds(movingResource.id).map(String);
    const opts = resources
      .filter(x => x.item_type === "folder" && !blocked.includes(String(x.id)))
      .map(x => ({ id: x.id, name: [pathOf(x), x.title].filter(Boolean).join(" / ") }))
      .sort((a, b) => a.name.localeCompare(b.name));
    const cur = String(movingResource.parent_id ?? "");
    return `<div class="modal-overlay" data-action="overlay">
      <div class="modal-box">
        <h3>PINDAH KE FOLDER</h3>
        <p>${esc(movingResource.title)}</p>
        <div class="modal-field">
          <label for="f-dest">Folder destinasi</label>
          <select id="f-dest" class="filter-select" style="width:100%">
            <option value="">(Utama) ${esc(view.category)}</option>
            ${opts.map(o => `<option value="${esc(o.id)}" ${String(o.id) === cur ? "selected" : ""}>${esc(o.name)}</option>`).join("")}
          </select>
        </div>
        <div class="modal-actions">
          <button type="button" data-action="close-modal">Batal</button>
          <button type="button" class="btn-save" data-action="do-move">Pindah</button>
        </div>
      </div>
    </div>`;
  }

  if (formType === "login") {
    return `<div class="modal-overlay" data-action="overlay">
      <div class="modal-box">
        <h3>LOG MASUK STAF</h3>
        <div class="modal-field"><label for="f-email">Emel</label><input id="f-email" type="email" autocomplete="username"></div>
        <div class="modal-field"><label for="f-pass">Kata laluan</label><input id="f-pass" type="password" autocomplete="current-password"></div>
        <div class="modal-actions">
          <button type="button" data-action="close-modal">Batal</button>
          <button type="button" class="btn-save" data-action="do-login">Log masuk</button>
        </div>
      </div>
    </div>`;
  }

  if (formType === "log") {
    return `<div class="modal-overlay" data-action="overlay">
      <div class="modal-box">
        <h3>LOG AKTIVITI</h3>
        <div class="log-list">${activityRows === null
          ? "<p>Memuatkan...</p>"
          : activityRows.length
            ? activityRows.map(a => `<div class="log-row"><strong>${esc(a.action)}</strong> ${esc(a.item_title)}<span>${esc(a.user_email)}, ${esc(new Date(a.created_at).toLocaleString("ms-MY"))}</span></div>`).join("")
            : "<p>Tiada rekod.</p>"}</div>
        <div class="modal-actions">
          <button type="button" data-action="close-modal">Tutup</button>
        </div>
      </div>
    </div>`;
  }

  if (formType === "choose") {
    return `<div class="modal-overlay" data-action="overlay">
      <div class="modal-box">
        <h3>TAMBAH SUMBER</h3>
        <p>Pilih apa yang anda mahu tambah.</p>

        <div class="modal-actions">
          <button type="button" data-action="add-folder">
            📁 Cipta Folder
          </button>
          <button type="button" class="btn-save" data-action="add-document">
            📄 Tambah Dokumen
          </button>
        </div>

        <div class="modal-actions">
          <button type="button" data-action="close-modal">Batal</button>
        </div>
      </div>
    </div>`;
  }

  // Create folder form
  if (formType === "folder") {
    return `<div class="modal-overlay" data-action="overlay">
      <div class="modal-box">
        <h3>${r ? "UBAH NAMA FOLDER" : "CIPTA FOLDER"}</h3>

        <div class="modal-field">
          <label for="f-title">Nama Folder</label>
          <input id="f-title" value="${esc(r?.title)}" placeholder="Contoh: 2026" autocomplete="off">
        </div>

        <div class="modal-actions">
          <button type="button" data-action="${r ? "close-modal" : "add"}">${r ? "Batal" : "Kembali"}</button>
          <button type="button" class="btn-save" data-action="save">Simpan</button>
        </div>
      </div>
    </div>`;
  }

  // Add or edit document form
  return `<div class="modal-overlay" data-action="overlay">
    <div class="modal-box">
      <h3>${r ? "KEMASKINI" : "TAMBAH"} DOKUMEN</h3>

      <div class="modal-field">
        <label for="f-title">Tajuk</label>
        <input id="f-title" value="${esc(r?.title)}">
      </div>

      <div class="modal-field">
        <label for="f-link">Pautan Drive</label>
        <input
          id="f-link"
          value="${esc(r?.link)}"
          placeholder="https://">
      </div>

      <div class="modal-field">
        <label for="f-year">Tahun</label>
        <input
          id="f-year"
          type="number"
          value="${esc(r?.year)}">
      </div>

      <div class="modal-field">
        <label for="f-author">Dimuat Naik Oleh</label>
        <input
          id="f-author"
          value="${esc(r?.uploaded_by)}">
      </div>

      <div class="modal-field">
        <label for="f-ftype">Jenis Fail</label>
        <select id="f-ftype" class="filter-select" style="width:100%">
          ${FILE_TYPES.map(([v, t]) => `<option value="${v}" ${(r?.file_type || "") === v ? "selected" : ""}>${t}</option>`).join("")}
        </select>
      </div>

      <div class="modal-field">
        <label for="f-tags">Tag (asingkan dengan koma)</label>
        <input id="f-tags" value="${esc((r?.tags || []).join(", "))}" placeholder="laporan, EMIS, 2026">
      </div>

      <div class="modal-field">
        <label for="f-desc">Penerangan ringkas</label>
        <textarea id="f-desc" rows="3" maxlength="300">${esc(r?.description)}</textarea>
      </div>

      <div class="modal-actions">
        <button type="button" data-action="close-modal">Batal</button>
        <button type="button" class="btn-save" data-action="save">Simpan</button>
      </div>
    </div>
  </div>`;
}

  // ---------- Initialise website ----------

  root.innerHTML =
    `<aside id="spm-sidebar" class="sb" aria-label="Menu sisi"></aside>` +
    `<div class="sb-overlay" data-action="sb-close"></div>` +
    `<div class="spm-content">` +
      `<div class="sb-top"><button type="button" class="sb-burger" data-action="sb-open" aria-label="Buka menu">${ico("menu")}<span>e-Repo Perancangan</span></button><div id="sb-topact" class="sb-topact"></div></div>` +
      header() +
      `<div id="spm-view"></div>` +
      `<footer class="home-footer"><strong>SEKTOR PERANCANGAN — PPD MUAR</strong></footer>` +
    `</div>`;
  try {
    if (localStorage.getItem("sb-collapsed") === "1") root.classList.add("sb-collapsed");
  } catch (e) {}

  function render() {
    syncHash();
    root.classList.toggle("scr-login", view.screen === "login");
    root.classList.toggle("scr-plain", view.screen === "login" || view.screen === "admin");
    const ta = document.getElementById("sb-topact");
    if (ta) ta.innerHTML = topActHtml();
    const sbEl = document.getElementById("spm-sidebar");
    if (sbEl) sbEl.innerHTML = sidebarHtml();
    const target = document.getElementById("spm-view");
    if (!target) return;

    target.innerHTML =
      authBar() +
      crumb() +
      (view.screen === "login" ? loginPageHtml() : view.screen === "admin" ? adminHtml() : view.screen === "home" ? screenHome() : screenDashboard()) +
      (view.showModal ? modal() : "");

    if (view.showModal) {
      const first = document.getElementById("f-title") || document.getElementById("f-email");
      if (first) first.focus();
    }
  }

  const setSession = sess => {
    const changed = (sess && sess.user && sess.user.id) !== (session && session.user && session.user.id);
    session = sess;
    if (!sess) profile = null;
    if (changed) {
      render();
      if (sess) loadProfile();
    }
  };
  sb.auth.getSession().then(({ data }) => setSession(data.session)).catch(() => {});
  sb.auth.onAuthStateChange((_event, sess) => setSession(sess));
  window.addEventListener("popstate", routeFromHash);
  routeFromHash();
})();
