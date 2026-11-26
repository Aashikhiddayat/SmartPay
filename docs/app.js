// SmartPay Frontend Client Application
// Communicates with Render Java Backend (https://smartpay-59lg.onrender.com)
// With fallback to local simulation if offline

const API_BASE = "https://smartpay-59lg.onrender.com/api";

// Active user session state
let currentUser = {
  accountNumber: "SB-1001",
  customerName: "Rahul Sharma",
  accountType: "SAVINGS",
  balance: 25000.00,
  coins: 50,
  transactions: [
    { id: "TXN10001", type: "DEPOSIT", amount: 25000.00, timestamp: "2026-11-20 10:15:00", description: "Initial Account Deposit" }
  ]
};

// Available beneficiary accounts
let allAccounts = [
  { accountNumber: "SB-1001", customerName: "Rahul Sharma", accountType: "SAVINGS" },
  { accountNumber: "CA-2001", customerName: "Priya Verma", accountType: "CURRENT" }
];

document.addEventListener("DOMContentLoaded", () => {
  loadUserData();
  loadAllAccounts();
});

// Load user data from Render API
async function loadUserData() {
  try {
    const res = await fetch(`${API_BASE}/account?accNo=${currentUser.accountNumber}`);
    if (res.ok) {
      const data = await res.json();
      currentUser = data;
    }
  } catch (err) {
    // Uses active state
  }
  updateUI();
}

// Load beneficiary accounts
async function loadAllAccounts() {
  try {
    const res = await fetch(`${API_BASE}/accounts`);
    if (res.ok) {
      allAccounts = await res.json();
    }
  } catch (err) {}
  populateBeneficiaries();
}

// Update UI components
function updateUI() {
  document.getElementById("display-coins").textContent = currentUser.coins || 50;
  document.getElementById("avatar-initials").textContent = getInitials(currentUser.customerName);
  document.getElementById("display-upi-id").textContent = `${currentUser.customerName.toLowerCase().replace(' ', '')}@smartpay`;
  document.getElementById("modal-balance-display").textContent = `₹${Number(currentUser.balance).toLocaleString("en-IN", {minimumFractionDigits: 2})}`;
  document.getElementById("modal-acc-details").textContent = `${currentUser.accountNumber} • ${currentUser.accountType} Account`;
}

function getInitials(name) {
  if (!name) return "SP";
  const parts = name.split(" ");
  return parts.length > 1 ? (parts[0][0] + parts[1][0]).toUpperCase() : name.substring(0, 2).toUpperCase();
}

function populateBeneficiaries() {
  const sel = document.getElementById("transfer-to-account");
  sel.innerHTML = "";
  allAccounts.forEach(a => {
    if (a.accountNumber !== currentUser.accountNumber) {
      sel.innerHTML += `<option value="${a.accountNumber}">${a.accountNumber} - ${a.customerName} (${a.accountType})</option>`;
    }
  });
}

// Modals Handling
function openPaymentModal(action) {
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
  document.getElementById("modal-balance").classList.add("active");
}

function togglePassbookModal() {
  renderPassbook();
  document.getElementById("modal-passbook").classList.add("active");
}

function toggleAuthModal() {
  document.getElementById("modal-auth").classList.add("active");
}

function closeModal(id) {
  document.getElementById(id).classList.remove("active");
}

// Execute Fund Transfer
async function executeTransfer(e) {
  e.preventDefault();
  const toAcc = document.getElementById("transfer-to-account").value;
  const amount = parseFloat(document.getElementById("transfer-amount").value);

  try {
    const res = await fetch(`${API_BASE}/transfer`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fromAccount: currentUser.accountNumber, toAccount: toAcc, amount: amount })
    });
    const data = await res.json();
    if (data.success) {
      showToast(`Payment of ₹${amount} sent! You earned reward coins!`, "success");
      closeModal("modal-payment");
      loadUserData();
      return;
    } else {
      showToast(data.message, "error");
    }
  } catch (err) {
    // Fallback simulation
    if (currentUser.balance < amount) {
      showToast("Insufficient Balance!", "error");
      return;
    }
    currentUser.balance -= amount;
    currentUser.coins = (currentUser.coins || 50) + Math.max(5, Math.floor(amount / 100) * 2);
    currentUser.transactions.unshift({
      id: "TRF" + Math.floor(Math.random() * 90000 + 10000),
      type: "TRANSFER_OUT",
      amount: amount,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      description: `Sent to ${toAcc}`
    });
    showToast(`Payment of ₹${amount} sent! +coins awarded`, "success");
    closeModal("modal-payment");
    updateUI();
  }
}

