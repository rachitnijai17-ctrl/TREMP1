// ================= VORTEX SYSTEM STATE =================
let state = {
    dataVersion: 2,
    user: null,
    transactions: [],
    alerts: [],
    budgets: {
        global: 0,
        savingsGoal: 0,
        categories: {
            "Food": 0,
            "Shopping": 0,
            "Entertainment": 0,
            "Transport": 0,
            "Bills": 0,
            "Other": 0
        }
    },
    settings: {
        theme: 'dark',
        alertsEnabled: true
    }
};

const API_BASE = "/api";

function getUserId() {
    return state.user && state.user.id ? state.user.id : null;
}

async function apiRequest(path, options = {}) {
    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {})
    };

    const userId = getUserId();
    if (userId) {
        headers["x-user-id"] = String(userId);
    }

    const response = await fetch(`${API_BASE}${path}`, {
        ...options,
        headers
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
        throw new Error(data.message || "Database request failed.");
    }
    return data;
}

function toDateOnly(value) {
    return String(value || "").split("T")[0];
}

function mapExpenseRow(row) {
    return {
        id: `expense-${row.id}`,
        dbId: row.id,
        type: "expense",
        amount: Number(row.amount),
        category: row.category || "Other",
        date: toDateOnly(row.expense_date),
        desc: row.title || row.notes || "Expense",
        payment_method: row.payment_method || "Cash",
        notes: row.notes || ""
    };
}

function mapIncomeRow(row) {
    return {
        id: `income-${row.id}`,
        dbId: row.id,
        type: "income",
        amount: Number(row.amount),
        category: "Other",
        date: toDateOnly(row.income_date),
        desc: row.source || "Income"
    };
}

async function loadDatabaseState() {
    if (!getUserId()) return;

    const [expensesData, incomeData, budgetsData, alertsData] = await Promise.all([
        apiRequest("/expenses"),
        apiRequest("/income"),
        apiRequest("/budgets"),
        apiRequest("/alerts")
    ]);

    const expenses = (expensesData.expenses || []).map(mapExpenseRow);
    const income = (incomeData.income || []).map(mapIncomeRow);
    state.transactions = [...expenses, ...income].sort((a, b) => new Date(b.date) - new Date(a.date));
    state.alerts = alertsData.alerts || [];

    (budgetsData.budgets || []).forEach((budget) => {
        state.budgets.categories[budget.category] = Number(budget.monthly_limit);
    });

    saveState();
}

const CATEGORIES = {
    "Food": { icon: "fa-utensils", colorClass: "category-color-1", color: "#3b82f6" },
    "Shopping": { icon: "fa-bag-shopping", colorClass: "category-color-2", color: "#8b5cf6" },
    "Entertainment": { icon: "fa-gamepad", colorClass: "category-color-3", color: "#10b981" },
    "Transport": { icon: "fa-car-side", colorClass: "category-color-4", color: "#f59e0b" },
    "Bills": { icon: "fa-file-invoice-dollar", colorClass: "category-color-5", color: "#ef4444" },
    "Other": { icon: "fa-asterisk", colorClass: "category-color-default", color: "#94a3b8" }
};

// ================= INITIALIZATION & MOCK DATA =================
document.addEventListener("DOMContentLoaded", () => {
    initApp();
});

async function initApp() {
    // Load state from localStorage
    const savedState = localStorage.getItem("vortex_state");
    if (savedState) {
        try {
            const parsedState = JSON.parse(savedState);
            if (parsedState.dataVersion !== state.dataVersion) {
                localStorage.removeItem("vortex_state");
                saveState();
            } else {
            state = {
                ...state,
                ...parsedState
            };
            state.budgets = {
                ...{
                    global: 0,
                    savingsGoal: 0,
                    categories: {
                        "Food": 0,
                        "Shopping": 0,
                        "Entertainment": 0,
                        "Transport": 0,
                        "Bills": 0,
                        "Other": 0
                    }
                },
                ...(state.budgets || {}),
                categories: {
                    ...{
                        "Food": 0,
                        "Shopping": 0,
                        "Entertainment": 0,
                        "Transport": 0,
                        "Bills": 0,
                        "Other": 0
                    },
                    ...((state.budgets && state.budgets.categories) || {})
                }
            };
            state.settings = {
                theme: 'dark',
                alertsEnabled: true,
                ...(state.settings || {})
            };
            state.transactions = Array.isArray(state.transactions) ? state.transactions : [];
            state.alerts = Array.isArray(state.alerts) ? state.alerts : [];
            }
        } catch (err) {
            console.warn("Invalid saved Vortex state. Rebuilding defaults.", err);
            localStorage.removeItem("vortex_state");
            saveState();
        }
    }

    // Apply saved theme
    if (state.settings.theme === 'light') {
        document.body.classList.add('light-mode');
        document.getElementById('settings-theme-toggle').checked = true;
        document.getElementById('theme-btn-icon').className = 'fa-solid fa-sun';
    }

    // Populate Category selectors
    populateCategorySelectors();

    // Check if user is logged in
    if (state.user) {
        try {
            await loadDatabaseState();
            showApp();
        } catch (err) {
            console.error(err);
            state.user = null;
            saveState();
            showAuth();
            showToast("Database Offline", "Please start the backend and MySQL, then sign in again.", "danger");
        }
    } else {
        showAuth();
    }
}

function saveState() {
    localStorage.setItem("vortex_state", JSON.stringify(state));
}

// Generate realistic data covering the last 30 days with synthetic spikes
function generateMockData() {
    const txs = [];
    const today = new Date();
    
    // Add periodic Incomes
    txs.push({
        id: "inc-1",
        type: "income",
        amount: 3500,
        category: "Other",
        date: formatDateRelative(today, 28),
        desc: "Monthly Scholarship Stipend"
    });
    txs.push({
        id: "inc-2",
        type: "income",
        amount: 600,
        category: "Other",
        date: formatDateRelative(today, 14),
        desc: "Part-time Tutoring"
    });

    // Populate daily standard baseline expenses
    // Food: $15 - $40 daily
    // Transport: $5 - $15 daily
    // Shopping: occasional small items
    // Entertainment: weekends
    for (let i = 29; i >= 0; i--) {
        const currentDate = formatDateRelative(today, i);
        const dayOfWeek = new Date(currentDate).getDay(); // 0 = Sun, 6 = Sat

        // Core Food
        txs.push({
            id: `food-${i}`,
            type: "expense",
            amount: parseFloat((15 + Math.random() * 20).toFixed(2)),
            category: "Food",
            date: currentDate,
            desc: "Daily Groceries"
        });

        // Transport
        if (Math.random() > 0.3) {
            txs.push({
                id: `trans-${i}`,
                type: "expense",
                amount: parseFloat((5 + Math.random() * 10).toFixed(2)),
                category: "Transport",
                date: currentDate,
                desc: "Metro fare / Uber ride"
            });
        }

        // Periodic Bills
        if (i === 25) {
            txs.push({
                id: "bill-rent",
                type: "expense",
                amount: 750,
                category: "Bills",
                date: currentDate,
                desc: "Student Housing Rent"
            });
        }
        if (i === 15) {
            txs.push({
                id: "bill-utilities",
                type: "expense",
                amount: 110,
                category: "Bills",
                date: currentDate,
                desc: "Electricity & Internet Bill"
            });
        }

        // Weekend Entertainment
        if (dayOfWeek === 5 || dayOfWeek === 6) { // Fri or Sat
            txs.push({
                id: `ent-${i}`,
                type: "expense",
                amount: parseFloat((25 + Math.random() * 30).toFixed(2)),
                category: "Entertainment",
                date: currentDate,
                desc: "Weekend Movie & Snacks"
            });
        }
    }

    // Let's inject 3 noticeable SPENDING SPIKES for analytics
    // Spike 1: 22 days ago - Major Shopping spree (e.g. buying a watch/tablet)
    txs.push({
        id: "spike-shopping-1",
        type: "expense",
        amount: 320.00,
        category: "Shopping",
        date: formatDateRelative(today, 22),
        desc: "Synthesized Spike: Premium Gadget Upgrade"
    });

    // Spike 2: 12 days ago - Concert tickets & dining with friends
    txs.push({
        id: "spike-ent-2",
        type: "expense",
        amount: 210.50,
        category: "Entertainment",
        date: formatDateRelative(today, 12),
        desc: "Synthesized Spike: Live Concert Tickets"
    });

    // Spike 3: 4 days ago - Bulk grocery delivery + high end restaurant
    txs.push({
        id: "spike-food-3",
        type: "expense",
        amount: 185.00,
        category: "Food",
        date: formatDateRelative(today, 4),
        desc: "Synthesized Spike: Luxury Dinner Night"
    });

    state.transactions = txs.sort((a,b) => new Date(b.date) - new Date(a.date));
}

