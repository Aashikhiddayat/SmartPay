// SmartPay Frontend Client Application
// Communicates with Render Java Backend (https://smartpay-59lg.onrender.com)
// With fallback to local simulation if offline / backend sleeping

const API_BASE = "https://smartpay-59lg.onrender.com/api";

// Active user session state (null when not logged in)
let currentUser = null;

// Available beneficiary accounts
let allAccounts = [
  { accountNumber: "SB-1001", customerName: "Rahul Sharma", accountType: "SAVINGS" },
  { accountNumber: "CA-2001", customerName: "Priya Verma", accountType: "CURRENT" }
];

// App Initialization
document.addEventListener("DOMContentLoaded", () => {
  const saved = localStorage.getItem("smartpay_logged_user");
  if (saved) {
    try {
      currentUser = JSON.parse(saved);
      showDashboardView();
      loadUserData();
      loadAllAccounts();
    } catch (e) {
      showAuthView();
    }
  } else {
    showAuthView();
  }
});

// View Switching
function showAuthView() {
  document.getElementById("view-auth").classList.remove("hidden");
  document.getElementById("view-dashboard").classList.add("hidden");
  closeAllModals();
}

function showDashboardView() {
  document.getElementById("view-auth").classList.add("hidden");
  document.getElementById("view-dashboard").classList.remove("hidden");
  updateUI();
}

function switchAuthTab(tab) {
  const loginForm = document.getElementById("form-login");
  const regForm = document.getElementById("form-register");
  const loginBtn = document.getElementById("tab-btn-login");
  const regBtn = document.getElementById("tab-btn-register");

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

// Quick Fill for Demo
function quickFill(acc, pin) {
  document.getElementById("auth-accno").value = acc;
  document.getElementById("auth-pin").value = pin;
  switchAuthTab("login");
}

// User Sign In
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
      showDashboardView();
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
    // Offline / Render waking up simulation
    if (accNo === "SB-1001" && pin === "1234") {
      currentUser = {
        accountNumber: "SB-1001",
        customerName: "Rahul Sharma",
        accountType: "SAVINGS",
        balance: 25000,
        coins: 50,
        transactions: [
          { id: "TXN10001", type: "OPENING", amount: 25000, timestamp: "2026-11-20 10:00:00", description: "Initial Deposit" }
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
          { id: "TXN10002", type: "OPENING", amount: 65000, timestamp: "2026-11-20 11:30:00", description: "Initial Deposit" }
        ]
      };
    } else {
      showToast("Invalid credentials. Please try demo accounts below.", "error");
      submitBtn.disabled = false;
      submitBtn.textContent = "Sign In to SmartPay";
      return;
    }

    localStorage.setItem("smartpay_logged_user", JSON.stringify(currentUser));
    showDashboardView();
    showToast(`Signed in as ${currentUser.customerName}`, "success");
    populateBeneficiaries();
  }

  submitBtn.disabled = false;
  submitBtn.textContent = "Sign In to SmartPay";
}

// User Register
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
      showDashboardView();
      showToast(`Account created! Welcome, ${name}! 50 Coins 🪙 awarded!`, "success");
      loadUserData();
      loadAllAccounts();
      regBtn.disabled = false;
      regBtn.textContent = "Open Account & Claim 50 Coins 🪙";
      return;
    } else {
      showToast(data.message || "Could not create account", "error");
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
    showDashboardView();
    showToast(`Account created! 50 Welcome Coins added 🪙`, "success");
    populateBeneficiaries();
  }

  regBtn.disabled = false;
  regBtn.textContent = "Open Account & Claim 50 Coins 🪙";
}

// User Sign Out
function userLogout() {
  localStorage.removeItem("smartpay_logged_user");
  currentUser = null;
  closeAllModals();
  showAuthView();
  showToast("Logged out successfully", "info");
}

// Load Account & Passbook Data from Render
async function loadUserData() {
  if (!currentUser) return;
  try {
    const res = await fetch(`${API_BASE}/account?accNo=${currentUser.accountNumber}`);
    if (res.ok) {
      const data = await res.json();
      currentUser = data;
      localStorage.setItem("smartpay_logged_user", JSON.stringify(data));
    }
  } catch (err) {}
  updateUI();
}

