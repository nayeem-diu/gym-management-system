
const STORAGE_KEY = "FIG_GYM_STATE_V1";

const DEFAULT_AVATAR =
    "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100'><rect width='100' height='100' fill='%231e293b'/><text x='50' y='58' font-size='34' text-anchor='middle' fill='%23f59e0b' font-family='Arial'>FIG</text></svg>";

const DEFAULT_ADDON_IMG =
    "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='120'><rect width='200' height='120' fill='%230f172a'/><text x='100' y='66' font-size='20' text-anchor='middle' fill='%23f59e0b' font-family='Arial'>GYM GEAR</text></svg>";

function createInitialState() {
    return {
        nextMemberNum: 1001,
        nextManagerNum: 3,
        admissionFee: 1000,
        packages: [
            { id: "PKG-M", name: "Monthly Fee", days: 30, time: "Selected Shift", price: 1200 },
            { id: "PKG-1", name: "Package 1 (3 Months)", days: 90, time: "Selected Shift", price: 2800 },
            { id: "PKG-2", name: "Package 2 (6 Months)", days: 180, time: "Selected Shift", price: 6200 },
            { id: "PKG-3", name: "Package 3 (1 Year)", days: 365, time: "Combined / Selected Shift", price: 10500 }
        ],
        managers: [
            { id: "MGR-01", name: "Md. Aynal Islam", phone: "01700-000000", photo: DEFAULT_AVATAR, nidName: "Aynal_NID.pdf", active: true },
            { id: "MGR-02", name: "Rakibul Hasan", phone: "01811-223344", photo: DEFAULT_AVATAR, nidName: "Rakib_NID.pdf", active: false }
        ],
        trainers: [
            { id: "TRN-01", name: "Coach Ariful Islam", phone: "01712-345678", experience: "6 Years Bodybuilding & Strength", photo: DEFAULT_AVATAR, memberId: null },
            { id: "TRN-02", name: "Coach Nusrat Jahan", phone: "01819-876543", experience: "4 Years Female Fitness Specialist", photo: DEFAULT_AVATAR, memberId: null }
        ],
        members: [],
        recycleBin: {
            members: [],
            trainers: [],
            managers: []
        },
        addons: [
            { id: "ADD-01", name: "Gym Gloves", size: "L", price: 650, photo: DEFAULT_ADDON_IMG },
            { id: "ADD-02", name: "Lifting Belt", size: "XL", price: 850, photo: DEFAULT_ADDON_IMG },
            { id: "ADD-03", name: "Shaker Bottle", size: "700ml", price: 350, photo: DEFAULT_ADDON_IMG },
            { id: "ADD-04", name: "Whey Protein Pack", size: "1 kg", price: 4200, photo: DEFAULT_ADDON_IMG }
        ],
        addonCart: [],
        attendanceLogs: [],
        receiptCount: 1
    };
}

function formatManagerId(num) {
    return `MGR-${String(num).padStart(2, "0")}`;
}

function computeNextManagerNum(parsedManagers, parsedNextNum) {
    let maxExisting = 2;
    if (Array.isArray(parsedManagers)) {
        parsedManagers.forEach((m) => {
            const match = String(m?.id || "").match(/(\d+)$/);
            if (match) {
                maxExisting = Math.max(maxExisting, Number(match[1]));
            }
        });
    }
    return Math.max(Number(parsedNextNum) || 0, maxExisting + 1, 3);
}

function loadPersistedState() {
    const fallback = createInitialState();
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        const managers = Array.isArray(parsed.managers) ? parsed.managers : fallback.managers;
        return {
            ...fallback,
            ...parsed,
            nextMemberNum: Number(parsed.nextMemberNum) || fallback.nextMemberNum,
            nextManagerNum: computeNextManagerNum(managers, parsed.nextManagerNum),
            packages: Array.isArray(parsed.packages) && parsed.packages.length ? parsed.packages : fallback.packages,
            managers,
            trainers: Array.isArray(parsed.trainers) ? parsed.trainers : fallback.trainers,
            members: Array.isArray(parsed.members) ? parsed.members : [],
            recycleBin: {
                members: Array.isArray(parsed.recycleBin?.members) ? parsed.recycleBin.members : [],
                trainers: Array.isArray(parsed.recycleBin?.trainers) ? parsed.recycleBin.trainers : [],
                managers: Array.isArray(parsed.recycleBin?.managers) ? parsed.recycleBin.managers : []
            },
            addons: Array.isArray(parsed.addons) && parsed.addons.length ? parsed.addons : fallback.addons,
            addonCart: Array.isArray(parsed.addonCart) ? parsed.addonCart : [],
            attendanceLogs: Array.isArray(parsed.attendanceLogs) ? parsed.attendanceLogs : []
        };
    } catch (err) {
        console.warn("Failed to parse saved state, restoring defaults:", err);
        return fallback;
    }
}

let state = loadPersistedState();

function saveState() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
        console.warn("localStorage quota or access issue:", err);
    }
}

function removeResetButtonIfExists() {
    document.getElementById("resetDataBtn")?.remove();
}

// =========================================================
// RECYCLE BIN UI & LOGIC
// =========================================================
function ensureRecycleBinUI() {
    const navList = document.getElementById("mainNav");
    if (navList && !document.querySelector('.nav-btn[data-section="sec-recycle"]')) {
        const navBtn = document.createElement("button");
        navBtn.type = "button";
        navBtn.className = "nav-btn";
        navBtn.dataset.section = "sec-recycle";
        navBtn.innerHTML = `<span>🗑️</span> Recycle Bin <span class="badge badge-amber" id="recycleNavCount" style="margin-left:auto;">0</span>`;
        navBtn.addEventListener("click", () => switchSection("sec-recycle"));
        navList.appendChild(navBtn);
    }

    const dropdownMenu = document.getElementById("quickMenuList");
    if (dropdownMenu && !dropdownMenu.querySelector('a[data-target="sec-recycle"]')) {
        const link = document.createElement("a");
        link.href = "#";
        link.dataset.target = "sec-recycle";
        link.textContent = "🗑️ Recycle Bin";
        dropdownMenu.appendChild(link);
    }

    const mainContent = document.querySelector(".main-content");
    if (mainContent && !document.getElementById("sec-recycle")) {
        const sec = document.createElement("section");
        sec.id = "sec-recycle";
        sec.className = "page-section";
        sec.innerHTML = `
      <div class="two-col-grid">
        <div class="card">
          <div class="card-header">
            <h3>Deleted / Removed Members</h3>
            <span class="badge badge-amber" id="recycleMembersCount">0</span>
          </div>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>ID & Name</th>
                  <th>Source</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody id="recycleMembersTbody"></tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <h3>Deleted Trainers</h3>
            <span class="badge badge-amber" id="recycleTrainersCount">0</span>
          </div>
          <div class="table-responsive">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Trainer & Phone</th>
                  <th>Experience</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody id="recycleTrainersTbody"></tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="card mt-20">
        <div class="card-header">
          <h3>Removed Managers</h3>
          <span class="badge badge-amber" id="recycleManagersCount">0</span>
        </div>
        <div class="table-responsive">
          <table class="data-table">
            <thead>
              <tr>
                <th>ID & Manager</th>
                <th>Phone & NID</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody id="recycleManagersTbody"></tbody>
          </table>
        </div>
      </div>
    `;
        mainContent.appendChild(sec);
    }
}

function moveMemberToRecycleBin(uniqueId, sourceLabel) {
    const idx = state.members.findIndex((m) => m.uniqueId === uniqueId);
    if (idx === -1) return;
    const [removed] = state.members.splice(idx, 1);
    state.recycleBin.members.unshift({
        ...removed,
        previousStatus: removed.status,
        deletedFrom: sourceLabel,
        deletedAt: new Date().toLocaleString()
    });
}