function formatDateRelative(baseDate, daysAgo) {
    const d = new Date(baseDate);
    d.setDate(baseDate.getDate() - daysAgo);
    return d.toISOString().split('T')[0];
}

function resetToMockData() {
    if (confirm("Clear local UI data and reset all visible values to zero?")) {
        localStorage.removeItem("vortex_state");
        state.user = null;
        state.transactions = [];
        state.alerts = [];
        state.budgets = {
            global: 0,
            savingsGoal: 0,
            categories: {
                "Food": 0,
                "Shopping": 0,
                "Entertainment": 0,
                "Transport": 0,
                "Bills": 0,
                "Other": 0
            }
        };
        saveState();
        initApp();
        showToast("Success", "UI values reset to zero.", "success");
    }
}

// ================= VIEW NAVIGATION (SPA ROUTER) =================
function showAuth() {
    document.getElementById("auth-view").style.display = "flex";
    document.getElementById("app-dashboard-layout").style.display = "none";
    document.getElementById("app-fab").style.display = "none";
}

function showApp() {
    document.getElementById("auth-view").style.display = "none";
    document.getElementById("app-dashboard-layout").style.display = "flex";
    document.getElementById("app-fab").style.display = "flex";
    
    // Update profile display names
    updateProfileDisplays();

    // Default view: Dashboard
    switchView('dashboard');
}

function toggleAuthForms(toLogin) {
    if (toLogin) {
        document.getElementById("login-form-section").style.display = "block";
        document.getElementById("signup-form-section").style.display = "none";
    } else {
        document.getElementById("login-form-section").style.display = "none";
        document.getElementById("signup-form-section").style.display = "block";
    }
}

function switchView(viewName) {
    // Hide all views
    const views = document.querySelectorAll(".view-section");
    views.forEach(v => v.classList.remove("active"));

    // Deactivate all sidebar tabs
    const tabs = document.querySelectorAll(".sidebar-item");
    tabs.forEach(t => t.classList.remove("active"));

    // Activate the select view
    const activeView = document.getElementById(`view-${viewName}`);
    if (activeView) activeView.classList.add("active");

    const activeTab = document.getElementById(`menu-${viewName === 'dashboard' ? 'dashboard' : viewName === 'add-transaction' ? 'transactions' : viewName}`);
    if (activeTab) activeTab.classList.add("active");

    // Set page header title
    const titles = {
        'dashboard': 'Dashboard Command Center',
        'add-transaction': 'Log New Transaction Record',
        'analytics': 'Advanced Analytics & Spike Detection',
        'budgets': 'Threshold Budget Setup',
        'settings': 'System Settings'
    };
    document.getElementById("page-title").textContent = titles[viewName] || 'Vortex Console';

    // Populate data depending on the current view
    if (viewName === 'dashboard') {
        renderDashboardView();
    } else if (viewName === 'add-transaction') {
        // Reset and prefill date to today
        document.getElementById("form-date").value = new Date().toISOString().split('T')[0];
        setFormType('expense', false);
    } else if (viewName === 'analytics') {
        renderAnalyticsView();
    } else if (viewName === 'budgets') {
        renderBudgetsView();
    } else if (viewName === 'settings') {
        renderSettingsView();
    }
    
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function updateProfileDisplays() {
    const user = state.user || { name: "User", email: "user@domain.com", role: "Member" };
    document.getElementById("profile-display-name").textContent = user.name;
    document.getElementById("profile-display-role").textContent = user.role;
    document.getElementById("settings-profile-name").textContent = user.name;
    document.getElementById("settings-profile-email").textContent = user.email;

    // Set initials for avatar
    const initials = user.name.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase();
    document.getElementById("avatar-letters").textContent = initials;
    document.getElementById("settings-avatar-letters").textContent = initials;
}

// ================= THEME MANAGEMENT =================
function toggleTheme() {
    const isLight = document.body.classList.toggle('light-mode');
    state.settings.theme = isLight ? 'light' : 'dark';
    saveState();

    // Toggle button icons
    const themeBtnIcon = document.getElementById('theme-btn-icon');
    if (themeBtnIcon) {
        themeBtnIcon.className = isLight ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    }

    // Toggle checkbox state in settings if it exists
    const checkEl = document.getElementById('settings-theme-toggle');
    if (checkEl) {
        checkEl.checked = isLight;
    }

    // Re-render charts to reflect theme changes (gridline colors, backgrounds, text colors)
    if (document.getElementById('view-dashboard').classList.contains('active')) {
        renderDashboardCharts();
    } else if (document.getElementById('view-analytics').classList.contains('active')) {
        renderAnalyticsCharts();
    }
    
    showToast("Theme Updated", `Switched to ${isLight ? 'Light' : 'Dark'} interface mode.`, "success");
}

function toggleAlertsPref() {
    const checked = document.getElementById("settings-alerts-toggle").checked;
    state.settings.alertsEnabled = checked;
    saveState();
    showToast("Preferences Saved", `Anomalous spike warnings are now ${checked ? 'enabled' : 'disabled'}.`, "success");
}

// ================= CRUD FOR TRANSACTIONS =================
function populateCategorySelectors() {
    const formCat = document.getElementById("form-category");
    const modalCat = document.getElementById("modal-category");
    const filterCat = document.getElementById("filter-category");

    formCat.innerHTML = "";
    modalCat.innerHTML = "";
    filterCat.innerHTML = '<option value="all">All Categories</option>';

    Object.keys(CATEGORIES).forEach(cat => {
        formCat.innerHTML += `<option value="${cat}">${cat}</option>`;
        modalCat.innerHTML += `<option value="${cat}">${cat}</option>`;
        filterCat.innerHTML += `<option value="${cat}">${cat}</option>`;
    });
}

let activeFormType = 'expense';
function setFormType(type, isModal) {
    activeFormType = type;
    const prefix = isModal ? 'modal' : 'form';
    
    const expBtn = document.getElementById(`${prefix}-type-expense`);
    const incBtn = document.getElementById(`${prefix}-type-income`);
    const catEl = document.getElementById(`${prefix}-category`).parentElement.parentElement;

    if (type === 'expense') {
        expBtn.classList.add('active');
        incBtn.classList.remove('active');
        // Show category selector for expenses
        catEl.style.display = 'block';
    } else {
        incBtn.classList.add('active');
        expBtn.classList.remove('active');
        // Hide category selector for income
        catEl.style.display = 'none';
    }
}

async function submitTransactionForm(isModal) {
    const prefix = isModal ? 'modal' : 'form';
    const amountEl = document.getElementById(`${prefix}-amount`);
    const categoryEl = document.getElementById(`${prefix}-category`);
    const dateEl = document.getElementById(`${prefix}-date`);
    const descEl = document.getElementById(`${prefix}-desc`);

    const amount = parseFloat(amountEl.value);
    const date = dateEl.value;
    const desc = descEl.value.trim();
    // For income, default category to Other
    const category = activeFormType === 'income' ? 'Other' : categoryEl.value;

    if (isNaN(amount) || amount <= 0) {
        showToast("Error", "Please input a valid positive amount.", "danger");
        return;
    }
    if (!date) {
        showToast("Error", "Please pick a record date.", "danger");
        return;
    }
    if (!desc) {
        showToast("Error", "Please enter a descriptive memo.", "danger");
        return;
    }

    if (!getUserId()) {
        showToast("Session Required", "Please sign in before saving records.", "danger");
        return;
    }

    try {
        let response;
        if (activeFormType === "expense") {
            response = await apiRequest("/expenses", {
                method: "POST",
                body: JSON.stringify({
                    title: desc,
                    amount,
                    category,
                    payment_method: "Cash",
                    expense_date: date,
                    notes: desc
                })
            });
        } else {
            response = await apiRequest("/income", {
                method: "POST",
                body: JSON.stringify({
                    source: desc,
                    amount,
                    income_date: date
                })
            });
        }

        await loadDatabaseState();

        // Reset inputs
        amountEl.value = "";
        descEl.value = "";

        if (isModal) {
            closeQuickAddModal();
        }

        // Show feedback
        showToast("Transaction Logged", `Successfully saved $${amount.toFixed(2)} under ${category}.`, "success");

        if (response && response.warning) {
            showToast("Anomaly Detected", response.warning, "danger");
            updateNotificationIconBadge(true);
        }

        // Refresh view
        const currentActiveView = document.querySelector(".view-section.active").id.replace("view-", "");
        switchView(currentActiveView);
    } catch (err) {
        showToast("Database Error", err.message, "danger");
    }
}

async function deleteTransaction(id) {
    if (confirm("Permanently delete this transaction record?")) {
        const tx = state.transactions.find(t => String(t.id) === String(id));
        if (!tx || !tx.dbId) {
            showToast("Error", "Could not find the selected database record.", "danger");
            return;
        }

        try {
            const route = tx.type === "income" ? "/income" : "/expenses";
            await apiRequest(`${route}/${tx.dbId}`, { method: "DELETE" });
            await loadDatabaseState();
            showToast("Deleted", "Transaction removed from MySQL ledger.", "warning");

            // Refresh currently active view
            const currentActiveView = document.querySelector(".view-section.active").id.replace("view-", "");
            switchView(currentActiveView);
        } catch (err) {
            showToast("Database Error", err.message, "danger");
        }
    }
}

// ================= ANALYTICS CORE & SPIKE ENGINE =================

// Calculate stats (daily total, historical average, detect spikes)
function getSpikeAnalysis() {
    const expenses = state.transactions.filter(t => t.type === 'expense');
    
    // Group expenses by date
    const dailyMap = {};
    expenses.forEach(t => {
        dailyMap[t.date] = (dailyMap[t.date] || 0) + t.amount;
    });

    // We analyze the last 30 days to establish the rolling baseline average
    // Using actual sorted historical days or continuous days
    const today = new Date();
    const dailyTotals = [];
    const labels = [];

    for (let i = 29; i >= 0; i--) {
        const dateStr = formatDateRelative(today, i);
        const dayTotal = dailyMap[dateStr] || 0;
        dailyTotals.push(dayTotal);
        
        // Format label nicely: "May 15"
        const d = new Date(dateStr);
        labels.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }));
    }

    // Calculate baseline: simple average of non-zero daily totals to avoid dragging down average
    // or standard average of all days. Let's do standard average of all 30 days.
    const sum = dailyTotals.reduce((a, b) => a + b, 0);
    const average = parseFloat((sum / 30).toFixed(2)) || 20.00; // default baseline if no expenses

    // Spike engine runs: if day total > average * 1.5
    const spikes = [];
    const spikeThreshold = average * 1.5;

    for (let i = 0; i < dailyTotals.length; i++) {
        const amt = dailyTotals[i];
        if (amt > spikeThreshold) {
            // Find which categories caused the spike on this date
            const dateStr = formatDateRelative(today, 29 - i);
            const dailyTxs = expenses.filter(t => t.date === dateStr);
            
            // Sum by category
            const catSums = {};
            dailyTxs.forEach(t => {
                catSums[t.category] = (catSums[t.category] || 0) + t.amount;
            });

            // Find highest category
            let topCat = "Other";
            let topCatAmt = 0;
            Object.keys(catSums).forEach(c => {
                if (catSums[c] > topCatAmt) {
                    topCatAmt = catSums[c];
                    topCat = c;
                }
            });

            const pctIncrease = Math.round(((amt - average) / average) * 100);

            spikes.push({
                index: i,
                dateStr: dateStr,
                dateLabel: labels[i],
                amount: amt,
                category: topCat,
                percentageIncrease: pctIncrease,
                average: average
            });
        }
    }

    return {
        labels,
        dailyTotals,
        average,
        spikeThreshold,
        spikes
    };
}