// Execute Deposit
async function executeDeposit(e) {
  e.preventDefault();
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
    currentUser.transactions.unshift({
      id: "TXN" + Math.floor(Math.random() * 90000 + 10000),
      type: "DEPOSIT",
      amount: amount,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      description: "Added money"
    });
    showToast(`Added ₹${amount} to your balance`, "success");
    closeModal("modal-payment");
    updateUI();
  }
}

// Execute Withdrawal
async function executeWithdraw(e) {
  e.preventDefault();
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
      showToast(data.message, "error");
    }
  } catch (err) {
    if (currentUser.balance < amount) {
      showToast("Insufficient Balance for withdrawal!", "error");
      return;
    }
    currentUser.balance -= amount;
    currentUser.transactions.unshift({
      id: "TXN" + Math.floor(Math.random() * 90000 + 10000),
      type: "WITHDRAW",
      amount: amount,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      description: "Cash withdrawal"
    });
    showToast(`Withdrawn ₹${amount} successfully`, "success");
    closeModal("modal-payment");
    updateUI();
  }
}

// Render Passbook Transactions
function renderPassbook() {
  const container = document.getElementById("passbook-list");
  container.innerHTML = "";

  const txns = currentUser.transactions || [];
  if (txns.length === 0) {
    container.innerHTML = "<p style='text-align:center;color:#64748b;padding:1rem;'>No payment history yet.</p>";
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

// User Sign In
async function executeLogin(e) {
  e.preventDefault();
  const accNo = document.getElementById("auth-accno").value;
  const pin = document.getElementById("auth-pin").value;

  try {
    const res = await fetch(`${API_BASE}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ accountNumber: accNo, pin: pin })
    });
    const data = await res.json();
    if (data.success) {
      currentUser = data;
      closeModal("modal-auth");
      showToast(`Welcome back, ${data.customerName}!`, "success");
      loadUserData();
      populateBeneficiaries();
      return;
    } else {
      showToast(data.message, "error");
    }
  } catch (err) {
    if (accNo === "SB-1001" && pin === "1234") {
      currentUser = { accountNumber: "SB-1001", customerName: "Rahul Sharma", accountType: "SAVINGS", balance: 25000, coins: 50 };
    } else if (accNo === "CA-2001" && pin === "5678") {
      currentUser = { accountNumber: "CA-2001", customerName: "Priya Verma", accountType: "CURRENT", balance: 65000, coins: 80 };
    } else {
      showToast("Invalid credentials", "error");
      return;
    }
    closeModal("modal-auth");
    showToast(`Signed in as ${currentUser.customerName}`, "success");
    updateUI();
    populateBeneficiaries();
  }
}

// Rewards details popup
function showRewardDetails() {
  const coins = currentUser.coins || 50;
  const cash = (coins / 10).toFixed(2);
  alert(`🪙 Rewards Hub\n\nYou have ${coins} Coins!\nCashback Equivalent: ₹${cash}\n\nEarn 2 coins on every ₹100 transferred.`);
}

function showNotifications() {
  showToast("No new alerts. Your payments are protected.", "info");
}

function showQrModal() {
  alert(`UPI QR Code\n\nScan to pay: ${document.getElementById('display-upi-id').textContent}`);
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

function quickFill(acc, pin) {
  document.getElementById("auth-accno").value = acc;
  document.getElementById("auth-pin").value = pin;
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