window.restoreFromRecycleBin = function (uniqueId) {
    const idx = state.recycleBin.members.findIndex((m) => m.uniqueId === uniqueId);
    if (idx === -1) return;
    const [restored] = state.recycleBin.members.splice(idx, 1);
    const { previousStatus, deletedFrom, deletedAt, ...cleanMember } = restored;
    cleanMember.status = previousStatus === "active" ? "active" : "active";
    state.members.unshift(cleanMember);

    saveState();
    renderAll();
    showToast(`♻️ ${cleanMember.name} (${cleanMember.uniqueId}) restored from Recycle Bin!`);
};

window.restoreTrainerFromRecycleBin = function (trainerId) {
    const idx = state.recycleBin.trainers.findIndex((t) => t.id === trainerId);
    if (idx === -1) return;
    const [restored] = state.recycleBin.trainers.splice(idx, 1);
    const { deletedAt, ...cleanTrainer } = restored;
    state.trainers.push(cleanTrainer);

    saveState();
    renderAll();
    showToast(`♻️ Trainer "${cleanTrainer.name}" restored from Recycle Bin!`);
};

window.restoreManagerFromRecycleBin = function (mgrId) {
    const idx = state.recycleBin.managers.findIndex((m) => m.id === mgrId);
    if (idx === -1) return;
    const [restored] = state.recycleBin.managers.splice(idx, 1);
    const { deletedAt, ...cleanMgr } = restored;
    cleanMgr.active = false;
    state.managers.push(cleanMgr);

    saveState();
    renderAll();
    showToast(`♻️ Manager "${cleanMgr.name}" restored from Recycle Bin!`);
};

function renderRecycleBin() {
    const recMembers = state.recycleBin.members || [];
    const recTrainers = state.recycleBin.trainers || [];
    const recManagers = state.recycleBin.managers || [];
    const totalRec = recMembers.length + recTrainers.length + recManagers.length;

    const navBadge = document.getElementById("recycleNavCount");
    if (navBadge) navBadge.textContent = totalRec;
    document.getElementById("recycleMembersCount").textContent = recMembers.length;
    document.getElementById("recycleTrainersCount").textContent = recTrainers.length;
    document.getElementById("recycleManagersCount").textContent = recManagers.length;

    document.getElementById("recycleMembersTbody").innerHTML = recMembers.length
        ? recMembers
            .map(
                (m) => `
      <tr>
        <td>
          <strong>${m.name}</strong><br/>
          <small class="muted">${m.uniqueId} | ${m.phone}</small>
        </td>
        <td><span class="badge badge-amber">${m.deletedFrom || "Removed"}</span></td>
        <td>
          <button type="button" class="btn btn-success btn-sm" onclick="restoreFromRecycleBin('${m.uniqueId}')">
            ♻️ Restore
          </button>
        </td>
      </tr>
    `
            )
            .join("")
        : `<tr><td colspan="3" class="muted">Recycle bin for members is empty.</td></tr>`;

    document.getElementById("recycleTrainersTbody").innerHTML = recTrainers.length
        ? recTrainers
            .map(
                (t) => `
      <tr>
        <td>
          <strong>${t.name}</strong><br/>
          <small class="muted">📞 ${t.phone}</small>
        </td>
        <td><small class="muted">${t.experience}</small></td>
        <td>
          <button type="button" class="btn btn-success btn-sm" onclick="restoreTrainerFromRecycleBin('${t.id}')">
            ♻️ Restore
          </button>
        </td>
      </tr>
    `
            )
            .join("")
        : `<tr><td colspan="3" class="muted">Recycle bin for trainers is empty.</td></tr>`;

    document.getElementById("recycleManagersTbody").innerHTML = recManagers.length
        ? recManagers
            .map(
                (mgr) => `
      <tr>
        <td>
          <strong>${mgr.name}</strong><br/>
          <small class="muted">${mgr.id}</small>
        </td>
        <td><small class="muted">📞 ${mgr.phone} | NID: ${mgr.nidName}</small></td>
        <td>
          <button type="button" class="btn btn-success btn-sm" onclick="restoreManagerFromRecycleBin('${mgr.id}')">
            ♻️ Restore
          </button>
        </td>
      </tr>
    `
            )
            .join("")
        : `<tr><td colspan="3" class="muted">Recycle bin for managers is empty.</td></tr>`;
}

// =========================================================
// HELPERS
// =========================================================
function getActiveManager() {
    return (
        state.managers.find((m) => m.active) ||
        state.managers[0] || {
            id: "MGR-01",
            name: "Md. Aynal Islam",
            phone: "01700-000000",
            photo: DEFAULT_AVATAR,
            nidName: "Default_NID.pdf",
            active: true
        }
    );
}

function showToast(msg) {
    const box = document.getElementById("toastBox");
    box.textContent = msg;
    box.classList.remove("hidden");
    setTimeout(() => box.classList.add("hidden"), 3200);
}

function readFileAsDataURL(file) {
    return new Promise((resolve) => {
        if (!file) return resolve(null);
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.readAsDataURL(file);
    });
}

function getMemberFinancials(m) {
    const packageTotal = Number(m.baseTotal || 0);
    const addonTotal = Number(m.addonAmount || 0);
    const grandAmount = packageTotal + addonTotal;
    const paid = Number(m.paidAmount || 0);
    const due = Math.max(0, grandAmount - paid);
    return { packageTotal, addonTotal, grandAmount, paid, due };
}

// =========================================================
// NAVIGATION & DROPDOWN
// =========================================================
const sectionTitles = {
    "sec-register": ["Member Registration", "Register new members with auto Unique ID, Billing integration & Money Receipt"],
    "sec-renew": ["Membership Renew", "Renew expired or active packages and update billing"],
    "sec-total": ["Total Members", "Complete directory with Green (Active) & Red (Inactive) indicators"],
    "sec-active": ["Active Members", "Running subscriptions, remaining days, gym days & crime control"],
    "sec-attendance": ["Today's Attendance", "Daily Entry, Exit, Total Hours & Attendance Summary"],
    "sec-trainers": ["Trainer Details", "Manage gym trainers and view members assigned under each trainer"],
    "sec-addons": ["Add-On Item", "Select supplements/gear and add directly to member billing"],
    "sec-billing": ["Billing Section", "Complete member billing ledger (Id, Name, Total, Add-On, Amount, Item, Paid, Due, Payment)"],
    "sec-receipt": ["Money Receipt", "Auto-filled printable money receipt with PAID / DUE official seal"],
    "sec-admin": ["Admin Portal", "Cancellations, Reports, Attendance Summary, Packages, Add-Ons & Managers"],
    "sec-recycle": ["Recycle Bin", "View removed/deleted members, trainers & managers and restore them anytime"]
};

function switchSection(secId, adminTabId = null) {
    document.querySelectorAll(".page-section").forEach((s) => s.classList.remove("active"));
    document.getElementById(secId)?.classList.add("active");

    document.querySelectorAll(".nav-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.section === secId);
    });

    if (sectionTitles[secId]) {
        document.getElementById("pageTitle").textContent = sectionTitles[secId][0];
        document.getElementById("pageSubtitle").textContent = sectionTitles[secId][1];
    }

    if (secId === "sec-admin" && adminTabId) {
        switchAdminTab(adminTabId);
    }
}

function switchAdminTab(tabId) {
    document.querySelectorAll(".admin-tab-btn").forEach((b) => {
        b.classList.toggle("active", b.dataset.tab === tabId);
    });
    document.querySelectorAll(".admin-pane").forEach((p) => {
        p.classList.toggle("active", p.id === tabId);
    });
}

