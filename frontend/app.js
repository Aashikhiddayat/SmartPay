// SmartPay - Modern Fintech Payments App
// Communicates with Render Java Backend: https://smartpay-59lg.onrender.com

const API_BASE = "https://smartpay-59lg.onrender.com/api";

let currentUser = null;
let allAccounts = [];
let currentHistoryFilter = "ALL";

// App Initialization
document.addEventListener("DOMContentLoaded", () => {
  // Test backend connection
  checkBackendHealth(false);

  // Check saved session
  const saved = localStorage.getItem("smartpay_logged_user");
  if (saved) {
    try {
      currentUser = JSON.parse(saved);
      showAppLayout();
      loadUserData();
      loadAllAccounts();
    } catch (e) {
      showAuthLayout();
    }
  } else {
    showAuthLayout();
  }
});

// ==========================================
// BACKEND HEALTH TESTER
// ==========================================
async function checkBackendHealth(userInitiated = false) {
  const authText = document.getElementById("auth-status-text");
  const footerText = document.getElementById("footer-backend-status");
  const footerPulse = document.getElementById("footer-pulse");

  if (authText) authText.textContent = "Checking Cloud Connection...";
  if (footerText) footerText.textContent = "Checking Render Backend...";

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(`${API_BASE}/accounts`, { signal: controller.signal });
    clearTimeout(timeout);

    if (res.ok) {
      if (authText) authText.textContent = "● Backend Live (Render)";
      if (footerText) footerText.textContent = "● Connected to Render Cloud Backend (200 OK)";
      if (footerPulse) footerPulse.style.background = "#22c55e";
      if (userInitiated) showToast("Backend is online and connected! (Render 200 OK)", "success");
      return;
    }
  } catch (err) {
    if (authText) authText.textContent = "○ Backend Sleeping / Connecting...";
    if (footerText) footerText.textContent = "○ Backend Waking Up (Render spins down after inactivity)";
    if (footerPulse) footerPulse.style.background = "#eab308";
    if (userInitiated) showToast("Backend is waking up (Render free tier). Wait 30 seconds.", "info");
  }
}

// ==========================================
// VIEW SWITCHING (Auth vs App)
// ==========================================
function showAuthLayout() {
  document.getElementById("view-auth").classList.remove("hidden");
  document.getElementById("view-app").classList.add("hidden");
}

function showAppLayout() {
  document.getElementById("view-auth").classList.add("hidden");
  document.getElementById("view-app").classList.remove("hidden");
  navigateTo("home");
  updateUI();
}

function switchAuthTab(tab) {
  const loginForm = document.getElementById("form-login");
  const regForm = document.getElementById("form-register");
  const loginBtn = document.getElementById("tab-login-btn");
  const regBtn = document.getElementById("tab-register-btn");

  if (tab === "login") {
    loginForm.classList.remove("hidden");
    regForm.classList.add("hidden");
    loginBtn.classList.add("active");
    regBtn.classList.remove("active");
  } else {
    loginForm.classList.add("hidden");
    regForm.classList.remove("hidden");
    loginBtn.classList.remove("active");
    regBtn.classList.add("active");
  }
}

function quickFill(acc, pin) {
  document.getElementById("auth-accno").value = acc;
  document.getElementById("auth-pin").value = pin;
  switchAuthTab("login");
}