// In-app real-time notification trigger when adding new items
function detectAndAlertSpike(newTx) {
    if (!state.settings.alertsEnabled) return;

    const analysis = getSpikeAnalysis();
    // Check if new transaction's date is flagged as a spike
    const spikeOnDate = analysis.spikes.find(s => s.dateStr === newTx.date);
    
    if (spikeOnDate) {
        // Fire custom visual notification
        showToast(
            "Anomaly Detected ⚠️", 
            `A spending spike of $${spikeOnDate.amount.toFixed(2)} detected on ${spikeOnDate.dateLabel} due to ${spikeOnDate.category} (+${spikeOnDate.percentageIncrease}% above daily average).`, 
            "danger"
        );
        
        // Add to standard notification counts
        updateNotificationIconBadge(true);
    }
}

// ================= VIEW RENDERING LOGICS =================

// 1. DASHBOARD VIEW
let chartMonthlyBarObj = null;
let chartCategoryPieObj = null;

function renderDashboardView() {
    const summary = getFinancialSummary();
    
    // Animate stats values
    animateValue("dashboard-income", summary.totalIncome);
    animateValue("dashboard-expenses", summary.totalExpense);
    animateValue("dashboard-balance", summary.balance);
    
    // Savings percentage
    const savingsPct = summary.totalIncome > 0 
        ? Math.max(0, Math.round((summary.savings / summary.totalIncome) * 100))
        : 0;
    document.getElementById("dashboard-savings").textContent = `${savingsPct}%`;
    document.getElementById("target-savings-label").textContent = `${state.budgets.savingsGoal}%`;

    // Savings rates indicator styling
    const savingsInd = document.getElementById("savings-trend-indicator");
    if (savingsPct >= state.budgets.savingsGoal) {
        savingsInd.className = "kpi-trend up";
        savingsInd.innerHTML = `<i class="fa-solid fa-circle-check"></i> Exceeding target goals!`;
    } else {
        savingsInd.className = "kpi-trend down";
        savingsInd.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Below ${state.budgets.savingsGoal}% target`;
    }

    // Set Balance threshold indicators
    const balWarning = document.getElementById("balance-warning-indicator");
    if (summary.balance < 200) {
        balWarning.className = "kpi-trend down";
        balWarning.innerHTML = `<i class="fa-solid fa-circle-xmark"></i> High Risk: Critically Low Balance`;
    } else {
        balWarning.className = "kpi-trend up";
        balWarning.innerHTML = `<i class="fa-solid fa-circle-check"></i> Safe spending margin`;
    }

    // Set week-over-week trend counter for expenses
    const wowTrend = getWeekOverWeekTrend();
    const trendPctSpan = document.getElementById("expense-trend-pct");
    const trendColorDiv = document.getElementById("expense-trend-color");
    const trendIcon = document.getElementById("expense-trend-icon");
    
    trendPctSpan.textContent = `${Math.abs(wowTrend.percentage)}%`;
    if (wowTrend.percentage > 0) {
        trendColorDiv.className = "kpi-trend down"; // spending more is bad
        trendIcon.className = "fa-solid fa-arrow-trend-up";
        trendColorDiv.innerHTML = `<i class="fa-solid fa-arrow-trend-up"></i> ${wowTrend.percentage}% higher vs last week`;
    } else if (wowTrend.percentage < 0) {
        trendColorDiv.className = "kpi-trend up"; // spending less is good
        trendIcon.className = "fa-solid fa-arrow-trend-down";
        trendColorDiv.innerHTML = `<i class="fa-solid fa-arrow-trend-down"></i> ${Math.abs(wowTrend.percentage)}% lower vs last week`;
    } else {
        trendColorDiv.className = "kpi-trend neutral";
        trendIcon.className = "fa-solid fa-equals";
        trendColorDiv.innerHTML = `<i class="fa-solid fa-equals"></i> Steady spending trend`;
    }

    // Dynamic Income month pct trend
    document.getElementById("income-trend-pct").textContent = `+$${summary.totalIncome.toFixed(0)}`;

    // Render Recent transaction list items
    renderDashboardTransactionsList();

    // Render Mini-Budgets Status Panel
    renderDashboardBudgetList();

    // Render AI Suggestions Panel
    renderDashboardAISuggestions(summary, wowTrend);

    // Load Charts
    renderDashboardCharts();
}

function getFinancialSummary() {
    let income = 0;
    let expense = 0;

    state.transactions.forEach(t => {
        if (t.type === 'income') {
            income += t.amount;
        } else {
            expense += t.amount;
        }
    });

    const balance = income - expense;
    const savings = balance > 0 ? balance : 0;

    return {
        totalIncome: income,
        totalExpense: expense,
        balance: balance,
        savings: savings
    };
}

function getWeekOverWeekTrend() {
    const today = new Date();
    const msInDay = 24 * 60 * 60 * 1000;
    
    let thisWeekSum = 0;
    let lastWeekSum = 0;

    state.transactions.forEach(t => {
        if (t.type !== 'expense') return;
        const txDate = new Date(t.date);
        const daysDiff = (today - txDate) / msInDay;

        if (daysDiff >= 0 && daysDiff < 7) {
            thisWeekSum += t.amount;
        } else if (daysDiff >= 7 && daysDiff < 14) {
            lastWeekSum += t.amount;
        }
    });

    let pct = 0;
    if (lastWeekSum > 0) {
        pct = Math.round(((thisWeekSum - lastWeekSum) / lastWeekSum) * 100);
    } else if (thisWeekSum > 0) {
        pct = 100;
    }

    return {
        thisWeek: thisWeekSum,
        lastWeek: lastWeekSum,
        percentage: pct
    };
}

function animateValue(id, targetValue) {
    const el = document.getElementById(id);
    if (!el) return;
    
    const duration = 800; // ms
    const startTime = performance.now();
    const startValue = 0;

    function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Ease out quad
        const ease = progress * (2 - progress);
        const currentVal = startValue + (targetValue - startValue) * ease;
        
        if (id.includes("savings")) {
            el.textContent = `${Math.round(currentVal)}%`;
        } else {
            el.textContent = `${currentVal < 0 ? '-' : ''}$${Math.abs(currentVal).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
        }

        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }
    requestAnimationFrame(update);
}