document.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchSection(btn.dataset.section));
});

document.querySelectorAll(".admin-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchAdminTab(btn.dataset.tab));
});

const quickMenuBtn = document.getElementById("quickMenuBtn");
const quickMenuList = document.getElementById("quickMenuList");
quickMenuBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    quickMenuList.classList.toggle("show");
});
document.addEventListener("click", () => quickMenuList.classList.remove("show"));

quickMenuList.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", (e) => {
        e.preventDefault();
        switchSection(link.dataset.target, link.dataset.admintab || null);
        quickMenuList.classList.remove("show");
    });
});

// =========================================================
// SYNC MANAGER & DROPDOWNS
// =========================================================
function syncManagerDisplays() {
    const mgr = getActiveManager();
    document.getElementById("sidebarManagerName").textContent = mgr.name;
    document.getElementById("regManagerName").value = mgr.name;
    document.getElementById("renewManagerName").value = mgr.name;
    document.getElementById("rcptManager").value = mgr.name;
    document.getElementById("viewRcptManager").textContent = mgr.name;
}

function populatePackageDropdowns() {
    const regPkg = document.getElementById("regPackage");
    const renewPkg = document.getElementById("renewPackage");
    const optionsHtml = state.packages
        .map((p) => `<option value="${p.id}">${p.name} — ${p.price} Tk (${p.days} Days)</option>`)
        .join("");
    regPkg.innerHTML = optionsHtml;
    renewPkg.innerHTML = optionsHtml;
    updateRegFeeSummary();
}

function populateTrainerDropdown() {
    const sel = document.getElementById("regTrainerSelect");
    if (!state.trainers.length) {
        sel.innerHTML = `<option value="">No trainers available</option>`;
        renderSelectedTrainerPreview();
        return;
    }
    sel.innerHTML = state.trainers
        .map((t) => `<option value="${t.id}">${t.name} (${t.experience})</option>`)
        .join("");
    renderSelectedTrainerPreview();
}

// =========================================================
// 1. MEMBER REGISTRATION (LOCKED AUTO UNIQUE ID)
// =========================================================
function lockUniqueIdInput() {
    const idInput = document.getElementById("regUniqueId");
    if (!idInput) return;
    idInput.readOnly = true;
    idInput.disabled = true;
    idInput.setAttribute("aria-readonly", "true");
    idInput.style.pointerEvents = "none";
    idInput.style.userSelect = "none";
    idInput.style.cursor = "not-allowed";
    idInput.tabIndex = -1;

    ["keydown", "paste", "drop", "input", "beforeinput"].forEach((evtName) => {
        idInput.addEventListener(evtName, (e) => {
            e.preventDefault();
            idInput.value = `FIG-${state.nextMemberNum}`;
        });
    });
}

function refreshNextMemberId() {
    const id = `FIG-${state.nextMemberNum}`;
    document.getElementById("previewUniqueId").textContent = id;
    const idInput = document.getElementById("regUniqueId");
    if (idInput) {
        idInput.value = id;
        idInput.readOnly = true;
        idInput.disabled = true;
    }
}

// =========================================================
// AUTO-GENERATED & LOCKED MANAGER UNIQUE ID
// =========================================================
function lockManagerIdInput() {
    const mgrIdInput = document.getElementById("mgrId");
    if (!mgrIdInput) return;
    mgrIdInput.readOnly = true;
    mgrIdInput.disabled = true;
    mgrIdInput.setAttribute("aria-readonly", "true");
    mgrIdInput.style.pointerEvents = "none";
    mgrIdInput.style.userSelect = "none";
    mgrIdInput.style.cursor = "not-allowed";
    mgrIdInput.tabIndex = -1;

    ["keydown", "paste", "drop", "input", "beforeinput"].forEach((evtName) => {
        mgrIdInput.addEventListener(evtName, (e) => {
            e.preventDefault();
            mgrIdInput.value = formatManagerId(state.nextManagerNum);
        });
    });
}

function refreshNextManagerId() {
    const mgrIdInput = document.getElementById("mgrId");
    if (!mgrIdInput) return;
    mgrIdInput.value = formatManagerId(state.nextManagerNum);
    mgrIdInput.readOnly = true;
    mgrIdInput.disabled = true;
}

document.getElementById("regGender").addEventListener("change", (e) => {
    const timeSel = document.getElementById("regTime");
    if (e.target.value === "Female") {
        timeSel.value = "Female Time (2:00 PM - 5:00 PM)";
    } else {
        timeSel.value = "Male Time (6:00 AM - 1:30 PM & 5:30 PM - 11:00 PM)";
    }
});

document.getElementById("regHasTrainer").addEventListener("change", (e) => {
    const show = e.target.value === "Yes";
    document.getElementById("trainerSelectGroup").classList.toggle("hidden", !show);
    document.getElementById("selectedTrainerPreview").classList.toggle("hidden", !show);
    if (show) renderSelectedTrainerPreview();
});

document.getElementById("regTrainerSelect").addEventListener("change", renderSelectedTrainerPreview);

function renderSelectedTrainerPreview() {
    const tId = document.getElementById("regTrainerSelect").value;
    const trainer = state.trainers.find((t) => t.id === tId);
    const box = document.getElementById("selectedTrainerPreview");
    if (!trainer) {
        box.innerHTML = `<p class="muted">No trainer selected or available.</p>`;
        return;
    }
    box.innerHTML = `
    <div class="trainer-card" style="display:flex;align-items:center;gap:12px;">
      <img src="${trainer.photo}" class="avatar" alt="${trainer.name}" />
      <div>
        <strong>Assigned Trainer: ${trainer.name}</strong>
        <p class="muted">Phone: ${trainer.phone} | Experience: ${trainer.experience}</p>
      </div>
    </div>
  `;
}

function updateRegFeeSummary() {
    const pkgId = document.getElementById("regPackage").value;
    const pkg = state.packages.find((p) => p.id === pkgId) || state.packages[0];
    const adm = state.admissionFee;
    const total = adm + pkg.price;
    const paidInput = document.getElementById("regPaidAmount");
    if (!paidInput.dataset.userEdited) {
        paidInput.value = total;
    }
    const paid = Number(paidInput.value || 0);
    const due = Math.max(0, total - paid);

    document.getElementById("sumAdm").textContent = `${adm} Tk`;
    document.getElementById("sumPkg").textContent = `${pkg.price} Tk`;
    document.getElementById("sumTotal").textContent = `${total} Tk`;
    document.getElementById("sumDue").textContent = `${due} Tk`;
}

document.getElementById("regPackage").addEventListener("change", () => {
    delete document.getElementById("regPaidAmount").dataset.userEdited;
    updateRegFeeSummary();
});

document.getElementById("regPaidAmount").addEventListener("input", (e) => {
    e.target.dataset.userEdited = "true";
    updateRegFeeSummary();
});

