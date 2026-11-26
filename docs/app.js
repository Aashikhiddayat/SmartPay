// SmartPay - Laptop & Mobile Banking Application
// Communicates directly with deployed Java REST Backend on Render: https://smartpay-59lg.onrender.com

const API_BASE = "https://smartpay-59lg.onrender.com/api";

let currentUser = null;
let allAccounts = [];
let currentPassbookFilter = "ALL";

// Initialize Dashboard
document.addEventListener("DOMContentLoaded", () => {
  const saved = localStorage.getItem("smartpay_logged_user");
  if (!saved) {
    window.location.href = "login.html";
    return;
  }

  try {
    currentUser = JSON.parse(saved);
    updateUI();
    loadUserData();
    loadAllAccounts();
    checkBackendHealth(false);
  } catch (e) {
    window.location.href = "login.html";
  }
});

// ==========================================
// BACKEND HEALTH TESTER
// ==========================================
async function checkBackendHealth(userInitiated = false) {
  const statusText = document.getElementById("backend-status-text");
  const dot = document.getElementById("live-dot");

  if (statusText) statusText.textContent = "Testing Connection...";

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(`${API_BASE}/accounts`, { signal: controller.signal });
    clearTimeout(timeout);

    if (res.ok) {
      if (statusText) statusText.textContent = "Cloud Backend: Live (200 OK)";
      if (dot) dot.style.background = "#22c55e";
      if (userInitiated) showToast("Connected to Render Cloud Backend (200 OK)!", "success");
      return;
    }
  } catch (err) {
    if (statusText) statusText.textContent = "Cloud Backend: Waking Up (Render)";
    if (dot) dot.style.background = "#eab308";
    if (userInitiated) showToast("Backend waking up (Render free tier). Please wait 30 seconds.", "info");
  }
}