// Load Beneficiary Accounts
async function loadAllAccounts() {
  try {
    const res = await fetch(`${API_BASE}/accounts`);
    if (res.ok) {
      allAccounts = await res.json();
    }
  } catch (err) {}
  populateBeneficiaries();
}

// Populate Beneficiary Dropdown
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

// Update UI
function updateUI() {
  if (!currentUser) return;

  const coins = currentUser.coins !== undefined ? currentUser.coins : 50;
  const balance = Number(currentUser.balance || 0);

  document.getElementById("display-coins").textContent = coins;
  document.getElementById("avatar-initials").textContent = getInitials(currentUser.customerName);
  
  const cleanName = (currentUser.customerName || "user").toLowerCase().replace(/[^a-z0-9]/g, '');
  const upiId = `${cleanName}@smartpay`;
  document.getElementById("display-upi-id").textContent = upiId;

  document.getElementById("modal-balance-display").textContent = `₹${balance.toLocaleString("en-IN", {minimumFractionDigits: 2})}`;
  document.getElementById("modal-acc-details").textContent = `${currentUser.accountNumber} • ${currentUser.accountType} Account`;

  // Profile modal data
  document.getElementById("profile-avatar").textContent = getInitials(currentUser.customerName);
  document.getElementById("profile-name").textContent = currentUser.customerName;
  document.getElementById("profile-upi-text").textContent = upiId;
  document.getElementById("profile-accno").textContent = currentUser.accountNumber;
  document.getElementById("profile-acctype").textContent = `${currentUser.accountType} Account`;
  document.getElementById("profile-bal").textContent = `₹${balance.toLocaleString("en-IN", {minimumFractionDigits: 2})}`;
  document.getElementById("profile-coins").textContent = `🪙 ${coins} Coins`;
}

function getInitials(name) {
  if (!name) return "SP";
  const parts = name.trim().split(/\s+/);
  return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.substring(0, 2).toUpperCase();
}

// Modals Handling
function openPaymentModal(action) {
  if (!currentUser) { showAuthView(); return; }
  document.querySelectorAll(".modal-form").forEach(f => f.classList.add("hidden"));
  const modal = document.getElementById("modal-payment");
  const title = document.getElementById("modal-title");

  if (action === "transfer") {
    title.textContent = "Send Money (UPI / Account)";
    document.getElementById("form-transfer").classList.remove("hidden");
  } else if (action === "deposit") {
    title.textContent = "Add Money to Balance";
    document.getElementById("form-deposit").classList.remove("hidden");
  } else if (action === "withdraw") {
    title.textContent = "Withdraw Cash / Payout";
    document.getElementById("form-withdraw").classList.remove("hidden");
  }
  modal.classList.add("active");
}

function checkBalanceAction() {
  if (!currentUser) { showAuthView(); return; }
  updateUI();
  document.getElementById("modal-balance").classList.add("active");
}

function togglePassbookModal() {
  if (!currentUser) { showAuthView(); return; }
  renderPassbook();
  document.getElementById("modal-passbook").classList.add("active");
}

function openProfileModal() {
  if (!currentUser) { showAuthView(); return; }
  updateUI();
  document.getElementById("modal-profile").classList.add("active");
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove("active");
}

function closeAllModals() {
  document.querySelectorAll(".modal-overlay").forEach(m => m.classList.remove("active"));
}

