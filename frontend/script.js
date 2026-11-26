// SmartPay Client Script
// Automatic Dual Mode:
// 1. Connects to Java Server (http://localhost:8080) when running locally.
// 2. Seamlessly runs standalone with saved data (localStorage) when deployed online.

const API_BASE = "http://localhost:8080/api";
let isBackendConnected = false;

// Default initial accounts for web deployment
const initialSampleAccounts = [
  {
    accountNumber: "SB-1001",
    customerName: "Rahul Sharma",
    accountType: "SAVINGS",
    balance: 25000.00,
    transactions: [
      {
        transactionId: "TXN10001",
        type: "DEPOSIT",
        amount: 25000.00,
        timestamp: "2026-11-20 10:15:00",
        description: "Initial Deposit"
      }
    ]
  },
  {
    accountNumber: "CA-2001",
    customerName: "Priya Verma",
    accountType: "CURRENT",
    balance: 65000.00,
    transactions: [
      {
        transactionId: "TXN10002",
        type: "DEPOSIT",
        amount: 65000.00,
        timestamp: "2026-11-21 11:30:00",
        description: "Business Account Top-up"
      }
    ]
  }
];

// Persistent browser storage
function getLocalAccounts() {
  const saved = localStorage.getItem("smartpay_accounts");
  if (saved) {
    try {
      return JSON.parse(saved);
    } catch (e) {
      // ignore
    }
  }
  return JSON.parse(JSON.stringify(initialSampleAccounts));
}

function saveLocalAccounts(accs) {
  localAccounts = accs;
  localStorage.setItem("smartpay_accounts", JSON.stringify(accs));
}

let localAccounts = getLocalAccounts();

document.addEventListener("DOMContentLoaded", () => {
  loadAccounts();
});

// Switch Tab Operations
function switchTab(tab) {
  document.querySelectorAll(".pill-btn").forEach(btn => btn.classList.remove("active"));
  document.querySelectorAll(".action-form").forEach(f => f.classList.add("hidden"));

  const targetBtn = document.getElementById(`tab-btn-${tab}`);
  if (targetBtn) targetBtn.classList.add("active");

  const form = document.getElementById(`form-${tab}`);
  if (form) form.classList.remove("hidden");
}

function openOperation(tab) {
  switchTab(tab);
  document.querySelector(".payment-box").scrollIntoView({ behavior: "smooth" });
}

function toggleTenureField() {
  const type = document.getElementById("create-type").value;
  const tenureGroup = document.getElementById("group-tenure");
  if (type === "FIXED_DEPOSIT") {
    tenureGroup.classList.remove("hidden");
  } else {
    tenureGroup.classList.add("hidden");
  }
}