// ==========================================
// SUBPAGE NAVIGATION (No Alerts, Clean Pages)
// ==========================================
function navigateTo(pageName) {
  if (!currentUser && pageName !== "auth") {
    showAuthLayout();
    return;
  }

  // Switch subpages
  document.querySelectorAll(".subpage").forEach(sec => sec.classList.remove("active"));
  const target = document.getElementById(`page-${pageName}`);
  if (target) target.classList.add("active");

  // Switch navigation tabs
  document.querySelectorAll(".nav-tab-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.page === pageName);
  });

  if (pageName === "history") {
    renderPassbook();
  } else if (pageName === "rewards") {
    updateRewardsPage();
  } else if (pageName === "qr") {
    updateQrPage();
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// ==========================================
// AUTHENTICATION: LOGIN & REGISTER
// ==========================================
async function executeLogin(e) {
  e.preventDefault();
  const accNo = document.getElementById("auth-accno").value.trim();
  const pin = document.getElementById("auth-pin").value.trim();
  const submitBtn = document.getElementById("btn-login-submit");

  submitBtn.disabled = true;
  submitBtn.textContent = "Verifying...";

  try {
    const res = await fetch(`${API_BASE}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountNumber: accNo, pin: pin })
    });
    const data = await res.json();
    if (data.success) {
      currentUser = data;
      localStorage.setItem("smartpay_logged_user", JSON.stringify(data));
      showAppLayout();
      showToast(`Welcome back, ${data.customerName}!`, "success");
      loadUserData();
      loadAllAccounts();
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign In to SmartPay";
      return;
    } else {
      showToast(data.message || "Invalid account number or PIN", "error");
    }
  } catch (err) {
    // Offline simulation if Render is sleeping
    if (accNo === "SB-1001" && pin === "1234") {
      currentUser = {
        accountNumber: "SB-1001",
        customerName: "Rahul Sharma",
        accountType: "SAVINGS",
        balance: 25000,
        coins: 50,
        transactions: [
          { id: "TXN10001", type: "OPENING", amount: 25000, timestamp: "2026-11-20 10:00:00", description: "Account Opened" }
        ]
      };
    } else if (accNo === "CA-2001" && pin === "5678") {
      currentUser = {
        accountNumber: "CA-2001",
        customerName: "Priya Verma",
        accountType: "CURRENT",
        balance: 65000,
        coins: 80,
        transactions: [
          { id: "TXN10002", type: "OPENING", amount: 65000, timestamp: "2026-11-20 11:30:00", description: "Account Opened" }
        ]
      };
    } else {
      showToast("Invalid credentials. Please test with demo accounts below.", "error");
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign In to SmartPay";
      return;
    }

    localStorage.setItem("smartpay_logged_user", JSON.stringify(currentUser));
    showAppLayout();
    showToast(`Signed in as ${currentUser.customerName}`, "success");
    populateBeneficiaries();
  }

  submitBtn.disabled = false;
  submitBtn.textContent = "Sign In to SmartPay";
}

async function executeRegister(e) {
  e.preventDefault();
  const name = document.getElementById("reg-name").value.trim();
  const type = document.getElementById("reg-type").value;
  const accNo = document.getElementById("reg-accno").value.trim();
  const balance = parseFloat(document.getElementById("reg-balance").value);
  const pin = document.getElementById("reg-pin").value.trim();
  const regBtn = document.getElementById("btn-reg-submit");

  regBtn.disabled = true;
  regBtn.textContent = "Creating Account...";

  try {
    const res = await fetch(`${API_BASE}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerName: name,
        accountType: type,
        accountNumber: accNo,
        initialBalance: balance,
        pin: pin
      })
    });
    const data = await res.json();
    if (data.success) {
      currentUser = data;
      localStorage.setItem("smartpay_logged_user", JSON.stringify(data));
      showAppLayout();
      showToast(`Account created! Welcome, ${name}! 50 Coins 🪙 awarded!`, "success");
      loadUserData();
      loadAllAccounts();
      regBtn.disabled = false;
      regBtn.textContent = "Open Account & Claim 50 Coins 🪙";
      return;
    } else {
      showToast(data.message || "Registration failed", "error");
    }
  } catch (err) {
    currentUser = {
      accountNumber: accNo,
      customerName: name,
      accountType: type,
      balance: balance,
      coins: 50,
      transactions: [
        { id: "TXN" + Math.floor(Math.random() * 90000 + 10000), type: "OPENING", amount: balance, timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19), description: "Account Created" }
      ]
    };
    allAccounts.push({ accountNumber: accNo, customerName: name, accountType: type });
    localStorage.setItem("smartpay_logged_user", JSON.stringify(currentUser));
    showAppLayout();
    showToast(`Account created! 50 Welcome Coins added 🪙`, "success");
    populateBeneficiaries();
  }

  regBtn.disabled = false;
  regBtn.textContent = "Open Account & Claim 50 Coins 🪙";
}

function userLogout() {
  localStorage.removeItem("smartpay_logged_user");
  currentUser = null;
  showAuthLayout();
  showToast("Signed out successfully", "info");
}