// Execute Fund Transfer
async function executeTransfer(e) {
  e.preventDefault();
  if (!currentUser) { showAuthView(); return; }

  const toAcc = document.getElementById("transfer-to-account").value;
  const amount = parseFloat(document.getElementById("transfer-amount").value);

  if (!toAcc) {
    showToast("Please select a beneficiary account", "error");
    return;
  }

  try {
    const res = await fetch(`${API_BASE}/transfer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fromAccount: currentUser.accountNumber, toAccount: toAcc, amount: amount })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Payment of ₹${amount} sent! You earned reward coins! 🪙`, "success");
      closeModal("modal-payment");
      loadUserData();
      return;
    } else {
      showToast(data.message || "Transfer failed", "error");
    }
  } catch (err) {
    if (currentUser.balance < amount) {
      showToast("Insufficient Balance!", "error");
      return;
    }
    currentUser.balance -= amount;
    currentUser.coins = (currentUser.coins || 50) + Math.max(5, Math.floor(amount / 100) * 2);
    if (!currentUser.transactions) currentUser.transactions = [];
    currentUser.transactions.unshift({
      id: "TRF" + Math.floor(Math.random() * 90000 + 10000),
      type: "TRANSFER_OUT",
      amount: amount,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      description: `Sent to ${toAcc}`
    });
    localStorage.setItem("smartpay_logged_user", JSON.stringify(currentUser));
    showToast(`Payment of ₹${amount} sent! Coins awarded 🪙`, "success");
    closeModal("modal-payment");
    updateUI();
  }
}

// Execute Deposit
async function executeDeposit(e) {
  e.preventDefault();
  if (!currentUser) { showAuthView(); return; }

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
      closeModal("modal-payment");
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
      description: "Added money"
    });
    localStorage.setItem("smartpay_logged_user", JSON.stringify(currentUser));
    showToast(`Added ₹${amount} to your balance`, "success");
    closeModal("modal-payment");
    updateUI();
  }
}

// Execute Withdrawal
async function executeWithdraw(e) {
  e.preventDefault();
  if (!currentUser) { showAuthView(); return; }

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
      closeModal("modal-payment");
      loadUserData();
      return;
    } else {
      showToast(data.message || "Withdrawal failed", "error");
    }
  } catch (err) {
    if (currentUser.balance < amount) {
      showToast("Insufficient Balance for withdrawal!", "error");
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
    closeModal("modal-payment");
    updateUI();
  }
}

// Render Passbook Transactions
function renderPassbook() {
  const container = document.getElementById("passbook-list");
  container.innerHTML = "";

  const txns = (currentUser && currentUser.transactions) ? currentUser.transactions : [];
  if (txns.length === 0) {
    container.innerHTML = "<p style='text-align:center;color:#64748b;padding:1.5rem;'>No payment history yet.</p>";
    return;
  }

  txns.forEach(t => {
    const isCredit = t.type.includes("DEPOSIT") || t.type.includes("IN") || t.type.includes("OPENING");
    const item = document.createElement("div");
    item.className = "history-item";
    item.innerHTML = `
      <div>
        <div class="tx-title">${t.type.replace('_', ' ')}</div>
        <div class="tx-sub">${t.timestamp} • ${t.description}</div>
      </div>
      <div class="${isCredit ? 'tx-green' : 'tx-red'}">
        ${isCredit ? '+' : '-'}₹${Number(t.amount).toLocaleString("en-IN", {minimumFractionDigits: 2})}
      </div>
    `;
    container.appendChild(item);
  });
}

// Rewards details popup
function showRewardDetails() {
  if (!currentUser) return;
  const coins = currentUser.coins !== undefined ? currentUser.coins : 50;
  const cash = (coins / 10).toFixed(2);
  alert(`🪙 SmartPay Rewards Hub\n\nYou have ${coins} Coins!\nCashback Equivalent: ₹${cash}\n\n• Earn 2 coins on every ₹100 transferred\n• Welcome bonus: 50 coins\n• 10 coins = ₹1 cashback`);
}

function showNotifications() {
  showToast("No new alerts. Your payments are protected.", "info");
}

function showQrModal() {
  const upi = document.getElementById('display-upi-id').textContent;
  alert(`UPI QR Code\n\nScan to pay: ${upi}`);
}

function copyUpiId() {
  const upi = document.getElementById("display-upi-id").textContent;
  navigator.clipboard.writeText(upi);
  showToast("UPI ID copied to clipboard!", "success");
}

function quickBillPay(biller) {
  showToast(`Initiating payment for ${biller}...`, "info");
  setTimeout(() => openPaymentModal("transfer"), 600);
}

function showToast(msg, type = "success") {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.className = `toast ${type}`;
  t.style.display = "block";
  setTimeout(() => { t.style.display = "none"; }, 3500);
}

function navSwitch(el) {
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));
  el.classList.add("active");
}