function renderDashboardTransactionsList() {
    const container = document.getElementById("dashboard-recent-transactions");
    container.innerHTML = "";

    // Show top 4 recent items
    const recent = state.transactions.slice(0, 4);

    if (recent.length === 0) {
        container.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 20px 0; font-size: 13px;">No recent records. Tap the floating button below to log!</div>`;
        return;
    }

    recent.forEach(t => {
        const catConfig = CATEGORIES[t.category] || CATEGORIES["Other"];
        const amountFormatted = `${t.type === 'income' ? '+' : '-'}$${t.amount.toFixed(2)}`;
        const dateFormatted = new Date(t.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });

        container.innerHTML += `
            <div class="transaction-item">
                <div class="transaction-left">
                    <div class="category-badge-wrapper ${catConfig.colorClass}">
                        <i class="fa-solid ${catConfig.icon}"></i>
                    </div>
                    <div class="transaction-info">
                        <span class="transaction-name">${escapeHTML(t.desc)}</span>
                        <span class="transaction-meta">${dateFormatted} • ${t.category}</span>
                    </div>
                </div>
                <div class="transaction-right">
                    <span class="transaction-amount ${t.type}">${amountFormatted}</span>
                    <button class="transaction-delete-btn" onclick="deleteTransaction('${t.id}')">
                        <i class="fa-solid fa-trash"></i> Delete
                    </button>
                </div>
            </div>
        `;
    });
}

function renderDashboardBudgetList() {
    const container = document.getElementById("dashboard-budget-progress");
    container.innerHTML = "";

    // Filter active expenses of current relative month
    const categoryTotals = getCategoryTotalsThisMonth();
    
    // Show top 3 categories by spending limits
    const budgetedCats = Object.keys(state.budgets.categories).slice(0, 3);

    budgetedCats.forEach(cat => {
        const spent = categoryTotals[cat] || 0;
        const limit = state.budgets.categories[cat];
        const pct = Math.min(100, Math.round((spent / limit) * 100));
        
        let colorGrad = 'linear-gradient(90deg, var(--accent-blue), var(--accent-indigo))';
        if (pct >= 100) {
            colorGrad = 'linear-gradient(90deg, var(--accent-danger), #ef4444)';
        } else if (pct >= 80) {
            colorGrad = 'linear-gradient(90deg, var(--accent-warning), var(--accent-danger))';
        }

        container.innerHTML += `
            <div class="budget-progress-item">
                <div class="budget-progress-header">
                    <span>${cat}</span>
                    <span class="budget-progress-val">$${spent.toFixed(0)} <span style="color: var(--text-muted);">/ $${limit}</span></span>
                </div>
                <div class="progress-bar-wrapper">
                    <div class="progress-bar-fill" style="width: ${pct}%; background: ${colorGrad};"></div>
                </div>
            </div>
        `;
    });
}

function getCategoryTotalsThisMonth() {
    const totals = {};
    state.transactions.forEach(t => {
        if (t.type === 'expense') {
            totals[t.category] = (totals[t.category] || 0) + t.amount;
        }
    });
    return totals;
}

function renderDashboardAISuggestions(summary, wowTrend) {
    const container = document.getElementById("dashboard-ai-insights");
    container.innerHTML = "";

    const suggestions = [];

    // Core Rules logic
    if (summary.balance < 200) {
        suggestions.push({
            title: "CRITICAL CASH RUNWAY",
            desc: "Net wallet liquidity is critically low. Defer all non-essential 'Wants' shopping checks immediately.",
            icon: "fa-triangle-exclamation",
            colorClass: "danger"
        });
    }

    if (wowTrend.percentage > 15) {
        suggestions.push({
            title: "SPIKE ALERT WARNING",
            desc: `This week's burn rate is ${wowTrend.percentage}% higher than last week. Check the analytics panel to audit spike sources.`,
            icon: "fa-chart-line",
            colorClass: "danger"
        });
    }

    // Category specific warning
    const categoryTotals = getCategoryTotalsThisMonth();
    const foodSpent = categoryTotals["Food"] || 0;
    if (foodSpent > state.budgets.categories["Food"] * 0.8) {
        suggestions.push({
            title: "FOOD BUDGET DEPLETION",
            desc: "Dining expenditures are approaching 80%+ limit. Try home cooking for the remainder of the calendar month.",
            icon: "fa-utensils",
            colorClass: "warning"
        });
    }

    // Default general advice
    if (suggestions.length < 2) {
        suggestions.push({
            title: "OPTIMAL WEALTH BUILDING",
            desc: "Excellent spending posture. Apply remaining budget liquidity to higher-yield mutual savings accounts.",
            icon: "fa-shield-halved",
            colorClass: "success"
        });
    }

    suggestions.forEach(s => {
        container.innerHTML += `
            <div class="ai-card" style="border-color: var(--border-color)">
                <div class="ai-icon-wrapper" style="background: rgba(139, 92, 246, 0.1); color: var(--accent-purple);">
                    <i class="fa-solid ${s.icon}"></i>
                </div>
                <div class="ai-text-wrapper">
                    <div class="ai-title" style="color: var(--text-primary); font-size: 11px;">${s.title}</div>
                    <div class="ai-desc">${s.desc}</div>
                </div>
            </div>
        `;
    });
}