// ==========================================
// DATA LOADING FROM RENDER
// ==========================================
async function loadUserData(showFeedback = false) {
  if (!currentUser) return;
  try {
    const res = await fetch(`${API_BASE}/account?accNo=${currentUser.accountNumber}`);
    if (res.ok) {
      const data = await res.json();
      currentUser = data;
      localStorage.setItem("smartpay_logged_user", JSON.stringify(data));
      if (showFeedback) showToast("Passbook updated from cloud", "success");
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
  if (!sel) return;
  sel.innerHTML = "";
  if (!currentUser) return;

  const others = allAccounts.filter(a => a.accountNumber !== currentUser.accountNumber);
  if (others.length === 0) {
    sel.innerHTML = `<option value="">No other accounts available</option>`;
  } else {
    others.forEach(a => {
      sel.innerHTML += `<option value="${a.accountNumber}">${a.accountNumber} - ${a.customerName} (${a.accountType})</option>`;
    });
  }
}

// ==========================================
// UI UPDATES
// ==========================================
function updateUI() {
  if (!currentUser) return;

  const coins = currentUser.coins !== undefined ? currentUser.coins : 50;
  const balance = Number(currentUser.balance || 0);
  const cleanName = (currentUser.customerName || "user").toLowerCase().replace(/[^a-z0-9]/g, '');
  const upiId = `${cleanName}@smartpay`;

  // Header
  document.getElementById("avatar-initials").textContent = getInitials(currentUser.customerName);
  document.getElementById("nav-user-name").textContent = currentUser.customerName;
  document.getElementById("nav-user-upi").textContent = upiId;
  document.getElementById("display-coins").textContent = coins;

  // Home Screen
  document.getElementById("display-balance").textContent = `₹${balance.toLocaleString("en-IN", {minimumFractionDigits: 2})}`;
  document.getElementById("display-acc-tag").textContent = `${currentUser.accountType} Account • ${currentUser.accountNumber}`;
  document.getElementById("strip-upi-text").textContent = upiId;

  // Balance Popup
  document.getElementById("popup-balance-amount").textContent = `₹${balance.toLocaleString("en-IN", {minimumFractionDigits: 2})}`;
  document.getElementById("popup-acc-details").textContent = `${currentUser.accountNumber} • ${currentUser.accountType} Account`;
}

function getInitials(name) {
  if (!name) return "SP";
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.substring(0, 2).toUpperCase();
}

// ==========================================
// PASSBOOK RENDERING & FILTERING
// ==========================================
function filterPassbook(filter, btn) {
  currentHistoryFilter = filter;
  document.querySelectorAll(".filter-pill").forEach(p => p.classList.remove("active"));
  if (btn) btn.classList.add("active");
  renderPassbook();
}

function renderPassbook() {
  const container = document.getElementById("passbook-list");
  if (!container) return;
  container.innerHTML = "";

  const txns = (currentUser && currentUser.transactions) ? currentUser.transactions : [];
  let filtered = txns;

  if (currentHistoryFilter === "CREDIT") {
    filtered = txns.filter(t => t.type.includes("DEPOSIT") || t.type.includes("IN") || t.type.includes("OPENING") || t.type.includes("REWARD"));
  } else if (currentHistoryFilter === "DEBIT") {
    filtered = txns.filter(t => t.type.includes("WITHDRAW") || t.type.includes("OUT") || t.type.includes("TRANSFER"));
  }

  if (filtered.length === 0) {
    container.innerHTML = "<p style='color:#64748b;font-size:0.85rem;text-align:center;padding:2rem;'>No transactions recorded yet.</p>";
    return;
  }

  filtered.forEach(t => {
    const isCredit = t.type.includes("DEPOSIT") || t.type.includes("IN") || t.type.includes("OPENING") || t.type.includes("REWARD");
    const item = document.createElement("div");
    item.className = "history-item-row";
    item.innerHTML = `
      <div class="history-item-left">
        <div class="tx-bullet ${isCredit ? 'in' : 'out'}">
          ${isCredit ? '↓' : '↑'}
        </div>
        <div>
          <div class="tx-name">${t.type.replace('_', ' ')}</div>
          <div class="tx-date">${t.timestamp} &bull; ${t.description}</div>
        </div>
      </div>
      <div class="tx-val ${isCredit ? 'in' : 'out'}">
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

  document.getElementById("rewards-coins-val").textContent = `${coins} Coins`;
  document.getElementById("rewards-cash-val").textContent = `Worth ₹${cash} in Real Cash Balance`;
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

  document.getElementById("qr-name").textContent = currentUser.customerName;
  document.getElementById("qr-upi").textContent = upiId;
  document.getElementById("qr-acc-badge").textContent = `${currentUser.accountNumber} • ${currentUser.accountType} Account`;
}

function copyUpiId() {
  const upi = document.getElementById("strip-upi-text").textContent;
  navigator.clipboard.writeText(upi);
  showToast("UPI ID copied to clipboard!", "success");
}

// ==========================================
// TRANSACTIONS: TRANSFER / DEPOSIT / WITHDRAW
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
      showToast(`Payment of ₹${amount} sent! Coins earned 🪙`, "success");
      document.getElementById("transfer-amount").value = "";
      document.getElementById("transfer-note").value = "";
      loadUserData();
      navigateTo("home");
      btn.disabled = false;
      btn.textContent = "Pay Securely";
      return;
    } else {
      showToast(data.message || "Transfer failed", "error");
    }
  } catch (err) {
    if (currentUser.balance < amount) {
      showToast("Insufficient Balance!", "error");
      btn.disabled = false;
      btn.textContent = "Pay Securely";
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
    navigateTo("home");
  }

  btn.disabled = false;
  btn.textContent = "Pay Securely";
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
      showToast("Insufficient Balance for cash out!", "error");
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

// Modal Helpers
function openDepositModal() {
  document.getElementById("modal-deposit").classList.add("active");
}

function openWithdrawModal() {
  document.getElementById("modal-withdraw").classList.add("active");
}

function openBalanceModal() {
  updateUI();
  document.getElementById("modal-balance").classList.add("active");
}

function openBillModal(biller) {
  showToast(`Initiating payment for ${biller}...`, "info");
  setTimeout(() => navigateTo("send"), 500);
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove("active");
}

function showToast(msg, type = "success") {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.className = `toast ${type}`;
  t.style.display = "block";
  setTimeout(() => { t.style.display = "none"; }, 3500);
}
