// SmartPay - Modern Banking Client
// Pure UI Layer: All business rules, validation, math & data persistence are executed by the Java Backend.

const API_BASE = (
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1" ||
  window.location.protocol === "file:"
)
  ? "http://localhost:8080/api"
  : "https://smartpay-59lg.onrender.com/api";

let currentUser = null;
let allAccounts = [];
let currentPassbookFilter = "ALL";
let isBalanceHidden = localStorage.getItem("smartpay_hide_balance") === "true";
let currentBillType = "";
let toastTimer = null;
let notificationsRead = false;

// Quick services registry for global search
const QUICK_SERVICES = [
  { label: "Send Money / Transfer", keywords: "send transfer pay money", action: () => navigateTo("send") },
  { label: "Add Money / Deposit", keywords: "add deposit topup money", action: () => openDepositModal() },
  { label: "Withdraw Cash", keywords: "withdraw cashout payout", action: () => openWithdrawModal() },
  { label: "Check Balance", keywords: "balance statement", action: () => openBalanceModal() },
  { label: "Mobile Recharge", keywords: "recharge mobile prepaid", action: () => openBillModal("Mobile Recharge") },
  { label: "Electricity Bill", keywords: "electricity power bill", action: () => openBillModal("Electricity Bill") },
  { label: "Water Bill", keywords: "water bill", action: () => openBillModal("Water Bill") },
  { label: "DTH Recharge", keywords: "dth tv cable", action: () => openBillModal("DTH Recharge") },
  { label: "Broadband Bill", keywords: "broadband wifi internet", action: () => openBillModal("Broadband Bill") },
  { label: "Credit Card Bill", keywords: "credit card bill", action: () => openBillModal("Credit Card Bill") },
  { label: "Passbook & History", keywords: "passbook transactions history", action: () => navigateTo("passbook") },
  { label: "Rewards Hub & Coins", keywords: "rewards coins cashback redeem", action: () => navigateTo("rewards") },
  { label: "My Payment QR", keywords: "qr upi code scan", action: () => navigateTo("qr") },
  { label: "Account & Profile", keywords: "profile account security", action: () => navigateTo("profile") },
  { label: "Settings", keywords: "settings preferences", action: () => navigateTo("settings") }
];

// Initialize Dashboard
document.addEventListener("DOMContentLoaded", () => {
  const saved = sessionStorage.getItem("smartpay_logged_user");
  if (!saved) {
    window.location.href = "login.html";
    return;
  }

  try {
    currentUser = JSON.parse(saved);
    const hideToggle = document.getElementById("setting-hide-balance");
    if (hideToggle) hideToggle.checked = isBalanceHidden;

    updateUI();
    loadUserData();
  } catch (e) {
    window.location.href = "login.html";
  }

  // Close dropdowns/popovers when clicking outside
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".popover-anchor")) {
      closeAllPopovers();
    }
    if (!e.target.closest(".header-search-wrap")) {
      const dd = document.getElementById("search-results-dropdown");
      if (dd) dd.classList.add("hidden");
    }
  });

  // Close modals when clicking backdrop
  document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) {
        backdrop.classList.remove("active");
      }
    });
  });
});