function renderDashboardCharts() {
    const isDark = state.settings.theme === 'dark';
    const textColor = isDark ? '#94a3b8' : '#475569';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';

    // Chart 1: Monthly expenses bar graph (Aggregate last 4 weeks)
    const ctxBar = document.getElementById("chart-monthly-bar").getContext("2d");
    
    // Gather weekly totals
    const today = new Date();
    const weeklyTotals = [0, 0, 0, 0];
    const weeklyLabels = ["Week 4 Ago", "Week 3 Ago", "Week 2 Ago", "Current Week"];

    state.transactions.forEach(t => {
        if (t.type !== 'expense') return;
        const txDate = new Date(t.date);
        const daysDiff = (today - txDate) / (24 * 60 * 60 * 1000);
        if (daysDiff >= 0 && daysDiff < 7) {
            weeklyTotals[3] += t.amount;
        } else if (daysDiff >= 7 && daysDiff < 14) {
            weeklyTotals[2] += t.amount;
        } else if (daysDiff >= 14 && daysDiff < 21) {
            weeklyTotals[1] += t.amount;
        } else if (daysDiff >= 21 && daysDiff < 28) {
            weeklyTotals[0] += t.amount;
        }
    });

    if (chartMonthlyBarObj) chartMonthlyBarObj.destroy();
    
    chartMonthlyBarObj = new Chart(ctxBar, {
        type: 'bar',
        data: {
            labels: weeklyLabels,
            datasets: [{
                label: 'Weekly Expenses ($)',
                data: weeklyTotals,
                backgroundColor: 'rgba(139, 92, 246, 0.65)',
                borderColor: '#8b5cf6',
                borderWidth: 1.5,
                borderRadius: 6,
                hoverBackgroundColor: '#8b5cf6'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 10 } }
                },
                y: {
                    grid: { color: gridColor },
                    ticks: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 10 } }
                }
            }
        }
    });

    // Chart 2: Category Pie chart
    const ctxPie = document.getElementById("chart-category-pie").getContext("2d");
    const categoryTotals = getCategoryTotalsThisMonth();
    
    const pieLabels = Object.keys(CATEGORIES);
    const pieData = pieLabels.map(cat => categoryTotals[cat] || 0);
    const pieColors = pieLabels.map(cat => CATEGORIES[cat].color);

    if (chartCategoryPieObj) chartCategoryPieObj.destroy();

    // Check if zero expenses
    const hasExpenses = pieData.some(v => v > 0);
    const finalPieData = hasExpenses ? pieData : [100];
    const finalPieColors = hasExpenses ? pieColors : ['#475569'];
    const finalPieLabels = hasExpenses ? pieLabels : ['No Expenses'];

    chartCategoryPieObj = new Chart(ctxPie, {
        type: 'doughnut',
        data: {
            labels: finalPieLabels,
            datasets: [{
                data: finalPieData,
                backgroundColor: finalPieColors,
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '65%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: textColor,
                        boxWidth: 12,
                        padding: 15,
                        font: { family: 'Plus Jakarta Sans', size: 10 }
                    }
                }
            }
        }
    });
}

// 2. ANALYTICS & SPIKE VIEW
let chartTrendSpikesObj = null;
let chartBudgetVsActualObj = null;

function renderAnalyticsView() {
    const analysis = getSpikeAnalysis();

    // Update Counter metrics
    document.getElementById("stats-daily-avg").textContent = `$${analysis.average.toFixed(2)}`;
    document.getElementById("stats-spike-count").textContent = analysis.spikes.length;

    // Render Spike warning card banners at the top of the analytics dashboard
    renderSpikeAlertBanners(analysis);

    // Draw Line chart & Budget columns
    renderAnalyticsCharts();

    // Render Searchable Table ledger
    renderLedgerTable();

    // Render AI Predictive Forecast Section
    renderPredictiveForecast(analysis);

    // Render Spike Reduction action points
    renderSpikeReductionSuggestions(analysis);
}

function renderSpikeAlertBanners(analysis) {
    const container = document.getElementById("analytics-alerts-container");
    container.innerHTML = "";

    if (analysis.spikes.length === 0) {
        container.innerHTML = `
            <div class="glass-card card-success" style="padding: 16px 20px; display: flex; align-items: center; gap: 12px; margin-bottom: 24px;">
                <i class="fa-solid fa-circle-check" style="font-size: 20px; color: var(--accent-success);"></i>
                <div>
                    <h4 style="font-weight: 700; font-size: 14px;">Healthy Balance Restored</h4>
                    <p style="font-size: 12px; color: var(--text-secondary);">No spending anomalies detected in the past 30 days. Your cash flow baseline remains highly stable.</p>
                </div>
            </div>
        `;
        return;
    }

    // Sort spikes to show the most recent first
    const sortedSpikes = [...analysis.spikes].reverse();

    // Show at most 2 banners
    sortedSpikes.slice(0, 2).forEach(s => {
        container.innerHTML += `
            <div class="spike-alert-card">
                <div class="spike-alert-header">
                    <span class="pulse-indicator"></span>
                    <span class="spike-alert-title">Spike Anomaly Flagged</span>
                </div>
                <div class="spike-alert-desc">
                    On <strong>${s.dateLabel}</strong>, your daily spending surged to <strong>$${s.amount.toFixed(2)}</strong>. 
                    This represents a <strong>+${s.percentageIncrease}%</strong> surge above your baseline daily average of $${s.average.toFixed(2)}. 
                    The primary culprit was <strong>${s.category}</strong>.
                </div>
            </div>
        `;
    });
}

function renderAnalyticsCharts() {
    const isDark = state.settings.theme === 'dark';
    const textColor = isDark ? '#94a3b8' : '#475569';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';

    const analysis = getSpikeAnalysis();

    // 1. Line graph showing daily expenses + glowing red points
    const ctxTrend = document.getElementById("chart-trend-spikes").getContext("2d");
    
    // Create datasets
    const pointColors = [];
    const pointRadii = [];
    const pointHoverRadii = [];
    const pointBorderColor = [];

    // Loop through daily values to set colors for spikes
    for (let i = 0; i < analysis.dailyTotals.length; i++) {
        const isSpike = analysis.spikes.some(s => s.index === i);
        if (isSpike) {
            pointColors.push("#ef4444"); // Bright neon red
            pointBorderColor.push("rgba(239, 68, 68, 0.8)");
            pointRadii.push(7);
            pointHoverRadii.push(11);
        } else {
            pointColors.push("#3b82f6"); // Accent blue
            pointBorderColor.push("transparent");
            pointRadii.push(3);
            pointHoverRadii.push(6);
        }
    }

    if (chartTrendSpikesObj) chartTrendSpikesObj.destroy();

    // Create line gradient
    const fillGradient = ctxTrend.createLinearGradient(0, 0, 0, 300);
    fillGradient.addColorStop(0, 'rgba(59, 130, 246, 0.25)');
    fillGradient.addColorStop(1, 'rgba(59, 130, 246, 0.0)');

    chartTrendSpikesObj = new Chart(ctxTrend, {
        type: 'line',
        data: {
            labels: analysis.labels,
            datasets: [{
                label: 'Daily Expenses',
                data: analysis.dailyTotals,
                borderColor: '#3b82f6',
                borderWidth: 2,
                backgroundColor: fillGradient,
                fill: true,
                tension: 0.35,
                pointBackgroundColor: pointColors,
                pointBorderColor: pointBorderColor,
                pointRadius: pointRadii,
                pointHoverRadius: pointHoverRadii,
                pointBorderWidth: 4,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: isDark ? '#1e293b' : '#ffffff',
                    titleColor: isDark ? '#f8fafc' : '#0f172a',
                    bodyColor: isDark ? '#f8fafc' : '#0f172a',
                    borderColor: 'rgba(255, 255, 255, 0.1)',
                    borderWidth: 1,
                    padding: 12,
                    boxWidth: 8,
                    callbacks: {
                        label: function(context) {
                            return `Daily Total: $${context.parsed.y.toFixed(2)}`;
                        },
                        afterLabel: function(context) {
                            const index = context.dataIndex;
                            const spike = analysis.spikes.find(s => s.index === index);
                            if (spike) {
                                return `[ANOMALY SPIKE]
Category: ${spike.category}
Percent: +${spike.percentageIncrease}% vs avg
Reason: Exceeded baseline limit`;
                            }
                            return '';
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 10 } }
                },
                y: {
                    grid: { color: gridColor },
                    ticks: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 10 } }
                }
            }
        }
    });

    // 2. Budget vs Expense comparative graph
    const ctxCompare = document.getElementById("chart-budget-vs-actual").getContext("2d");
    const categoryTotals = getCategoryTotalsThisMonth();
    
    const categoriesList = Object.keys(CATEGORIES);
    const budgetsData = categoriesList.map(c => state.budgets.categories[c] || 0);
    const actualData = categoriesList.map(c => categoryTotals[c] || 0);

    if (chartBudgetVsActualObj) chartBudgetVsActualObj.destroy();

    chartBudgetVsActualObj = new Chart(ctxCompare, {
        type: 'bar',
        data: {
            labels: categoriesList,
            datasets: [
                {
                    label: 'Budget Limit',
                    data: budgetsData,
                    backgroundColor: 'rgba(148, 163, 184, 0.2)',
                    borderColor: 'rgba(148, 163, 184, 0.4)',
                    borderWidth: 1,
                    borderRadius: 4
                },
                {
                    label: 'Actual Spent',
                    data: actualData,
                    backgroundColor: 'rgba(139, 92, 246, 0.7)',
                    borderColor: '#8b5cf6',
                    borderWidth: 1,
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    labels: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 10 } }
                }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 10 } }
                },
                y: {
                    grid: { color: gridColor },
                    ticks: { color: textColor, font: { family: 'Plus Jakarta Sans', size: 10 } }
                }
            }
        }
    });
}