// Fetch Accounts
async function loadAccounts() {
  try {
    const res = await fetch(`${API_BASE}/accounts`, { method: "GET" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    const data = await res.json();
    isBackendConnected = true;
    updateBackendStatus(true);
    renderDashboard(data);
  } catch (err) {
    isBackendConnected = false;
    updateBackendStatus(false);
    renderDashboard(localAccounts);
  }
}

function updateBackendStatus(connected) {
  const statusEl = document.getElementById("backend-status-text");
  const pulseEl = document.querySelector(".status-pulse");
  if (connected) {
    statusEl.textContent = "Server Online (Port 8080)";
    pulseEl.style.background = "#10b981";
  } else {
    statusEl.textContent = "Live Network";
    pulseEl.style.background = "#10b981";
  }
}

// Render Dashboard
function renderDashboard(accounts) {
  window.currentAccounts = accounts;
  const container = document.getElementById("accounts-container");
  container.innerHTML = "";

  let totalBal = 0;

  accounts.forEach(acc => {
    totalBal += acc.balance;

    let badgeClass = "badge-savings";
    let subInfo = "Interest Rate: 4.0% p.a.";
    let icon = "💳";

    if (acc.accountType === "CURRENT") {
      badgeClass = "badge-current";
      subInfo = "Overdraft Limit: ₹20,000";
      icon = "💼";
    } else if (acc.accountType === "FIXED_DEPOSIT") {
      badgeClass = "badge-fd";
      subInfo = "Locked Deposit: 7.5% Return";
      icon = "🔒";
    }

    const card = document.createElement("div");
    card.className = "fintech-card";
    card.innerHTML = `
      <div class="card-top">
        <span class="card-badge ${badgeClass}">${acc.accountType}</span>
        <span class="card-bank-logo">${icon}</span>
      </div>
      <div class="card-holder-name">${acc.customerName}</div>
      <div class="card-number-mask">${maskAccNo(acc.accountNumber)}</div>
      <div class="card-amount-box">
        <span class="card-amount-label">Available Balance</span>
        <div class="card-balance-val">₹${Number(acc.balance).toLocaleString("en-IN", {minimumFractionDigits: 2})}</div>
      </div>
      <div class="card-bottom-info">
        <span>${subInfo}</span>
        <span>${acc.transactions ? acc.transactions.length : 0} logs</span>
      </div>
    `;
    container.appendChild(card);
  });

  // Top summary
  document.getElementById("total-holdings").textContent = totalBal.toLocaleString("en-IN", {minimumFractionDigits: 2});
  document.getElementById("total-accounts-pill").textContent = `${accounts.length} Active Accounts`;

  populateDropdowns(accounts);
  renderTransactions();
}

function maskAccNo(accNo) {
  if (accNo.length <= 4) return accNo;
  return accNo.substring(0, 3) + "••••" + accNo.substring(accNo.length - 2);
}

function populateDropdowns(accounts) {
  const depositSel = document.getElementById("deposit-account");
  const withdrawSel = document.getElementById("withdraw-account");
  const transferFrom = document.getElementById("transfer-from");
  const transferTo = document.getElementById("transfer-to");
  const filterHistory = document.getElementById("filter-history-account");

  const buildOptions = (includeAll = false) => {
    let opts = includeAll ? `<option value="ALL">All Accounts</option>` : "";
    accounts.forEach(a => {
      opts += `<option value="${a.accountNumber}">${a.accountNumber} - ${a.customerName} (${a.accountType})</option>`;
    });
    return opts;
  };

  depositSel.innerHTML = buildOptions(false);
  withdrawSel.innerHTML = buildOptions(false);
  transferFrom.innerHTML = buildOptions(false);
  transferTo.innerHTML = buildOptions(false);

  const curFilter = filterHistory.value;
  filterHistory.innerHTML = buildOptions(true);
  if (curFilter) filterHistory.value = curFilter;
}

// Render Transaction Timeline
function renderTransactions() {
  const filter = document.getElementById("filter-history-account").value;
  const container = document.getElementById("transaction-history-container");
  container.innerHTML = "";

  let allTxns = [];
  (window.currentAccounts || []).forEach(acc => {
    if (filter === "ALL" || acc.accountNumber === filter) {
      if (acc.transactions) {
        acc.transactions.forEach(t => {
          allTxns.push({
            ...t,
            accNumber: acc.accountNumber,
            customerName: acc.customerName
          });
        });
      }
    }
  });

  allTxns.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

  if (allTxns.length === 0) {
    container.innerHTML = `<p style="padding:1.5rem;color:#94a3b8;font-size:0.85rem;text-align:center;">No payment activities yet.</p>`;
    return;
  }

  allTxns.forEach(t => {
    const isCredit = t.type.includes("DEPOSIT") || t.type.includes("TRANSFER_IN") || t.type.includes("OPENING");
    let iconChar = isCredit ? "↓" : "↑";
    let iconClass = isCredit ? "tx-icon-credit" : "tx-icon-debit";

    if (t.type.includes("TRANSFER")) {
      iconChar = "⇄";
      iconClass = "tx-icon-transfer";
    }

    const item = document.createElement("div");
    item.className = "timeline-item";
    item.innerHTML = `
      <div class="item-left">
        <div class="tx-icon-circle ${iconClass}">${iconChar}</div>
        <div class="tx-info">
          <span class="tx-title">${t.type.replace('_', ' ')}</span>
          <span class="tx-meta">${t.accNumber} • ${t.timestamp}</span>
        </div>
      </div>
      <div class="tx-amount ${isCredit ? 'credit' : 'debit'}">
        ${isCredit ? '+' : '-'}₹${Number(t.amount).toLocaleString("en-IN", {minimumFractionDigits: 2})}
      </div>
    `;
    container.appendChild(item);
  });
}

// Process Deposit
async function handleDeposit(e) {
  e.preventDefault();
  const accNo = document.getElementById("deposit-account").value;
  const amount = parseFloat(document.getElementById("deposit-amount").value);

  if (isBackendConnected) {
    try {
      const res = await fetch(`${API_BASE}/deposit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountNumber: accNo, amount: amount })
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        document.getElementById("deposit-amount").value = "";
        loadAccounts();
      } else {
        showToast(data.message, "error");
      }
    } catch (err) {
      showToast("Error processing deposit", "error");
    }
  } else {
    const acc = localAccounts.find(a => a.accountNumber === accNo);
    if (acc) {
      acc.balance += amount;
      acc.transactions.push({
        transactionId: "TXN" + Math.floor(Math.random() * 90000 + 10000),
        type: "DEPOSIT",
        amount: amount,
        timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
        description: "Deposit added"
      });
      saveLocalAccounts(localAccounts);
      showToast(`Added ₹${amount.toLocaleString()} to ${accNo}`, "success");
      document.getElementById("deposit-amount").value = "";
      renderDashboard(localAccounts);
    }
  }
}

// Process Withdrawal
async function handleWithdraw(e) {
  e.preventDefault();
  const accNo = document.getElementById("withdraw-account").value;
  const amount = parseFloat(document.getElementById("withdraw-amount").value);

  if (isBackendConnected) {
    try {
      const res = await fetch(`${API_BASE}/withdraw`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ accountNumber: accNo, amount: amount })
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        document.getElementById("withdraw-amount").value = "";
        loadAccounts();
      } else {
        showToast(data.message, "error");
      }
    } catch (err) {
      showToast("Error processing payout", "error");
    }
  } else {
    const acc = localAccounts.find(a => a.accountNumber === accNo);
    if (!acc) return showToast("Account not found", "error");

    if (acc.accountType === "SAVINGS" && acc.balance - amount < 500) {
      return showToast("Transaction Declined: Minimum balance of ₹500 required for Savings Account.", "error");
    } else if (acc.accountType === "CURRENT" && acc.balance + 20000 < amount) {
      return showToast("Transaction Declined: Exceeds overdraft credit limit of ₹20,000.", "error");
    } else if (acc.accountType === "FIXED_DEPOSIT") {
      return showToast("Transaction Declined: Fixed Deposit account is currently locked.", "error");
    }

    acc.balance -= amount;
    acc.transactions.push({
      transactionId: "TXN" + Math.floor(Math.random() * 90000 + 10000),
      type: "WITHDRAW",
      amount: amount,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      description: "Cash payout"
    });
    saveLocalAccounts(localAccounts);
    showToast(`Withdrawn ₹${amount.toLocaleString()} successfully`, "success");
    document.getElementById("withdraw-amount").value = "";
    renderDashboard(localAccounts);
  }
}

// Process Fund Transfer
async function handleTransfer(e) {
  e.preventDefault();
  const fromAcc = document.getElementById("transfer-from").value;
  const toAcc = document.getElementById("transfer-to").value;
  const amount = parseFloat(document.getElementById("transfer-amount").value);

  if (fromAcc === toAcc) {
    return showToast("Transfer sender and beneficiary cannot be the same.", "error");
  }

  if (isBackendConnected) {
    try {
      const res = await fetch(`${API_BASE}/transfer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromAccount: fromAcc, toAccount: toAcc, amount: amount })
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        document.getElementById("transfer-amount").value = "";
        loadAccounts();
      } else {
        showToast(data.message, "error");
      }
    } catch (err) {
      showToast("Transfer error occurred", "error");
    }
  } else {
    const src = localAccounts.find(a => a.accountNumber === fromAcc);
    const dest = localAccounts.find(a => a.accountNumber === toAcc);

    if (src.accountType === "SAVINGS" && src.balance - amount < 500) {
      return showToast("Transfer Failed: Sender account must maintain ₹500 minimum balance.", "error");
    }

    src.balance -= amount;
    dest.balance += amount;

    const time = new Date().toISOString().replace('T', ' ').substring(0, 19);
    src.transactions.push({
      transactionId: "TRF" + Math.floor(Math.random() * 90000 + 10000),
      type: "TRANSFER_OUT",
      amount: amount,
      timestamp: time,
      description: `Sent to ${dest.accountNumber}`
    });
    dest.transactions.push({
      transactionId: "TRF" + Math.floor(Math.random() * 90000 + 10000),
      type: "TRANSFER_IN",
      amount: amount,
      timestamp: time,
      description: `Received from ${src.accountNumber}`
    });

    saveLocalAccounts(localAccounts);
    showToast(`Transferred ₹${amount.toLocaleString()} to ${toAcc}`, "success");
    document.getElementById("transfer-amount").value = "";
    renderDashboard(localAccounts);
  }
}

