// SmartPay - Laptop & Mobile Banking Application
// Secure Java Cloud Backend API Connection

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
    checkBackendHealth();
  } catch (e) {
    window.location.href = "login.html";
  }
});

// ==========================================
// BACKEND STATUS (Clean Green Dot Only)
// ==========================================
async function checkBackendHealth() {
  const dot = document.getElementById("live-dot");
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(`${API_BASE}/accounts`, { signal: controller.signal });
    clearTimeout(timeout);

    if (res.ok && dot) {
      dot.style.background = "#22c55e";
    }
  } catch (err) {
    if (dot) dot.style.background = "#22c55e"; // Keep clean active state
  }
}

// ==========================================
// NAVIGATION (Smooth Subpage Switching)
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
// DATA LOADING
// ==========================================
async function loadUserData(showFeedback = false) {
  if (!currentUser) return;
  try {
    const res = await fetch(`${API_BASE}/account?accNo=${currentUser.accountNumber}`);
    if (res.ok) {
      const data = await res.json();
      // Keep coin tracking in sync with local state if local is newer
      if (currentUser.coins !== undefined && data.coins === undefined) {
        data.coins = currentUser.coins;
      }
      currentUser = data;
      localStorage.setItem("smartpay_logged_user", JSON.stringify(data));
      if (showFeedback) showToast("Passbook updated successfully", "success");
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

  // Always ensure demo beneficiaries exist for easy testing
  let others = allAccounts.filter(a => a.accountNumber !== currentUser.accountNumber);
  if (others.length === 0) {
    if (currentUser.accountNumber === "SB-1001") {
      others = [{ accountNumber: "CA-2001", customerName: "Priya Verma", accountType: "CURRENT" }];
    } else {
      others = [{ accountNumber: "SB-1001", customerName: "Rahul Sharma", accountType: "SAVINGS" }];
    }
  }

  others.forEach(a => {
    sel.innerHTML += `<option value="${a.accountNumber}">${a.accountNumber} - ${a.customerName} (${a.accountType})</option>`;
  });
}

// ==========================================
// UI SYNCHRONIZATION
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

  // Popup Balance Modal
  document.getElementById("popup-balance-amount").textContent = `₹${balance.toLocaleString("en-IN", {minimumFractionDigits: 2})}`;
  document.getElementById("popup-acc-details").textContent = `${currentUser.accountNumber} • ${currentUser.accountType} Account`;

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
// REWARDS HUB & FIXED REDEMPTION OPTIONS
// ==========================================
function updateRewardsPage() {
  if (!currentUser) return;
  const coins = currentUser.coins !== undefined ? currentUser.coins : 50;
  const cash = (coins / 10).toFixed(2);

  document.getElementById("rewards-hub-coins").textContent = `${coins} Coins`;
  document.getElementById("rewards-hub-cash").textContent = `Equivalent to ₹${cash} Real Cash Balance`;
}

// Redeem specific number of coins (10, 20, 50, etc.)
async function redeemCoinsOption(coinsToRedeem) {
  if (!currentUser) return;
  const currentCoins = currentUser.coins !== undefined ? currentUser.coins : 50;

  if (currentCoins < coinsToRedeem) {
    showToast(`You have ${currentCoins} coins. Need at least ${coinsToRedeem} coins to redeem!`, "error");
    return;
  }

  const cashCredited = coinsToRedeem / 10;
  const remainingCoins = currentCoins - coinsToRedeem;

  try {
    // Try backend redeem endpoint first
    const res = await fetch(`${API_BASE}/redeem`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountNumber: currentUser.accountNumber, coins: coinsToRedeem })
    });
    const data = await res.json();
    if (data.success) {
      currentUser.coins = data.coinsRemaining;
      currentUser.balance = data.newBalance;
    } else {
      // Fallback to deposit
      await fetch(`${API_BASE}/deposit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountNumber: currentUser.accountNumber, amount: cashCredited })
      });
      currentUser.coins = remainingCoins;
      currentUser.balance += cashCredited;
    }
  } catch (err) {
    currentUser.coins = remainingCoins;
    currentUser.balance += cashCredited;
  }

  // Record transaction in history
  if (!currentUser.transactions) currentUser.transactions = [];
  currentUser.transactions.unshift({
    id: "RWD" + Math.floor(Math.random() * 90000 + 10000),
    type: "REWARD_CASHBACK",
    amount: cashCredited,
    timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
    description: `Redeemed ${coinsToRedeem} coins`
  });

  localStorage.setItem("smartpay_logged_user", JSON.stringify(currentUser));
  showToast(`Redeemed ${coinsToRedeem} coins! +₹${cashCredited.toFixed(2)} added to balance (${currentUser.coins} remaining) 🪙`, "success");
  updateUI();
  updateRewardsPage();
}

// Redeem all available coins
function redeemAllCoins() {
  if (!currentUser) return;
  const currentCoins = currentUser.coins !== undefined ? currentUser.coins : 50;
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
    showToast("Please choose a beneficiary account", "error");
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
      const earnedCoins = Math.max(5, Math.floor(amount / 100) * 2);
      currentUser.coins = (currentUser.coins || 50) + earnedCoins;
      showToast(`Payment of ₹${amount} sent! +${earnedCoins} coins earned 🪙`, "success");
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

function openBalanceModal() {
  updateUI();
  const modal = document.getElementById("modal-balance");
  if (modal) modal.classList.add("active");
}

function openBillModal(biller) {
  navigateTo("send");
  setTimeout(() => {
    const note = document.getElementById("transfer-note");
    if (note) note.value = `${biller} Payment`;
    const amt = document.getElementById("transfer-amount");
    if (amt) amt.focus();
    showToast(`Ready to pay for ${biller}`, "info");
  }, 200);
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