function renderLedgerTable(filteredTransactions = null) {
    const tbody = document.getElementById("ledger-table-body");
    tbody.innerHTML = "";

    const txs = filteredTransactions || state.transactions;

    if (txs.length === 0) {
        tbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 30px;">No transaction records found. Try adjusting filters or searching.</td></tr>`;
        return;
    }

    txs.forEach(t => {
        const catConfig = CATEGORIES[t.category] || CATEGORIES["Other"];
        const amountSign = t.type === 'income' ? '+' : '-';
        const dateFormatted = new Date(t.date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });

        tbody.innerHTML += `
            <tr style="border-bottom: 1px solid var(--border-color);">
                <td>${dateFormatted}</td>
                <td style="font-weight: 600;">${escapeHTML(t.desc)}</td>
                <td>
                    <span class="category-badge-wrapper ${catConfig.colorClass}" style="width: auto; height: auto; display: inline-flex; padding: 4px 10px; border-radius: 20px; font-size: 11px; font-weight: 700; gap: 6px;">
                        <i class="fa-solid ${catConfig.icon}"></i> ${t.category}
                    </span>
                </td>
                <td>
                    <span style="font-size: 12px; font-weight: 700; color: ${t.type === 'income' ? 'var(--accent-success)' : 'var(--text-secondary)'}; text-transform: uppercase;">
                        ${t.type}
                    </span>
                </td>
                <td style="text-align: right; font-family: var(--font-heading); font-weight: 700; color: ${t.type === 'income' ? 'var(--accent-success)' : 'var(--text-primary)'}">
                    ${amountSign}$${t.amount.toFixed(2)}
                </td>
                <td style="text-align: center;">
                    <button onclick="deleteTransaction('${t.id}')" style="background: none; border: none; color: var(--accent-danger); cursor: pointer; font-size: 14px;" title="Delete record">
                        <i class="fa-solid fa-trash-can"></i>
                    </button>
                </td>
            </tr>
        `;
    });

    // Populate category dropdown filter on first render
    const filterCatDropdown = document.getElementById("filter-category");
    if (filterCatDropdown && filterCatDropdown.options.length <= 1) {
        populateCategorySelectors();
    }
}

function filterTransactionsLedger() {
    const query = document.getElementById("filter-search").value.toLowerCase();
    const cat = document.getElementById("filter-category").value;
    const type = document.getElementById("filter-type").value;

    const filtered = state.transactions.filter(t => {
        const matchesQuery = t.desc.toLowerCase().includes(query) || t.category.toLowerCase().includes(query);
        const matchesCat = cat === 'all' || t.category === cat;
        const matchesType = type === 'all' || t.type === type;
        return matchesQuery && matchesCat && matchesType;
    });

    renderLedgerTable(filtered);
}

function renderPredictiveForecast(analysis) {
    const container = document.getElementById("predictive-models-container");
    container.innerHTML = "";

    // Generate simulated statistical forecast cards based on user's actual data
    const expenses = state.transactions.filter(t => t.type === 'expense');
    
    // Find weekday with highest spending
    const weekdaySums = Array(7).fill(0);
    const weekdayCounts = Array(7).fill(0);
    expenses.forEach(t => {
        const d = new Date(t.date);
        weekdaySums[d.getDay()] += t.amount;
        weekdayCounts[d.getDay()]++;
    });

    let maxDayIndex = 5; // Friday default
    let maxAvg = 30;
    for (let i = 0; i < 7; i++) {
        const avg = weekdayCounts[i] > 0 ? (weekdaySums[i] / weekdayCounts[i]) : 0;
        if (avg > maxAvg) {
            maxAvg = avg;
            maxDayIndex = i;
        }
    }

    const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const riskDay = weekdays[maxDayIndex];
    const riskLevel = maxAvg > 100 ? "HIGH RISK" : "MODERATE RISK";

    // 1st Card: Historical Risk
    container.innerHTML += `
        <div class="trend-compare-card" style="margin-bottom: 8px;">
            <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                <span class="trend-label" style="color: var(--accent-purple);">Statistical Cyclical Trend</span>
                <span style="font-size: 10px; background: rgba(139, 92, 246, 0.15); color: var(--accent-purple); padding: 2px 6px; border-radius: 4px; font-weight: 700;">${riskLevel}</span>
            </div>
            <div style="font-size: 13px; line-height: 1.5; color: var(--text-primary);">
                Historical logs indicate <strong>${riskDay}s</strong> represent your peak spending velocity. 
                Expect a potential spike of up to <strong>$${maxAvg.toFixed(2)}</strong> this coming weekend.
            </div>
        </div>
    `;

    // 2nd Card: Predictive AI advice
    const budgetTotal = state.budgets.global;
    const currentSpend = expenses.reduce((a, b) => a + b.amount, 0);
    const burnPct = Math.round((currentSpend / budgetTotal) * 100);

    let forecastDesc = "At your current burn rate, your global cash allocation is healthy. No budget overshoot forecasted.";
    let statusColor = "var(--accent-success)";
    if (burnPct > 90) {
        forecastDesc = `Budget Runway depleted by ${burnPct}%. Predictive AI forecasts a budget overshoot of approximately $${(currentSpend - budgetTotal).toFixed(0)}. Fix budgets immediately.`;
        statusColor = "var(--accent-danger)";
    } else if (burnPct > 70) {
        forecastDesc = `Budget Runway depleted by ${burnPct}%. High Risk of exceeding targets in remaining days. Tighten entertainment envelopes.`;
        statusColor = "var(--accent-warning)";
    }

    container.innerHTML += `
        <div class="trend-compare-card">
            <div style="display: flex; justify-content: space-between; margin-bottom: 6px;">
                <span class="trend-label" style="color: ${statusColor};">Cash Exhaustion (Runway)</span>
                <span style="font-size: 10px; background: rgba(255, 255, 255, 0.05); color: var(--text-secondary); padding: 2px 6px; border-radius: 4px; font-weight: 700;">30-DAY FORECAST</span>
            </div>
            <div style="font-size: 13px; line-height: 1.5; color: var(--text-primary);">
                ${forecastDesc}
            </div>
        </div>
    `;
}

function renderSpikeReductionSuggestions(analysis) {
    const container = document.getElementById("spike-reduction-suggestions");
    container.innerHTML = "";

    if (analysis.spikes.length === 0) {
        container.innerHTML = `
            <div style="font-size: 13px; color: var(--text-secondary); text-align: center; padding: 10px 0;">
                No spikes active. Maintain current habits to avoid anomalous spending charts.
            </div>
        `;
        return;
    }

    // Accumulate spike categories
    const categoriesSpiked = [...new Set(analysis.spikes.map(s => s.category))];
    let potentialMonthlySavings = 0;

    categoriesSpiked.forEach(cat => {
        let suggestionText = "";
        let estimatedSavings = 0;

        if (cat === "Food") {
            suggestionText = "Reduce food delivery ordering. Cook standard meals at home during mid-week studies.";
            estimatedSavings = 140;
        } else if (cat === "Shopping") {
            suggestionText = "Enforce a 48-hour cooldown lock on online checkout shopping bags to prevent impulsive triggers.";
            estimatedSavings = 180;
        } else if (cat === "Entertainment") {
            suggestionText = "Limit luxury nightlife tabs. Seek free campus activities or group-shared entertainment.";
            estimatedSavings = 120;
        } else if (cat === "Transport") {
            suggestionText = "Swap private taxi commutes with college bus schedules or metro car shares.";
            estimatedSavings = 65;
        } else if (cat === "Bills") {
            suggestionText = "Audit subscription logs. Terminate dormant streaming SaaS memberships.";
            estimatedSavings = 40;
        } else {
            suggestionText = "Audit miscellaneous micro-transactions. Limit card touch taps on vending modules.";
            estimatedSavings = 30;
        }

        potentialMonthlySavings += estimatedSavings;

        container.innerHTML += `
            <div class="ai-card" style="background: rgba(239, 68, 68, 0.03); border: 1px solid rgba(239, 68, 68, 0.1);">
                <div class="ai-icon-wrapper" style="background: rgba(239, 68, 68, 0.1); color: var(--accent-danger);">
                    <i class="fa-solid fa-shield-halved"></i>
                </div>
                <div class="ai-text-wrapper">
                    <div class="ai-title" style="color: var(--accent-danger); font-size: 11px;">Reduce ${cat} Outlays</div>
                    <div class="ai-desc">${suggestionText}</div>
                    <div style="margin-top: 6px; font-size: 11px; font-weight: 700; color: var(--accent-success);">
                        Estimated Monthly Savings: ~$${estimatedSavings}
                    </div>
                </div>
            </div>
        `;
    });

    // Add aggregate total estimation card
    container.innerHTML += `
        <div style="background: rgba(16, 185, 129, 0.08); border: 1px solid rgba(16, 185, 129, 0.2); border-radius: var(--border-radius); padding: 14px; text-align: center; margin-top: 10px;">
            <div style="font-size: 11px; font-weight: 700; color: var(--accent-success); text-transform: uppercase;">Total Actionable Optimization</div>
            <div style="font-family: var(--font-heading); font-size: 20px; font-weight: 800; color: var(--text-primary); margin-top: 4px;">
                Save ~$${potentialMonthlySavings} / month
            </div>
        </div>
    `;
}