document.getElementById("registrationForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const uniqueId = `FIG-${state.nextMemberNum}`;
    const pkgId = document.getElementById("regPackage").value;
    const pkg = state.packages.find((p) => p.id === pkgId);
    const adm = state.admissionFee;
    const total = adm + pkg.price;
    const paid = Number(document.getElementById("regPaidAmount").value || 0);
    const hasTrainer = document.getElementById("regHasTrainer").value;
    const trainerId = hasTrainer === "Yes" ? document.getElementById("regTrainerSelect").value : "";

    const photoFile = document.getElementById("regPhoto").files[0];
    const nidFile = document.getElementById("regNidPdf").files[0];
    const photoUrl = (await readFileAsDataURL(photoFile)) || DEFAULT_AVATAR;

    const newMember = {
        uniqueId,
        name: document.getElementById("regName").value.trim(),
        father: document.getElementById("regFather").value.trim(),
        mother: document.getElementById("regMother").value.trim(),
        gender: document.getElementById("regGender").value,
        time: document.getElementById("regTime").value,
        phone: document.getElementById("regPhone").value.trim(),
        address: document.getElementById("regAddress").value.trim(),
        profession: document.getElementById("regProfession").value,
        photo: photoUrl,
        nidPdfName: nidFile ? nidFile.name : "Not Uploaded",
        hasTrainer,
        trainerId,
        packageName: pkg.name,
        remainingDays: pkg.days,
        gymDays: 0,
        baseTotal: total,
        addonAmount: 0,
        addonItems: [],
        paidAmount: paid,
        status: "active",
        addedBy: getActiveManager().name,
        cancelReason: "",
        reportedNote: ""
    };

    state.members.unshift(newMember);
    state.nextMemberNum++;
    saveState();
    refreshNextMemberId();
    e.target.reset();
    refreshNextMemberId();
    refreshNextManagerId();
    delete document.getElementById("regPaidAmount").dataset.userEdited;
    document.getElementById("trainerSelectGroup").classList.add("hidden");
    document.getElementById("selectedTrainerPreview").classList.add("hidden");

    renderAll();
    loadReceiptForMember(
        newMember.uniqueId,
        `Admission Fee (${adm} Tk) + ${pkg.name} (${pkg.price} Tk)`,
        total,
        paid
    );
    switchSection("sec-receipt");
    showToast(`✅ ${newMember.name} (${newMember.uniqueId}) Registered & Saved!`);
});

// =========================================================
// 2. MEMBERSHIP RENEW
// =========================================================
document.getElementById("btnLookupRenew").addEventListener("click", () => {
    const id = document.getElementById("renewUniqueId").value.trim().toUpperCase();
    const member = state.members.find((m) => m.uniqueId === id);
    if (!member) return showToast("❌ Member Unique ID not found!");
    document.getElementById("renewMemberName").value = member.name;
    const pkg = state.packages.find((p) => p.id === document.getElementById("renewPackage").value);
    document.getElementById("renewPaidAmount").value = pkg ? pkg.price : 0;
});

document.getElementById("renewForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("renewUniqueId").value.trim().toUpperCase();
    const member = state.members.find((m) => m.uniqueId === id);
    if (!member) return showToast("❌ Invalid Member Unique ID!");

    const pkg = state.packages.find((p) => p.id === document.getElementById("renewPackage").value);
    const paid = Number(document.getElementById("renewPaidAmount").value || 0);

    member.status = "active";
    member.packageName = pkg.name;
    member.remainingDays += pkg.days;
    member.baseTotal += pkg.price;
    member.paidAmount += paid;

    saveState();
    renderAll();
    loadReceiptForMember(member.uniqueId, `Membership Renewal: ${pkg.name}`, pkg.price, paid);
    switchSection("sec-receipt");
    showToast(`🔄 ${member.name} Renewed & Saved!`);
});

// =========================================================
// 3 & 4. TOTAL MEMBERS & ACTIVE MEMBERS
// =========================================================
function renderTotalMembers() {
    const query = document.getElementById("searchTotalMember").value.toLowerCase();
    const statusFilter = document.getElementById("filterMemberStatus").value;
    const grid = document.getElementById("totalMembersGrid");

    const filtered = state.members.filter((m) => {
        const matchesText =
            m.uniqueId.toLowerCase().includes(query) ||
            m.name.toLowerCase().includes(query) ||
            m.phone.includes(query);
        const matchesStatus = statusFilter === "all" || m.status === statusFilter;
        return matchesText && matchesStatus;
    });

    if (!filtered.length) {
        grid.innerHTML = `<p class="muted">No members registered yet.</p>`;
        return;
    }

    grid.innerHTML = filtered
        .map((m) => {
            const isGreen = m.status === "active";
            return `
      <div class="member-card">
        <div class="member-card-top">
          <img src="${m.photo}" class="avatar" alt="${m.name}" />
          <div>
            <div>
              <span class="status-dot ${isGreen ? "green" : "red"}"></span>
              <strong>${m.name}</strong>
            </div>
            <small class="muted">${m.uniqueId} | ${m.gender}</small><br/>
            <span class="badge ${isGreen ? "badge-green" : "badge-red"}">
              ${isGreen ? "Active Subscription" : "Inactive"}
            </span>
          </div>
        </div>
        <div class="muted">
          <div>📞 ${m.phone} | 💼 ${m.profession}</div>
          <div>📦 ${m.packageName}</div>
        </div>
        <button class="btn btn-outline btn-sm" onclick="openMemberModal('${m.uniqueId}')">
          📄 View Whole Details
        </button>
      </div>
    `;
        })
        .join("");
}

document.getElementById("searchTotalMember").addEventListener("input", renderTotalMembers);
document.getElementById("filterMemberStatus").addEventListener("change", renderTotalMembers);

window.openMemberModal = function (uniqueId) {
    const m = state.members.find((x) => x.uniqueId === uniqueId);
    if (!m) return;
    const trainer = state.trainers.find((t) => t.id === m.trainerId);
    const fin = getMemberFinancials(m);

    document.getElementById("modalMemberTitle").textContent = `${m.name} (${m.uniqueId})`;
    document.getElementById("modalMemberBody").innerHTML = `
    <div style="display:flex;align-items:center;gap:14px;margin-bottom:14px;">
      <img src="${m.photo}" class="avatar" style="width:72px;height:72px;" />
      <div>
        <span class="badge ${m.status === "active" ? "badge-green" : "badge-red"}">${m.status.toUpperCase()}</span>
        <p class="muted mt-16">Added By Manager: <strong>${m.addedBy}</strong></p>
      </div>
    </div>
    <table class="data-table">
      <tr><th>Father's Name</th><td>${m.father}</td></tr>
      <tr><th>Mother's Name</th><td>${m.mother}</td></tr>
      <tr><th>Gender & Shift</th><td>${m.gender} — ${m.time}</td></tr>
      <tr><th>Phone</th><td>${m.phone}</td></tr>
      <tr><th>Profession</th><td>${m.profession}</td></tr>
      <tr><th>Current Address</th><td>${m.address}</td></tr>
      <tr><th>NID / Birth Cert PDF</th><td>${m.nidPdfName}</td></tr>
      <tr><th>Personal Trainer</th><td>${trainer ? `${trainer.name} (${trainer.phone})` : "No"}</td></tr>
      <tr><th>Package & Remaining</th><td>${m.packageName} (${m.remainingDays} days left | ${m.gymDays} days attended)</td></tr>
      <tr><th>Accounts Summary</th><td>Total: ${fin.grandAmount} Tk | Paid: ${fin.paid} Tk | Due: ${fin.due} Tk</td></tr>
    </table>
  `;
    document.getElementById("memberModal").classList.remove("hidden");
};

document.getElementById("closeMemberModal").addEventListener("click", () => {
    document.getElementById("memberModal").classList.add("hidden");
});