// ==========================================
// NAVIGATION
// ==========================================
function navigateTo(tabName) {
  document.querySelectorAll(".page-view").forEach(v => v.classList.remove("active"));
  const target = document.getElementById(`view-${tabName}`);
  if (target) target.classList.add("active");

  document.querySelectorAll(".side-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.tab === tabName);
  });

  document.querySelectorAll(".mob-tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.tab === tabName);
  });

  if (tabName === "passbook") {
    renderPassbook();
  } else if (tabName === "rewards") {
    updateRewardsPage();
  } else if (tabName === "qr") {
    updateQrPage();
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ==========================================
// DATA FETCHING FROM JAVA BACKEND
// ==========================================
function getLocalAccountState(accNo) {
  try {
    const raw = localStorage.getItem(`smartpay_state_${accNo}`);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function saveLocalAccountState(user) {
  if (!user || !user.accountNumber) return;
  try {
    localStorage.setItem(`smartpay_state_${user.accountNumber}`, JSON.stringify({
      balance: Number(user.balance),
      coins: user.coins !== undefined ? Number(user.coins) : 0,
      transactions: Array.isArray(user.transactions) ? user.transactions : [],
      updatedAt: Date.now()
    }));
    const savedAccounts = JSON.parse(localStorage.getItem("smartpay_saved_accounts") || "{}");
    if (savedAccounts[user.accountNumber]) {
      savedAccounts[user.accountNumber].initialBalance = Number(user.balance);
      localStorage.setItem("smartpay_saved_accounts", JSON.stringify(savedAccounts));
    }
  } catch (e) {}
}

async function syncBalanceDiffToServer(accNo, targetBalance, serverBalance) {
  const diff = Number((targetBalance - serverBalance).toFixed(2));
  if (Math.abs(diff) < 0.01) return;
  try {
    const endpoint = diff > 0 ? "deposit" : "withdraw";
    await fetch(`${API_BASE}/${endpoint}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountNumber: accNo, amount: Math.abs(diff) })
    });
  } catch (e) {}
}

async function loadUserData(showFeedback = false, forceSaveLocal = false) {
  if (!currentUser) return;
  const localState = getLocalAccountState(currentUser.accountNumber);
  try {
    const res = await fetch(`${API_BASE}/account?accNo=${encodeURIComponent(currentUser.accountNumber)}&_t=${Date.now()}`, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      const serverTxCount = Array.isArray(data.transactions) ? data.transactions.length : 0;
      const localTxCount = localState && Array.isArray(localState.transactions) ? localState.transactions.length : 0;

      // If server restarted and reset to default (<= 1 opening txn) while localStorage has saved updates, restore them
      if (!forceSaveLocal && localState && serverTxCount <= 1 && (localTxCount > 1 || Math.abs(localState.balance - Number(data.balance)) >= 0.01)) {
        await syncBalanceDiffToServer(currentUser.accountNumber, localState.balance, Number(data.balance));
        data.balance = localState.balance;
        if (localState.coins !== undefined) data.coins = localState.coins;
        if (localTxCount > 0) data.transactions = localState.transactions;
      } else {
        saveLocalAccountState(data);
      }

      currentUser = data;
      sessionStorage.setItem("smartpay_logged_user", JSON.stringify(data));
      setLiveIndicator(true);
      if (showFeedback) showToast("Synced with SmartPay server", "success");
    } else {
      if (localState) {
        currentUser.balance = localState.balance;
        if (localState.coins !== undefined) currentUser.coins = localState.coins;
        if (Array.isArray(localState.transactions)) currentUser.transactions = localState.transactions;
        sessionStorage.setItem("smartpay_logged_user", JSON.stringify(currentUser));
      }
      setLiveIndicator(false);
    }
  } catch (err) {
    console.error("Could not fetch account data from server:", err);
    if (localState) {
      currentUser.balance = localState.balance;
      if (localState.coins !== undefined) currentUser.coins = localState.coins;
      if (Array.isArray(localState.transactions)) currentUser.transactions = localState.transactions;
      sessionStorage.setItem("smartpay_logged_user", JSON.stringify(currentUser));
    }
    setLiveIndicator(false);
    if (showFeedback) showToast("Server unreachable right now", "error");
  }
  updateUI();
}

function setLiveIndicator(isOnline) {
  const dot = document.getElementById("live-dot");
  const txt = document.getElementById("live-status-text");
  if (dot) dot.style.background = isOnline ? "#22c55e" : "#f59e0b";
  if (txt) txt.textContent = isOnline ? "Live" : "Offline";
}

async function checkServerStatus() {
  await loadUserData(true);
}

// ==========================================
// UI RENDERING & BALANCE VISIBILITY
// ==========================================
function toggleBalanceVisibility() {
  setBalanceHidden(!isBalanceHidden);
}

function setBalanceHidden(hidden) {
  isBalanceHidden = Boolean(hidden);
  localStorage.setItem("smartpay_hide_balance", String(isBalanceHidden));
  const toggle = document.getElementById("setting-hide-balance");
  if (toggle) toggle.checked = isBalanceHidden;
  updateUI();
}

function updateUI() {
  if (!currentUser) return;

  const coins = currentUser.coins !== undefined ? currentUser.coins : 0;
  const balance = Number(currentUser.balance || 0);
  const formattedBal = `₹${balance.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const cleanName = (currentUser.customerName || "user").toLowerCase().replace(/[^a-z0-9]/g, "");
  const upiId = `${cleanName}@smartpay`;
  const initials = getInitials(currentUser.customerName);

  // Header
  setText("nav-coins-count", coins);
  setText("nav-avatar", initials);
  setText("prof-avatar", initials);
  setText("nav-user-name", currentUser.customerName);
  setText("nav-user-acc", currentUser.accountNumber);
  setText("pop-upi-id", upiId);

  // Dashboard Balance Hero
  const balEl = document.getElementById("dash-balance");
  if (balEl) {
    balEl.textContent = isBalanceHidden ? "₹ ••••••" : formattedBal;
  }
  const eyeOpen = document.getElementById("eye-icon-open");
  const eyeClosed = document.getElementById("eye-icon-closed");
  if (eyeOpen && eyeClosed) {
    eyeOpen.classList.toggle("hidden", isBalanceHidden);
    eyeClosed.classList.toggle("hidden", !isBalanceHidden);
  }

  // Profile & Settings
  setText("dash-acc-type", `${currentUser.accountType} Account`);
  setText("dash-upi-id", upiId);
  setText("dash-acc-no", currentUser.accountNumber);
  setText("dash-holder-name", currentUser.customerName);
  setText("settings-acc-label", `${currentUser.customerName} (${currentUser.accountNumber})`);

  // Balance Modal
  setText("popup-balance-amount", formattedBal);
  setText("popup-acc-details", `${currentUser.accountNumber} • ${currentUser.accountType} Account`);

  // Recent Transactions, Notifications, Rewards
  renderRecentDashboardTxns();
  renderNotifications();
  if (document.getElementById("view-passbook")?.classList.contains("active")) {
    renderPassbook();
  }
  if (document.getElementById("view-rewards")?.classList.contains("active")) {
    updateRewardsPage();
  }
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function getInitials(name) {
  if (!name) return "SP";
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.substring(0, 2).toUpperCase();
}

function escapeHtml(str) {
  if (str === null || str === undefined) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function isCreditTransaction(type) {
  const t = (type || "").toUpperCase();
  return t.includes("DEPOSIT") || t.includes("TRANSFER_IN") || t.includes("OPENING") || t.includes("REWARD") || t.includes("INTEREST") || t.includes("CASHBACK");
}

function formatTransactionDisplay(t) {
  const type = (t.type || "").toUpperCase();
  const desc = t.description || "";
  if (type === "TRANSFER_OUT") {
    const match = desc.match(/Transferred to\s+([^\(]+)\(([^)]+)\)/i);
    return {
      title: match ? `Sent to ${match[2].trim()}` : "Money Sent",
      iconClass: "sent",
      svg: `<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg>`
    };
  }
  if (type === "TRANSFER_IN") {
    const match = desc.match(/Received from\s+([^\(]+)\(([^)]+)\)/i);
    return {
      title: match ? `From ${match[2].trim()}` : "Money Received",
      iconClass: "received",
      svg: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M17 7H4"/><path d="M13 3l4 4-4 4"/><path d="M7 17h13"/><path d="M11 21l-4-4 4-4"/></svg>`
    };
  }
  if (type.includes("DEPOSIT") || type.includes("OPENING")) {
    return {
      title: type.includes("OPENING") ? "Opening Balance" : "Money Added",
      iconClass: "added",
      svg: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v11"/><path d="M8 10l4 4 4-4"/><path d="M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/></svg>`
    };
  }
  if (type.includes("WITHDRAW")) {
    return {
      title: "Cash / Bill Payout",
      iconClass: "withdraw",
      svg: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21V10"/><path d="M17 14l-5-5-5 5"/><path d="M4 6V4a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2"/></svg>`
    };
  }
  return {
    title: type.replace(/_/g, " ") || "Transaction",
    iconClass: isCreditTransaction(type) ? "added" : "sent",
    svg: `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="8"/></svg>`
  };
}

function renderRecentDashboardTxns() {
  const container = document.getElementById("dash-recent-txns");
  if (!container) return;
  container.innerHTML = "";

  const txns = (currentUser && currentUser.transactions) ? currentUser.transactions.slice(0, 4) : [];
  if (txns.length === 0) {
    container.innerHTML = "<p style='color:#64748b;font-size:0.86rem;padding:0.75rem 0;'>No transactions logged yet.</p>";
    return;
  }

  txns.forEach(t => {
    const isCredit = isCreditTransaction(t.type);
    const meta = formatTransactionDisplay(t);
    const item = document.createElement("div");
    item.className = "tx-row";
    item.innerHTML = `
      <div class="tx-row-left">
        <div class="tx-icon-circle ${meta.iconClass}">${meta.svg}</div>
        <div style="min-width:0;">
          <div class="tx-row-title">${escapeHtml(meta.title)}</div>
          <div class="tx-row-sub">${escapeHtml(t.timestamp)}</div>
        </div>
      </div>
      <div class="tx-row-amount ${isCredit ? "credit" : "debit"}">
        ${isCredit ? "+" : "-"} ₹${Number(t.amount).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}
      </div>
    `;
    container.appendChild(item);
  });
}

// ==========================================
// PASSBOOK LEDGER
// ==========================================
function filterPassbook(filter, btn) {
  currentPassbookFilter = filter;
  document.querySelectorAll(".filter-tab").forEach(tab => tab.classList.remove("active"));
  if (btn) btn.classList.add("active");
  renderPassbook();
}

function renderPassbook() {
  const container = document.getElementById("passbook-list");
  if (!container) return;
  container.innerHTML = "";

  const txns = (currentUser && currentUser.transactions) ? currentUser.transactions : [];
  let filtered = txns;

  if (currentPassbookFilter === "CREDIT") {
    filtered = txns.filter(t => isCreditTransaction(t.type));
  } else if (currentPassbookFilter === "DEBIT") {
    filtered = txns.filter(t => !isCreditTransaction(t.type));
  }

  if (filtered.length === 0) {
    container.innerHTML = "<p style='color:#64748b;font-size:0.88rem;text-align:center;padding:2rem;'>No matching transactions found.</p>";
    return;
  }

  filtered.forEach(t => {
    const isCredit = isCreditTransaction(t.type);
    const meta = formatTransactionDisplay(t);
    const item = document.createElement("div");
    item.className = "tx-row";
    item.style.padding = "10px 4px";
    item.style.borderBottom = "1px solid #f1f5f9";
    item.innerHTML = `
      <div class="tx-row-left">
        <div class="tx-icon-circle ${meta.iconClass}">${meta.svg}</div>
        <div style="min-width:0;">
          <div class="tx-row-title">${escapeHtml(meta.title)}</div>
          <div class="tx-row-sub">${escapeHtml(t.timestamp)} &bull; Ref: ${escapeHtml(t.id || "N/A")} &bull; ${escapeHtml(t.description)}</div>
        </div>
      </div>
      <div class="tx-row-amount ${isCredit ? "credit" : "debit"}">
        ${isCredit ? "+" : "-"} ₹${Number(t.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
      </div>
    `;
    container.appendChild(item);
  });
}

// ==========================================
// HEADER SEARCH, NOTIFICATIONS & PROFILE MENU
// ==========================================
function handleGlobalSearch(query) {
  const dropdown = document.getElementById("search-results-dropdown");
  if (!dropdown) return;

  const q = (query || "").trim().toLowerCase();
  if (!q) {
    dropdown.classList.add("hidden");
    return;
  }

  const matchedServices = QUICK_SERVICES.filter(s =>
    s.label.toLowerCase().includes(q) || s.keywords.toLowerCase().includes(q)
  ).slice(0, 4);

  const txns = (currentUser && currentUser.transactions) ? currentUser.transactions : [];
  const matchedTxns = txns.filter(t =>
    (t.description || "").toLowerCase().includes(q) ||
    (t.type || "").toLowerCase().includes(q) ||
    String(t.amount).includes(q)
  ).slice(0, 3);

  dropdown.innerHTML = "";
  if (matchedServices.length === 0 && matchedTxns.length === 0) {
    dropdown.innerHTML = `<div style="padding:10px 12px;font-size:0.82rem;color:#64748b;">No matching services or transactions</div>`;
    dropdown.classList.remove("hidden");
    return;
  }

  matchedServices.forEach(s => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "search-result-item";
    btn.innerHTML = `<span>⚡ ${escapeHtml(s.label)}</span><small style="color:#7c3aed;font-weight:700;">Open</small>`;
    btn.onclick = () => {
      dropdown.classList.add("hidden");
      document.getElementById("global-search").value = "";
      s.action();
    };
    dropdown.appendChild(btn);
  });

  matchedTxns.forEach(t => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "search-result-item";
    const isCredit = isCreditTransaction(t.type);
    btn.innerHTML = `<span>${escapeHtml(formatTransactionDisplay(t).title)}</span><strong style="color:${isCredit ? "#16a34a" : "#ef4444"}">${isCredit ? "+" : "-"}₹${Number(t.amount).toLocaleString("en-IN")}</strong>`;
    btn.onclick = () => {
      dropdown.classList.add("hidden");
      navigateTo("passbook");
    };
    dropdown.appendChild(btn);
  });

  dropdown.classList.remove("hidden");
}

function toggleNotifications(e) {
  e.stopPropagation();
  const pop = document.getElementById("notifications-popover");
  const prof = document.getElementById("profile-popover");
  if (prof) prof.classList.add("hidden");
  if (pop) pop.classList.toggle("hidden");
}

function markNotificationsRead() {
  notificationsRead = true;
  const dot = document.getElementById("notif-dot");
  if (dot) dot.classList.add("hidden");
  closeAllPopovers();
}

function renderNotifications() {
  const list = document.getElementById("notifications-list");
  const dot = document.getElementById("notif-dot");
  if (!list || !currentUser) return;

  const txns = currentUser.transactions ? currentUser.transactions.slice(0, 3) : [];
  if (dot) dot.classList.toggle("hidden", notificationsRead || txns.length === 0);

  let html = `
    <div class="notif-item">
      <strong>🪙 ${currentUser.coins || 0} Reward Coins Available</strong>
      <small>Worth ₹${((currentUser.coins || 0) / 10).toFixed(2)} cashback in Rewards Hub</small>
    </div>
  `;
  txns.forEach(t => {
    const isCredit = isCreditTransaction(t.type);
    html += `
      <div class="notif-item">
        <strong>${escapeHtml(formatTransactionDisplay(t).title)} (${isCredit ? "+" : "-"}₹${Number(t.amount).toLocaleString("en-IN")})</strong>
        <small>${escapeHtml(t.timestamp)}</small>
      </div>
    `;
  });
  list.innerHTML = html;
}

function toggleProfileMenu(e) {
  e.stopPropagation();
  const pop = document.getElementById("profile-popover");
  const notif = document.getElementById("notifications-popover");
  if (notif) notif.classList.add("hidden");
  if (pop) pop.classList.toggle("hidden");
}

function closeAllPopovers() {
  document.getElementById("notifications-popover")?.classList.add("hidden");
  document.getElementById("profile-popover")?.classList.add("hidden");
}

// ==========================================
// REWARDS HUB
// ==========================================
function updateRewardsPage() {
  if (!currentUser) return;
  const coins = currentUser.coins !== undefined ? currentUser.coins : 0;
  const cash = (coins / 10).toFixed(2);

  setText("rewards-hub-coins", `${coins} Coins`);
  setText("rewards-hub-cash", `Equivalent to ₹${cash} Real Cash Balance`);
}

async function redeemCoinsOption(coinsToRedeem) {
  if (!currentUser) return;

  try {
    const res = await fetch(`${API_BASE}/redeem`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountNumber: currentUser.accountNumber, coins: coinsToRedeem })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Redeemed ${coinsToRedeem} coins! +₹${Number(data.cashCredited).toFixed(2)} added 🪙`, "success");
      await loadUserData(false, true);
      updateRewardsPage();
    } else {
      showToast(data.message || "Redemption failed", "error");
    }
  } catch (err) {
    showToast("Server connection error during coin redemption.", "error");
  }
}

function redeemAllCoins() {
  if (!currentUser) return;
  const currentCoins = currentUser.coins !== undefined ? currentUser.coins : 0;
  if (currentCoins < 10) {
    showToast("Need at least 10 coins to redeem for cash balance!", "error");
    return;
  }
  const coinsToRedeem = Math.floor(currentCoins / 10) * 10;
  redeemCoinsOption(coinsToRedeem);
}

// ==========================================
// QR CODE PAGE
// ==========================================
function updateQrPage() {
  if (!currentUser) return;
  const cleanName = (currentUser.customerName || "user").toLowerCase().replace(/[^a-z0-9]/g, "");
  const upiId = `${cleanName}@smartpay`;

  setText("qr-holder-name", currentUser.customerName);
  setText("qr-upi-val", upiId);
  setText("qr-acc-details", `${currentUser.accountNumber} • ${currentUser.accountType} Account`);
}

function copyUpiId() {
  const upi = document.getElementById("dash-upi-id")?.textContent || "";
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(upi)
      .then(() => showToast("UPI ID copied to clipboard!", "success"))
      .catch(() => fallbackCopy(upi));
  } else {
    fallbackCopy(upi);
  }
}

function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
    showToast("UPI ID copied to clipboard!", "success");
  } catch (e) {
    showToast("Could not copy UPI ID", "error");
  }
  document.body.removeChild(ta);
}

// ==========================================
// TRANSACTIONS (JAVA BACKEND)
// ==========================================
async function executeTransfer(e) {
  e.preventDefault();
  if (!currentUser) return;

  const mobile = document.getElementById("transfer-mobile").value.trim();
  const recipientName = document.getElementById("transfer-recipient-name").value.trim();
  const bankName = document.getElementById("transfer-bank").value;
  const amount = parseFloat(document.getElementById("transfer-amount").value);
  const note = document.getElementById("transfer-note").value.trim() || "Payment";
  const btn = document.getElementById("btn-transfer-submit");

  if (!/^\d{10}$/.test(mobile)) {
    showToast("Please enter a valid 10-digit mobile number", "error");
    return;
  }
  if (!recipientName) {
    showToast("Please enter recipient name", "error");
    return;
  }

  btn.disabled = true;
  btn.textContent = "Processing...";

  try {
    const res = await fetch(`${API_BASE}/transfer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fromAccount: currentUser.accountNumber,
        recipientMobile: mobile,
        recipientName: recipientName,
        bankName: bankName,
        amount: amount,
        note: note
      })
    });
    const data = await res.json();
    if (data.success) {
      document.getElementById("transfer-mobile").value = "";
      document.getElementById("transfer-recipient-name").value = "";
      document.getElementById("transfer-amount").value = "";
      document.getElementById("transfer-note").value = "";
      await loadUserData(false, true);
      openPaymentSuccessModal({
        amount: amount,
        recipientName: data.recipientName || recipientName,
        mobile: data.recipientMobile || mobile,
        bankName: data.bankName || bankName,
        txId: data.txId || ""
      });
    } else {
      showToast(data.message || "Transfer rejected by bank server", "error");
    }
  } catch (err) {
    showToast("Failed to connect to bank server.", "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Confirm & Pay Securely";
  }
}

function openPaymentSuccessModal({ amount, recipientName, mobile, bankName, txId }) {
  const formattedAmt = Number(amount) % 1 === 0
    ? Number(amount).toLocaleString("en-IN")
    : Number(amount).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  setText("success-amount-display", `₹${formattedAmt}`);
  setText("success-recipient-display", `${recipientName} (${mobile})`);

  const now = new Date();
  const dateStr = now.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
  const timeStr = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
  const refPart = txId ? ` • ${txId}` : "";
  setText("success-meta-display", `${bankName} • Today, ${dateStr} • ${timeStr}${refPart}`);

  document.getElementById("modal-payment-success")?.classList.add("active");
}

function closePaymentSuccessModal() {
  closeModal("modal-payment-success");
  navigateTo("dashboard");
}

function viewTransferReceipt() {
  closeModal("modal-payment-success");
  navigateTo("passbook");
}

async function executeDeposit(e) {
  e.preventDefault();
  if (!currentUser) return;
  const input = document.getElementById("deposit-amount");
  const amount = parseFloat(input.value);
  const btn = document.getElementById("btn-deposit-submit");

  btn.disabled = true;
  try {
    const res = await fetch(`${API_BASE}/deposit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountNumber: currentUser.accountNumber, amount: amount })
    });
    const data = await res.json();
    if (data.success) {
      showToast(data.message || `Added ₹${amount} to your balance`, "success");
      input.value = "";
      closeModal("modal-deposit");
      await loadUserData(false, true);
    } else {
      showToast(data.message || "Deposit failed", "error");
    }
  } catch (err) {
    showToast("Could not communicate with bank server.", "error");
  } finally {
    btn.disabled = false;
  }
}

async function executeWithdraw(e) {
  e.preventDefault();
  if (!currentUser) return;
  const input = document.getElementById("withdraw-amount");
  const amount = parseFloat(input.value);
  const btn = document.getElementById("btn-withdraw-submit");

  btn.disabled = true;
  try {
    const res = await fetch(`${API_BASE}/withdraw`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountNumber: currentUser.accountNumber, amount: amount })
    });
    const data = await res.json();
    if (data.success) {
      showToast(data.message || `Withdrawn ₹${amount} successfully`, "success");
      input.value = "";
      closeModal("modal-withdraw");
      await loadUserData(false, true);
    } else {
      showToast(data.message || "Withdrawal failed", "error");
    }
  } catch (err) {
    showToast("Could not communicate with bank server.", "error");
  } finally {
    btn.disabled = false;
  }
}

async function executeBillPayment(e) {
  e.preventDefault();
  if (!currentUser) return;
  const refInput = document.getElementById("bill-ref-input");
  const amtInput = document.getElementById("bill-amount-input");
  const amount = parseFloat(amtInput.value);
  const btn = document.getElementById("btn-bill-submit");

  btn.disabled = true;
  btn.textContent = "Paying Bill...";

  try {
    const res = await fetch(`${API_BASE}/withdraw`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountNumber: currentUser.accountNumber, amount: amount })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`${currentBillType} of ₹${amount} paid (${refInput.value.trim()})!`, "success");
      refInput.value = "";
      amtInput.value = "";
      closeModal("modal-bill");
      await loadUserData(false, true);
    } else {
      showToast(data.message || "Bill payment failed", "error");
    }
  } catch (err) {
    showToast("Could not communicate with bank server.", "error");
  } finally {
    btn.disabled = false;
    btn.textContent = "Pay Bill Instantly";
  }
}

// ==========================================
// MODAL HELPERS & SESSION
// ==========================================
function openDepositModal() {
  document.getElementById("modal-deposit")?.classList.add("active");
}

function openWithdrawModal() {
  document.getElementById("modal-withdraw")?.classList.add("active");
}

function openBalanceModal() {
  updateUI();
  document.getElementById("modal-balance")?.classList.add("active");
}

function openMoreServicesModal() {
  document.getElementById("modal-more")?.classList.add("active");
}

function openBillModal(biller) {
  currentBillType = biller;
  setText("bill-modal-title", biller);
  const refLabel = document.getElementById("bill-ref-label");
  if (refLabel) {
    refLabel.textContent = biller.includes("Mobile")
      ? "Mobile Number"
      : biller.includes("DTH")
        ? "Subscriber / Smart Card ID"
        : "Consumer / Account Number";
  }
  document.getElementById("modal-bill")?.classList.add("active");
}

function closeModal(id) {
  document.getElementById(id)?.classList.remove("active");
}

function userLogout() {
  sessionStorage.removeItem("smartpay_logged_user");
  localStorage.removeItem("smartpay_logged_user");
  window.location.href = "login.html";
}

function showToast(msg, type = "success") {
  const t = document.getElementById("toast");
  if (!t) return;
  if (toastTimer) clearTimeout(toastTimer);
  t.textContent = msg;
  t.className = `toast ${type}`;
  t.style.display = "block";
  toastTimer = setTimeout(() => {
    t.style.display = "none";
  }, 3500);
}