// 3. BUDGET MANAGEMENT VIEW
function renderBudgetsView() {
    // Populate form fields with current limits
    document.getElementById("setting-monthly-budget").value = state.budgets.global;
    document.getElementById("setting-savings-goal").value = state.budgets.savingsGoal;

    const grid = document.getElementById("category-budgets-grid");
    grid.innerHTML = "";

    const categoryTotals = getCategoryTotalsThisMonth();

    Object.keys(state.budgets.categories).forEach(cat => {
        const spent = categoryTotals[cat] || 0;
        const limit = state.budgets.categories[cat];
        const pct = Math.min(100, Math.round((spent / limit) * 100));

        let statusText = "Good Standing";
        let statusClass = "good";
        let fillGradient = "linear-gradient(90deg, var(--accent-success), #10b981)";

        if (spent >= limit) {
            statusText = "LIMIT EXCEEDED ⚠️";
            statusClass = "danger";
            fillGradient = "linear-gradient(90deg, var(--accent-danger), #ef4444)";
        } else if (spent >= limit * 0.8) {
            statusText = "Approaching Limit (80%+)";
            statusClass = "warning";
            fillGradient = "linear-gradient(90deg, var(--accent-warning), var(--accent-danger))";
        }

        grid.innerHTML += `
            <div class="glass-card budget-card">
                <h4 class="section-title" style="margin-bottom: 12px;"><i class="fa-solid ${CATEGORIES[cat].icon} text-primary"></i> ${cat}</h4>
                <div class="budget-details">
                    <span>Spent: <strong>$${spent.toFixed(2)}</strong></span>
                    <span class="budget-limit">Limit: $${limit}</span>
                </div>
                <div class="budget-fill-bar">
                    <div class="budget-progress-inner" style="width: ${pct}%; background: ${fillGradient};"></div>
                </div>
                <div class="budget-card-footer">
                    <span class="budget-status-text ${statusClass}">${statusText}</span>
                    <span style="font-weight: 700; color: var(--text-secondary);">${pct}%</span>
                </div>
                <!-- Inline edit option -->
                <div style="margin-top: 20px; display: flex; gap: 8px;">
                    <input type="number" id="budget-input-${cat}" value="${limit}" class="filter-input" style="padding: 6px 10px; font-size: 12px; width: 100%;" min="0">
                    <button class="btn-primary" style="width: auto; padding: 6px 12px; font-size: 11px; box-shadow: none;" onclick="updateCategoryLimit('${cat}')">
                        Update
                    </button>
                </div>
            </div>
        `;
    });
}

async function updateGlobalBudget() {
    const globalLimit = parseFloat(document.getElementById("setting-monthly-budget").value);
    const savingsGoal = parseInt(document.getElementById("setting-savings-goal").value);

    if (isNaN(globalLimit) || globalLimit < 0) {
        showToast("Error", "Please input a valid monthly global limit.", "danger");
        return;
    }
    if (isNaN(savingsGoal) || savingsGoal < 0 || savingsGoal >= 100) {
        showToast("Error", "Savings goal must be between 0% and 99%.", "danger");
        return;
    }

    state.budgets.global = globalLimit;
    state.budgets.savingsGoal = savingsGoal;
    saveState();

    try {
        await Promise.all(Object.entries(state.budgets.categories).map(([category, monthlyLimit]) => (
            apiRequest("/budgets", {
                method: "POST",
                body: JSON.stringify({ category, monthly_limit: monthlyLimit })
            })
        )));
        await loadDatabaseState();
    } catch (err) {
        showToast("Database Error", err.message, "danger");
        return;
    }

    showToast("Budgets Configured", "Global target budgets successfully applied to system profiles.", "success");
    switchView('budgets');
}

async function updateCategoryLimit(cat) {
    const inputVal = parseFloat(document.getElementById(`budget-input-${cat}`).value);

    if (isNaN(inputVal) || inputVal < 0) {
        showToast("Error", "Please input a valid limit.", "danger");
        return;
    }

    try {
        const response = await apiRequest("/budgets", {
            method: "POST",
            body: JSON.stringify({ category: cat, monthly_limit: inputVal })
        });
        state.budgets.categories[cat] = inputVal;
        await loadDatabaseState();
        showToast("Limit Updated", `Updated ${cat} budget threshold to $${inputVal}.`, "success");
        if (response.alert) {
            showToast("Budget Alert", response.alert.message, "warning");
            updateNotificationIconBadge(true);
        }
        renderBudgetsView();
    } catch (err) {
        showToast("Database Error", err.message, "danger");
    }
}

// 4. SETTINGS VIEW
function renderSettingsView() {
    const user = state.user;
    document.getElementById("edit-profile-name").value = user.name;
    document.getElementById("edit-profile-role").value = user.role;
    document.getElementById("settings-theme-toggle").checked = (state.settings.theme === 'light');
    document.getElementById("settings-alerts-toggle").checked = state.settings.alertsEnabled;
}

function saveProfileSettings() {
    const newName = document.getElementById("edit-profile-name").value.trim();
    const newRole = document.getElementById("edit-profile-role").value.trim();

    if (!newName || !newRole) {
        showToast("Error", "Inputs cannot be left empty.", "danger");
        return;
    }

    state.user.name = newName;
    state.user.role = newRole;
    saveState();

    updateProfileDisplays();
    showToast("Success", "Profile details committed.", "success");
}

// ================= GLOBAL ALERTS SYSTEM & PDF =================
function getSystemNotifications() {
    const alerts = (state.alerts || []).map(a => ({
        id: `db-alert-${a.id}`,
        type: a.type === "budget" ? "warning" : "danger",
        title: a.type === "budget" ? "Budget Alert" : "Expense Spike Detected",
        desc: a.message
    }));
    const analysis = getSpikeAnalysis();

    // Spikes alerts
    analysis.spikes.forEach(s => {
        alerts.push({
            id: `spike-${s.dateStr}`,
            type: "danger",
            title: `Expense Spike Detected`,
            desc: `Surge of $${s.amount.toFixed(2)} logged on ${s.dateLabel} for ${s.category} (+${s.percentageIncrease}% over average).`
        });
    });

    // Budget Alerts
    const categoryTotals = getCategoryTotalsThisMonth();
    Object.keys(state.budgets.categories).forEach(cat => {
        const spent = categoryTotals[cat] || 0;
        const limit = state.budgets.categories[cat];
        if (spent > limit) {
            alerts.push({
                id: `budget-exceeded-${cat}`,
                type: "danger",
                title: `Budget Ceiling Exceeded`,
                desc: `You have spent $${spent.toFixed(2)} in ${cat}, which exceeds your budget cap of $${limit}.`
            });
        } else if (spent > limit * 0.8) {
            alerts.push({
                id: `budget-warning-${cat}`,
                type: "warning",
                title: `Budget Limit Approaching`,
                desc: `Category outlays for ${cat} have reached 80%+ ($${spent.toFixed(2)} / $${limit}).`
            });
        }
    });

    return alerts;
}