function renderActiveMembers() {
    const actives = state.members.filter((m) => m.status === "active");
    document.getElementById("activeCountBadge").textContent = `${actives.length} Active`;
    document.getElementById("sidebarCount").textContent = `${actives.length} / ${state.members.length}`;

    const tbody = document.getElementById("activeMembersTbody");
    if (!actives.length) {
        tbody.innerHTML = `<tr><td colspan="7" class="muted">No active members found.</td></tr>`;
        return;
    }

    tbody.innerHTML = actives
        .map((m) => {
            const trainer = state.trainers.find((t) => t.id === m.trainerId);
            const fin = getMemberFinancials(m);
            return `
      <tr>
        <td>
          <strong>${m.name}</strong><br/>
          <small class="muted">${m.uniqueId} | ${m.phone}</small>
          ${m.reportedNote ? `<br/><span class="badge badge-red">🚩 Reported</span>` : ""}
        </td>
        <td>
          <strong>${m.packageName}</strong><br/>
          <small class="muted">${m.time}</small>
        </td>
        <td>${trainer ? trainer.name : "<span class='muted'>None</span>"}</td>
        <td><span class="badge badge-green">${m.remainingDays} দিন বাকি</span></td>
        <td><span class="badge badge-amber">${m.gymDays} দিন জিম করেছে</span></td>
        <td>
          <div>Payable: <strong>${fin.grandAmount} Tk</strong></div>
          <div>Due: <strong class="${fin.due > 0 ? "text-danger" : "text-success"}">${fin.due} Tk</strong></div>
        </td>
        <td>
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            <button class="btn btn-outline btn-sm" onclick="openMemberModal('${m.uniqueId}')">Details</button>
            <button class="btn btn-warning btn-sm" onclick="quickReportMember('${m.uniqueId}')">Report</button>
            <button class="btn btn-danger btn-sm" onclick="quickCancelMember('${m.uniqueId}')">Cancel</button>
            <button class="btn btn-danger btn-sm" onclick="removeActiveMember('${m.uniqueId}')">Remove</button>
          </div>
        </td>
      </tr>
    `;
        })
        .join("");
}

window.removeActiveMember = function (uniqueId) {
    const m = state.members.find((x) => x.uniqueId === uniqueId);
    if (!m) return;
    const ok = confirm(`Move ${m.name} (${m.uniqueId}) to Recycle Bin from Active Members?`);
    if (!ok) return;

    moveMemberToRecycleBin(uniqueId, "Active Members");
    saveState();
    renderAll();
    showToast(`🗑️ ${m.name} (${m.uniqueId}) moved to Recycle Bin.`);
};

window.quickReportMember = function (uniqueId) {
    const m = state.members.find((x) => x.uniqueId === uniqueId);
    if (!m) return;
    const note = prompt(`Enter crime/incident report note for ${m.name} (${m.uniqueId}):`);
    if (!note) return;
    m.reportedNote = note;
    saveState();
    renderAll();
    showToast(`🚩 ${m.name} has been reported.`);
};

window.quickCancelMember = function (uniqueId) {
    const m = state.members.find((x) => x.uniqueId === uniqueId);
    if (!m) return;
    const reason = prompt(`Enter cancellation reason for ${m.name} (${m.uniqueId}):`);
    if (!reason) return;
    m.status = "inactive";
    m.cancelReason = reason;
    saveState();
    renderAll();
    showToast(`🚫 ${m.name}'s membership cancelled.`);
};

// =========================================================
// 5. TODAY'S ATTENDANCE
// =========================================================
function renderAttendance() {
    document.getElementById("todayDateDisplay").textContent = new Date().toLocaleDateString("en-GB");
    const actives = state.members.filter((m) => m.status === "active");
    const tbody = document.getElementById("attendanceTbody");

    tbody.innerHTML = actives.length
        ? actives
            .map(
                (m) => `
      <tr>
        <td><strong>${m.name}</strong><br/><small class="muted">${m.uniqueId}</small></td>
        <td><input type="time" id="entry-${m.uniqueId}" value="08:00" /></td>
        <td><input type="time" id="exit-${m.uniqueId}" value="09:30" /></td>
        <td id="hrs-${m.uniqueId}">1.50 hrs</td>
        <td>
          <button class="btn btn-primary btn-sm" onclick="recordAttendance('${m.uniqueId}')">
            ✅ Add to Daily Summary
          </button>
        </td>
      </tr>
    `
            )
            .join("")
        : `<tr><td colspan="5" class="muted">No active members for attendance today.</td></tr>`;

    const sumBody = document.getElementById("dailySummaryTbody");
    sumBody.innerHTML = state.attendanceLogs.length
        ? state.attendanceLogs
            .map((log) => {
                const count = state.attendanceLogs.filter((x) => x.uniqueId === log.uniqueId).length;
                return `
        <tr>
          <td><strong>${log.uniqueId}</strong></td>
          <td>${log.name}</td>
          <td>${log.entry}</td>
          <td>${log.exit}</td>
          <td>${log.hours}</td>
          <td><span class="badge ${count > 1 ? "badge-amber" : "badge-green"}">${count}x</span></td>
        </tr>
      `;
            })
            .join("")
        : `<tr><td colspan="6" class="muted">No attendance records logged yet.</td></tr>`;
}

window.recordAttendance = function (uniqueId) {
    const member = state.members.find((m) => m.uniqueId === uniqueId);
    const entry = document.getElementById(`entry-${uniqueId}`).value;
    const exit = document.getElementById(`exit-${uniqueId}`).value;
    if (!entry || !exit) return showToast("⚠️ Enter both Entry and Exit time.");

    const [eh, em] = entry.split(":").map(Number);
    const [xh, xm] = exit.split(":").map(Number);
    let diffMins = xh * 60 + xm - (eh * 60 + em);
    if (diffMins < 0) diffMins += 24 * 60;
    const hoursStr = `${(diffMins / 60).toFixed(2)} hrs`;

    document.getElementById(`hrs-${uniqueId}`).textContent = hoursStr;
    state.attendanceLogs.unshift({
        uniqueId: member.uniqueId,
        name: member.name,
        entry,
        exit,
        hours: hoursStr
    });
    member.gymDays += 1;

    saveState();
    renderAll();
    showToast(`📋 Attendance logged for ${member.name} (${hoursStr})`);
};

// =========================================================
// 6. TRAINER DETAILS (ASSIGNED MEMBERS, REMOVE & RECYCLE BIN)
// =========================================================
document.getElementById("trainerSourceType").addEventListener("change", (e) => {
    const isMember = e.target.value === "member";
    document.getElementById("existingMemberTrainerGroup").classList.toggle("hidden", !isMember);
    if (isMember) {
        const sel = document.getElementById("existingMemberSelect");
        sel.innerHTML = state.members.length
            ? state.members.map((m) => `<option value="${m.uniqueId}">${m.uniqueId} — ${m.name}</option>`).join("")
            : `<option value="">No members available</option>`;
        fillTrainerFromMember();
    }
});

document.getElementById("existingMemberSelect").addEventListener("change", fillTrainerFromMember);

function fillTrainerFromMember() {
    const mId = document.getElementById("existingMemberSelect").value;
    const m = state.members.find((x) => x.uniqueId === mId);
    if (m) {
        document.getElementById("trainerName").value = m.name;
        document.getElementById("trainerPhone").value = m.phone;
    }
}

document.getElementById("addTrainerForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const isMember = document.getElementById("trainerSourceType").value === "member";
    const mId = isMember ? document.getElementById("existingMemberSelect").value : null;
    const existingM = mId ? state.members.find((x) => x.uniqueId === mId) : null;
    const file = document.getElementById("trainerPhoto").files[0];
    const photo = (await readFileAsDataURL(file)) || (existingM ? existingM.photo : DEFAULT_AVATAR);

    state.trainers.push({
        id: `TRN-${Date.now()}`,
        name: document.getElementById("trainerName").value.trim(),
        phone: document.getElementById("trainerPhone").value.trim(),
        experience: document.getElementById("trainerExp").value.trim(),
        photo,
        memberId: mId
    });

    saveState();
    e.target.reset();
    document.getElementById("existingMemberTrainerGroup").classList.add("hidden");
    renderAll();
    showToast("🏋️ New Trainer Added & Saved!");
});