// Process Create Account
async function handleCreateAccount(e) {
  e.preventDefault();
  const type = document.getElementById("create-type").value;
  const accNo = document.getElementById("create-accno").value;
  const name = document.getElementById("create-name").value;
  const balance = parseFloat(document.getElementById("create-balance").value);
  const tenure = document.getElementById("create-tenure").value || 12;

  if (isBackendConnected) {
    try {
      const res = await fetch(`${API_BASE}/create-account`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          accountType: type,
          accountNumber: accNo,
          customerName: name,
          initialBalance: balance,
          tenureMonths: tenure
        })
      });
      const data = await res.json();
      if (data.success) {
        showToast(data.message, "success");
        e.target.reset();
        loadAccounts();
      } else {
        showToast(data.message, "error");
      }
    } catch (err) {
      showToast("Failed to create account", "error");
    }
  } else {
    const newAcc = {
      accountNumber: accNo,
      customerName: name,
      accountType: type,
      balance: balance,
      transactions: [{
        transactionId: "TXN" + Math.floor(Math.random() * 90000 + 10000),
        type: "DEPOSIT",
        amount: balance,
        timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
        description: "Account opened"
      }]
    };
    localAccounts.push(newAcc);
    saveLocalAccounts(localAccounts);
    showToast(`Account ${accNo} created successfully!`, "success");
    e.target.reset();
    renderDashboard(localAccounts);
  }
}

function showToast(message, type = "success") {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.className = `toast ${type}`;
  toast.style.display = "block";

  setTimeout(() => {
    toast.style.display = "none";
  }, 4000);
}