function updateNotificationIconBadge(forceDot = false) {
    const alerts = getSystemNotifications();
    const alertDot = document.getElementById("alert-dot");
    if (alerts.length > 0 || forceDot) {
        alertDot.style.display = "block";
    } else {
        alertDot.style.display = "none";
    }
}

async function openAlertsModal() {
    const modal = document.getElementById("alerts-modal");
    modal.style.display = "flex";

    const body = document.getElementById("notifications-modal-body");
    body.innerHTML = "";

    if (getUserId()) {
        try {
            const data = await apiRequest("/alerts");
            state.alerts = data.alerts || [];
            saveState();
        } catch (err) {
            showToast("Database Error", err.message, "danger");
        }
    }

    const alerts = getSystemNotifications();

    if (alerts.length === 0) {
        body.innerHTML = `
            <div style="text-align: center; padding: 40px 0; color: var(--text-muted);">
                <i class="fa-solid fa-circle-check" style="font-size: 40px; color: var(--accent-success); margin-bottom: 12px;"></i>
                <p style="font-weight: 700;">All Systems Normal</p>
                <p style="font-size: 12px;">No budget triggers or spending spikes active.</p>
            </div>
        `;
        return;
    }

    alerts.forEach(a => {
        const icon = a.type === 'danger' ? 'fa-triangle-exclamation' : 'fa-circle-exclamation';
        const color = a.type === 'danger' ? 'var(--accent-danger)' : 'var(--accent-warning)';
        
        body.innerHTML += `
            <div class="ai-card" style="border-color: rgba(255, 255, 255, 0.05); margin-bottom: 12px;">
                <div class="ai-icon-wrapper" style="background: rgba(255, 255, 255, 0.05); color: ${color};">
                    <i class="fa-solid ${icon}"></i>
                </div>
                <div class="ai-text-wrapper">
                    <div class="ai-title" style="color: var(--text-primary); font-size: 12px;">${a.title}</div>
                    <div class="ai-desc" style="font-size: 11px;">${a.desc}</div>
                </div>
            </div>
        `;
    });

    // Clear alert badge count since they viewed
    document.getElementById("alert-dot").style.display = "none";
}

function closeAlertsModal(e) {
    if (e === null || e.target === document.getElementById("alerts-modal")) {
        document.getElementById("alerts-modal").style.display = "none";
    }
}

// PDF EXPORTER FUNCTION
function exportToPDF() {
    const element = document.getElementById("print-area");
    
    // Configure pdf setting
    const opt = {
        margin:       10,
        filename:     `Vortex_Ledger_Report_${new Date().toISOString().split('T')[0]}.pdf`,
        image:        { type: 'jpeg', quality: 0.98 },
        html2canvas:  { scale: 2, useCORS: true, letterRendering: true },
        jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };

    showToast("Generating PDF", "Compiling transaction sheets. Downloading shortly...", "success");

    // Temporarily hide actions column/buttons to make print clean
    const deleteHeader = document.querySelector(".custom-table th:last-child");
    const deleteCells = document.querySelectorAll(".custom-table td:last-child");
    const filterRow = document.querySelector(".filter-bar");
    
    if (deleteHeader) deleteHeader.style.opacity = '0';
    deleteCells.forEach(c => c.style.opacity = '0');
    if (filterRow) filterRow.style.display = 'none';

    html2pdf().set(opt).from(element).save().then(() => {
        // Restore elements
        if (deleteHeader) deleteHeader.style.opacity = '1';
        deleteCells.forEach(c => c.style.opacity = '1');
        if (filterRow) filterRow.style.display = 'flex';
        showToast("Export Ready", "PDF Document successfully compiled and downloaded.", "success");
    }).catch(err => {
        console.error(err);
        showToast("PDF Error", "Failed to compile document. Please print manually using browser keybind (Ctrl+P).", "danger");
        if (deleteHeader) deleteHeader.style.opacity = '1';
        deleteCells.forEach(c => c.style.opacity = '1');
        if (filterRow) filterRow.style.display = 'flex';
    });
}

// ================= AUTHENTICATION HANDLER =================
async function handleAuth(mode) {
    const email = document.getElementById(`${mode}-email`).value.trim();
    const password = document.getElementById(`${mode}-password`).value;

    if (!email || !password) {
        showToast("Failed", "Please fill out all credential spaces.", "danger");
        return;
    }

    try {
        if (mode === 'signup') {
            const name = document.getElementById("signup-name").value.trim();
            if (!name) {
                showToast("Failed", "Full Name is required for portfolio creation.", "danger");
                return;
            }
            const data = await apiRequest("/auth/register", {
                method: "POST",
                body: JSON.stringify({ name, email, password })
            });
            state.user = data.user;
        } else {
            const data = await apiRequest("/auth/login", {
                method: "POST",
                body: JSON.stringify({ email, password })
            });
            state.user = data.user;
        }

        await loadDatabaseState();
        saveState();
        showToast("Access Granted", `Welcome back, ${state.user.name}! Ready to audit.`, "success");
        showApp();
    } catch (err) {
        showToast("Access Denied", err.message, "danger");
    }
}

function handleLogout() {
    if (confirm("Disconnect database portfolio?")) {
        state.user = null;
        saveState();
        showAuth();
        showToast("Signed Out", "Portfolio database disconnected.", "warning");
    }
}

// ================= MODALS & TOAST UTILITIES =================
function openQuickAddModal() {
    document.getElementById("quick-add-modal").style.display = "flex";
    document.getElementById("modal-date").value = new Date().toISOString().split('T')[0];
    setFormType('expense', true);
}

function closeQuickAddModal(e) {
    if (e === null || e === undefined || e.target === document.getElementById("quick-add-modal")) {
        document.getElementById("quick-add-modal").style.display = "none";
    }
}

function showToast(title, message, type = 'info') {
    const container = document.getElementById("toast-container");
    const toast = document.createElement("div");

    let typeStyles = {
        'success': { icon: 'fa-circle-check', bg: 'rgba(16, 185, 129, 0.95)', border: 'var(--accent-success)' },
        'danger': { icon: 'fa-triangle-exclamation', bg: 'rgba(239, 68, 68, 0.95)', border: 'var(--accent-danger)' },
        'warning': { icon: 'fa-circle-exclamation', bg: 'rgba(245, 158, 11, 0.95)', border: 'var(--accent-warning)' },
        'info': { icon: 'fa-circle-info', bg: 'rgba(59, 130, 246, 0.95)', border: 'var(--accent-blue)' }
    };

    const style = typeStyles[type] || typeStyles['info'];

    toast.style.cssText = `
        background: ${style.bg};
        backdrop-filter: blur(8px);
        border-left: 5px solid ${style.border};
        color: white;
        padding: 16px 20px;
        border-radius: 8px;
        box-shadow: 0 10px 25px rgba(0,0,0,0.25);
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 300px;
        max-width: 450px;
        animation: toastSlideIn 0.3s ease-out forwards;
        pointer-events: auto;
    `;

    toast.innerHTML = `
        <i class="fa-solid ${style.icon}" style="font-size: 20px;"></i>
        <div style="flex: 1;">
            <div style="font-weight: 700; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 2px;">${escapeHTML(String(title))}</div>
            <div style="font-size: 12px; opacity: 0.9; line-height: 1.4;">${escapeHTML(String(message))}</div>
        </div>
        <button style="background: none; border: none; color: white; cursor: pointer; font-size: 14px; font-weight: 700;" onclick="this.parentElement.remove()">×</button>
    `;

    // Inject toast animation keyframe if missing
    if (!document.getElementById("toast-keyframe")) {
        const styleEl = document.createElement("style");
        styleEl.id = "toast-keyframe";
        styleEl.textContent = `
            @keyframes toastSlideIn {
                from { transform: translateX(100%) translateY(-20px); opacity: 0; }
                to { transform: translateX(0) translateY(0); opacity: 1; }
            }
            @keyframes toastFadeOut {
                from { transform: translateX(0) translateY(0); opacity: 1; }
                to { transform: translateX(100%) translateY(-20px); opacity: 0; }
            }
        `;
        document.head.appendChild(styleEl);
    }

    container.appendChild(toast);

    // Auto remove after 5 seconds
    setTimeout(() => {
        if (toast.parentElement) {
            toast.style.animation = "toastFadeOut 0.3s ease-in forwards";
            setTimeout(() => toast.remove(), 300);
        }
    }, 5500);
}

// Escapes special characters to prevent HTML injections
function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}