window.removeMemberFromTrainer = function (memberId, trainerName) {
    const m = state.members.find((x) => x.uniqueId === memberId);
    if (!m) return;
    const ok = confirm(`Move ${m.name} (${m.uniqueId}) to Recycle Bin from ${trainerName}?`);
    if (!ok) return;

    m.hasTrainer = "No";
    m.trainerId = "";
    moveMemberToRecycleBin(memberId, `Trainer: ${trainerName}`);
    saveState();
    renderAll();
    showToast(`🗑️ ${m.name} moved to Recycle Bin.`);
};

window.deleteTrainerPermanently = function (trainerId) {
    const idx = state.trainers.findIndex((t) => t.id === trainerId);
    if (idx === -1) return;
    const [trainer] = state.trainers.splice(idx, 1);
    const ok = confirm(`Move trainer "${trainer.name}" to Recycle Bin? You can restore later.`);
    if (!ok) {
        state.trainers.splice(idx, 0, trainer);
        return;
    }

    state.recycleBin.trainers.unshift({
        ...trainer,
        deletedAt: new Date().toLocaleString()
    });
    state.members.forEach((m) => {
        if (m.trainerId === trainerId) {
            m.hasTrainer = "No";
            m.trainerId = "";
        }
    });

    saveState();
    renderAll();
    showToast(`🗑️ Trainer "${trainer.name}" moved to Recycle Bin.`);
};