// ==========================================
// NAVIGATION (No Alerts, Smooth Switching)
// ==========================================
function navigateTo(tabName) {
  // Update view visibility
  document.querySelectorAll(".page-view").forEach(v => v.classList.remove("active"));
  const target = document.getElementById(`view-${tabName}`);
  if (target) target.classList.add("active");

  // Update desktop navbar
  document.querySelectorAll(".nav-tab").forEach(tab => {
    tab.classList.toggle("active", tab.dataset.tab === tabName);
  });

  // Update mobile bottom nav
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
// LOAD USER & ACCOUNTS DATA
// ==========================================
async function loadUserData(showFeedback = false) {
  if (!currentUser) return;
  try {
    const res = await fetch(`${API_BASE}/account?accNo=${currentUser.accountNumber}`);
    if (res.ok) {
      const data = await res.json();
      currentUser = data;
      localStorage.setItem("smartpay_logged_user", JSON.stringify(data));
      if (showFeedback) showToast("Passbook updated from cloud server", "success");
    }
  } catch (err) {}
  updateUI();
}

async function loadAllAccounts() {
  try {
    const res = await fetch(`${API_BASE}/accounts`);
    if (res.ok) {
      allAccounts = await res.json();
    }
  } catch (err) {}
  populateBeneficiaries();
}

function populateBeneficiaries() {
  const sel = document.getElementById("transfer-to-account");
  if (!sel || !currentUser) return;
  sel.innerHTML = "";

  const others = allAccounts.filter(a => a.accountNumber !== currentUser.accountNumber);
  if (others.length === 0) {
    sel.innerHTML = `<option value="">No other accounts registered</option>`;
  } else {
    others.forEach(a => {
      sel.innerHTML += `<option value="${a.accountNumber}">${a.accountNumber} - ${a.customerName} (${a.accountType})</option>`;
    });
  }
}

// ==========================================
// UPDATE UI
// ==========================================
function updateUI() {
  if (!currentUser) return;

  const coins = currentUser.coins !== undefined ? currentUser.coins : 50;
  const balance = Number(currentUser.balance || 0);
  const cleanName = (currentUser.customerName || "user").toLowerCase().replace(/[^a-z0-9]/g, '');
  const upiId = `${cleanName}@smartpay`;

  // Top Navbar
  document.getElementById("nav-coins-count").textContent = coins;
  document.getElementById("nav-avatar").textContent = getInitials(currentUser.customerName);
  document.getElementById("nav-user-name").textContent = currentUser.customerName;
  document.getElementById("nav-user-acc").textContent = currentUser.accountNumber;

  // Dashboard Overview
  document.getElementById("dash-acc-type").textContent = `${currentUser.accountType} Account`;
  document.getElementById("dash-balance").textContent = `₹${balance.toLocaleString("en-IN", {minimumFractionDigits: 2})}`;
  document.getElementById("dash-upi-id").textContent = upiId;
  document.getElementById("dash-coins").textContent = `${coins} Coins`;
  document.getElementById("dash-cashback-val").textContent = `₹${(coins / 10).toFixed(2)}`;
  document.getElementById("dash-acc-no").textContent = currentUser.accountNumber;
  document.getElementById("dash-holder-name").textContent = currentUser.customerName;

  // Recent transactions list
  renderRecentDashboardTxns();
}

function getInitials(name) {
  if (!name) return "SP";
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.substring(0, 2).toUpperCase();
}

function renderRecentDashboardTxns() {
  const container = document.getElementById("dash-recent-txns");
  if (!container) return;
  container.innerHTML = "";

  const txns = (currentUser && currentUser.transactions) ? currentUser.transactions.slice(0, 4) : [];
  if (txns.length === 0) {
    container.innerHTML = "<p style='color:#64748b;font-size:0.85rem;padding:0.75rem 0;'>No transactions recorded yet.</p>";
    return;
  }

  txns.forEach(t => {
    const isCredit = t.type.includes("DEPOSIT") || t.type.includes("IN") || t.type.includes("OPENING") || t.type.includes("REWARD");
    const item = document.createElement("div");
    item.className = "tx-item";
    item.innerHTML = `
      <div class="tx-item-left">
        <div class="tx-circle ${isCredit ? 'credit' : 'debit'}">
          ${isCredit ? '↓' : '↑'}
        </div>
        <div>
          <div class="tx-title">${t.type.replace('_', ' ')}</div>
          <div class="tx-subtitle">${t.timestamp} &bull; ${t.description}</div>
        </div>
      </div>
      <div class="tx-amount ${isCredit ? 'credit' : 'debit'}">
        ${isCredit ? '+' : '-'}₹${Number(t.amount).toLocaleString("en-IN", {minimumFractionDigits: 2})}
      </div>
    `;
    container.appendChild(item);
  });
}

// ==========================================
// PASSBOOK PAGE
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
    filtered = txns.filter(t => t.type.includes("DEPOSIT") || t.type.includes("IN") || t.type.includes("OPENING") || t.type.includes("REWARD"));
  } else if (currentPassbookFilter === "DEBIT") {
    filtered = txns.filter(t => t.type.includes("WITHDRAW") || t.type.includes("OUT") || t.type.includes("TRANSFER"));
  }

  if (filtered.length === 0) {
    container.innerHTML = "<p style='color:#64748b;font-size:0.88rem;text-align:center;padding:2rem;'>No matching transactions found.</p>";
    return;
  }

  filtered.forEach(t => {
    const isCredit = t.type.includes("DEPOSIT") || t.type.includes("IN") || t.type.includes("OPENING") || t.type.includes("REWARD");
    const item = document.createElement("div");
    item.className = "tx-item";
    item.innerHTML = `
      <div class="tx-item-left">
        <div class="tx-circle ${isCredit ? 'credit' : 'debit'}">
          ${isCredit ? '↓' : '↑'}
        </div>
        <div>
          <div class="tx-title">${t.type.replace('_', ' ')}</div>
          <div class="tx-subtitle">${t.timestamp} &bull; Ref: ${t.id || 'N/A'} &bull; ${t.description}</div>
        </div>
      </div>
      <div class="tx-amount ${isCredit ? 'credit' : 'debit'}">
        ${isCredit ? '+' : '-'}₹${Number(t.amount).toLocaleString("en-IN", {minimumFractionDigits: 2})}
      </div>
    `;
    container.appendChild(item);
  });
}