function renderTrainers() {
    const container = document.getElementById("trainerCardsList");
    if (!state.trainers.length) {
        container.innerHTML = `<p class="muted">No trainers in the list yet. Add a trainer on the left.</p>`;
        return;
    }

    container.innerHTML = state.trainers
        .map((t) => {
            const assignedMembers = state.members.filter((m) => m.hasTrainer === "Yes" && m.trainerId === t.id);
            const safeTrainerName = t.name.replace(/'/g, "\\'");
            const membersHtml = assignedMembers.length
                ? assignedMembers
                    .map(
                        (am) => `
            <div class="assigned-member-chip">
              <span>
                <span class="status-dot ${am.status === "active" ? "green" : "red"}"></span>
                <strong>${am.name}</strong> (${am.uniqueId}) — <span class="muted">${am.phone}</span>
              </span>
              <button type="button" class="btn btn-danger btn-sm" onclick="removeMemberFromTrainer('${am.uniqueId}', '${safeTrainerName}')">
                Remove
              </button>
            </div>
          `
                    )
                    .join("")
                : `<p class="muted">No members assigned under this trainer yet.</p>`;

            return `
      <div class="trainer-card">
        <div class="trainer-header">
          <div style="display:flex;align-items:center;gap:12px;">
            <img src="${t.photo}" class="avatar" alt="${t.name}" />
            <div>
              <strong>${t.name}</strong>
              ${t.memberId ? `<span class="badge badge-amber">Gym Member (${t.memberId})</span>` : ""}
              <p class="muted">📞 ${t.phone} | 🏆 ${t.experience}</p>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="badge badge-green">${assignedMembers.length} Members</span>
            <button type="button" class="btn btn-danger btn-sm" onclick="deleteTrainerPermanently('${t.id}')">
              Delete Trainer
            </button>
          </div>
        </div>

        <div class="trainer-assigned-box">
          <small>Members Under This Trainer:</small>
          ${membersHtml}
        </div>
      </div>
    `;
        })
        .join("");
}

// =========================================================
// 7. ADD-ON ITEM & ADD WITH BILLING
// =========================================================
function renderAddonStore() {
    const grid = document.getElementById("addonStoreGrid");
    grid.innerHTML = state.addons
        .map(
            (item) => `
    <div class="addon-card">
      <img src="${item.photo}" alt="${item.name}" />
      <strong>${item.name}</strong>
      <p class="muted">Size: ${item.size}</p>
      <p style="color:var(--accent);font-weight:700;margin:4px 0;">${item.price} Tk</p>
      <button class="btn btn-outline btn-sm w-100" onclick="addToAddonCart('${item.id}')">+ Select</button>
    </div>
  `
        )
        .join("");
}

window.addToAddonCart = function (addonId) {
    const item = state.addons.find((a) => a.id === addonId);
    if (!item) return;
    state.addonCart.push(item);
    saveState();
    renderAddonCart();
};

window.removeFromAddonCart = function (index) {
    state.addonCart.splice(index, 1);
    saveState();
    renderAddonCart();
};

function renderAddonCart() {
    const list = document.getElementById("addonCartList");
    const totalEl = document.getElementById("addonCartTotal");
    if (!state.addonCart.length) {
        list.innerHTML = `<p class="muted">No items selected yet. Click "Select" on any item.</p>`;
        totalEl.textContent = "0 Tk";
        return;
    }
    const sum = state.addonCart.reduce((acc, item) => acc + item.price, 0);
    list.innerHTML = state.addonCart
        .map(
            (item, idx) => `
    <div class="cart-item">
      <span>${item.name} (${item.size}) — <strong>${item.price} Tk</strong></span>
      <button class="btn btn-danger btn-sm" onclick="removeFromAddonCart(${idx})">✕</button>
    </div>
  `
        )
        .join("");
    totalEl.textContent = `${sum} Tk`;
}

document.getElementById("btnFetchAddonMember").addEventListener("click", () => {
    const id = document.getElementById("addonMemberId").value.trim().toUpperCase();
    const member = state.members.find((m) => m.uniqueId === id);
    if (!member) {
        document.getElementById("addonMemberName").value = "";
        return showToast("❌ Member Unique ID not found!");
    }
    document.getElementById("addonMemberName").value = member.name;
});

document.getElementById("btnAddonWithBilling").addEventListener("click", () => {
    const id = document.getElementById("addonMemberId").value.trim().toUpperCase();
    const member = state.members.find((m) => m.uniqueId === id);
    if (!member) return showToast("⚠️ Enter a valid Member Unique ID first!");
    if (!state.addonCart.length) return showToast("⚠️ Select at least one Add-On item!");

    document.getElementById("addonMemberName").value = member.name;
    const addonSum = state.addonCart.reduce((acc, i) => acc + i.price, 0);
    const paidNow = Number(document.getElementById("addonPaidNow").value || 0);
    const itemNames = state.addonCart.map((i) => `${i.name} (${i.size})`);

    member.addonAmount += addonSum;
    member.addonItems.push(...itemNames);
    member.paidAmount += paidNow;

    state.addonCart = [];
    document.getElementById("addonPaidNow").value = 0;
    saveState();
    renderAddonCart();
    renderAll();
    switchSection("sec-billing");
    showToast(`💳 Add-On (${addonSum} Tk) added to ${member.name}'s Billing!`);
});

document.getElementById("btnSendAddonToReceipt").addEventListener("click", () => {
    const id = document.getElementById("addonMemberId").value.trim().toUpperCase();
    const member = state.members.find((m) => m.uniqueId === id);
    if (!member) return showToast("⚠️ Enter a valid Member Unique ID first!");
    if (!state.addonCart.length) return showToast("⚠️ Select at least one Add-On item!");

    const addonSum = state.addonCart.reduce((acc, i) => acc + i.price, 0);
    const paidNow = Number(document.getElementById("addonPaidNow").value || 0);
    const desc = state.addonCart.map((i) => `${i.name} (${i.size}) - ${i.price} Tk`).join(", ");

    loadReceiptForMember(member.uniqueId, `Add-On Purchase: ${desc}`, addonSum, paidNow);
    switchSection("sec-receipt");
});

// =========================================================
// 8. BILLING SECTION (MAIN & ADMIN)
// =========================================================
function renderBillingTables() {
    const rowsHtml = state.members.length
        ? state.members
            .map((m) => {
                const fin = getMemberFinancials(m);
                const itemsText = m.addonItems.length ? m.addonItems.join(", ") : "None";
                const isPaid = fin.due <= 0;

                return `
        <tr>
          <td><strong>${m.uniqueId}</strong></td>
          <td>${m.name}</td>
          <td>${fin.packageTotal} Tk</td>
          <td>${fin.addonTotal} Tk</td>
          <td><strong>${fin.grandAmount} Tk</strong></td>
          <td>${itemsText}</td>
          <td class="text-success"><strong>${fin.paid} Tk</strong></td>
          <td class="${fin.due > 0 ? "text-danger" : "text-success"}"><strong>${fin.due} Tk</strong></td>
          <td>
            ${
                    isPaid
                        ? `<span class="badge badge-green">PAID</span>`
                        : `<button class="btn btn-primary btn-sm" onclick="settleMemberDue('${m.uniqueId}')">Pay Due (${fin.due} Tk)</button>`
                }
          </td>
        </tr>
      `;
            })
            .join("")
        : `<tr><td colspan="9" class="muted">No billing records yet.</td></tr>`;

    document.getElementById("billingMainTbody").innerHTML = rowsHtml;

    const activeMembers = state.members.filter((m) => m.status === "active");
    const activeRowsHtml = activeMembers.length
        ? activeMembers
            .map((m) => {
                const fin = getMemberFinancials(m);
                const itemsText = m.addonItems.length ? m.addonItems.join(", ") : "None";
                const isPaid = fin.due <= 0;

                return `
        <tr>
          <td><strong>${m.uniqueId}</strong></td>
          <td>${m.name}</td>
          <td>${fin.packageTotal} Tk</td>
          <td>${fin.addonTotal} Tk</td>
          <td><strong>${fin.grandAmount} Tk</strong></td>
          <td>${itemsText}</td>
          <td class="text-success"><strong>${fin.paid} Tk</strong></td>
          <td class="${fin.due > 0 ? "text-danger" : "text-success"}"><strong>${fin.due} Tk</strong></td>
          <td>
            ${
                    isPaid
                        ? `<span class="badge badge-green">PAID</span>`
                        : `<button class="btn btn-primary btn-sm" onclick="settleMemberDue('${m.uniqueId}')">Clear Due</button>`
                }
          </td>
        </tr>
      `;
            })
            .join("")
        : `<tr><td colspan="9" class="muted">No active member billing records.</td></tr>`;

    document.getElementById("billingAdminTbody").innerHTML = activeRowsHtml;
}

window.settleMemberDue = function (uniqueId) {
    const m = state.members.find((x) => x.uniqueId === uniqueId);
    if (!m) return;
    const fin = getMemberFinancials(m);
    const payStr = prompt(`Total Due for ${m.name} is ${fin.due} Tk. Enter payment amount:`, fin.due);
    if (payStr === null) return;
    const amount = Number(payStr);
    if (isNaN(amount) || amount <= 0) return showToast("⚠️ Invalid payment amount.");

    m.paidAmount += amount;
    saveState();
    renderAll();
    loadReceiptForMember(m.uniqueId, "Due Clearance Payment", fin.due, amount);
    showToast(`✅ Paid ${amount} Tk for ${m.name}!`);
};

// =========================================================
// 9. MONEY RECEIPT
// =========================================================
function loadReceiptForMember(uniqueId, desc, total, paid) {
    const m = state.members.find((x) => x.uniqueId === uniqueId);
    const now = new Date();
    const dateStr = now.toISOString().split("T")[0];
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const due = Math.max(0, total - paid);
    const mgrName = getActiveManager().name;

    document.getElementById("rcptUniqueId").value = uniqueId;
    document.getElementById("rcptName").value = m ? m.name : "";
    document.getElementById("rcptDate").value = dateStr;
    document.getElementById("rcptTime").value = timeStr;
    document.getElementById("rcptItemsDesc").value = desc;
    document.getElementById("rcptTotal").value = total;
    document.getElementById("rcptPaid").value = paid;
    document.getElementById("rcptDue").value = due;
    document.getElementById("rcptManager").value = mgrName;

    updateReceiptPaper();
}

function updateReceiptPaper() {
    const id = document.getElementById("rcptUniqueId").value || "---";
    const name = document.getElementById("rcptName").value || "---";
    const date = document.getElementById("rcptDate").value || "---";
    const time = document.getElementById("rcptTime").value || "---";
    const desc = document.getElementById("rcptItemsDesc").value || "Gym Fee";
    const total = Number(document.getElementById("rcptTotal").value || 0);
    const paid = Number(document.getElementById("rcptPaid").value || 0);
    const due = Math.max(0, total - paid);
    document.getElementById("rcptDue").value = due;

    document.getElementById("viewRcptNo").textContent = `Receipt #FIG-RC-00${state.receiptCount++}`;
    saveState();

    document.getElementById("viewRcptId").textContent = id;
    document.getElementById("viewRcptName").textContent = name;
    document.getElementById("viewRcptDate").textContent = date;
    document.getElementById("viewRcptTime").textContent = time;
    document.getElementById("viewRcptItemsBody").innerHTML = `
    <tr>
      <td>${desc}</td>
      <td class="text-right">${total} Tk</td>
    </tr>
  `;
    document.getElementById("viewRcptTotal").textContent = `${total} Tk`;
    document.getElementById("viewRcptPaid").textContent = `${paid} Tk`;
    document.getElementById("viewRcptDue").textContent = `${due} Tk`;
    document.getElementById("viewRcptManager").textContent = getActiveManager().name;

    const seal = document.getElementById("viewRcptSeal");
    if (due <= 0) {
        seal.textContent = "PAID";
        seal.className = "seal seal-paid";
    } else {
        seal.textContent = "DUE";
        seal.className = "seal seal-due";
    }
}

document.getElementById("btnFetchReceiptMember").addEventListener("click", () => {
    const id = document.getElementById("rcptUniqueId").value.trim().toUpperCase();
    const m = state.members.find((x) => x.uniqueId === id);
    if (!m) return showToast("❌ Member ID not found!");
    const fin = getMemberFinancials(m);
    loadReceiptForMember(
        m.uniqueId,
        `${m.packageName}${m.addonItems.length ? " + Add-Ons: " + m.addonItems.join(", ") : ""}`,
        fin.grandAmount,
        fin.paid
    );
});

document.getElementById("receiptForm").addEventListener("submit", (e) => {
    e.preventDefault();
    updateReceiptPaper();
    showToast("🧾 Money Receipt Updated!");
});

// =========================================================
// 10. ADMIN PORTAL & MANAGER REMOVE
// =========================================================
window.removeManager = function (mgrId) {
    const idx = state.managers.findIndex((m) => m.id === mgrId);
    if (idx === -1) return;
    if (state.managers.length <= 1) {
        return showToast("⚠️ At least one manager must remain in the system.");
    }

    const targetMgr = state.managers[idx];
    const ok = confirm(`Remove manager "${targetMgr.name}" (${targetMgr.id})? You can restore from Recycle Bin.`);
    if (!ok) return;

    const wasActive = Boolean(targetMgr.active);
    state.managers.splice(idx, 1);
    state.recycleBin.managers.unshift({
        ...targetMgr,
        active: false,
        deletedAt: new Date().toLocaleString()
    });

    if (wasActive && state.managers.length > 0) {
        state.managers.forEach((m, i) => (m.active = i === 0));
    }

    saveState();
    renderAll();
    showToast(`🗑️ Manager "${targetMgr.name}" removed & moved to Recycle Bin.`);
};

function renderAdminPortal() {
    const actives = state.members.filter((m) => m.status === "active");

    const activeOpts = actives.map((m) => `<option value="${m.uniqueId}">${m.uniqueId} — ${m.name}</option>`).join("");
    document.getElementById("adminCancelSelect").innerHTML = activeOpts;
    document.getElementById("adminReportSelect").innerHTML = activeOpts;

    const visitCounts = {};
    state.attendanceLogs.forEach((l) => {
        visitCounts[l.uniqueId] = (visitCounts[l.uniqueId] || 0) + 1;
    });
    const presentIds = Object.keys(visitCounts).filter((id) => actives.some((a) => a.uniqueId === id));
    const multiIds = Object.keys(visitCounts).filter((id) => visitCounts[id] > 1);

    document.getElementById("kpiActiveTotal").textContent = actives.length;
    document.getElementById("kpiPresentToday").textContent = presentIds.length;
    document.getElementById("kpiAbsentToday").textContent = Math.max(0, actives.length - presentIds.length);
    document.getElementById("kpiMultiVisit").textContent = multiIds.length;

    document.getElementById("multiVisitList").innerHTML = multiIds.length
        ? multiIds
            .map((id) => {
                const m = state.members.find((x) => x.uniqueId === id);
                return `<li><span><strong>${m ? m.name : id}</strong> (${id})</span><span class="badge badge-amber">${visitCounts[id]} Visits Today</span></li>`;
            })
            .join("")
        : `<li><span class="muted">No member has attended more than once today.</span></li>`;

    const cancelled = state.members.filter((m) => m.cancelReason);
    document.getElementById("cancelledMembersTbody").innerHTML = cancelled
        .map(
            (m) => `
    <tr>
      <td>${m.uniqueId}</td>
      <td>${m.name}</td>
      <td>${m.phone}</td>
      <td class="text-danger">${m.cancelReason}</td>
      <td><button class="btn btn-success btn-sm" onclick="restoreMember('${m.uniqueId}')">Restore</button></td>
    </tr>
  `
        )
        .join("");

    const reported = state.members.filter((m) => m.reportedNote);
    document.getElementById("reportedMembersTbody").innerHTML = reported
        .map(
            (m) => `
    <tr>
      <td>${m.uniqueId}</td>
      <td>${m.name}</td>
      <td class="text-danger">${m.reportedNote}</td>
      <td><span class="badge ${m.status === "active" ? "badge-green" : "badge-red"}">${m.status}</span></td>
      <td><button class="btn btn-outline btn-sm" onclick="clearReport('${m.uniqueId}')">Clear Report</button></td>
    </tr>
  `
        )
        .join("");

    document.getElementById("adminPackageList").innerHTML = state.packages
        .map(
            (p) => `
    <li>
      <div><strong>${p.name}</strong><br/><small class="muted">${p.days} Days | ${p.time}</small></div>
      <span class="badge badge-amber">${p.price} Tk</span>
    </li>
  `
        )
        .join("");

    document.getElementById("managerListContainer").innerHTML = state.managers.length
        ? state.managers
            .map(
                (mgr) => `
      <div class="trainer-card">
        <div class="trainer-header">
          <div style="display:flex;align-items:center;gap:12px;">
            <img src="${mgr.photo}" class="avatar" alt="${mgr.name}" />
            <div>
              <strong>${mgr.name}</strong> <small class="muted">(${mgr.id})</small>
              <p class="muted">📞 ${mgr.phone} | NID: ${mgr.nidName}</p>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            ${
                    mgr.active
                        ? `<span class="badge badge-green">🟢 Active Manager</span>`
                        : `<button type="button" class="btn btn-outline btn-sm" onclick="activateManager('${mgr.id}')">Set Active</button>`
                }
            <button type="button" class="btn btn-danger btn-sm" onclick="removeManager('${mgr.id}')">
              Remove Manager
            </button>
          </div>
        </div>
      </div>
    `
            )
            .join("")
        : `<p class="muted">No managers available.</p>`;
}

window.restoreMember = function (id) {
    const m = state.members.find((x) => x.uniqueId === id);
    if (m) {
        m.status = "active";
        m.cancelReason = "";
        saveState();
        renderAll();
        showToast(`✅ ${m.name} restored to Active Members.`);
    }
};

window.clearReport = function (id) {
    const m = state.members.find((x) => x.uniqueId === id);
    if (m) {
        m.reportedNote = "";
        saveState();
        renderAll();
        showToast(`✅ Report cleared for ${m.name}.`);
    }
};

window.activateManager = function (mgrId) {
    state.managers.forEach((m) => (m.active = m.id === mgrId));
    saveState();
    renderAll();
    showToast(`👔 Active Manager switched to ${getActiveManager().name}`);
};

document.getElementById("adminCancelForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("adminCancelSelect").value;
    const reason = document.getElementById("adminCancelReason").value.trim();
    const m = state.members.find((x) => x.uniqueId === id);
    if (m) {
        m.status = "inactive";
        m.cancelReason = reason;
        saveState();
        e.target.reset();
        renderAll();
        showToast(`🚫 Membership cancelled for ${m.name}`);
    }
});

document.getElementById("adminReportForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const id = document.getElementById("adminReportSelect").value;
    const reason = document.getElementById("adminReportReason").value.trim();
    const m = state.members.find((x) => x.uniqueId === id);
    if (m) {
        m.reportedNote = reason;
        saveState();
        e.target.reset();
        renderAll();
        showToast(`🚩 Report filed against ${m.name}`);
    }
});

document.getElementById("createPackageForm").addEventListener("submit", (e) => {
    e.preventDefault();
    state.packages.push({
        id: `PKG-${Date.now()}`,
        name: document.getElementById("newPkgName").value.trim(),
        days: Number(document.getElementById("newPkgDays").value),
        time: document.getElementById("newPkgTime").value.trim(),
        price: Number(document.getElementById("newPkgPrice").value)
    });
    saveState();
    e.target.reset();
    renderAll();
    showToast("📦 New Package Created & Saved!");
});

document.getElementById("createAddonForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const file = document.getElementById("newAddonPhoto").files[0];
    const photo = (await readFileAsDataURL(file)) || DEFAULT_ADDON_IMG;
    state.addons.push({
        id: `ADD-${Date.now()}`,
        name: document.getElementById("newAddonName").value.trim(),
        size: document.getElementById("newAddonSize").value.trim(),
        price: Number(document.getElementById("newAddonPrice").value),
        photo
    });
    saveState();
    e.target.reset();
    renderAll();
    showToast("🛍️ New Add-On Item Added & Saved!");
});

document.getElementById("addManagerForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const generatedId = formatManagerId(state.nextManagerNum);
    const photoFile = document.getElementById("mgrPhoto").files[0];
    const nidFile = document.getElementById("mgrNidPdf").files[0];
    const photo = (await readFileAsDataURL(photoFile)) || DEFAULT_AVATAR;

    state.managers.push({
        id: generatedId,
        name: document.getElementById("mgrName").value.trim(),
        phone: document.getElementById("mgrPhone").value.trim(),
        photo,
        nidName: nidFile ? nidFile.name : "Uploaded_NID.pdf",
        active: false
    });
    state.nextManagerNum++;
    saveState();
    e.target.reset();
    refreshNextManagerId();
    renderAll();
    showToast(`👔 Manager ${generatedId} Added & Saved (Inactive by default).`);
});

// =========================================================
// INITIALIZE APP
// =========================================================
function renderAll() {
    syncManagerDisplays();
    populatePackageDropdowns();
    populateTrainerDropdown();
    renderTotalMembers();
    renderActiveMembers();
    renderAttendance();
    renderTrainers();
    renderAddonStore();
    renderBillingTables();
    renderAdminPortal();
    renderRecycleBin();
    refreshNextManagerId();
}

removeResetButtonIfExists();
ensureRecycleBinUI();
lockUniqueIdInput();
lockManagerIdInput();
refreshNextMemberId();
refreshNextManagerId();
renderAll();