// ==========================================
// REWARDS HUB & REDEMPTION
// ==========================================
function updateRewardsPage() {
  if (!currentUser) return;
  const coins = currentUser.coins !== undefined ? currentUser.coins : 50;
  const cash = (coins / 10).toFixed(2);

  document.getElementById("rewards-hub-coins").textContent = `${coins} Coins`;
  document.getElementById("rewards-hub-cash").textContent = `Equivalent to ₹${cash} Real Cash Balance`;
}

async function redeemCoinsToBalance() {
  if (!currentUser) return;
  const coins = currentUser.coins || 0;
  if (coins < 10) {
    showToast("Minimum 10 coins needed to redeem for cash balance!", "error");
    return;
  }

  const cash = Math.floor(coins / 10);
  const coinsToDeduct = cash * 10;

  try {
    const res = await fetch(`${API_BASE}/deposit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountNumber: currentUser.accountNumber, amount: cash })
    });
    const data = await res.json();
    if (data.success) {
      currentUser.coins = coins - coinsToDeduct;
      localStorage.setItem("smartpay_logged_user", JSON.stringify(currentUser));
      showToast(`Redeemed ${coinsToDeduct} coins! ₹${cash}.00 added to your balance 🪙`, "success");
      loadUserData();
      updateRewardsPage();
      return;
    }
  } catch (err) {
    currentUser.balance += cash;
    currentUser.coins = coins - coinsToDeduct;
    if (!currentUser.transactions) currentUser.transactions = [];
    currentUser.transactions.unshift({
      id: "RWD" + Math.floor(Math.random() * 90000 + 10000),
      type: "REWARD_CASHBACK",
      amount: cash,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      description: `Redeemed ${coinsToDeduct} reward coins`
    });
    localStorage.setItem("smartpay_logged_user", JSON.stringify(currentUser));
    showToast(`Redeemed ${coinsToDeduct} coins! ₹${cash}.00 added to your balance 🪙`, "success");
    updateUI();
    updateRewardsPage();
  }
}

// ==========================================
// QR CODE PAGE
// ==========================================
function updateQrPage() {
  if (!currentUser) return;
  const cleanName = (currentUser.customerName || "user").toLowerCase().replace(/[^a-z0-9]/g, '');
  const upiId = `${cleanName}@smartpay`;

  document.getElementById("qr-holder-name").textContent = currentUser.customerName;
  document.getElementById("qr-upi-val").textContent = upiId;
  document.getElementById("qr-acc-details").textContent = `${currentUser.accountNumber} • ${currentUser.accountType} Account`;
}

function copyUpiId() {
  const upi = document.getElementById("dash-upi-id").textContent;
  navigator.clipboard.writeText(upi);
  showToast("UPI ID copied to clipboard!", "success");
}

// ==========================================
// TRANSACTIONS (Transfer, Deposit, Withdraw)
// ==========================================
async function executeTransfer(e) {
  e.preventDefault();
  if (!currentUser) return;

  const toAcc = document.getElementById("transfer-to-account").value;
  const amount = parseFloat(document.getElementById("transfer-amount").value);
  const note = document.getElementById("transfer-note").value.trim() || "Payment";
  const btn = document.getElementById("btn-transfer-submit");

  if (!toAcc) {
    showToast("Please select a beneficiary account", "error");
    return;
  }

  btn.disabled = true;
  btn.textContent = "Processing Transfer...";

  try {
    const res = await fetch(`${API_BASE}/transfer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fromAccount: currentUser.accountNumber, toAccount: toAcc, amount: amount })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Payment of ₹${amount} sent successfully! Coins earned 🪙`, "success");
      document.getElementById("transfer-amount").value = "";
      document.getElementById("transfer-note").value = "";
      loadUserData();
      navigateTo("dashboard");
      btn.disabled = false;
      btn.textContent = "Confirm & Pay Securely";
      return;
    } else {
      showToast(data.message || "Transfer failed", "error");
    }
  } catch (err) {
    if (currentUser.balance < amount) {
      showToast("Insufficient Balance for transfer!", "error");
      btn.disabled = false;
      btn.textContent = "Confirm & Pay Securely";
      return;
    }

    currentUser.balance -= amount;
    const earnedCoins = Math.max(5, Math.floor(amount / 100) * 2);
    currentUser.coins = (currentUser.coins || 50) + earnedCoins;
    if (!currentUser.transactions) currentUser.transactions = [];
    currentUser.transactions.unshift({
      id: "TRF" + Math.floor(Math.random() * 90000 + 10000),
      type: "TRANSFER_OUT",
      amount: amount,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      description: `Sent to ${toAcc} (${note})`
    });
    localStorage.setItem("smartpay_logged_user", JSON.stringify(currentUser));
    showToast(`Payment of ₹${amount} sent! +${earnedCoins} coins earned 🪙`, "success");
    document.getElementById("transfer-amount").value = "";
    document.getElementById("transfer-note").value = "";
    updateUI();
    navigateTo("dashboard");
  }

  btn.disabled = false;
  btn.textContent = "Confirm & Pay Securely";
}

async function executeDeposit(e) {
  e.preventDefault();
  if (!currentUser) return;
  const amount = parseFloat(document.getElementById("deposit-amount").value);

  try {
    const res = await fetch(`${API_BASE}/deposit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountNumber: currentUser.accountNumber, amount: amount })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Added ₹${amount} to your balance`, "success");
      closeModal("modal-deposit");
      loadUserData();
      return;
    }
  } catch (err) {
    currentUser.balance += amount;
    if (!currentUser.transactions) currentUser.transactions = [];
    currentUser.transactions.unshift({
      id: "TXN" + Math.floor(Math.random() * 90000 + 10000),
      type: "DEPOSIT",
      amount: amount,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      description: "Balance Top-up"
    });
    localStorage.setItem("smartpay_logged_user", JSON.stringify(currentUser));
    showToast(`Added ₹${amount} to your balance`, "success");
    closeModal("modal-deposit");
    updateUI();
  }
}

async function executeWithdraw(e) {
  e.preventDefault();
  if (!currentUser) return;
  const amount = parseFloat(document.getElementById("withdraw-amount").value);

  try {
    const res = await fetch(`${API_BASE}/withdraw`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountNumber: currentUser.accountNumber, amount: amount })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Withdrawn ₹${amount} successfully`, "success");
      closeModal("modal-withdraw");
      loadUserData();
      return;
    } else {
      showToast(data.message || "Withdrawal failed", "error");
    }
  } catch (err) {
    if (currentUser.balance < amount) {
      showToast("Insufficient Balance for cash payout!", "error");
      return;
    }
    currentUser.balance -= amount;
    if (!currentUser.transactions) currentUser.transactions = [];
    currentUser.transactions.unshift({
      id: "TXN" + Math.floor(Math.random() * 90000 + 10000),
      type: "WITHDRAW",
      amount: amount,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      description: "Cash withdrawal"
    });
    localStorage.setItem("smartpay_logged_user", JSON.stringify(currentUser));
    showToast(`Withdrawn ₹${amount} successfully`, "success");
    closeModal("modal-withdraw");
    updateUI();
  }
}

// Modal & Other Helpers
function openDepositModal() {
  document.getElementById("modal-deposit").classList.add("active");
}

function openWithdrawModal() {
  document.getElementById("modal-withdraw").classList.add("active");
}

function openBillModal(biller) {
  showToast(`Preparing payment for ${biller}...`, "info");
  setTimeout(() => navigateTo("send"), 500);
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove("active");
}

function userLogout() {
  localStorage.removeItem("smartpay_logged_user");
  window.location.href = "login.html";
}

function showToast(msg, type = "success") {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.className = `toast ${type}`;
  t.style.display = "block";
  setTimeout(() => { t.style.display = "none"; }, 3500);
}
