const STORAGE_KEYS = {
  cashSettings: "assetTrackerCashSettings",
  creditCardSettings: "assetTrackerCreditCardSettings",
  endpoint: "assetTrackerEndpoint",
  investmentSettings: "assetTrackerInvestmentSettings",
  lastSheetRefreshAt: "assetTrackerLastSheetRefreshAt",
  loanSettings: "assetTrackerLoanSettings",
  legacyEntries: "assetTrackerRecentEntries",
  pending: "assetTrackerPendingTransactions",
  uploaded: "assetTrackerUploadedTransactions",
  writeToken: "assetTrackerWriteToken",
};

const DEFAULT_CASH_SETTINGS = {
  incomeCategories: ["Salary", "Bonus", "Interest", "Dividend", "Other Income"],
  expenseCategories: ["Food", "Transport", "Shopping", "Housing", "Utilities", "Health", "Travel", "Other Expense"],
  accounts: ["Cash", "Bank", "Wallet"],
};

const DEFAULT_CREDIT_CARD_SETTINGS = {
  cards: [],
};

const DEFAULT_INVESTMENT_SETTINGS = {
  assets: [],
  investmentCashAccounts: [],
  assetHoldingAccounts: [],
};

const DEFAULT_LOAN_SETTINGS = {
  loans: [],
};

const UNIT_DECIMAL_PLACES = 8;
const HISTORY_DEFAULT_RANGE_DAYS = 7;

const SETTING_KEYS = {
  cash: "cash_dropdown_options",
  creditCard: "credit_card_options",
  investment: "investment_dropdown_options",
  loan: "loan_options",
};

const SHEETS = {
  cash: "cash_transactions",
  investment: "investment_transactions",
  movement: "account_movements",
  openingHolding: "investment_opening_holdings",
  loan: "loan_transactions",
};

const editState = {
  cardOpening: null,
  cardPayment: null,
  cash: null,
  investment: null,
  initialLoan: null,
  loanPayment: null,
  movement: null,
  openingHolding: null,
  transfer: null,
};

const state = {
  cashSettings: readCashSettings(),
  creditCardSettings: readCreditCardSettings(),
  endpoint: localStorage.getItem(STORAGE_KEYS.endpoint) || "",
  investmentSettings: readInvestmentSettings(),
  lastSheetRefreshAt: localStorage.getItem(STORAGE_KEYS.lastSheetRefreshAt) || "",
  loanSettings: readLoanSettings(),
  pending: readTransactions(STORAGE_KEYS.pending),
  uploaded: readTransactions(STORAGE_KEYS.uploaded),
  writeToken: localStorage.getItem(STORAGE_KEYS.writeToken) || "",
};

migrateLegacyCreditCardLocalData();

let investmentAmountManuallyEdited = false;
let highlightedDraftId = "";
let toastTimer = null;

const today = new Date().toISOString().slice(0, 10);
const historyFilter = defaultHistoryFilter();

document.querySelectorAll('input[type="date"]:not(.history-filter-date)').forEach((input) => {
  input.value = today;
});

document.querySelectorAll(".tab-button").forEach((button) => {
  button.addEventListener("click", () => showTab(button.dataset.tab));
});

document.getElementById("dashboardAddButton").addEventListener("click", () => showTab("cash"));
document.getElementById("dashboardReviewButton").addEventListener("click", () => showTab("upload"));
document.getElementById("dashboardHistoryButton").addEventListener("click", () => showTab("history"));

document.addEventListener("click", (event) => {
  const navigation = event.target.closest("[data-open-tab]");
  if (navigation) {
    const tabName = navigation.dataset.openTab;
    if (["dashboard", "cash", "investment", "transfer", "credit-card", "loan", "upload", "history", "settings", "initial"].includes(tabName)) {
      showTab(tabName);
      if (tabName === "upload" && highlightedDraftId) focusDraftRow(highlightedDraftId);
      const focusId = navigation.dataset.focusId;
      if (focusId) focusElementById(focusId);
    }
  }

  const drilldown = event.target.closest("[data-dashboard-section]");
  if (drilldown) focusDashboardSection(drilldown.dataset.dashboardSection);

  const activity = event.target.closest("[data-activity-id]");
  if (activity) openActivityEntry(activity.dataset.activityId);

  if (event.target.closest("[data-toast-dismiss]")) hideToast();
});

document.getElementById("dashboardSheetAction").addEventListener("click", () => {
  if (state.endpoint) {
    loadUploadedTransactionsFromSheet();
  } else {
    showTab("settings");
    focusElementById("endpointInput");
  }
});

document.getElementById("cashForm").addEventListener("submit", (event) => {
  handleDraftSubmit(event, "cash", buildCashPayload);
});

document.querySelector('#cashForm select[name="type"]').addEventListener("change", () => {
  renderCashDropdowns();
});

document.querySelector('#cashForm select[name="accountGroup"]').addEventListener("change", () => {
  renderCashDropdowns();
});

document.querySelector('#cashForm select[name="account"]').addEventListener("change", () => {
  syncCashTransactionCurrency();
});

document.querySelector('#cashForm select[name="paymentMode"]').addEventListener("change", () => {
  renderCashInstallmentFields();
});

document.querySelector('#cashForm select[name="installmentInterestMode"]').addEventListener("change", () => {
  renderCashInstallmentFields();
});

document.querySelector('#cashForm select[name="installmentInterestPeriod"]').addEventListener("change", () => {
  renderCashInstallmentAmount();
});

document.querySelector('#cashForm input[name="installmentInterestRate"]').addEventListener("input", () => {
  renderCashInstallmentAmount();
});

document.querySelector('#cashForm input[name="installmentMonths"]').addEventListener("input", () => {
  renderCashInstallmentAmount();
});

document.querySelector('#cashForm input[name="amount"]').addEventListener("input", () => {
  renderCashInstallmentAmount();
});

document.getElementById("cardPaymentForm").addEventListener("submit", (event) => {
  handleDraftSubmit(event, "cardPayment", buildCardPaymentPayload);
});

document.getElementById("cardOpeningForm").addEventListener("submit", (event) => {
  handleDraftSubmit(event, "cardOpening", buildCardOpeningPayload);
});

document.querySelector('#cardPaymentForm select[name="creditCardId"]').addEventListener("change", () => {
  syncCreditCardFormCurrency("cardPaymentForm");
});

document.querySelector('#cardOpeningForm select[name="creditCardId"]').addEventListener("change", () => {
  syncCreditCardFormCurrency("cardOpeningForm");
});

document.getElementById("investmentForm").addEventListener("submit", (event) => {
  handleDraftSubmit(event, "investment", buildInvestmentPayload);
});

document.getElementById("movementForm").addEventListener("submit", (event) => {
  handleDraftSubmit(event, "movement", buildMovementPayload);
});

document.getElementById("openingHoldingForm").addEventListener("submit", (event) => {
  handleDraftSubmit(event, "openingHolding", buildOpeningHoldingPayload);
});

document.getElementById("transferForm").addEventListener("submit", (event) => {
  handleDraftSubmit(event, "transfer", buildTransferPayload);
});

document.getElementById("loanPaymentForm").addEventListener("submit", (event) => {
  handleDraftSubmit(event, "loanPayment", buildLoanPaymentPayload);
});

document.getElementById("initialLoanForm").addEventListener("submit", (event) => {
  handleDraftSubmit(event, "initialLoan", buildInitialLoanPayload);
});

document.querySelectorAll('#loanPaymentForm select[name="loanId"], #loanPaymentForm select[name="paymentType"], #loanPaymentForm select[name="allocationMode"], #loanPaymentForm select[name="forecastMode"], #loanPaymentForm input[name="amount"], #loanPaymentForm input[name="principalAmount"], #loanPaymentForm input[name="interestAmount"], #loanPaymentForm input[name="feeAmount"], #loanPaymentForm input[name="actualRemainingPrincipal"]').forEach((input) => {
  input.addEventListener("input", renderLoanPaymentEstimate);
  input.addEventListener("change", renderLoanPaymentEstimate);
});

document.querySelector('#initialLoanForm select[name="loanId"]').addEventListener("change", syncInitialLoanCurrency);
document.querySelector('#initialLoanForm select[name="initialType"]').addEventListener("change", renderInitialLoanFields);

document.querySelectorAll('#investmentForm input[name="units"], #investmentForm input[name="price"], #investmentForm input[name="fee"]').forEach((input) => {
  input.addEventListener("input", () => {
    renderInvestmentAmounts();
  });
});

document.querySelector('#investmentForm select[name="ticker"]').addEventListener("change", () => {
  syncSelectedInvestmentAsset();
});

document.querySelector('#investmentForm select[name="sourceCashGroup"]').addEventListener("change", () => {
  renderInvestmentDropdowns();
});

document.querySelector('#openingHoldingForm select[name="ticker"]').addEventListener("change", () => {
  syncSelectedOpeningHoldingAsset();
});

document.querySelector('#movementForm select[name="accountGroup"]').addEventListener("change", () => {
  renderMovementDropdowns();
});

document.querySelector('#transferForm select[name="fromAccountGroup"]').addEventListener("change", () => {
  renderTransferDropdowns();
});

document.querySelector('#transferForm select[name="toAccountGroup"]').addEventListener("change", () => {
  renderTransferDropdowns();
});

document.querySelector('#investmentForm input[name="totalAmount"]').addEventListener("input", () => {
  investmentAmountManuallyEdited = true;
});

document.getElementById("clearCashButton").addEventListener("click", () => {
  clearEntryForm("cash");
});

document.getElementById("clearInvestmentButton").addEventListener("click", () => {
  clearEntryForm("investment");
});

document.getElementById("clearTransferButton").addEventListener("click", () => {
  clearEntryForm("transfer");
});

document.getElementById("clearCardPaymentButton").addEventListener("click", () => {
  clearEntryForm("cardPayment");
});

document.getElementById("clearLoanPaymentButton").addEventListener("click", () => {
  clearEntryForm("loanPayment");
});

document.getElementById("cancelCashEditButton").addEventListener("click", () => {
  cancelEdit("cash");
});

document.getElementById("cancelInvestmentEditButton").addEventListener("click", () => {
  cancelEdit("investment");
});

document.getElementById("cancelMovementEditButton").addEventListener("click", () => {
  cancelEdit("movement");
});

document.getElementById("cancelOpeningHoldingEditButton").addEventListener("click", () => {
  cancelEdit("openingHolding");
});

document.getElementById("cancelTransferEditButton").addEventListener("click", () => {
  cancelEdit("transfer");
});

document.getElementById("cancelCardPaymentEditButton").addEventListener("click", () => {
  cancelEdit("cardPayment");
});

document.getElementById("cancelCardOpeningEditButton").addEventListener("click", () => {
  cancelEdit("cardOpening");
});

document.getElementById("cancelLoanPaymentEditButton").addEventListener("click", () => {
  cancelEdit("loanPayment");
});

document.getElementById("cancelInitialLoanEditButton").addEventListener("click", () => {
  cancelEdit("initialLoan");
});

document.getElementById("uploadButton").addEventListener("click", () => {
  uploadValidPendingTransactions();
});

document.getElementById("loadUploadedButton").addEventListener("click", () => {
  loadUploadedTransactionsFromSheet();
});

document.getElementById("historyStartDate").addEventListener("change", () => {
  updateHistoryFilterFromInputs();
});

document.getElementById("historyEndDate").addEventListener("change", () => {
  updateHistoryFilterFromInputs();
});

document.getElementById("historyLastSevenDaysButton").addEventListener("click", () => {
  resetHistoryFilter();
});

document.getElementById("saveSettingsButton").addEventListener("click", () => {
  saveSettings();
});

document.getElementById("validateConnectionButton").addEventListener("click", () => {
  validateConnection();
});

document.getElementById("resetSettingsButton").addEventListener("click", () => {
  resetDropdownSettings();
});

document.getElementById("clearAllLocalDataButton").addEventListener("click", () => {
  clearAllLocalData();
});

document.getElementById("addInvestmentAssetButton").addEventListener("click", () => {
  appendInvestmentAssetRow();
});

document.getElementById("addCreditCardButton").addEventListener("click", () => {
  appendCreditCardRow();
});

document.getElementById("addLoanButton").addEventListener("click", () => {
  appendLoanRow();
});

document.getElementById("clearPendingButton").addEventListener("click", () => {
  clearPendingDrafts();
});

document.getElementById("clearHistoryButton").addEventListener("click", () => {
  clearLocalHistory();
});

document.getElementById("clearLocalEntriesButton").addEventListener("click", () => {
  if (clearPendingAndHistory()) showToast("Local entries cleared");
});

renderCashDropdowns();
renderCreditCardDropdowns();
renderInvestmentDropdowns();
renderMovementDropdowns();
renderOpeningHoldingDropdowns();
renderTransferDropdowns();
renderLoanDropdowns();
renderInitialLoanFields();
renderLoanPaymentEstimate();
renderInvestmentAmounts({ forceAmount: true });
renderSettingsInputs();
syncHistoryFilterInputs();
render();
syncSettingsFromSheet();

function showTab(tabName) {
  document.querySelectorAll(".tab-button").forEach((button) => {
    const isActive = button.dataset.tab === tabName;
    button.classList.toggle("active", isActive);
    if (isActive) {
      button.setAttribute("aria-current", "page");
    } else {
      button.removeAttribute("aria-current");
    }
  });

  document.querySelectorAll("[data-panel]").forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.panel === tabName);
  });
}

function focusElementById(elementId) {
  window.requestAnimationFrame(() => {
    const element = document.getElementById(elementId);
    if (!element) return;
    element.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
    element.focus({ preventScroll: true });
  });
}

function focusDashboardSection(elementId) {
  const element = document.getElementById(elementId);
  if (!element) return;
  element.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  element.focus({ preventScroll: true });
}

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function transactionRowById(id) {
  return [...document.querySelectorAll("[data-transaction-id]")]
    .find((row) => row.dataset.transactionId === id);
}

function focusDraftRow(id) {
  window.requestAnimationFrame(() => {
    const row = transactionRowById(id);
    if (!row) return;
    row.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
    row.focus({ preventScroll: true });
  });
}

function openActivityEntry(id) {
  const entry = allLocalTransactions().find((item) => item.id === id);
  if (!entry) return;
  if (entry.status === "pending") {
    editPendingTransaction(id);
    return;
  }

  const date = transactionDisplayDate(entry);
  if (date) {
    historyFilter.startDate = date;
    historyFilter.endDate = date;
    syncHistoryFilterInputs();
  }
  renderHistory();
  showTab("history");
  window.requestAnimationFrame(() => {
    const row = transactionRowById(id);
    if (!row) return;
    row.classList.add("is-highlighted");
    row.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
    row.focus({ preventScroll: true });
  });
}

function handleDraftSubmit(event, kind, buildPayload) {
  event.preventDefault();
  const form = event.currentTarget;
  const payload = buildPayload(new FormData(form));
  const editingId = editState[kind];
  const validation = validateTransaction(payload);
  let wasEdited = false;

  if (editingId) {
    const index = state.pending.findIndex((entry) => entry.id === editingId);
    if (index >= 0) {
      state.pending[index] = {
        ...payload,
        id: editingId,
        createdAt: state.pending[index].createdAt,
        status: "pending",
        updatedAt: new Date().toISOString(),
      };
      wasEdited = true;
    }
    editState[kind] = null;
  } else {
    state.pending = [payload, ...state.pending];
  }

  highlightedDraftId = editingId || payload.id;

  persistTransactions();
  form.reset();
  resetFormDates();
  renderCashDropdowns();
  renderCreditCardDropdowns();
  renderInvestmentDropdowns();
  renderMovementDropdowns();
  renderOpeningHoldingDropdowns();
  renderTransferDropdowns();
  renderLoanDropdowns();
  renderInitialLoanFields();
  renderLoanPaymentEstimate();
  investmentAmountManuallyEdited = false;
  renderInvestmentAmounts({ forceAmount: true });
  updateFormMode("cash");
  updateFormMode("cardPayment");
  updateFormMode("cardOpening");
  updateFormMode("investment");
  updateFormMode("movement");
  updateFormMode("openingHolding");
  updateFormMode("transfer");
  updateFormMode("initialLoan");
  updateFormMode("loanPayment");
  render();
  showDraftConfirmation(payload, validation, wasEdited);
}

function buildCashPayload(formData) {
  const amount = toNumber(formData.get("amount"));
  const type = text(formData.get("type"));
  const category = text(formData.get("category"));
  const requestedAccountGroup = text(formData.get("accountGroup"));
  const accountGroup = type === "expense" && requestedAccountGroup === "credit_card" ? "credit_card" : "cash";
  const selectedCard = accountGroup === "credit_card" ? findCreditCard(formData.get("account")) : null;
  const account = selectedCard ? creditCardDisplayName(selectedCard) : text(formData.get("account"));
  const currency = text(formData.get("currency")).toUpperCase();
  const paymentMode = accountGroup === "credit_card" && text(formData.get("paymentMode")) === "installment" ? "installment" : "one_time";
  const installmentMonths = paymentMode === "installment" ? Math.trunc(toNumber(formData.get("installmentMonths"))) : 0;
  const installmentInterestMode = paymentMode === "installment"
    ? normalizeInstallmentInterestMode(formData.get("installmentInterestMode"))
    : "none";
  const installmentInterestPeriod = installmentInterestMode === "flat"
    ? normalizeInstallmentInterestPeriod(formData.get("installmentInterestPeriod"))
    : "";
  const installmentInterestRate = installmentInterestMode === "flat" ? toNumber(formData.get("installmentInterestRate")) : 0;
  const installmentTerms = calculateInstallmentTerms(
    amount,
    installmentMonths,
    installmentInterestMode,
    installmentInterestPeriod,
    installmentInterestRate,
  );

  return {
    table: SHEETS.cash,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: "pending",
    data: {
      transaction_id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      date: text(formData.get("date")),
      type,
      category,
      account_group: accountGroup,
      account,
      credit_card_id: selectedCard?.id || "",
      payment_mode: paymentMode,
      installment_months: installmentMonths,
      installment_monthly_amount: installmentTerms.monthlyAmount,
      installment_interest_mode: installmentInterestMode,
      installment_interest_period: installmentInterestPeriod,
      installment_interest_rate: installmentInterestRate,
      installment_total_interest: installmentTerms.totalInterest,
      installment_total_repayable: installmentTerms.totalRepayable,
      amount,
      currency,
      note: text(formData.get("note")),
    },
    summary: {
      kind: type,
      label: accountGroup === "credit_card"
        ? `${category} · ${account}${installmentSummarySuffix({
          payment_mode: paymentMode,
          installment_months: installmentMonths,
          installment_interest_mode: installmentInterestMode,
          installment_interest_period: installmentInterestPeriod,
          installment_interest_rate: installmentInterestRate,
        })}`
        : category,
      amount: paymentMode === "installment" ? installmentTerms.totalRepayable : amount,
      currency,
    },
  };
}

function buildInvestmentPayload(formData) {
  const unitsRaw = text(formData.get("units"));
  const priceRaw = text(formData.get("price"));
  const feeRaw = text(formData.get("fee"));
  const units = toNumber(unitsRaw);
  const price = toNumber(priceRaw);
  const fee = toNumber(feeRaw);
  const calculatedAmount = calculateInvestmentFormulaAmount(unitsRaw, priceRaw, feeRaw);
  const ticker = text(formData.get("ticker")).toUpperCase();
  const selectedAsset = findInvestmentAsset(ticker);
  const assetName = selectedAsset ? selectedAsset.name : text(formData.get("assetName"));
  const assetType = selectedAsset ? selectedAsset.type : text(formData.get("assetType"));
  const sourceCashGroup = normalizeSourceCashGroup(formData.get("sourceCashGroup"));
  const sourceCashAccount = text(formData.get("sourceCashAccount"));
  const destinationInvestmentAccount = text(formData.get("account"));
  const totalAmount = toNumber(formData.get("totalAmount"));
  const currency = text(formData.get("currency")).toUpperCase();

  return {
    table: SHEETS.investment,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: "pending",
    data: {
      investment_id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      date: text(formData.get("date")),
      action: text(formData.get("action")),
      asset_name: assetName,
      asset_type: assetType,
      ticker,
      account: destinationInvestmentAccount,
      source_cash_group: sourceCashGroup,
      source_cash_account: sourceCashAccount,
      destination_investment_account: destinationInvestmentAccount,
      units,
      price,
      fee,
      calculated_amount: calculatedAmount,
      total_amount: totalAmount,
      currency,
      note: text(formData.get("note")),
    },
    summary: {
      kind: "investment",
      label: ticker || assetName,
      amount: totalAmount,
      currency,
    },
  };
}

function buildMovementPayload(formData) {
  const accountGroup = normalizeCashAccountGroup(formData.get("accountGroup"));
  const account = text(formData.get("account"));
  const amount = toNumber(formData.get("amount"));
  const currency = text(formData.get("currency")).toUpperCase();

  return {
    table: SHEETS.movement,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: "pending",
    data: {
      movement_id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      date: text(formData.get("date")),
      movement_type: "opening_balance",
      account_group: accountGroup,
      account,
      amount,
      currency,
      note: text(formData.get("note")),
    },
    summary: {
      kind: "opening_balance",
      label: `${accountGroupLabel(accountGroup)}: ${account}`,
      amount,
      currency,
    },
  };
}

function buildOpeningHoldingPayload(formData) {
  const ticker = text(formData.get("ticker")).toUpperCase();
  const selectedAsset = findInvestmentAsset(ticker);
  const assetName = selectedAsset ? selectedAsset.name : text(formData.get("assetName"));
  const assetType = selectedAsset ? selectedAsset.type : text(formData.get("assetType"));
  const units = toNumber(formData.get("units"));
  const costBasis = toNumber(formData.get("costBasis"));
  const currency = text(formData.get("currency")).toUpperCase();

  return {
    table: SHEETS.openingHolding,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: "pending",
    data: {
      holding_id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      date: text(formData.get("date")),
      asset_name: assetName,
      asset_type: assetType,
      ticker,
      account: text(formData.get("account")),
      units,
      cost_basis: costBasis,
      currency,
      note: text(formData.get("note")),
    },
    summary: {
      kind: "opening_investment",
      label: ticker || assetName,
      amount: costBasis,
      currency,
    },
  };
}

function buildTransferPayload(formData) {
  const fromAccountGroup = normalizeCashAccountGroup(formData.get("fromAccountGroup"));
  const toAccountGroup = normalizeCashAccountGroup(formData.get("toAccountGroup"));
  const fromAccount = text(formData.get("fromAccount"));
  const toAccount = text(formData.get("toAccount"));
  const amount = toNumber(formData.get("amount"));
  const currency = text(formData.get("currency")).toUpperCase();

  return {
    table: SHEETS.movement,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: "pending",
    data: {
      movement_id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      date: text(formData.get("date")),
      movement_type: "transfer",
      account_group: "",
      account: "",
      from_account_group: fromAccountGroup,
      from_account: fromAccount,
      to_account_group: toAccountGroup,
      to_account: toAccount,
      amount,
      currency,
      note: text(formData.get("note")),
    },
    summary: {
      kind: "transfer",
      label: `${accountGroupLabel(fromAccountGroup)}: ${fromAccount} -> ${accountGroupLabel(toAccountGroup)}: ${toAccount}`,
      amount,
      currency,
    },
  };
}

function buildCardPaymentPayload(formData) {
  const card = findCreditCard(formData.get("creditCardId"));
  const amount = toNumber(formData.get("amount"));
  const currency = text(formData.get("currency")).toUpperCase();
  const cashAccount = text(formData.get("cashAccount"));

  return {
    table: SHEETS.movement,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: "pending",
    data: {
      movement_id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      date: text(formData.get("date")),
      movement_type: "credit_card_payment",
      account_group: "",
      account: "",
      from_account_group: "cash",
      from_account: cashAccount,
      to_account_group: "credit_card",
      to_account: card ? creditCardDisplayName(card) : "",
      credit_card_id: card?.id || text(formData.get("creditCardId")),
      amount,
      currency,
      note: text(formData.get("note")),
    },
    summary: {
      kind: "credit_card_payment",
      label: `${cashAccount} -> ${card ? creditCardDisplayName(card) : "Credit Card"}`,
      amount,
      currency,
    },
  };
}

function buildCardOpeningPayload(formData) {
  const card = findCreditCard(formData.get("creditCardId"));
  const amount = toNumber(formData.get("amount"));
  const currency = text(formData.get("currency")).toUpperCase();

  return {
    table: SHEETS.movement,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: "pending",
    data: {
      movement_id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      date: text(formData.get("date")),
      movement_type: "opening_credit_card_balance",
      account_group: "credit_card",
      account: card ? creditCardDisplayName(card) : "",
      from_account_group: "",
      from_account: "",
      to_account_group: "",
      to_account: "",
      credit_card_id: card?.id || text(formData.get("creditCardId")),
      amount,
      currency,
      note: text(formData.get("note")),
    },
    summary: {
      kind: "opening_credit_card_balance",
      label: `Opening debt: ${card ? creditCardDisplayName(card) : "Credit Card"}`,
      amount,
      currency,
    },
  };
}

function buildInitialLoanPayload(formData) {
  const loan = findLoan(formData.get("loanId"));
  const eventType = text(formData.get("initialType")) === "opening_balance" ? "opening_balance" : "disbursement";
  const principalAmount = toNumber(formData.get("principal"));
  const balanceBefore = loan ? loanBalanceForId(loan.id, allLocalTransactions(), editState.initialLoan) : 0;
  const currency = text(formData.get("currency")).toUpperCase();

  return {
    table: SHEETS.loan,
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    status: "pending",
    data: {
      loan_transaction_id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
      date: text(formData.get("date")),
      event_type: eventType,
      loan_id: loan?.id || text(formData.get("loanId")),
      loan_name: loan?.name || "",
      lender: loan?.lender || "",
      cash_account: eventType === "disbursement" ? text(formData.get("cashAccount")) : "",
      principal_amount: principalAmount,
      interest_amount: 0,
      fee_amount: 0,
      total_amount: principalAmount,
      balance_after: balanceBefore + principalAmount,
      balance_source: "reported",
      allocation_mode: "exact",
      currency,
      note: text(formData.get("note")),
    },
    summary: {
      kind: eventType,
      label: `${eventType === "disbursement" ? "Loan disbursement" : "Opening loan"}: ${loan?.name || "Loan"}`,
      amount: principalAmount,
      currency,
    },
  };
}

function buildLoanPaymentPayload(formData) {
  const createdAt = new Date().toISOString();
  const paymentDate = text(formData.get("date"));
  const loan = findLoan(formData.get("loanId"));
  const eventType = normalizeLoanPaymentType(formData.get("paymentType"));
  const allocationMode = text(formData.get("allocationMode")) === "exact" ? "exact" : "estimate";
  const amountInput = toNumber(formData.get("amount"));
  const feeAmount = Math.max(0, toNumber(formData.get("feeAmount")));
  const editingEntry = editState.loanPayment ? state.pending.find((entry) => entry.id === editState.loanPayment) : null;
  const orderCreatedAt = editingEntry?.createdAt || createdAt;
  const balanceBefore = loan ? loanBalanceBeforeEvent(loan.id, paymentDate, orderCreatedAt, allLocalTransactions(), editState.loanPayment) : 0;
  const estimate = calculateLoanPaymentEstimate(loan, balanceBefore, editState.loanPayment);
  let totalAmount = amountInput;
  const principalProvided = text(formData.get("principalAmount")) !== "";
  let principalAmount = Math.max(0, toNumber(formData.get("principalAmount")));
  let interestAmount = Math.max(0, toNumber(formData.get("interestAmount")));
  let balanceAfter;
  let balanceSource = "derived";

  if (allocationMode === "estimate") {
    if (!(totalAmount > 0)) {
      totalAmount = eventType === "settlement"
        ? balanceBefore + estimate.interest + feeAmount
        : estimate.payment;
    }
    if (eventType === "extra_payment") {
      interestAmount = 0;
      principalAmount = Math.max(0, totalAmount - feeAmount);
    } else if (eventType === "settlement") {
      interestAmount = Math.min(Math.max(0, totalAmount - feeAmount), estimate.interest);
      principalAmount = Math.min(balanceBefore, Math.max(0, totalAmount - interestAmount - feeAmount));
    } else {
      interestAmount = Math.min(Math.max(0, totalAmount - feeAmount), estimate.interest);
      principalAmount = Math.min(balanceBefore, Math.max(0, totalAmount - interestAmount - feeAmount));
    }
    balanceAfter = Math.max(0, balanceBefore - principalAmount);
  } else {
    const reportedBalance = text(formData.get("actualRemainingPrincipal"));
    if (reportedBalance !== "") {
      balanceAfter = Math.max(0, toNumber(reportedBalance));
      balanceSource = "reported";
      const derivedPrincipal = balanceBefore - balanceAfter;
      if (!principalProvided && derivedPrincipal >= 0) principalAmount = derivedPrincipal;
    } else {
      balanceAfter = Math.max(0, balanceBefore - principalAmount);
    }
  }

  const currency = loan?.currency || "";
  return {
    table: SHEETS.loan,
    id: crypto.randomUUID(),
    createdAt,
    updatedAt: createdAt,
    status: "pending",
    data: {
      loan_transaction_id: crypto.randomUUID(),
      created_at: createdAt,
      date: paymentDate,
      event_type: eventType,
      loan_id: loan?.id || text(formData.get("loanId")),
      loan_name: loan?.name || "",
      lender: loan?.lender || "",
      cash_account: text(formData.get("cashAccount")),
      principal_amount: roundMoney(principalAmount),
      interest_amount: roundMoney(interestAmount),
      fee_amount: roundMoney(feeAmount),
      total_amount: roundMoney(totalAmount),
      balance_after: roundMoney(balanceAfter),
      balance_source: balanceSource,
      allocation_mode: allocationMode,
      currency,
      note: text(formData.get("note")),
    },
    summary: {
      kind: eventType,
      label: `${loanPaymentTypeLabel(eventType)}: ${loan?.name || "Loan"}`,
      amount: totalAmount,
      currency,
    },
  };
}

async function uploadValidPendingTransactions() {
  const validEntries = state.pending.filter((entry) => validateTransaction(entry).valid);
  setInlineStatus("uploadStatus", "Preparing upload...");

  if (!state.endpoint) {
    setInlineStatus("uploadStatus", "Set Google Sheet endpoint in Settings before upload.", "warning");
    showToast("Set Google Sheet endpoint in Settings before upload.", "warning");
    return;
  }

  if (validEntries.length === 0) {
    setInlineStatus("uploadStatus", "No valid pending transactions to upload.", "warning");
    showToast("No valid pending transactions to upload.", "warning");
    return;
  }

  const uploadedIds = [];

  for (const entry of validEntries) {
    try {
      await sendToGoogleSheet(entry);
      uploadedIds.push(entry.id);
    } catch (error) {
      console.error(error);
    }
  }

  if (uploadedIds.length > 0) {
    const uploadedAt = new Date().toISOString();
    const uploadedEntries = state.pending
      .filter((entry) => uploadedIds.includes(entry.id))
      .map((entry) => ({
        ...entry,
        status: "uploaded",
        uploadedAt,
        updatedAt: uploadedAt,
      }));

    state.pending = state.pending.filter((entry) => !uploadedIds.includes(entry.id));
    state.uploaded = [...uploadedEntries, ...state.uploaded].slice(0, 120);
    persistTransactions();
    render();
  }

  if (uploadedIds.length === validEntries.length) {
    setInlineStatus("uploadStatus", `Upload request sent for ${uploadedIds.length} transaction(s). Marked as uploaded in this browser; Google Sheet acceptance could not be confirmed.`);
    showToast("Upload request sent · verification unavailable");
  } else {
    setInlineStatus("uploadStatus", `Upload request sent for ${uploadedIds.length}; ${validEntries.length - uploadedIds.length} remain as local drafts. Google Sheet acceptance could not be confirmed.`, "warning");
    showToast(`Upload request sent for ${uploadedIds.length}; some drafts remain.`, "warning");
  }
}

async function sendToGoogleSheet(payload) {
  const response = await fetch(state.endpoint, {
    method: "POST",
    mode: "no-cors",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify({
      action: "append",
      table: payload.table,
      token: state.writeToken,
      data: dataForGoogleSheet(payload),
    }),
  });

  if (response.type !== "opaque" && !response.ok) {
    throw new Error(`Upload failed with status ${response.status}`);
  }
}

async function loadUploadedTransactionsFromSheet() {
  if (!state.endpoint) {
    showToast("Set Google Sheet endpoint in Settings before loading uploaded transactions.", "warning");
    return;
  }

  try {
    const remoteRows = await getRemoteTransactions([SHEETS.cash, SHEETS.investment, SHEETS.movement, SHEETS.openingHolding, SHEETS.loan]);
    const uploaded = [
      ...remoteRows.cash.map((data) => transactionFromSheetRow(SHEETS.cash, data)),
      ...remoteRows.investment.map((data) => transactionFromSheetRow(SHEETS.investment, data)),
      ...remoteRows.movement.map((data) => transactionFromSheetRow(SHEETS.movement, data)),
      ...remoteRows.openingHolding.map((data) => transactionFromSheetRow(SHEETS.openingHolding, data)),
      ...remoteRows.loan.map((data) => transactionFromSheetRow(SHEETS.loan, data)),
    ].filter((entry) => !isLegacyCreditCardTransaction(entry));

    state.uploaded = mergeTransactionsByRemoteId(state.uploaded, uploaded);
    state.lastSheetRefreshAt = new Date().toISOString();
    localStorage.setItem(STORAGE_KEYS.lastSheetRefreshAt, state.lastSheetRefreshAt);
    persistTransactions();
    render();
    showToast(`Loaded ${uploaded.length} uploaded transaction(s) from Google Sheet`);
  } catch (error) {
    console.error(error);
    showToast("Could not load uploaded transactions from Google Sheet.", "warning");
  }
}

async function backupSettings() {
  await Promise.all([
    upsertRemoteSetting(SETTING_KEYS.cash, state.cashSettings),
    upsertRemoteSetting(SETTING_KEYS.creditCard, state.creditCardSettings),
    upsertRemoteSetting(SETTING_KEYS.investment, state.investmentSettings),
    upsertRemoteSetting(SETTING_KEYS.loan, state.loanSettings),
  ]);
}

async function upsertRemoteSetting(settingKey, value) {
  const response = await fetch(state.endpoint, {
    method: "POST",
    mode: "no-cors",
    headers: {
      "Content-Type": "text/plain;charset=utf-8",
    },
    body: JSON.stringify({
      action: "upsertSetting",
      setting_key: settingKey,
      token: state.writeToken,
      value_json: JSON.stringify(value),
    }),
  });

  if (response.type !== "opaque" && !response.ok) {
    throw new Error(`Settings backup failed with status ${response.status}`);
  }
}

function editPendingTransaction(id) {
  const entry = state.pending.find((item) => item.id === id);
  if (!entry) return;

  if (entry.table === SHEETS.cash) {
    fillCashForm(entry);
    editState.cash = id;
    showTab("cash");
    updateFormMode("cash");
    return;
  }

  if (entry.table === SHEETS.investment) {
    fillInvestmentForm(entry);
    editState.investment = id;
    showTab("investment");
    updateFormMode("investment");
    return;
  }

  if (entry.table === SHEETS.movement) {
    if (entry.data.movement_type === "transfer") {
      fillTransferForm(entry);
      editState.transfer = id;
      showTab("transfer");
      updateFormMode("transfer");
    } else if (entry.data.movement_type === "credit_card_payment") {
      fillCardPaymentForm(entry);
      editState.cardPayment = id;
      showTab("credit-card");
      updateFormMode("cardPayment");
    } else if (entry.data.movement_type === "opening_credit_card_balance") {
      fillCardOpeningForm(entry);
      editState.cardOpening = id;
      showTab("initial");
      updateFormMode("cardOpening");
    } else {
      fillMovementForm(entry);
      editState.movement = id;
      showTab("initial");
      updateFormMode("movement");
    }
    return;
  }

  if (entry.table === SHEETS.openingHolding) {
    fillOpeningHoldingForm(entry);
    editState.openingHolding = id;
    showTab("initial");
    updateFormMode("openingHolding");
    return;
  }

  if (entry.table === SHEETS.loan) {
    if (["disbursement", "opening_balance"].includes(entry.data.event_type)) {
      editState.initialLoan = id;
      fillInitialLoanForm(entry);
      showTab("initial");
      updateFormMode("initialLoan");
    } else {
      editState.loanPayment = id;
      fillLoanPaymentForm(entry);
      showTab("loan");
      updateFormMode("loanPayment");
    }
  }
}

function deleteTransaction(id) {
  const pendingIndex = state.pending.findIndex((entry) => entry.id === id);
  const uploadedIndex = state.uploaded.findIndex((entry) => entry.id === id);

  if (pendingIndex === -1 && uploadedIndex === -1) return;
  const isPending = pendingIndex >= 0;
  const confirmation = isPending
    ? "Delete this local draft? It has not been uploaded."
    : "Remove this record from this browser? The Google Sheet row will not be deleted.";
  if (!window.confirm(confirmation)) return;

  if (pendingIndex >= 0) {
    const entry = state.pending[pendingIndex];
    state.pending.splice(pendingIndex, 1);
    if (editState.cash === entry.id) cancelEdit("cash");
    if (editState.investment === entry.id) cancelEdit("investment");
    if (editState.movement === entry.id) cancelEdit("movement");
    if (editState.openingHolding === entry.id) cancelEdit("openingHolding");
    if (editState.transfer === entry.id) cancelEdit("transfer");
    if (editState.cardPayment === entry.id) cancelEdit("cardPayment");
    if (editState.cardOpening === entry.id) cancelEdit("cardOpening");
    if (editState.initialLoan === entry.id) cancelEdit("initialLoan");
    if (editState.loanPayment === entry.id) cancelEdit("loanPayment");
  }

  if (uploadedIndex >= 0) {
    state.uploaded.splice(uploadedIndex, 1);
  }

  persistTransactions();
  render();
  showToast(isPending ? "Local draft deleted" : "Record removed from this browser");
}

function fillCashForm(entry) {
  const form = document.getElementById("cashForm");
  form.elements.date.value = entry.data.date;
  form.elements.type.value = entry.data.type;
  form.elements.accountGroup.value = cashTransactionAccountGroup(entry);
  renderCashDropdowns();
  form.elements.category.value = entry.data.category;
  form.elements.account.value = entry.data.credit_card_id || entry.data.account;
  form.elements.paymentMode.value = normalizePaymentMode(entry.data.payment_mode);
  form.elements.installmentMonths.value = Number(entry.data.installment_months || 0) || "";
  form.elements.installmentInterestMode.value = normalizeInstallmentInterestMode(entry.data.installment_interest_mode);
  form.elements.installmentInterestPeriod.value = normalizeInstallmentInterestPeriod(entry.data.installment_interest_period);
  form.elements.installmentInterestRate.value = Number(entry.data.installment_interest_rate || 0) || "";
  form.elements.amount.value = entry.data.amount;
  form.elements.currency.value = entry.data.currency;
  form.elements.note.value = entry.data.note;
  renderCashInstallmentFields();
}

function fillCardPaymentForm(entry) {
  const form = document.getElementById("cardPaymentForm");
  form.elements.date.value = entry.data.date;
  renderCreditCardDropdowns();
  form.elements.cashAccount.value = entry.data.from_account;
  form.elements.creditCardId.value = entry.data.credit_card_id;
  form.elements.amount.value = entry.data.amount;
  form.elements.currency.value = entry.data.currency;
  form.elements.note.value = entry.data.note;
}

function fillCardOpeningForm(entry) {
  const form = document.getElementById("cardOpeningForm");
  form.elements.date.value = entry.data.date;
  renderCreditCardDropdowns();
  form.elements.creditCardId.value = entry.data.credit_card_id;
  form.elements.amount.value = entry.data.amount;
  form.elements.currency.value = entry.data.currency;
  form.elements.note.value = entry.data.note;
}

function fillInvestmentForm(entry) {
  const form = document.getElementById("investmentForm");
  form.elements.date.value = entry.data.date;
  form.elements.action.value = entry.data.action;
  renderInvestmentDropdowns();
  form.elements.ticker.value = entry.data.ticker;
  syncSelectedInvestmentAsset();
  if (!findInvestmentAsset(entry.data.ticker)) {
    form.elements.assetName.value = entry.data.asset_name;
    form.elements.assetType.value = entry.data.asset_type;
  }
  form.elements.sourceCashGroup.value = investmentSourceCashGroup(entry);
  renderInvestmentDropdowns();
  form.elements.sourceCashAccount.value = entry.data.source_cash_account || "";
  form.elements.account.value = entry.data.destination_investment_account || entry.data.account;
  form.elements.units.value = entry.data.units;
  form.elements.price.value = entry.data.price;
  form.elements.fee.value = entry.data.fee;
  form.elements.totalAmount.value = entry.data.total_amount;
  form.elements.currency.value = entry.data.currency;
  form.elements.note.value = entry.data.note;
  investmentAmountManuallyEdited = true;
  renderInvestmentAmounts();
}

function fillMovementForm(entry) {
  const form = document.getElementById("movementForm");
  form.elements.date.value = entry.data.date;
  form.elements.accountGroup.value = entry.data.account_group;
  renderMovementDropdowns();
  form.elements.account.value = entry.data.account;
  form.elements.amount.value = entry.data.amount;
  form.elements.currency.value = entry.data.currency;
  form.elements.note.value = entry.data.note;
}

function fillOpeningHoldingForm(entry) {
  const form = document.getElementById("openingHoldingForm");
  form.elements.date.value = entry.data.date;
  renderOpeningHoldingDropdowns();
  form.elements.ticker.value = entry.data.ticker;
  syncSelectedOpeningHoldingAsset();
  if (!findInvestmentAsset(entry.data.ticker)) {
    form.elements.assetName.value = entry.data.asset_name;
    form.elements.assetType.value = entry.data.asset_type;
  }
  form.elements.account.value = entry.data.account;
  form.elements.units.value = entry.data.units;
  form.elements.costBasis.value = entry.data.cost_basis;
  form.elements.currency.value = entry.data.currency;
  form.elements.note.value = entry.data.note;
}

function fillTransferForm(entry) {
  const form = document.getElementById("transferForm");
  form.elements.date.value = entry.data.date;
  form.elements.fromAccountGroup.value = normalizeCashAccountGroup(entry.data.from_account_group);
  form.elements.toAccountGroup.value = normalizeCashAccountGroup(entry.data.to_account_group);
  renderTransferDropdowns();
  form.elements.fromAccount.value = entry.data.from_account;
  form.elements.toAccount.value = entry.data.to_account;
  form.elements.amount.value = entry.data.amount;
  form.elements.currency.value = entry.data.currency;
  form.elements.note.value = entry.data.note;
}

function fillInitialLoanForm(entry) {
  const form = document.getElementById("initialLoanForm");
  renderLoanDropdowns();
  form.elements.loanId.value = entry.data.loan_id;
  form.elements.initialType.value = entry.data.event_type;
  form.elements.cashAccount.value = entry.data.cash_account;
  form.elements.principal.value = entry.data.principal_amount;
  form.elements.date.value = entry.data.date;
  form.elements.currency.value = entry.data.currency;
  form.elements.note.value = entry.data.note;
  renderInitialLoanFields();
}

function fillLoanPaymentForm(entry) {
  const form = document.getElementById("loanPaymentForm");
  renderLoanDropdowns();
  form.elements.loanId.value = entry.data.loan_id;
  form.elements.date.value = entry.data.date;
  form.elements.paymentType.value = loanPaymentTypeForForm(entry.data.event_type);
  form.elements.cashAccount.value = entry.data.cash_account;
  form.elements.amount.value = entry.data.total_amount;
  form.elements.allocationMode.value = entry.data.allocation_mode === "exact" ? "exact" : "estimate";
  form.elements.principalAmount.value = entry.data.principal_amount;
  form.elements.interestAmount.value = entry.data.interest_amount;
  form.elements.feeAmount.value = entry.data.fee_amount;
  form.elements.actualRemainingPrincipal.value = entry.data.balance_after;
  form.elements.note.value = entry.data.note;
  form.dataset.allocationMode = entry.data.allocation_mode === "exact" ? "exact" : "estimate";
  renderLoanPaymentEstimate();
}

function clearEntryForm(kind) {
  editState[kind] = null;
  const form = document.getElementById(`${kind}Form`);
  form.reset();
  form.querySelectorAll('input[type="date"]').forEach((input) => {
    input.value = today;
  });

  if (kind === "cash") {
    renderCashDropdowns();
  } else if (kind === "investment") {
    investmentAmountManuallyEdited = false;
    renderInvestmentDropdowns();
    renderInvestmentAmounts({ forceAmount: true });
  } else if (kind === "transfer") {
    renderTransferDropdowns();
  } else if (kind === "cardPayment") {
    renderCreditCardDropdowns();
  } else if (kind === "loanPayment") {
    form.dataset.allocationMode = "estimate";
    renderLoanDropdowns();
    renderLoanPaymentEstimate();
  }

  updateFormMode(kind);
  showToast("Form cleared");
}

function cancelEdit(kind) {
  editState[kind] = null;
  const form = document.getElementById(`${kind}Form`);
  form.reset();
  resetFormDates();
  renderCashDropdowns();
  renderCreditCardDropdowns();
  renderInvestmentDropdowns();
  renderMovementDropdowns();
  renderOpeningHoldingDropdowns();
  renderTransferDropdowns();
  renderLoanDropdowns();
  renderInitialLoanFields();
  renderLoanPaymentEstimate();
  investmentAmountManuallyEdited = false;
  renderInvestmentAmounts({ forceAmount: true });
  updateFormMode(kind);
  showToast("Edit cancelled");
}

function updateFormMode(kind) {
  const isEditing = Boolean(editState[kind]);
  const config = {
    cash: {
      cancelButtonId: "cancelCashEditButton",
      editText: "Editing pending cash transaction",
      idleText: "Save as pending draft before upload",
      saveButtonId: "saveCashButton",
      saveText: "Save Pending Cash",
      updateText: "Update Pending Cash",
    },
    cardPayment: {
      cancelButtonId: "cancelCardPaymentEditButton",
      editText: "Editing pending credit card payment",
      idleText: "Paying a card reduces cash and card debt without adding another expense",
      saveButtonId: "saveCardPaymentButton",
      saveText: "Save Pending Card Payment",
      updateText: "Update Pending Card Payment",
    },
    cardOpening: {
      cancelButtonId: "cancelCardOpeningEditButton",
      editText: "Editing pending opening credit card balance",
      idleText: "Record debt that existed before tracking began",
      saveButtonId: "saveCardOpeningButton",
      saveText: "Save Opening Card Balance",
      updateText: "Update Opening Card Balance",
    },
    investment: {
      cancelButtonId: "cancelInvestmentEditButton",
      editText: "Editing pending investment transaction",
      idleText: "Save as pending draft before upload",
      saveButtonId: "saveInvestmentButton",
      saveText: "Save Pending Investment",
      updateText: "Update Pending Investment",
    },
    movement: {
      cancelButtonId: "cancelMovementEditButton",
      editText: "Editing pending opening balance",
      idleText: "Save as pending draft before upload",
      saveButtonId: "saveMovementButton",
      saveText: "Save Opening Balance",
      updateText: "Update Pending Movement",
    },
    openingHolding: {
      cancelButtonId: "cancelOpeningHoldingEditButton",
      editText: "Editing pending opening investment holding",
      idleText: "Save as pending draft before upload",
      saveButtonId: "saveOpeningHoldingButton",
      saveText: "Save Opening Holding",
      updateText: "Update Pending Opening Holding",
    },
    transfer: {
      cancelButtonId: "cancelTransferEditButton",
      editText: "Editing pending transfer",
      idleText: "Save as pending draft before upload",
      saveButtonId: "saveTransferButton",
      saveText: "Save Pending Transfer",
      updateText: "Update Pending Transfer",
    },
    initialLoan: {
      cancelButtonId: "cancelInitialLoanEditButton",
      editText: "Editing pending initial loan",
      idleText: "Record cash received or a loan balance that existed before tracking",
      saveButtonId: "saveInitialLoanButton",
      saveText: "Save Pending Initial Loan",
      updateText: "Update Pending Initial Loan",
    },
    loanPayment: {
      cancelButtonId: "cancelLoanPaymentEditButton",
      editText: "Editing pending loan payment",
      idleText: "Compare an estimate with the exact allocation from your lender",
      saveButtonId: "saveLoanPaymentButton",
      saveText: "Save Pending Loan Payment",
      updateText: "Update Pending Loan Payment",
    },
  }[kind];

  document.getElementById(`${kind}FormMode`).textContent = isEditing ? config.editText : config.idleText;
  document.getElementById(config.saveButtonId).textContent = isEditing ? config.updateText : config.saveText;
  document.getElementById(config.cancelButtonId).classList.toggle("hidden", !isEditing);
}

function validateTransaction(entry) {
  const errors = [];

  if (entry.table === SHEETS.cash) {
    requireFields(entry.data, ["transaction_id", "created_at", "date", "type", "category", "account", "currency"], errors);
    const accountGroup = cashTransactionAccountGroup(entry);
    if (accountGroup === "credit_card") {
      if (entry.data.type !== "expense") errors.push("Credit cards can only be used for expense transactions");
      validateCreditCardReference(entry.data.credit_card_id, entry.data.currency, "Credit card", errors);
      const paymentMode = normalizePaymentMode(entry.data.payment_mode);
      if (paymentMode === "installment") {
        const months = Number(entry.data.installment_months);
        if (!Number.isInteger(months) || months < 2 || months > 120) errors.push("Installment months must be an integer from 2 to 120");
        if (!(Number(entry.data.installment_monthly_amount) > 0)) errors.push("Estimated installment amount must be greater than 0");
        const rawInterestMode = text(entry.data.installment_interest_mode);
        const interestMode = normalizeInstallmentInterestMode(rawInterestMode);
        const rawInterestPeriod = text(entry.data.installment_interest_period);
        const interestPeriod = normalizeInstallmentInterestPeriod(rawInterestPeriod);
        const interestRate = Number(entry.data.installment_interest_rate);
        if (rawInterestMode && !["none", "flat"].includes(rawInterestMode)) errors.push("Installment interest mode must be none or flat");
        if (interestMode === "flat") {
          if (!["monthly", "annual"].includes(rawInterestPeriod)) errors.push("Interest rate period must be monthly or annual");
          if (!Number.isFinite(interestRate) || interestRate <= 0 || interestRate > 100) {
            errors.push("Interest rate must be greater than 0 and no more than 100 percent");
          }
        }
        const expectedTerms = calculateInstallmentTerms(
          Number(entry.data.amount),
          months,
          interestMode,
          interestPeriod,
          interestRate,
        );
        if (!moneyMatches(entry.data.installment_monthly_amount, expectedTerms.monthlyAmount)) {
          errors.push("Estimated installment amount does not match the installment terms");
        }
        const hasInterestMetadata = [
          "installment_interest_mode",
          "installment_interest_period",
          "installment_interest_rate",
          "installment_total_interest",
          "installment_total_repayable",
        ].some((field) => Object.prototype.hasOwnProperty.call(entry.data, field));
        if (hasInterestMetadata && !moneyMatches(entry.data.installment_total_interest, expectedTerms.totalInterest)) {
          errors.push("Total installment interest does not match the installment terms");
        }
        if (hasInterestMetadata && !moneyMatches(entry.data.installment_total_repayable, expectedTerms.totalRepayable)) {
          errors.push("Total repayable does not match principal plus interest");
        }
      }
    } else if (!state.cashSettings.accounts.includes(entry.data.account)) {
      errors.push("Cash account must be set in Cash Settings");
    }
    if (!(Number(entry.data.amount) > 0)) errors.push("Amount must be greater than 0");
  } else if (entry.table === SHEETS.investment) {
    requireFields(entry.data, [
      "investment_id",
      "created_at",
      "date",
      "action",
      "asset_name",
      "asset_type",
      "ticker",
      "account",
      "source_cash_account",
      "destination_investment_account",
      "currency",
    ], errors);
    if (entry.data.action !== "buy") errors.push("Only buy action is supported in this MVP");
    const sourceCashGroup = text(entry.data.source_cash_group || "cash");
    const asset = findInvestmentAsset(entry.data.ticker);
    if (!asset) errors.push("Asset code must be set in Settings");
    if (asset && (asset.name !== entry.data.asset_name || asset.type !== entry.data.asset_type)) {
      errors.push("Asset details no longer match Settings");
    }
    if (!["cash", "investment_cash"].includes(sourceCashGroup)) errors.push("Source cash group is invalid");
    if (sourceCashGroup === "cash" && !state.cashSettings.accounts.includes(entry.data.source_cash_account)) {
      errors.push("Source cash account must be set in Cash Settings");
    }
    if (sourceCashGroup === "investment_cash" && !state.investmentSettings.investmentCashAccounts.includes(entry.data.source_cash_account)) {
      errors.push("Source investment cash account must be set in Investment Settings");
    }
    if (!state.investmentSettings.assetHoldingAccounts.includes(entry.data.destination_investment_account)) errors.push("Asset holding account must be set in Settings");
    if (!(Number(entry.data.units) > 0)) errors.push("Units must be greater than 0");
    if (!(Number(entry.data.price) > 0)) errors.push("Price must be greater than 0");
    if (!(Number(entry.data.fee) >= 0)) errors.push("Fee cannot be negative");
    if (!(calculatedAmountForEntry(entry) > 0)) errors.push("Calculated Amount must be greater than 0");
    if (!(Number(entry.data.total_amount) > 0)) errors.push("Amount / Cost must be greater than 0");
  } else if (entry.table === SHEETS.movement) {
    requireFields(entry.data, ["movement_id", "created_at", "date", "movement_type", "currency"], errors);
    if (entry.data.movement_type === "opening_balance") {
      requireFields(entry.data, ["account_group", "account"], errors);
      validateCashAccountReference(entry.data.account_group, entry.data.account, "Account", errors);
    } else if (entry.data.movement_type === "transfer") {
      requireFields(entry.data, ["from_account_group", "from_account", "to_account_group", "to_account"], errors);
      validateCashAccountReference(entry.data.from_account_group, entry.data.from_account, "From account", errors);
      validateCashAccountReference(entry.data.to_account_group, entry.data.to_account, "To account", errors);
      if (
        normalizeCashAccountGroup(entry.data.from_account_group) === normalizeCashAccountGroup(entry.data.to_account_group)
        && entry.data.from_account === entry.data.to_account
      ) {
        errors.push("From and To account cannot be the same");
      }
    } else if (entry.data.movement_type === "credit_card_payment") {
      requireFields(entry.data, ["from_account", "to_account", "credit_card_id"], errors);
      validateCashAccountReference("cash", entry.data.from_account, "Payment account", errors);
      validateCreditCardReference(entry.data.credit_card_id, entry.data.currency, "Credit card", errors);
    } else if (entry.data.movement_type === "opening_credit_card_balance") {
      requireFields(entry.data, ["account", "credit_card_id"], errors);
      validateCreditCardReference(entry.data.credit_card_id, entry.data.currency, "Credit card", errors);
    } else {
      errors.push("Movement type is invalid");
    }
    if (!(Number(entry.data.amount) > 0)) errors.push("Amount must be greater than 0");
  } else if (entry.table === SHEETS.loan) {
    requireFields(entry.data, [
      "loan_transaction_id",
      "created_at",
      "date",
      "event_type",
      "loan_id",
      "loan_name",
      "lender",
      "currency",
      "allocation_mode",
      "balance_source",
    ], errors);
    const loan = findLoan(entry.data.loan_id);
    const eventType = normalizeLoanEventType(entry.data.event_type);
    const principalAmount = Number(entry.data.principal_amount || 0);
    const interestAmount = Number(entry.data.interest_amount || 0);
    const feeAmount = Number(entry.data.fee_amount || 0);
    const totalAmount = Number(entry.data.total_amount || 0);
    const balanceAfter = Number(entry.data.balance_after || 0);

    if (!loan) errors.push("Loan must be set in Loan Settings");
    if (loan && !loan.active) errors.push("Loan is inactive");
    if (loan && text(entry.data.currency).toUpperCase() !== loan.currency) errors.push(`Loan currency must be ${loan.currency}`);
    if (!["estimate", "exact"].includes(entry.data.allocation_mode)) errors.push("Loan allocation mode is invalid");
    if (!["derived", "reported"].includes(entry.data.balance_source)) errors.push("Loan balance source is invalid");
    if (!["disbursement", "opening_balance", "regular_payment", "extra_payment", "settlement"].includes(eventType)) {
      errors.push("Loan event type is invalid");
    }

    if (["disbursement", "opening_balance"].includes(eventType)) {
      if (!(principalAmount > 0)) errors.push("Initial loan principal must be greater than 0");
      if (Math.abs(totalAmount - principalAmount) > 0.005) errors.push("Initial loan total must match principal");
      if (eventType === "disbursement") {
        requireFields(entry.data, ["cash_account"], errors);
        validateCashAccountReference("cash", entry.data.cash_account, "Disbursement account", errors);
      }
      const duplicateInitial = allLocalTransactions().some((other) => other.id !== entry.id
        && other.table === SHEETS.loan
        && other.data.loan_id === entry.data.loan_id
        && ["disbursement", "opening_balance"].includes(normalizeLoanEventType(other.data.event_type)));
      if (duplicateInitial) errors.push("Loan already has an initial balance transaction");
    } else {
      requireFields(entry.data, ["cash_account"], errors);
      validateCashAccountReference("cash", entry.data.cash_account, "Loan payment account", errors);
      if (!(totalAmount > 0)) errors.push("Loan payment total must be greater than 0");
      if (principalAmount < 0 || interestAmount < 0 || feeAmount < 0) errors.push("Loan payment components cannot be negative");
      if (Math.abs(totalAmount - principalAmount - interestAmount - feeAmount) > 0.01) {
        errors.push("Loan payment total must equal principal + interest + fee");
      }
      const balanceBefore = loanBalanceBeforeEvent(entry.data.loan_id, entry.data.date, entry.createdAt, allLocalTransactions(), entry.id);
      if (!(balanceBefore > 0)) errors.push("Loan has no outstanding principal to pay");
      if (entry.data.balance_source !== "reported" && principalAmount - balanceBefore > 0.01) errors.push("Principal payment cannot exceed outstanding principal");
      if (entry.data.allocation_mode === "estimate" && Math.abs(balanceAfter - Math.max(0, balanceBefore - principalAmount)) > 0.01) {
        errors.push("Remaining principal does not match the principal allocation");
      }
      if (eventType === "settlement") {
        if (entry.data.allocation_mode !== "exact") errors.push("Settlement requires exact lender figures");
        if (entry.data.balance_source !== "reported") errors.push("Settlement requires a lender-reported remaining balance");
        if (balanceAfter > 0.005) errors.push("Settlement must leave a zero principal balance");
        if (!text(entry.data.note)) errors.push("Settlement note must include the lender quote or reference");
      }
    }
  } else if (entry.table === SHEETS.openingHolding) {
    requireFields(entry.data, ["holding_id", "created_at", "date", "asset_name", "asset_type", "ticker", "account", "currency"], errors);
    const asset = findInvestmentAsset(entry.data.ticker);
    if (!asset) errors.push("Asset code must be set in Settings");
    if (asset && (asset.name !== entry.data.asset_name || asset.type !== entry.data.asset_type)) {
      errors.push("Asset details no longer match Settings");
    }
    if (!state.investmentSettings.assetHoldingAccounts.includes(entry.data.account)) errors.push("Asset holding account must be set in Settings");
    if (!(Number(entry.data.units) > 0)) errors.push("Units must be greater than 0");
    if (!(Number(entry.data.cost_basis) > 0)) errors.push("Opening Cost Basis must be greater than 0");
  } else {
    errors.push("Unsupported transaction type");
  }

  return {
    errors,
    valid: errors.length === 0,
  };
}

function validateCreditCardReference(cardId, currency, label, errors) {
  const card = findCreditCard(cardId);
  if (!card) {
    errors.push(`${label} must be set in Credit Card Settings`);
    return;
  }
  if (!card.active) errors.push(`${label} is inactive`);
  if (text(currency).toUpperCase() !== card.currency) errors.push(`${label} currency must be ${card.currency}`);
}

function requireFields(data, fields, errors) {
  fields.forEach((field) => {
    if (data[field] === undefined || data[field] === null || text(data[field]) === "") {
      errors.push(`${field} is required`);
    }
  });
}

function validateCashAccountReference(group, account, label, errors) {
  if (!isCashAccountGroup(group)) {
    errors.push(`${label} type is invalid`);
    return;
  }

  const normalizedGroup = normalizeCashAccountGroup(group);

  const accounts = cashAccountsForGroup(normalizedGroup);
  if (!accounts.includes(account)) {
    errors.push(`${label} must be set in ${accountGroupLabel(normalizedGroup)} Settings`);
  }
}

function saveSettings() {
  const endpoint = document.getElementById("endpointInput").value.trim();
  const writeToken = document.getElementById("writeTokenInput").value.trim();
  const cashSettings = normalizeCashSettings({
    incomeCategories: linesFromTextarea("incomeCategoriesInput"),
    expenseCategories: linesFromTextarea("expenseCategoriesInput"),
    accounts: linesFromTextarea("cashAccountsInput"),
  });
  const investmentSettings = normalizeInvestmentSettings({
    assets: assetsFromRows(),
    investmentCashAccounts: linesFromTextarea("investmentCashAccountsInput"),
    assetHoldingAccounts: linesFromTextarea("assetHoldingAccountsInput"),
  });
  const creditCardSettings = normalizeCreditCardSettings({ cards: creditCardsFromRows() });
  const loanRows = loansFromRows();
  const loanSettingErrors = validateLoanCatalogRows(loanRows);
  if (loanSettingErrors.length > 0) {
    showToast(loanSettingErrors.slice(0, 2).join(" · "), "warning");
    return;
  }
  const loanSettings = normalizeLoanSettings({ loans: loanRows });

  if (endpoint !== state.endpoint) {
    state.lastSheetRefreshAt = "";
    localStorage.removeItem(STORAGE_KEYS.lastSheetRefreshAt);
  }
  state.endpoint = endpoint;
  state.writeToken = writeToken;
  state.cashSettings = cashSettings;
  state.creditCardSettings = creditCardSettings;
  state.investmentSettings = investmentSettings;
  state.loanSettings = loanSettings;
  localStorage.setItem(STORAGE_KEYS.endpoint, endpoint);
  localStorage.setItem(STORAGE_KEYS.writeToken, writeToken);
  localStorage.setItem(STORAGE_KEYS.cashSettings, JSON.stringify(cashSettings));
  localStorage.setItem(STORAGE_KEYS.creditCardSettings, JSON.stringify(creditCardSettings));
  localStorage.setItem(STORAGE_KEYS.investmentSettings, JSON.stringify(investmentSettings));
  localStorage.setItem(STORAGE_KEYS.loanSettings, JSON.stringify(loanSettings));
  renderCashDropdowns();
  renderCreditCardDropdowns();
  renderInvestmentDropdowns();
  renderMovementDropdowns();
  renderOpeningHoldingDropdowns();
  renderTransferDropdowns();
  renderLoanDropdowns();
  renderInitialLoanFields();
  renderLoanPaymentEstimate();
  investmentAmountManuallyEdited = false;
  renderInvestmentAmounts({ forceAmount: true });
  renderSettingsInputs();
  render();
  showToast("Settings saved");

  if (state.endpoint) {
    backupSettings().catch((error) => {
      console.error(error);
      showToast("Settings saved locally, but backup failed.", "warning");
    });
  }
}

async function validateConnection() {
  const endpoint = document.getElementById("endpointInput").value.trim();
  const writeToken = document.getElementById("writeTokenInput").value.trim();

  if (!endpoint) {
    setInlineStatus("connectionStatus", "Enter an Apps Script Web App URL first.", "warning");
    showToast("Enter an Apps Script Web App URL first.", "warning");
    return;
  }

  setInlineStatus("connectionStatus", "Checking connection...");

  try {
    const response = await pingEndpoint(endpoint, writeToken);
    const sheetCount = Array.isArray(response.sheets) ? response.sheets.length : 0;
    const detail = sheetCount > 0 ? ` Found ${sheetCount} configured sheet(s).` : "";
    setInlineStatus("connectionStatus", `${response.message || "Connection validated."}${detail}`);
    showToast("Connection validated");
  } catch (error) {
    console.error(error);
    setInlineStatus("connectionStatus", `Connection failed: ${error.message}`, "warning");
    showToast("Connection validation failed.", "warning");
  }
}

function resetDropdownSettings() {
  if (!window.confirm("Reset dropdown settings to defaults? Transactions and Google Sheet connection will stay unchanged.")) return;

  state.cashSettings = normalizeCashSettings({});
  state.creditCardSettings = normalizeCreditCardSettings({});
  state.investmentSettings = normalizeInvestmentSettings({});
  state.loanSettings = normalizeLoanSettings({});
  localStorage.setItem(STORAGE_KEYS.cashSettings, JSON.stringify(state.cashSettings));
  localStorage.setItem(STORAGE_KEYS.creditCardSettings, JSON.stringify(state.creditCardSettings));
  localStorage.setItem(STORAGE_KEYS.investmentSettings, JSON.stringify(state.investmentSettings));
  localStorage.setItem(STORAGE_KEYS.loanSettings, JSON.stringify(state.loanSettings));
  renderCashDropdowns();
  renderCreditCardDropdowns();
  renderInvestmentDropdowns();
  renderMovementDropdowns();
  renderOpeningHoldingDropdowns();
  renderTransferDropdowns();
  renderLoanDropdowns();
  renderInitialLoanFields();
  renderLoanPaymentEstimate();
  investmentAmountManuallyEdited = false;
  renderInvestmentAmounts({ forceAmount: true });
  renderSettingsInputs();
  render();
  showToast("Dropdown settings reset");

  if (state.endpoint) {
    backupSettings().catch((error) => {
      console.error(error);
      showToast("Dropdown settings reset locally, but backup failed.", "warning");
    });
  }
}

function clearAllLocalData() {
  if (!window.confirm("Clear all local data, including entries, settings, endpoint, and token? Google Sheet data will not be deleted.")) return;

  Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
  state.endpoint = "";
  state.lastSheetRefreshAt = "";
  state.writeToken = "";
  state.pending = [];
  state.uploaded = [];
  state.cashSettings = normalizeCashSettings({});
  state.creditCardSettings = normalizeCreditCardSettings({});
  state.investmentSettings = normalizeInvestmentSettings({});
  state.loanSettings = normalizeLoanSettings({});
  editState.cash = null;
  editState.cardPayment = null;
  editState.cardOpening = null;
  editState.investment = null;
  editState.initialLoan = null;
  editState.loanPayment = null;
  editState.movement = null;
  editState.openingHolding = null;
  editState.transfer = null;
  resetLocalForms();
  renderSettingsInputs();
  render();
  showToast("All local data cleared");
}

function clearPendingDrafts() {
  if (!window.confirm("Clear pending drafts from this browser? Google Sheet data will not be deleted.")) return;
  state.pending = [];
  editState.cash = null;
  editState.cardPayment = null;
  editState.cardOpening = null;
  editState.investment = null;
  editState.initialLoan = null;
  editState.loanPayment = null;
  editState.movement = null;
  editState.openingHolding = null;
  editState.transfer = null;
  persistTransactions();
  resetLocalForms();
  render();
  showToast("Pending drafts cleared");
  return true;
}

function clearLocalHistory() {
  if (!window.confirm("Clear uploaded local history from this browser? Google Sheet rows will not be deleted.")) return;
  state.uploaded = [];
  persistTransactions();
  render();
  showToast("Local history cleared");
  return true;
}

function clearPendingAndHistory() {
  if (!window.confirm("Clear pending drafts and local history? Google Sheet rows will not be deleted.")) return;
  state.pending = [];
  state.uploaded = [];
  editState.cash = null;
  editState.cardPayment = null;
  editState.cardOpening = null;
  editState.investment = null;
  editState.initialLoan = null;
  editState.loanPayment = null;
  editState.movement = null;
  editState.openingHolding = null;
  editState.transfer = null;
  persistTransactions();
  resetLocalForms();
  render();
  return true;
}

function resetLocalForms() {
  document.getElementById("cashForm").reset();
  document.getElementById("cardPaymentForm").reset();
  document.getElementById("cardOpeningForm").reset();
  document.getElementById("investmentForm").reset();
  document.getElementById("movementForm").reset();
  document.getElementById("openingHoldingForm").reset();
  document.getElementById("transferForm").reset();
  document.getElementById("initialLoanForm").reset();
  document.getElementById("loanPaymentForm").reset();
  resetFormDates();
  renderCashDropdowns();
  renderCreditCardDropdowns();
  renderInvestmentDropdowns();
  renderMovementDropdowns();
  renderOpeningHoldingDropdowns();
  renderTransferDropdowns();
  renderLoanDropdowns();
  renderInitialLoanFields();
  renderLoanPaymentEstimate();
  investmentAmountManuallyEdited = false;
  renderInvestmentAmounts({ forceAmount: true });
  updateFormMode("cash");
  updateFormMode("cardPayment");
  updateFormMode("cardOpening");
  updateFormMode("investment");
  updateFormMode("movement");
  updateFormMode("openingHolding");
  updateFormMode("transfer");
  updateFormMode("initialLoan");
  updateFormMode("loanPayment");
}

function render() {
  renderDashboard();
  renderCreditCardPage();
  renderLoanPage();
  renderSummary();
  renderUploadList();
  renderHistory();
}

function renderDashboard() {
  const entries = allLocalTransactions();
  const currencies = dashboardCurrencies(entries);
  const balances = accountBalances(entries);
  const cardBalances = creditCardBalances(entries);
  const loanBalanceGroups = loanBalances(entries);
  const loanOutstanding = sumGroupValues(loanBalanceGroups);
  const openingCash = openingCashTotal(entries);
  const openingInvestmentCash = openingInvestmentCashTotal(entries);
  const openingInvestmentCostBasis = entries.reduce((total, entry) => total + openingHoldingCostBasis(entry), 0);
  const cashTotals = entries.reduce(
    (next, entry) => {
      if (entry.table !== SHEETS.cash) return next;
      const principalAmount = Number(entry.data.amount || 0);
      if (entry.data.type === "income") next.income += principalAmount;
      if (entry.data.type === "expense") {
        next.expense += cashTransactionAccountGroup(entry) === "credit_card"
          ? creditCardExpenseAmount(entry)
          : principalAmount;
        if (cashTransactionAccountGroup(entry) === "cash") next.cashOutflow += principalAmount;
      }
      return next;
    },
    { income: 0, expense: 0, cashOutflow: 0 },
  );
  const cardPayments = entries.reduce((total, entry) => (
    entry.table === SHEETS.movement && entry.data.movement_type === "credit_card_payment"
      ? total + Number(entry.data.amount || 0)
      : total
  ), 0);
  const cardOutstanding = sumGroupValues(cardBalances);
  const investmentBuyCost = entries.reduce((total, entry) => total + investmentBuyAmount(entry), 0);
  const investmentBuyCostFromCash = entries.reduce((total, entry) => total + investmentBuyAmountFromSource(entry, "cash"), 0);
  const investmentBuyCostFromInvestmentCash = entries.reduce((total, entry) => total + investmentBuyAmountFromSource(entry, "investment_cash"), 0);
  const endingInvestmentCostBasis = openingInvestmentCostBasis + investmentBuyCost;
  const endingCash = sumGroupValues(balances.cash);
  const endingInvestmentCash = sumGroupValues(balances.investmentCash);
  const loanCosts = loanPaymentCosts(entries);
  const trackedAssets = endingCash + endingInvestmentCash + endingInvestmentCostBasis;
  const totalLiabilities = cardOutstanding + loanOutstanding;
  const netAssetEstimate = trackedAssets - totalLiabilities;

  document.getElementById("dashboardOpeningCash").textContent = formatMoney(openingCash);
  document.getElementById("dashboardOpeningInvestmentCash").textContent = formatMoney(openingInvestmentCash);
  document.getElementById("dashboardIncome").textContent = formatMoney(cashTotals.income);
  document.getElementById("dashboardExpense").textContent = formatMoney(cashTotals.expense + loanCosts.interest + loanCosts.fees);
  document.getElementById("dashboardCashOutflow").textContent = formatMoney(cashTotals.cashOutflow + cardPayments + loanCosts.cashOutflow);
  document.getElementById("dashboardCreditCardOutstanding").textContent = formatMoney(cardOutstanding);
  document.getElementById("dashboardLoanOutstanding").textContent = formatMoney(loanOutstanding);
  document.getElementById("dashboardTotalLiabilities").textContent = formatMoney(totalLiabilities);
  document.getElementById("dashboardInvestmentBuyFromCash").textContent = formatMoney(investmentBuyCostFromCash);
  document.getElementById("dashboardInvestmentBuyFromInvestmentCash").textContent = formatMoney(investmentBuyCostFromInvestmentCash);
  document.getElementById("dashboardInvestmentBuyTotal").textContent = formatMoney(investmentBuyCost);
  document.getElementById("dashboardEndingCash").textContent = formatMoney(endingCash);
  document.getElementById("dashboardOpeningInvestmentCostBasis").textContent = formatMoney(openingInvestmentCostBasis);
  document.getElementById("dashboardEndingInvestmentCostBasis").textContent = formatMoney(endingInvestmentCostBasis);
  document.getElementById("dashboardEndingInvestmentCash").textContent = formatMoney(endingInvestmentCash);
  document.getElementById("dashboardTotalAssets").textContent = formatMoney(trackedAssets);
  document.getElementById("dashboardNetAsset").textContent = formatMoney(netAssetEstimate);
  document.getElementById("dashboardPending").textContent = String(state.pending.length);
  document.getElementById("dashboardUploaded").textContent = String(state.uploaded.length);
  document.getElementById("dashboardCurrencyLabel").textContent = currencies.length === 1 ? currencies[0] : currencies.length > 1 ? "Mixed" : "—";

  renderMetricList("cashBalanceList", balances.cash, {
    title: state.cashSettings.accounts.length ? "No cash balance recorded" : "No cash accounts configured",
    body: state.cashSettings.accounts.length
      ? "Add the amount already held in your cash or bank accounts."
      : "Add the accounts you use before recording balances.",
    actionLabel: state.cashSettings.accounts.length ? "Add opening balance" : "Set up cash accounts",
    tab: state.cashSettings.accounts.length ? "initial" : "settings",
  });
  renderMetricList("investmentCashBalanceList", balances.investmentCash, {
    title: state.investmentSettings.investmentCashAccounts.length ? "No platform cash balance recorded" : "No investment cash accounts configured",
    body: state.investmentSettings.investmentCashAccounts.length
      ? "Add cash or buying power already held in an investment platform."
      : "Set up the investment cash accounts you use first.",
    actionLabel: state.investmentSettings.investmentCashAccounts.length ? "Add opening balance" : "Set up investment accounts",
    tab: state.investmentSettings.investmentCashAccounts.length ? "initial" : "settings",
  });
  renderCreditCardBalanceList("creditCardBalanceList", cardBalances);
  renderMetricList("assetTypeSummaryList", groupInvestments(entries, "asset_type"), guidedEmptyConfig(
    "No investment activity yet",
    "Record a buy or add holdings you already own.",
    "Record investment",
    "investment",
  ));
  renderMetricList("investmentAccountSummaryList", groupInvestments(entries, "destination_investment_account"), guidedEmptyConfig(
    "No investment accounts in use yet",
    "Set up an investment account, then record a holding or buy.",
    "Set up investments",
    "settings",
  ));
  renderHoldingsList(entries);
  renderDataConfidence(entries, currencies);
  renderSetupGuidance(entries);
  renderAssetComposition({ cash: endingCash, platformCash: endingInvestmentCash, holdings: endingInvestmentCostBasis, mixedCurrency: currencies.length > 1 });
  renderRecentActivity(entries);
}

function renderDataConfidence(entries, currencies) {
  document.getElementById("dashboardScopeSummary").textContent = `${state.pending.length} local draft${state.pending.length === 1 ? "" : "s"} · ${state.uploaded.length} uploaded history record${state.uploaded.length === 1 ? "" : "s"}`;
  document.getElementById("dashboardLatestActivity").textContent = formatLocalTimestamp(latestEntryTimestamp(entries), "No activity yet");

  const lastUploadMarked = entries
    .map((entry) => text(entry.uploadedAt))
    .filter(Boolean)
    .sort()
    .at(-1);
  document.getElementById("dashboardLastUploadMarked").textContent = lastUploadMarked
    ? `Last upload marked here ${formatLocalTimestamp(lastUploadMarked)}`
    : "No upload requests marked";

  document.getElementById("dashboardConnectionState").textContent = state.endpoint ? "Connection configured" : "Not connected";
  document.getElementById("dashboardLastSheetRefresh").textContent = state.lastSheetRefreshAt
    ? `Sheet history refreshed ${formatLocalTimestamp(state.lastSheetRefreshAt)}`
    : state.endpoint ? "Sheet history not refreshed yet" : "Connect in Settings to load remote history";
  document.getElementById("dashboardSheetAction").textContent = state.endpoint ? "Refresh Sheet history" : "Connect Sheet";

  const currencyScope = document.getElementById("dashboardCurrencyScope");
  const currencyWarning = document.getElementById("dashboardCurrencyWarning");
  if (currencies.length === 0) {
    currencyScope.textContent = "No currency data";
    currencyWarning.textContent = "Totals do not apply FX conversion";
  } else if (currencies.length === 1) {
    currencyScope.textContent = `${currencies[0]} ledger`;
    currencyWarning.textContent = "One recorded currency · no FX needed";
  } else {
    currencyScope.textContent = `Mixed · ${currencies.join(", ")}`;
    currencyWarning.textContent = "Raw amounts combined · no FX conversion";
  }
  currencyWarning.classList.toggle("warning", currencies.length > 1);
}

function renderSetupGuidance(entries) {
  const steps = setupChecklistState(entries);
  const essentialSteps = steps.filter((step) => !step.optional);
  const completeCount = essentialSteps.filter((step) => step.complete).length;
  const card = document.getElementById("dashboardSetupCard");
  const progress = Math.round((completeCount / essentialSteps.length) * 100);

  card.classList.toggle("setup-complete", completeCount === essentialSteps.length);
  document.getElementById("dashboardSetupTitle").textContent = completeCount === essentialSteps.length
    ? "Ledger setup is ready"
    : "Finish setting up your ledger";
  document.getElementById("dashboardSetupProgress").textContent = `${completeCount} of ${essentialSteps.length} essentials ready`;
  document.getElementById("dashboardSetupProgressBar").style.width = `${progress}%`;
  document.getElementById("dashboardSetupChecklist").innerHTML = steps.map((step, index) => `
    <article class="setup-step ${step.complete ? "complete" : ""} ${step.optional ? "optional" : ""}">
      <span class="setup-step-marker" aria-hidden="true">${step.complete ? "✓" : index + 1}</span>
      <div>
        <strong>${escapeHtml(step.label)}</strong>
        <p>${escapeHtml(step.description)}</p>
      </div>
      <button class="text-action" data-open-tab="${escapeHtml(step.tab)}"${step.focusId ? ` data-focus-id="${escapeHtml(step.focusId)}"` : ""} type="button">${escapeHtml(step.action)}</button>
    </article>
  `).join("");
}

function setupChecklistState(entries) {
  const hasOpeningPosition = entries.some(isOpeningPositionEntry);
  const hasActivity = entries.some((entry) => !isOpeningPositionEntry(entry));
  return [
    {
      key: "accounts",
      label: "Cash accounts available",
      description: "Review the accounts and categories used by transaction forms.",
      complete: state.cashSettings.accounts.length > 0,
      tab: "settings",
      focusId: "cashAccountsInput",
      action: "Review settings",
      optional: false,
    },
    {
      key: "opening",
      label: "Add your starting position",
      description: "Record existing cash, investments, card debt, or loans.",
      complete: hasOpeningPosition,
      tab: "initial",
      action: hasOpeningPosition ? "Review starting data" : "Add starting data",
      optional: false,
    },
    {
      key: "activity",
      label: "Record your first transaction",
      description: "New entries are saved locally as drafts before upload.",
      complete: hasActivity,
      tab: "cash",
      action: hasActivity ? "Add another" : "Add transaction",
      optional: false,
    },
    {
      key: "connection",
      label: "Optional · Connect Google Sheet",
      description: "Send reviewed drafts and refresh remote history when you choose.",
      complete: Boolean(state.endpoint),
      tab: "settings",
      focusId: "endpointInput",
      action: state.endpoint ? "Review connection" : "Connect Sheet",
      optional: true,
    },
  ];
}

function isOpeningPositionEntry(entry) {
  if (entry.table === SHEETS.openingHolding) return true;
  if (entry.table === SHEETS.movement) {
    return ["opening_balance", "opening_credit_card_balance"].includes(text(entry.data.movement_type));
  }
  if (entry.table === SHEETS.loan) {
    return ["opening_balance", "disbursement"].includes(normalizeLoanEventType(entry.data.event_type));
  }
  return false;
}

function latestEntryTimestamp(entries) {
  return entries
    .map((entry) => text(entry.updatedAt || entry.createdAt || entry.data?.created_at))
    .filter((value) => !Number.isNaN(Date.parse(value)))
    .sort()
    .at(-1) || "";
}

function formatLocalTimestamp(value, fallback = "") {
  if (!value || Number.isNaN(Date.parse(value))) return fallback;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function dashboardCurrencies(entries) {
  return [...new Set(entries
    .map((entry) => text(entry.data?.currency || entry.summary?.currency).toUpperCase())
    .filter(Boolean))]
    .sort();
}

function renderAssetComposition({ cash, platformCash, holdings, mixedCurrency = false }) {
  const values = [Number(cash), Number(platformCash), Number(holdings)];
  const segments = [
    document.getElementById("dashboardCashComposition"),
    document.getElementById("dashboardPlatformComposition"),
    document.getElementById("dashboardInvestmentComposition"),
  ];
  const composition = document.getElementById("dashboardAssetComposition");
  const status = document.getElementById("dashboardCompositionStatus");
  const hasNegativeBalance = values.some((value) => !Number.isFinite(value) || value < 0);
  const total = values.reduce((sum, value) => sum + value, 0);

  segments.forEach((segment) => {
    segment.style.width = "0%";
  });

  if (mixedCurrency) {
    status.textContent = "Composition is unavailable for mixed currencies because no FX conversion is applied.";
    composition.setAttribute("aria-label", "Asset composition unavailable because the dashboard contains mixed currencies without FX conversion");
    return;
  }

  if (hasNegativeBalance) {
    status.textContent = "Composition is unavailable while an asset balance is negative.";
    composition.setAttribute("aria-label", "Asset composition unavailable because an asset balance is negative");
    return;
  }

  if (!(total > 0)) {
    status.textContent = "Add balances or holdings to see the asset composition.";
    composition.setAttribute("aria-label", "No positive asset balances available for composition");
    return;
  }

  segments.forEach((segment, index) => {
    segment.style.width = `${(values[index] / total) * 100}%`;
  });
  status.textContent = "";
  composition.setAttribute(
    "aria-label",
    `Asset composition: cash ${formatMoney(cash)}, platform cash ${formatMoney(platformCash)}, investments at cost ${formatMoney(holdings)}`,
  );
}

function renderRecentActivity(entries) {
  const element = document.getElementById("dashboardRecentActivityList");
  const recentEntries = [...entries]
    .sort((a, b) => recentActivitySortKey(b).localeCompare(recentActivitySortKey(a)))
    .slice(0, 5);

  if (recentEntries.length === 0) {
    element.innerHTML = guidedEmptyMarkup({
      title: "No activity yet",
      body: "Start with balances you already have, or record today's first transaction.",
      actions: [
        { label: "Add starting data", tab: "initial" },
        { label: "Add transaction", tab: "cash" },
      ],
    });
    return;
  }

  element.innerHTML = recentEntries.map((entry) => {
    const kind = text(entry.summary?.kind || entry.table);
    const label = text(entry.summary?.label || entry.table);
    const currency = text(entry.summary?.currency);
    const amount = Number(entry.summary?.amount || 0);
    const amountText = amount
      ? `${formatMoney(amount)}${currency ? ` ${currency}` : ""}`
      : activityKindLabel(kind);
    const trustState = transactionTrustState(entry);
    const date = transactionDisplayDate(entry);
    const accessibleAction = entry.status === "pending" ? "Edit draft" : "View history record";

    return `
      <button class="activity-row" data-activity-id="${escapeHtml(entry.id)}" type="button" aria-label="${escapeHtml(`${accessibleAction}, ${label}, ${amountText}, ${date}`)}">
        <span class="activity-icon activity-icon-${escapeHtml(activityTone(kind))}" aria-hidden="true">${activityIcon(kind)}</span>
        <span class="activity-copy">
          <strong>${escapeHtml(label)}</strong>
          <span>${escapeHtml(activityKindLabel(kind))} · <time datetime="${escapeHtml(date)}">${escapeHtml(date)}</time></span>
        </span>
        <strong class="activity-amount">${escapeHtml(amountText)}</strong>
        <span class="activity-status ${trustState.className}" title="${escapeHtml(trustState.detail)}">${escapeHtml(trustState.label)}</span>
      </button>
    `;
  }).join("");
}

function transactionTrustState(entry) {
  if (entry.status === "pending") {
    return {
      label: "Local draft",
      detail: "Included in this dashboard; not sent to Google Sheet.",
      className: "activity-status-pending",
    };
  }
  if (String(entry.id).startsWith("sheet:")) {
    return {
      label: "Loaded from Sheet",
      detail: "This browser read this row from Google Sheet.",
      className: "activity-status-confirmed",
    };
  }
  return {
    label: "Upload requested",
    detail: "The request was sent; Google Sheet acceptance could not be verified by this browser.",
    className: "activity-status-requested",
  };
}

function recentActivitySortKey(entry) {
  return [
    transactionDisplayDate(entry),
    text(entry.updatedAt || entry.createdAt || entry.data?.created_at),
    text(entry.id),
  ].join("|");
}

function activityKindLabel(kind) {
  const labels = {
    income: "Income",
    expense: "Expense",
    investment: "Investment buy",
    transfer: "Transfer",
    opening_balance: "Opening balance",
    opening_investment: "Opening holding",
    opening_credit_card_balance: "Opening card balance",
    credit_card_payment: "Card payment",
    disbursement: "Loan disbursement",
    regular_payment: "Loan payment",
    extra_payment: "Extra loan payment",
    settlement: "Loan settlement",
  };
  return labels[kind] || "Ledger activity";
}

function activityTone(kind) {
  if (kind === "income") return "income";
  if (["expense", "opening_credit_card_balance"].includes(kind)) return "expense";
  if (["investment", "opening_investment"].includes(kind)) return "investment";
  if (["transfer", "opening_balance"].includes(kind)) return "transfer";
  if (["credit_card_payment", "regular_payment", "extra_payment", "settlement", "disbursement"].includes(kind)) return "liability";
  return "neutral";
}

function activityIcon(kind) {
  const tone = activityTone(kind);
  const icons = {
    income: '<path d="M12 4v16M7 9l5-5 5 5"></path>',
    expense: '<path d="M12 4v16M7 15l5 5 5-5"></path>',
    investment: '<path d="M4 18 10 12l3 3 7-8"></path><path d="M16 7h4v4"></path>',
    transfer: '<path d="M4 8h16M16 5l4 3-4 3M20 16H4M8 13l-4 3 4 3"></path>',
    liability: '<rect x="3" y="6" width="18" height="12" rx="2"></rect><path d="M3 10h18"></path>',
    neutral: '<circle cx="12" cy="12" r="7"></circle><path d="M12 9v6M9 12h6"></path>',
  };
  return `<svg viewBox="0 0 24 24" focusable="false">${icons[tone]}</svg>`;
}

function allLocalTransactions() {
  return [...state.pending, ...state.uploaded];
}

function investmentBuyAmount(entry) {
  if (entry.table !== SHEETS.investment || entry.data.action !== "buy") return 0;
  return Number(entry.data.total_amount || 0);
}

function investmentBuyAmountFromSource(entry, sourceCashGroup) {
  if (investmentSourceCashGroup(entry) !== sourceCashGroup) return 0;
  return investmentBuyAmount(entry);
}

function openingHoldingCostBasis(entry) {
  if (entry.table !== SHEETS.openingHolding) return 0;
  return Number(entry.data.cost_basis || 0);
}

function investmentCostBasis(entry) {
  return investmentBuyAmount(entry) + openingHoldingCostBasis(entry);
}

function investmentUnitsScaled(entry) {
  if (entry.table === SHEETS.investment && entry.data.action === "buy") return unitsToScaled(entry.data.units);
  if (entry.table === SHEETS.openingHolding) return unitsToScaled(entry.data.units);
  return 0n;
}

function calculatedAmountForEntry(entry) {
  if (entry.table !== SHEETS.investment) return 0;
  if (entry.data.calculated_amount !== undefined && entry.data.calculated_amount !== "") {
    return entry.data.calculated_amount;
  }
  return calculateInvestmentFormulaAmount(entry.data.units, entry.data.price, entry.data.fee);
}

function openingCashTotal(entries) {
  return entries.reduce((total, entry) => {
    if (entry.table !== SHEETS.movement || entry.data.movement_type !== "opening_balance") return total;
    if (entry.data.account_group !== "cash") return total;
    return total + Number(entry.data.amount || 0);
  }, 0);
}

function openingInvestmentCashTotal(entries) {
  return entries.reduce((total, entry) => {
    if (entry.table !== SHEETS.movement || entry.data.movement_type !== "opening_balance") return total;
    if (entry.data.account_group !== "investment_cash") return total;
    return total + Number(entry.data.amount || 0);
  }, 0);
}

function accountBalances(entries) {
  return entries.reduce(
    (balances, entry) => {
      if (entry.table === SHEETS.movement && entry.data.movement_type === "opening_balance") {
        const group = entry.data.account_group === "investment_cash" ? "investmentCash" : "cash";
        addToGroup(balances[group], entry.data.account, Number(entry.data.amount || 0));
      }

      if (entry.table === SHEETS.movement && entry.data.movement_type === "transfer") {
        const amount = Number(entry.data.amount || 0);
        addToGroup(balanceGroupForCashGroup(balances, entry.data.from_account_group), entry.data.from_account || "Unassigned", -amount);
        addToGroup(balanceGroupForCashGroup(balances, entry.data.to_account_group), entry.data.to_account || "Unassigned", amount);
      }

      if (entry.table === SHEETS.cash) {
        const amount = Number(entry.data.amount || 0);
        if (cashTransactionAccountGroup(entry) === "cash") {
          if (entry.data.type === "income") addToGroup(balances.cash, entry.data.account, amount);
          if (entry.data.type === "expense") addToGroup(balances.cash, entry.data.account, -amount);
        }
      }

      if (entry.table === SHEETS.movement && entry.data.movement_type === "credit_card_payment") {
        addToGroup(balances.cash, entry.data.from_account || "Unassigned", -Number(entry.data.amount || 0));
      }

      if (entry.table === SHEETS.investment && entry.data.action === "buy") {
        const amount = Number(entry.data.total_amount || 0);
        const sourceCashGroup = investmentSourceCashGroup(entry);
        const targetGroup = sourceCashGroup === "investment_cash" ? balances.investmentCash : balances.cash;
        addToGroup(targetGroup, entry.data.source_cash_account || "Unassigned", -amount);
      }

      if (entry.table === SHEETS.loan) {
        const eventType = normalizeLoanEventType(entry.data.event_type);
        if (eventType === "disbursement") {
          addToGroup(balances.cash, entry.data.cash_account || "Unassigned", Number(entry.data.total_amount || 0));
        }
        if (["regular_payment", "extra_payment", "settlement"].includes(eventType)) {
          addToGroup(balances.cash, entry.data.cash_account || "Unassigned", -Number(entry.data.total_amount || 0));
        }
      }

      return balances;
    },
    { cash: {}, investmentCash: {} },
  );
}

function cashTransactionAccountGroup(entry) {
  return text(entry?.data?.account_group) === "credit_card" ? "credit_card" : "cash";
}

function creditCardBalances(entries) {
  return entries.reduce((balances, entry) => {
    if (entry.table === SHEETS.cash && entry.data.type === "expense" && cashTransactionAccountGroup(entry) === "credit_card") {
      addToGroup(balances, entry.data.credit_card_id || "Unassigned", creditCardExpenseAmount(entry));
    }
    if (entry.table === SHEETS.movement && entry.data.movement_type === "opening_credit_card_balance") {
      addToGroup(balances, entry.data.credit_card_id || "Unassigned", Number(entry.data.amount || 0));
    }
    if (entry.table === SHEETS.movement && entry.data.movement_type === "credit_card_payment") {
      addToGroup(balances, entry.data.credit_card_id || "Unassigned", -Number(entry.data.amount || 0));
    }
    return balances;
  }, {});
}

function renderCreditCardPage() {
  const balances = creditCardBalances(allLocalTransactions());
  const totalOutstanding = sumGroupValues(balances);
  const totalLimit = state.creditCardSettings.cards.reduce((total, card) => total + Number(card.creditLimit || 0), 0);
  document.getElementById("creditCardTotalOutstanding").textContent = formatMoney(totalOutstanding);
  document.getElementById("creditCardTotalAvailable").textContent = formatMoney(totalLimit - totalOutstanding);
  renderCreditCardBalanceList("creditCardPageList", balances, true);
  renderCreditCardInstallments(allLocalTransactions());
}

function renderCreditCardInstallments(entries) {
  const element = document.getElementById("creditCardInstallmentList");
  const installments = entries.filter((entry) => entry.table === SHEETS.cash
    && entry.data.type === "expense"
    && cashTransactionAccountGroup(entry) === "credit_card"
    && normalizePaymentMode(entry.data.payment_mode) === "installment");
  if (installments.length === 0) {
    element.innerHTML = '<div class="history-empty">No installment purchases.</div>';
    return;
  }
  element.innerHTML = installments.map((entry) => {
    const terms = installmentTermsForData(entry.data);
    const interestMode = normalizeInstallmentInterestMode(entry.data.installment_interest_mode);
    const interestDetail = interestMode === "flat"
      ? `${formatRate(entry.data.installment_interest_rate)}% ${escapeHtml(normalizeInstallmentInterestPeriod(entry.data.installment_interest_period))} flat rate`
      : "No interest";
    return `
      <article class="history-row">
        <small>${escapeHtml(entry.data.date)}<br>${escapeHtml(entry.data.account)}</small>
        <div><strong>${escapeHtml(entry.data.category)}</strong><br><small>${Number(entry.data.installment_months)} months × ${formatMoney(terms.monthlyAmount)} ${escapeHtml(entry.data.currency)} estimated · ${interestDetail}<br>Principal ${formatMoney(entry.data.amount)} · Interest ${formatMoney(terms.totalInterest)}</small></div>
        <strong>${formatMoney(terms.totalRepayable)} ${escapeHtml(entry.data.currency)}</strong>
      </article>
    `;
  }).join("");
}

function renderCreditCardBalanceList(elementId, balances, includeLimit = false) {
  const element = document.getElementById(elementId);
  const cards = state.creditCardSettings.cards;
  if (cards.length === 0) {
    element.innerHTML = guidedEmptyMarkup({
      title: "No credit cards configured",
      body: "Add a card only if you want to track card purchases and outstanding debt.",
      actions: [{ label: "Set up credit cards", tab: "settings" }],
    });
    return;
  }
  element.innerHTML = cards.map((card) => {
    const outstanding = Number(balances[card.id] || 0);
    const available = Number(card.creditLimit || 0) - outstanding;
    const detail = includeLimit
      ? `${escapeHtml(card.issuer)} / ${escapeHtml(card.network)} / ${escapeHtml(card.productType)}<br>Limit ${formatMoney(card.creditLimit)} · Available ${formatMoney(available)} ${escapeHtml(card.currency)}${card.active ? "" : " · Inactive"}`
      : `${escapeHtml(card.issuer)} · Available ${formatMoney(available)} ${escapeHtml(card.currency)}`;
    return `<div class="metric-row"><span>${escapeHtml(creditCardDisplayName(card))}<br><small>${detail}</small></span><strong>${formatMoney(outstanding)} ${escapeHtml(card.currency)}</strong></div>`;
  }).join("");
}

function balanceGroupForCashGroup(balances, group) {
  return normalizeCashAccountGroup(group) === "investment_cash" ? balances.investmentCash : balances.cash;
}

function sumGroupValues(group) {
  return Object.values(group).reduce((total, amount) => total + Number(amount || 0), 0);
}

function loanBalances(entries) {
  const loanEvents = entries.filter((entry) => entry.table === SHEETS.loan)
    .sort((left, right) => `${left.data.date || ""}|${left.createdAt || ""}`.localeCompare(`${right.data.date || ""}|${right.createdAt || ""}`));
  const balances = loanEvents.reduce((next, entry) => {
    const eventType = normalizeLoanEventType(entry.data.event_type);
    const principal = Number(entry.data.principal_amount || 0);
    const loanId = entry.data.loan_id || "Unassigned";
    if (["disbursement", "opening_balance"].includes(eventType)) addToGroup(next, loanId, principal);
    if (["regular_payment", "extra_payment", "settlement"].includes(eventType)) {
      if (entry.data.allocation_mode === "exact" && entry.data.balance_source === "reported" && Number.isFinite(Number(entry.data.balance_after))) {
        next[loanId] = Math.max(0, Number(entry.data.balance_after));
      } else {
        addToGroup(next, loanId, -principal);
      }
    }
    return next;
  }, {});
  Object.keys(balances).forEach((loanId) => {
    balances[loanId] = Math.max(0, roundMoney(balances[loanId]));
  });
  return balances;
}

function loanBalanceForId(loanId, entries = allLocalTransactions(), excludeId = "") {
  const filtered = excludeId ? entries.filter((entry) => entry.id !== excludeId) : entries;
  return Number(loanBalances(filtered)[loanId] || 0);
}

function loanBalanceBeforeEvent(loanId, date, createdAt, entries = allLocalTransactions(), excludeId = "") {
  const targetKey = `${text(date)}|${text(createdAt)}`;
  const preceding = entries.filter((entry) => entry.id !== excludeId
    && entry.table === SHEETS.loan
    && entry.data.loan_id === loanId
    && loanEventOrderKey(entry) < targetKey);
  return loanBalanceForId(loanId, preceding);
}

function loanEventOrderKey(entry) {
  return `${text(entry?.data?.date)}|${text(entry?.createdAt || entry?.data?.created_at)}`;
}

function loanPaymentCosts(entries) {
  return entries.reduce((totals, entry) => {
    if (entry.table !== SHEETS.loan || !["regular_payment", "extra_payment", "settlement"].includes(normalizeLoanEventType(entry.data.event_type))) return totals;
    totals.interest += Number(entry.data.interest_amount || 0);
    totals.fees += Number(entry.data.fee_amount || 0);
    totals.cashOutflow += Number(entry.data.total_amount || 0);
    return totals;
  }, { interest: 0, fees: 0, cashOutflow: 0 });
}

function loanBalanceQuality(loanId, entries) {
  const events = entries.filter((entry) => entry.table === SHEETS.loan && entry.data.loan_id === loanId)
    .sort((left, right) => `${left.data.date || ""}|${left.createdAt || ""}`.localeCompare(`${right.data.date || ""}|${right.createdAt || ""}`));
  return events.reduce((quality, entry) => {
    const eventType = normalizeLoanEventType(entry.data.event_type);
    if (!["regular_payment", "extra_payment", "settlement"].includes(eventType)) return quality;
    if (entry.data.allocation_mode === "estimate") return "estimate";
    return entry.data.balance_source === "reported" ? "exact" : quality;
  }, "exact");
}

function investmentSourceCashGroup(entry) {
  return normalizeSourceCashGroup(entry?.data?.source_cash_group);
}

function normalizeSourceCashGroup(value) {
  return normalizeCashAccountGroup(value);
}

function normalizeCashAccountGroup(value) {
  return text(value) === "investment_cash" ? "investment_cash" : "cash";
}

function isCashAccountGroup(value) {
  return ["cash", "investment_cash"].includes(text(value));
}

function addToGroup(group, key, amount) {
  const label = key || "Unassigned";
  group[label] = (group[label] || 0) + amount;
}

function groupInvestments(entries, fieldName) {
  return entries.reduce((groups, entry) => {
    if (entry.table !== SHEETS.investment && entry.table !== SHEETS.openingHolding) return groups;
    const amount = investmentCostBasis(entry);
    if (amount === 0) return groups;
    const key = investmentGroupKey(entry, fieldName);
    groups[key] = (groups[key] || 0) + amount;
    return groups;
  }, {});
}

function investmentGroupKey(entry, fieldName) {
  if (fieldName === "destination_investment_account") {
    return entry.data.destination_investment_account || entry.data.account || "Unassigned";
  }

  return entry.data[fieldName] || "Unassigned";
}

function guidedEmptyConfig(title, body, actionLabel, tab, focusId = "") {
  return {
    title,
    body,
    actions: actionLabel ? [{ label: actionLabel, tab, focusId }] : [],
  };
}

function guidedEmptyMarkup(config) {
  const normalized = typeof config === "string"
    ? { title: config, body: "", actions: [] }
    : { title: "Nothing here yet", body: "", actions: [], ...config };
  const actions = (normalized.actions || []).map((action) => `
    <button class="secondary-action compact-action" data-open-tab="${escapeHtml(action.tab)}"${action.focusId ? ` data-focus-id="${escapeHtml(action.focusId)}"` : ""} type="button">${escapeHtml(action.label)}</button>
  `).join("");
  return `
    <div class="guided-empty">
      <span class="guided-empty-mark" aria-hidden="true"></span>
      <strong>${escapeHtml(normalized.title)}</strong>
      ${normalized.body ? `<p>${escapeHtml(normalized.body)}</p>` : ""}
      ${actions ? `<div class="guided-empty-actions">${actions}</div>` : ""}
    </div>
  `;
}

function renderMetricList(elementId, groups, emptyState = "No investment data yet.") {
  const element = document.getElementById(elementId);
  const rows = Object.entries(groups).sort((a, b) => b[1] - a[1]);

  if (rows.length === 0) {
    element.innerHTML = guidedEmptyMarkup(emptyState);
    return;
  }

  element.innerHTML = rows
    .map(([label, value]) => `
      <div class="metric-row">
        <span>${escapeHtml(label)}</span>
        <strong>${formatMoney(value)}</strong>
      </div>
    `)
    .join("");
}

function renderHoldingsList(entries) {
  const holdings = entries.reduce((groups, entry) => {
    if (entry.table !== SHEETS.investment && entry.table !== SHEETS.openingHolding) return groups;
    const key = entry.data.ticker || entry.data.asset_name || "Unassigned";
    if (!groups[key]) {
      groups[key] = {
        amount: 0,
        assetName: entry.data.asset_name || key,
        type: entry.data.asset_type || "Unassigned",
        unitsScaled: 0n,
      };
    }
    groups[key].amount += investmentCostBasis(entry);
    groups[key].unitsScaled += investmentUnitsScaled(entry);
    return groups;
  }, {});

  const rows = Object.entries(holdings).sort((a, b) => b[1].amount - a[1].amount);
  const element = document.getElementById("holdingSummaryList");

  if (rows.length === 0) {
    const hasInvestmentSetup = state.investmentSettings.assets.length > 0
      && state.investmentSettings.assetHoldingAccounts.length > 0;
    element.innerHTML = guidedEmptyMarkup({
      title: hasInvestmentSetup ? "No holdings recorded" : "No investments configured",
      body: hasInvestmentSetup
        ? "Add holdings you already own or record a new investment buy."
        : "Set up assets and holding accounts before recording investments.",
      actions: hasInvestmentSetup
        ? [
          { label: "Add opening holding", tab: "initial" },
          { label: "Record a buy", tab: "investment" },
        ]
        : [{ label: "Set up investments", tab: "settings" }],
    });
    return;
  }

  element.innerHTML = rows
    .map(([code, holding]) => `
      <div class="metric-row">
        <span>${escapeHtml(holding.assetName)}<br><small>${escapeHtml(code)} / ${escapeHtml(holding.type)} / ${formatUnitsFromScaled(holding.unitsScaled)} units</small></span>
        <strong>${formatMoney(holding.amount)}</strong>
      </div>
    `)
    .join("");
}

function renderSummary() {
  const totals = state.pending.reduce(
    (next, entry) => {
      const amount = Number(entry.summary?.amount || 0);
      if (entry.table === SHEETS.cash && entry.summary.kind === "income") next.income += Number(entry.data.amount || 0);
      if (entry.table === SHEETS.cash && entry.summary.kind === "expense") {
        next.expense += cashTransactionAccountGroup(entry) === "credit_card"
          ? creditCardExpenseAmount(entry)
          : Number(entry.data.amount || 0);
      }
      if (entry.table === SHEETS.investment && entry.data.action === "buy") next.invested += amount;
      if (entry.table === SHEETS.openingHolding) next.invested += amount;
      if (entry.table === SHEETS.loan && ["regular_payment", "extra_payment", "settlement"].includes(normalizeLoanEventType(entry.data.event_type))) {
        next.expense += Number(entry.data.interest_amount || 0) + Number(entry.data.fee_amount || 0);
      }
      return next;
    },
    { income: 0, expense: 0, invested: 0 },
  );

  document.getElementById("pendingCount").textContent = String(state.pending.length);
  document.querySelector(".draft-strip").classList.toggle("is-empty", state.pending.length === 0);
  document.getElementById("incomeTotal").textContent = formatMoney(totals.income);
  document.getElementById("expenseTotal").textContent = formatMoney(totals.expense);
  document.getElementById("investedTotal").textContent = formatMoney(totals.invested);
}

function renderUploadList() {
  const uploadList = document.getElementById("uploadList");

  if (state.pending.length === 0) {
    uploadList.innerHTML = guidedEmptyMarkup({
      title: "No drafts waiting",
      body: "New transactions are saved here for review before upload.",
      actions: [
        { label: "Add transaction", tab: "cash" },
        { label: "Back to Dashboard", tab: "dashboard" },
      ],
    });
    return;
  }

  uploadList.innerHTML = state.pending
    .map((entry) => renderTransactionRow(entry, { deletable: true, editable: true, validation: validateTransaction(entry) }))
    .join("");

  uploadList.querySelectorAll("[data-edit-id]").forEach((button) => {
    button.addEventListener("click", () => editPendingTransaction(button.dataset.editId));
  });

  uploadList.querySelectorAll("[data-delete-id]").forEach((button) => {
    button.addEventListener("click", () => deleteTransaction(button.dataset.deleteId));
  });
}

function renderHistory() {
  const historyList = document.getElementById("historyList");
  const visibleEntries = filteredUploadedHistory();

  if (state.uploaded.length === 0) {
    renderHistoryFilterStatus(0);
    historyList.innerHTML = guidedEmptyMarkup({
      title: state.endpoint ? "No uploaded records cached yet" : "No uploaded records cached in this browser",
      body: state.endpoint
        ? "Load from Google Sheet to refresh confirmed remote records."
        : "Connect Google Sheet to load records created elsewhere, or keep working locally.",
      actions: state.endpoint
        ? []
        : [
          { label: "Connect Google Sheet", tab: "settings", focusId: "endpointInput" },
          { label: "Add transaction", tab: "cash" },
        ],
    });
    return;
  }

  renderHistoryFilterStatus(visibleEntries.length);

  if (!isHistoryFilterRangeValid()) {
    historyList.innerHTML = '<div class="history-empty">Choose an end date on or after the start date.</div>';
    return;
  }

  if (visibleEntries.length === 0) {
    historyList.innerHTML = '<div class="history-empty">No uploaded transactions in this date range.</div>';
    return;
  }

  historyList.innerHTML = visibleEntries
    .map((entry) => renderTransactionRow(entry, { deletable: true, editable: false, validation: { valid: true, errors: [] } }))
    .join("");

  historyList.querySelectorAll("[data-delete-id]").forEach((button) => {
    button.addEventListener("click", () => deleteTransaction(button.dataset.deleteId));
  });
}

function filteredUploadedHistory() {
  if (!isHistoryFilterRangeValid()) return [];

  return state.uploaded.filter((entry) => {
    const date = transactionDisplayDate(entry);
    if (historyFilter.startDate && date < historyFilter.startDate) return false;
    if (historyFilter.endDate && date > historyFilter.endDate) return false;
    return true;
  });
}

function updateHistoryFilterFromInputs() {
  historyFilter.startDate = document.getElementById("historyStartDate").value;
  historyFilter.endDate = document.getElementById("historyEndDate").value;
  renderHistory();
}

function resetHistoryFilter() {
  Object.assign(historyFilter, defaultHistoryFilter());
  syncHistoryFilterInputs();
  renderHistory();
}

function syncHistoryFilterInputs() {
  document.getElementById("historyStartDate").value = historyFilter.startDate;
  document.getElementById("historyEndDate").value = historyFilter.endDate;
}

function renderHistoryFilterStatus(visibleCount) {
  const status = document.getElementById("historyFilterStatus");
  if (!status) return;

  status.classList.toggle("warning", !isHistoryFilterRangeValid());

  if (!isHistoryFilterRangeValid()) {
    status.textContent = "Invalid date range.";
    return;
  }

  status.textContent = `Showing ${visibleCount} of ${state.uploaded.length} uploaded transaction(s).`;
}

function isHistoryFilterRangeValid() {
  return !historyFilter.startDate || !historyFilter.endDate || historyFilter.startDate <= historyFilter.endDate;
}

function transactionDisplayDate(entry) {
  return entry.data.date || String(entry.createdAt || today).slice(0, 10);
}

function defaultHistoryFilter() {
  return {
    startDate: dateOffset(today, -(HISTORY_DEFAULT_RANGE_DAYS - 1)),
    endDate: today,
  };
}

function dateOffset(date, offsetDays) {
  const nextDate = new Date(`${date}T00:00:00Z`);
  nextDate.setUTCDate(nextDate.getUTCDate() + offsetDays);
  return nextDate.toISOString().slice(0, 10);
}

function renderTransactionRow(entry, options) {
  const validation = options.validation;
  const date = transactionDisplayDate(entry);
  const title = entry.summary.label || entry.table;
  const amount = entry.summary.amount ? `${formatMoney(entry.summary.amount)} ${entry.summary.currency}` : entry.summary.kind;
  const trustState = transactionTrustState(entry);
  const statusClass = validation.valid ? trustState.className : "status-bad";
  const statusText = validation.valid ? trustState.label : validation.errors.join(", ");
  const editAction = options.editable
    ? `<button class="secondary-action compact-action" data-edit-id="${escapeHtml(entry.id)}" type="button">Edit</button>`
    : "";
  const deleteAction = options.deletable
    ? `<button class="danger-action compact-action" data-delete-id="${escapeHtml(entry.id)}" type="button">${entry.status === "pending" ? "Delete draft" : "Remove from browser"}</button>`
    : "";
  const isHighlighted = entry.id === highlightedDraftId;

  return `
    <article class="history-row transaction-row${isHighlighted ? " is-highlighted" : ""}" data-transaction-id="${escapeHtml(entry.id)}" tabindex="-1">
      <small>${escapeHtml(date)}<br>${escapeHtml(entry.table)}</small>
      <div>
        <strong>${escapeHtml(title)}</strong>
        <span class="${statusClass}" title="${escapeHtml(validation.valid ? trustState.detail : statusText)}">${escapeHtml(statusText)}</span>
      </div>
      <span>${escapeHtml(amount)}</span>
      <div class="row-actions">${editAction}${deleteAction}</div>
    </article>
  `;
}

function renderCashDropdowns() {
  const cashForm = document.getElementById("cashForm");
  const type = cashForm.elements.type.value;
  const accountGroupSelect = cashForm.elements.accountGroup;
  if (type !== "expense") accountGroupSelect.value = "cash";
  accountGroupSelect.querySelector('option[value="credit_card"]').disabled = type !== "expense";
  const accountGroup = accountGroupSelect.value === "credit_card" ? "credit_card" : "cash";
  const categorySelect = cashForm.elements.category;
  const accountSelect = cashForm.elements.account;
  const categories = type === "expense"
    ? state.cashSettings.expenseCategories
    : state.cashSettings.incomeCategories;

  renderOptions(categorySelect, categories);
  if (accountGroup === "credit_card") {
    renderCreditCardOptions(accountSelect, true);
  } else {
    renderOptionsWithPlaceholder(accountSelect, state.cashSettings.accounts, "Set cash accounts in Settings", lastUsedCashTransactionAccount());
  }
  syncCashTransactionCurrency();
  renderCashInstallmentFields();
}

function renderCashInstallmentFields() {
  const form = document.getElementById("cashForm");
  const isCreditCard = form.elements.type.value === "expense" && form.elements.accountGroup.value === "credit_card";
  const isInstallment = isCreditCard && form.elements.paymentMode.value === "installment";
  const hasInterest = isInstallment && form.elements.installmentInterestMode.value === "flat";
  document.getElementById("cashPaymentModeField").classList.toggle("hidden", !isCreditCard);
  document.getElementById("cashInstallmentMonthsField").classList.toggle("hidden", !isInstallment);
  document.getElementById("cashInstallmentInterestModeField").classList.toggle("hidden", !isInstallment);
  document.getElementById("cashInstallmentInterestPeriodField").classList.toggle("hidden", !hasInterest);
  document.getElementById("cashInstallmentInterestRateField").classList.toggle("hidden", !hasInterest);
  document.getElementById("cashInstallmentTotalInterestField").classList.toggle("hidden", !isInstallment);
  document.getElementById("cashInstallmentTotalRepayableField").classList.toggle("hidden", !isInstallment);
  document.getElementById("cashInstallmentAmountField").classList.toggle("hidden", !isInstallment);
  document.getElementById("cashAmountLabel").textContent = isInstallment ? "Amount / Principal" : "Amount";
  form.elements.paymentMode.disabled = !isCreditCard;
  form.elements.installmentMonths.disabled = !isInstallment;
  form.elements.installmentMonths.required = isInstallment;
  form.elements.installmentInterestMode.disabled = !isInstallment;
  form.elements.installmentInterestPeriod.disabled = !hasInterest;
  form.elements.installmentInterestPeriod.required = hasInterest;
  form.elements.installmentInterestRate.disabled = !hasInterest;
  form.elements.installmentInterestRate.required = hasInterest;
  if (!isCreditCard) form.elements.paymentMode.value = "one_time";
  if (!isInstallment) {
    form.elements.installmentMonths.value = "";
    form.elements.installmentInterestMode.value = "none";
  }
  if (!hasInterest) {
    form.elements.installmentInterestPeriod.value = "monthly";
    form.elements.installmentInterestRate.value = "";
  }
  renderCashInstallmentAmount();
}

function renderCashInstallmentAmount() {
  const form = document.getElementById("cashForm");
  const terms = calculateInstallmentTerms(
    toNumber(form.elements.amount.value),
    Math.trunc(toNumber(form.elements.installmentMonths.value)),
    normalizeInstallmentInterestMode(form.elements.installmentInterestMode.value),
    normalizeInstallmentInterestPeriod(form.elements.installmentInterestPeriod.value),
    toNumber(form.elements.installmentInterestRate.value),
  );
  document.getElementById("cashInstallmentMonthlyAmount").value = formatMoney(terms.monthlyAmount);
  document.getElementById("cashInstallmentTotalInterest").value = formatMoney(terms.totalInterest);
  document.getElementById("cashInstallmentTotalRepayable").value = formatMoney(terms.totalRepayable);
}

function calculateInstallmentTerms(amount, months, interestMode = "none", interestPeriod = "", interestRate = 0) {
  const principal = roundMoney(amount);
  const normalizedMonths = Number(months);
  if (!(principal > 0) || !Number.isInteger(normalizedMonths) || normalizedMonths < 2) {
    return { monthlyAmount: 0, totalInterest: 0, totalRepayable: 0 };
  }

  const mode = normalizeInstallmentInterestMode(interestMode);
  const period = normalizeInstallmentInterestPeriod(interestPeriod);
  const rate = Number(interestRate);
  let totalInterest = 0;
  if (mode === "flat" && Number.isFinite(rate) && rate > 0) {
    const periodMultiplier = period === "annual" ? normalizedMonths / 12 : normalizedMonths;
    totalInterest = roundMoney(principal * (rate / 100) * periodMultiplier);
  }
  const totalRepayable = roundMoney(principal + totalInterest);
  return {
    monthlyAmount: roundMoney(totalRepayable / normalizedMonths),
    totalInterest,
    totalRepayable,
  };
}

function installmentTermsForData(data) {
  return calculateInstallmentTerms(
    Number(data.amount),
    Number(data.installment_months),
    normalizeInstallmentInterestMode(data.installment_interest_mode),
    normalizeInstallmentInterestPeriod(data.installment_interest_period),
    Number(data.installment_interest_rate),
  );
}

function installmentSummarySuffix(data) {
  if (normalizePaymentMode(data.payment_mode) !== "installment") return "";
  const base = ` · ${Number(data.installment_months)} installments`;
  if (normalizeInstallmentInterestMode(data.installment_interest_mode) !== "flat") return base;
  return `${base} · ${formatRate(data.installment_interest_rate)}% ${normalizeInstallmentInterestPeriod(data.installment_interest_period)} flat`;
}

function creditCardExpenseAmount(entry) {
  if (normalizePaymentMode(entry.data.payment_mode) !== "installment") return Number(entry.data.amount || 0);
  const totalRepayable = installmentTermsForData(entry.data).totalRepayable;
  return totalRepayable > 0 ? totalRepayable : Number(entry.data.amount || 0);
}

function normalizePaymentMode(value) {
  return text(value) === "installment" ? "installment" : "one_time";
}

function normalizeInstallmentInterestMode(value) {
  return text(value) === "flat" ? "flat" : "none";
}

function normalizeInstallmentInterestPeriod(value) {
  return text(value) === "annual" ? "annual" : "monthly";
}

function moneyMatches(actual, expected) {
  const number = Number(actual);
  return Number.isFinite(number) && Math.abs(number - Number(expected)) <= 0.005;
}

function renderCreditCardDropdowns() {
  const paymentForm = document.getElementById("cardPaymentForm");
  const openingForm = document.getElementById("cardOpeningForm");
  renderOptionsWithPlaceholder(paymentForm.elements.cashAccount, state.cashSettings.accounts, "Set cash accounts in Settings", lastUsedPaymentCashAccount());
  renderCreditCardOptions(paymentForm.elements.creditCardId, true);
  renderCreditCardOptions(openingForm.elements.creditCardId, true);
  syncCreditCardFormCurrency("cardPaymentForm");
  syncCreditCardFormCurrency("cardOpeningForm");
}

function syncCreditCardFormCurrency(formId) {
  const form = document.getElementById(formId);
  const card = findCreditCard(form.elements.creditCardId.value);
  if (card) form.elements.currency.value = card.currency;
}

function renderCreditCardOptions(select, activeOnly = false) {
  const previousValue = select.value;
  const cards = activeOnly ? state.creditCardSettings.cards.filter((card) => card.active) : state.creditCardSettings.cards;
  select.innerHTML = `<option value="">Set credit cards in Settings</option>${cards.map((card) => (
    `<option value="${escapeHtml(card.id)}">${escapeHtml(creditCardDisplayName(card))}</option>`
  )).join("")}`;
  if (cards.some((card) => card.id === previousValue)) select.value = previousValue;
}

function syncCashTransactionCurrency() {
  const form = document.getElementById("cashForm");
  if (form.elements.accountGroup.value !== "credit_card") return;
  const card = findCreditCard(form.elements.account.value);
  if (card) form.elements.currency.value = card.currency;
}

function renderInvestmentDropdowns() {
  const form = document.getElementById("investmentForm");
  const sourceCashGroup = normalizeSourceCashGroup(form.elements.sourceCashGroup.value);
  const sourceAccounts = sourceCashGroup === "investment_cash"
    ? state.investmentSettings.investmentCashAccounts
    : state.cashSettings.accounts;
  const sourcePlaceholder = sourceCashGroup === "investment_cash"
    ? "Set investment cash accounts in Settings"
    : "Set cash accounts in Settings";

  form.elements.sourceCashGroup.value = sourceCashGroup;
  renderAssetOptions(form.elements.ticker, state.investmentSettings.assets, "Set investment assets in Settings");
  renderOptionsWithPlaceholder(form.elements.sourceCashAccount, sourceAccounts, sourcePlaceholder, lastUsedInvestmentSourceAccount(sourceCashGroup));
  renderOptionsWithPlaceholder(form.elements.account, state.investmentSettings.assetHoldingAccounts, "Set asset holding accounts in Settings", lastUsedHoldingAccount());
  syncSelectedInvestmentAsset();
}

function renderOpeningHoldingDropdowns() {
  const form = document.getElementById("openingHoldingForm");
  renderAssetOptions(form.elements.ticker, state.investmentSettings.assets, "Set investment assets in Settings");
  renderOptionsWithPlaceholder(form.elements.account, state.investmentSettings.assetHoldingAccounts, "Set asset holding accounts in Settings", lastUsedHoldingAccount());
  syncSelectedOpeningHoldingAsset();
}

function renderMovementDropdowns() {
  const form = document.getElementById("movementForm");
  const group = normalizeCashAccountGroup(form.elements.accountGroup.value);
  const accounts = cashAccountsForGroup(group);
  const placeholder = cashAccountPlaceholder(group);

  form.elements.accountGroup.value = group;
  renderOptionsWithPlaceholder(form.elements.account, accounts, placeholder, lastUsedOpeningAccount(group));
}

function renderTransferDropdowns() {
  const form = document.getElementById("transferForm");
  const fromGroup = normalizeCashAccountGroup(form.elements.fromAccountGroup.value);
  const toGroup = normalizeCashAccountGroup(form.elements.toAccountGroup.value);

  form.elements.fromAccountGroup.value = fromGroup;
  form.elements.toAccountGroup.value = toGroup;
  renderOptionsWithPlaceholder(form.elements.fromAccount, cashAccountsForGroup(fromGroup), cashAccountPlaceholder(fromGroup), lastUsedTransferSourceAccount(fromGroup));
  renderOptionsWithPlaceholder(form.elements.toAccount, cashAccountsForGroup(toGroup), cashAccountPlaceholder(toGroup));
}

function renderLoanDropdowns() {
  const paymentForm = document.getElementById("loanPaymentForm");
  const initialForm = document.getElementById("initialLoanForm");
  const activeLoans = state.loanSettings.loans.filter((loan) => loan.active);
  renderLoanOptions(paymentForm.elements.loanId, activeLoans, "Set up an active loan in Settings");
  renderLoanOptions(initialForm.elements.loanId, activeLoans, "Set up an active loan in Settings");
  renderOptionsWithPlaceholder(paymentForm.elements.cashAccount, state.cashSettings.accounts, "Set cash accounts in Settings", lastUsedPaymentCashAccount());
  renderOptionsWithPlaceholder(initialForm.elements.cashAccount, state.cashSettings.accounts, "Set cash accounts in Settings");
  syncInitialLoanCurrency();
}

function renderLoanOptions(select, loans, placeholder) {
  const previousValue = select.value;
  const options = loans.map((loan) => `<option value="${escapeHtml(loan.id)}">${escapeHtml(loan.name)} · ${escapeHtml(loan.lender)}</option>`).join("");
  select.innerHTML = `<option value="">${escapeHtml(placeholder)}</option>${options}`;
  if (loans.some((loan) => loan.id === previousValue)) select.value = previousValue;
}

function syncInitialLoanCurrency() {
  const form = document.getElementById("initialLoanForm");
  const loan = findLoan(form.elements.loanId.value);
  if (loan) form.elements.currency.value = loan.currency;
}

function renderInitialLoanFields() {
  const form = document.getElementById("initialLoanForm");
  const isDisbursement = form.elements.initialType.value !== "opening_balance";
  document.getElementById("initialLoanCashAccountField").classList.toggle("hidden", !isDisbursement);
  form.elements.cashAccount.required = isDisbursement;
  syncInitialLoanCurrency();
}

function renderLoanPaymentEstimate() {
  const form = document.getElementById("loanPaymentForm");
  const loan = findLoan(form.elements.loanId.value);
  const editingEntry = editState.loanPayment ? state.pending.find((entry) => entry.id === editState.loanPayment) : null;
  const balanceBefore = loan
    ? loanBalanceBeforeEvent(loan.id, form.elements.date.value || today, editingEntry?.createdAt || new Date().toISOString(), allLocalTransactions(), editState.loanPayment)
    : 0;
  const estimate = calculateLoanPaymentEstimate(loan, balanceBefore, editState.loanPayment);
  const eventType = normalizeLoanPaymentType(form.elements.paymentType.value);
  if (eventType === "settlement") {
    form.elements.allocationMode.value = "exact";
  }
  const allocationMode = form.elements.allocationMode.value === "exact" ? "exact" : "estimate";
  const previousAllocationMode = form.dataset.allocationMode || "estimate";
  if (allocationMode === "exact" && previousAllocationMode !== "exact") {
    form.elements.principalAmount.value = "";
    form.elements.interestAmount.value = "";
    form.elements.actualRemainingPrincipal.value = "";
  }
  form.dataset.allocationMode = allocationMode;
  if (eventType === "settlement" && text(form.elements.actualRemainingPrincipal.value) === "") {
    form.elements.actualRemainingPrincipal.value = "0";
  }
  const fee = Math.max(0, toNumber(form.elements.feeAmount.value));
  let amount = toNumber(form.elements.amount.value);
  if (!(amount > 0) && eventType === "settlement") amount = balanceBefore + estimate.interest + fee;
  if (!(amount > 0)) amount = estimate.payment;
  let interest = eventType === "extra_payment" ? 0 : Math.min(Math.max(0, amount - fee), estimate.interest);
  let principal = eventType === "extra_payment"
    ? Math.max(0, amount - fee)
    : Math.min(balanceBefore, Math.max(0, amount - interest - fee));
  let remaining = Math.max(0, balanceBefore - principal);

  if (allocationMode === "exact") {
    const reported = text(form.elements.actualRemainingPrincipal.value);
    interest = Math.max(0, toNumber(form.elements.interestAmount.value));
    principal = reported !== ""
      ? Math.max(0, balanceBefore - toNumber(reported))
      : Math.max(0, toNumber(form.elements.principalAmount.value));
    remaining = reported !== "" ? Math.max(0, toNumber(reported)) : Math.max(0, balanceBefore - principal);
  } else {
    form.elements.principalAmount.value = principal > 0 ? roundMoney(principal).toFixed(2) : "";
    form.elements.interestAmount.value = interest > 0 ? roundMoney(interest).toFixed(2) : "0.00";
    form.elements.actualRemainingPrincipal.value = balanceBefore > 0 ? roundMoney(remaining).toFixed(2) : "";
  }

  document.querySelector('[data-loan-estimate="principal"]').textContent = formatMoney(principal);
  document.querySelector('[data-loan-estimate="interest"]').textContent = formatMoney(interest);
  document.querySelector('[data-loan-estimate="remaining"]').textContent = formatMoney(remaining);
  document.querySelector('[data-loan-estimate="principal"]').previousElementSibling.textContent = allocationMode === "exact" ? "Principal Allocation" : "Estimated Principal";
  document.querySelector('[data-loan-estimate="interest"]').previousElementSibling.textContent = allocationMode === "exact" ? "Interest Allocation" : "Estimated Interest";
  document.querySelector('[data-loan-estimate="remaining"]').previousElementSibling.textContent = allocationMode === "exact" ? "Remaining Principal" : "Estimated Balance After Payment";
  document.getElementById("loanExactAllocationFields").classList.toggle("loan-fields-muted", allocationMode !== "exact");
  form.elements.principalAmount.readOnly = allocationMode !== "exact";
  form.elements.interestAmount.readOnly = allocationMode !== "exact";
  form.elements.actualRemainingPrincipal.readOnly = allocationMode !== "exact";
  document.getElementById("loanForecastModeField").classList.toggle("hidden", eventType !== "extra_payment");
  form.elements.note.required = eventType === "settlement";
  form.elements.note.placeholder = eventType === "settlement"
    ? "Required: lender settlement quote or reference"
    : "Optional lender reference or payment detail";
  document.getElementById("loanAllocationHelp").textContent = eventType === "settlement"
    ? "Settlement requires the lender's exact allocation, a reported remaining principal of zero, and the settlement quote or reference in Note."
    : allocationMode === "exact"
      ? "Exact mode stores the lender allocation. Enter principal and interest, or enter the lender's remaining principal so the principal paid can be derived."
    : "Estimate mode uses the stored reducing-balance terms. It is a planning reference and may differ from the lender statement.";
  renderLoanForecast(loan, remaining, form.elements.forecastMode?.value || "reduce_term", estimate.payment);
}

function renderLoanPage() {
  const entries = allLocalTransactions();
  const balances = loanBalances(entries);
  const outstanding = sumGroupValues(balances);
  const activeLoans = state.loanSettings.loans.filter((loan) => loan.active);
  const nextPayment = activeLoans.reduce((total, loan) => {
    const balance = Number(balances[loan.id] || 0);
    return total + (balance > 0 ? calculateLoanPaymentEstimate(loan, balance).payment : 0);
  }, 0);

  document.getElementById("loanTotalOutstanding").textContent = formatMoney(outstanding);
  document.getElementById("loanEstimatedNextPayment").textContent = formatMoney(nextPayment);
  const summary = document.getElementById("loanSummaryList");
  if (state.loanSettings.loans.length === 0) {
    summary.innerHTML = guidedEmptyMarkup({
      title: "No loans configured",
      body: "Add a loan only if you need to track remaining principal and payments.",
      actions: [{ label: "Set up loans", tab: "settings" }],
    });
  } else {
    summary.innerHTML = state.loanSettings.loans.map((loan) => {
      const balance = Number(balances[loan.id] || 0);
      const estimate = calculateLoanPaymentEstimate(loan, balance);
      const quality = loanBalanceQuality(loan.id, entries) === "estimate" ? " · Estimated allocation" : "";
      const status = balance <= 0.005 ? "Closed / no balance" : `${loanRateLabel(loan)} · Next estimate ${formatMoney(estimate.payment)} ${loan.currency}${quality}`;
      return `<div class="metric-row"><span>${escapeHtml(loan.name)}<br><small>${escapeHtml(loan.lender)} · ${escapeHtml(status)}${loan.active ? "" : " · Inactive"}</small></span><strong>${formatMoney(balance)} ${escapeHtml(loan.currency)}</strong></div>`;
    }).join("");
  }

  const selectedLoan = findLoan(document.getElementById("loanPaymentForm").elements.loanId.value)
    || activeLoans.find((loan) => Number(balances[loan.id] || 0) > 0)
    || activeLoans[0];
  if (selectedLoan && !document.getElementById("loanPaymentForm").elements.loanId.value) {
    document.getElementById("loanPaymentForm").elements.loanId.value = selectedLoan.id;
  }
  renderLoanForecast(selectedLoan, selectedLoan ? Number(balances[selectedLoan.id] || 0) : 0, document.getElementById("loanPaymentForm").elements.forecastMode?.value || "reduce_term");
}

function renderLoanForecast(loan, startingBalance, forecastMode = "reduce_term", referencePayment = 0) {
  const element = document.getElementById("loanForecastList");
  if (!loan || !(startingBalance > 0)) {
    element.innerHTML = guidedEmptyMarkup({
      title: "No funded loan selected",
      body: "Add an opening loan or disbursement to see an estimated payment forecast.",
      actions: [{ label: "Add starting loan", tab: "initial" }],
    });
    return;
  }
  let balance = startingBalance;
  const baseEstimate = calculateLoanPaymentEstimate(loan, balance);
  const payment = forecastMode === "reduce_payment"
    ? calculateAmortizedPayment(balance, monthlyLoanRate(loan), remainingLoanPeriods(loan)).payment
    : Number(referencePayment || loan.scheduledPayment || baseEstimate.payment);
  const schedule = [];
  let dueDate = nextLoanDueDate(loan);
  let lastDueDate = dueDate;
  const maximumPeriods = forecastMode === "reduce_payment" ? remainingLoanPeriods(loan) : 600;
  for (let index = 0; index < maximumPeriods && balance > 0.005; index += 1) {
    const interest = roundMoney(balance * monthlyLoanRate(loan));
    const paid = forecastMode === "reduce_payment" && index === maximumPeriods - 1
      ? balance + interest
      : Math.min(payment, balance + interest);
    const principal = Math.min(balance, Math.max(0, paid - interest));
    if (!(principal > 0)) break;
    balance = roundMoney(Math.max(0, balance - principal));
    schedule.push({ balance, dueDate, interest, paid, principal });
    lastDueDate = dueDate;
    dueDate = addMonthsToDate(dueDate, 1);
  }
  const isPaidOff = balance <= 0.005;
  const summary = isPaidOff
    ? `Projected ${schedule.length} payment(s) · estimated payoff ${lastDueDate}`
    : "The selected payment does not fully amortize this balance under the stored rate.";
  const rows = schedule.slice(0, 12).map((row) => `<div class="loan-schedule-row"><span>${escapeHtml(row.dueDate)}<br><small>Principal ${formatMoney(row.principal)} · Interest ${formatMoney(row.interest)}</small></span><strong>${formatMoney(row.paid)} ${escapeHtml(loan.currency)}</strong><small>Balance ${formatMoney(row.balance)}</small></div>`);
  const truncation = schedule.length > 12 ? `<p class="helper-text">Showing the first 12 of ${schedule.length} projected payments.</p>` : "";
  element.innerHTML = `<p class="helper-text"><strong>${escapeHtml(summary)}</strong></p>${rows.join("")}${truncation}`;
}

function cashAccountsForGroup(group) {
  return group === "investment_cash"
    ? state.investmentSettings.investmentCashAccounts
    : state.cashSettings.accounts;
}

function cashAccountPlaceholder(group) {
  return group === "investment_cash"
    ? "Set investment cash accounts in Settings"
    : "Set cash accounts in Settings";
}

function renderOptions(select, values) {
  const previousValue = select.value;
  select.innerHTML = values
    .map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`)
    .join("");

  if (values.includes(previousValue)) {
    select.value = previousValue;
  }
}

function renderOptionsWithPlaceholder(select, values, placeholder, fallbackValue = "") {
  const previousValue = select.value;
  const optionHtml = values
    .map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`)
    .join("");
  select.innerHTML = `<option value="">${escapeHtml(placeholder)}</option>${optionHtml}`;

  if (values.includes(previousValue)) {
    select.value = previousValue;
  } else if (values.includes(fallbackValue)) {
    select.value = fallbackValue;
  }
}

function recentLocalTransactions() {
  return allLocalTransactions()
    .filter((entry) => !String(entry.id).startsWith("sheet:"))
    .sort((a, b) => recentActivitySortKey(b).localeCompare(recentActivitySortKey(a)));
}

function lastUsedValue(valueForEntry, allowedValues) {
  for (const entry of recentLocalTransactions()) {
    const value = text(valueForEntry(entry));
    if (value && allowedValues.includes(value)) return value;
  }
  return "";
}

function lastUsedCashTransactionAccount() {
  return lastUsedValue(
    (entry) => entry.table === SHEETS.cash && cashTransactionAccountGroup(entry) === "cash" ? entry.data.account : "",
    state.cashSettings.accounts,
  );
}

function lastUsedPaymentCashAccount() {
  return lastUsedValue((entry) => {
    if (entry.table === SHEETS.loan) return entry.data.cash_account;
    if (entry.table === SHEETS.movement && entry.data.movement_type === "credit_card_payment") return entry.data.from_account;
    return "";
  }, state.cashSettings.accounts);
}

function lastUsedInvestmentSourceAccount(group) {
  const allowed = group === "investment_cash"
    ? state.investmentSettings.investmentCashAccounts
    : state.cashSettings.accounts;
  return lastUsedValue(
    (entry) => entry.table === SHEETS.investment && investmentSourceCashGroup(entry) === group ? entry.data.source_cash_account : "",
    allowed,
  );
}

function lastUsedHoldingAccount() {
  return lastUsedValue((entry) => {
    if (entry.table === SHEETS.investment) return entry.data.destination_investment_account || entry.data.account;
    if (entry.table === SHEETS.openingHolding) return entry.data.account;
    return "";
  }, state.investmentSettings.assetHoldingAccounts);
}

function lastUsedOpeningAccount(group) {
  return lastUsedValue(
    (entry) => entry.table === SHEETS.movement
      && entry.data.movement_type === "opening_balance"
      && normalizeCashAccountGroup(entry.data.account_group) === group
      ? entry.data.account
      : "",
    cashAccountsForGroup(group),
  );
}

function lastUsedTransferSourceAccount(group) {
  return lastUsedValue(
    (entry) => entry.table === SHEETS.movement
      && entry.data.movement_type === "transfer"
      && normalizeCashAccountGroup(entry.data.from_account_group) === group
      ? entry.data.from_account
      : "",
    cashAccountsForGroup(group),
  );
}

function renderAssetOptions(select, assets, placeholder) {
  const previousValue = select.value;
  const optionHtml = assets
    .map((asset) => `<option value="${escapeHtml(asset.code)}">${escapeHtml(asset.code)} - ${escapeHtml(asset.name)}</option>`)
    .join("");
  select.innerHTML = `<option value="">${escapeHtml(placeholder)}</option>${optionHtml}`;

  if (assets.some((asset) => asset.code === previousValue)) {
    select.value = previousValue;
  }
}

function syncSelectedInvestmentAsset() {
  const form = document.getElementById("investmentForm");
  const asset = findInvestmentAsset(form.elements.ticker.value);
  form.elements.assetName.value = asset ? asset.name : "";
  form.elements.assetType.value = asset ? asset.type : "";
}

function syncSelectedOpeningHoldingAsset() {
  const form = document.getElementById("openingHoldingForm");
  const asset = findInvestmentAsset(form.elements.ticker.value);
  form.elements.assetName.value = asset ? asset.name : "";
  form.elements.assetType.value = asset ? asset.type : "";
}

function renderInvestmentAmounts(options = {}) {
  const form = document.getElementById("investmentForm");
  const units = form.elements.units.value;
  const price = form.elements.price.value;
  const fee = form.elements.fee.value;
  const calculatedAmount = calculateInvestmentFormulaAmount(units, price, fee);
  document.getElementById("investmentCalculatedAmount").value = formatMoney(calculatedAmount);

  if (options.forceAmount || !investmentAmountManuallyEdited) {
    form.elements.totalAmount.value = Number(calculatedAmount) > 0 ? Number(calculatedAmount).toFixed(2) : "";
  }
}

function renderSettingsInputs() {
  document.getElementById("endpointInput").value = state.endpoint;
  document.getElementById("writeTokenInput").value = state.writeToken;
  document.getElementById("incomeCategoriesInput").value = state.cashSettings.incomeCategories.join("\n");
  document.getElementById("expenseCategoriesInput").value = state.cashSettings.expenseCategories.join("\n");
  document.getElementById("cashAccountsInput").value = state.cashSettings.accounts.join("\n");
  renderCreditCardRows(state.creditCardSettings.cards);
  renderInvestmentAssetRows(state.investmentSettings.assets);
  document.getElementById("investmentCashAccountsInput").value = state.investmentSettings.investmentCashAccounts.join("\n");
  document.getElementById("assetHoldingAccountsInput").value = state.investmentSettings.assetHoldingAccounts.join("\n");
  renderLoanRows(state.loanSettings.loans);
}

function renderCreditCardRows(cards) {
  const container = document.getElementById("creditCardRows");
  const rows = cards.length > 0 ? cards : [emptyCreditCard()];
  container.innerHTML = rows.map((card) => `
    <div class="credit-card-row" data-card-id="${escapeHtml(card.id)}">
      <label>Name<input data-card-field="name" type="text" value="${escapeHtml(card.name)}" placeholder="KBank Platinum" /></label>
      <label>Issuer / Bank<input data-card-field="issuer" type="text" value="${escapeHtml(card.issuer)}" placeholder="Kasikornbank" /></label>
      <label>Network<input data-card-field="network" type="text" value="${escapeHtml(card.network)}" placeholder="Visa" /></label>
      <label>Card Product / Type<input data-card-field="productType" type="text" value="${escapeHtml(card.productType)}" placeholder="Platinum" /></label>
      <label>Credit Limit<input data-card-field="creditLimit" type="number" min="0" step="0.01" value="${escapeHtml(card.creditLimit)}" /></label>
      <label>Currency<input data-card-field="currency" type="text" maxlength="8" value="${escapeHtml(card.currency)}" placeholder="THB" /></label>
      <label>Last 4 digits<input data-card-field="last4" type="text" inputmode="numeric" maxlength="4" value="${escapeHtml(card.last4)}" placeholder="1234" /></label>
      <label class="checkbox-label"><input data-card-field="active" type="checkbox" ${card.active ? "checked" : ""} /> Active</label>
      <button class="danger-action compact-action" data-remove-card type="button">Remove Card</button>
    </div>
  `).join("");
  container.querySelectorAll("[data-remove-card]").forEach((button) => {
    button.addEventListener("click", () => {
      const row = button.closest(".credit-card-row");
      const cardName = text(row.querySelector('[data-card-field="name"]').value) || "this card";
      const confirmed = window.confirm(
        `Remove ${cardName} from Credit Card Settings? Existing transactions will not be deleted. If this card has history, consider marking it inactive instead.`,
      );
      if (!confirmed) return;
      row.remove();
      if (container.querySelectorAll(".credit-card-row").length === 0) appendCreditCardRow();
      showToast("Card removed from the editor. Save Settings to apply.");
    });
  });
}

function appendCreditCardRow(card = emptyCreditCard()) {
  renderCreditCardRows([...creditCardsFromRows(), card]);
}

function emptyCreditCard() {
  return { id: crypto.randomUUID(), name: "", issuer: "", network: "", productType: "", creditLimit: "", currency: "THB", last4: "", active: true };
}

function renderInvestmentAssetRows(assets) {
  const container = document.getElementById("investmentAssetRows");
  const rows = assets.length > 0 ? assets : [{ code: "", name: "", type: "" }];

  container.innerHTML = rows
    .map((asset) => `
      <div class="asset-row">
        <label>
          Code
          <input data-asset-field="code" type="text" value="${escapeHtml(asset.code)}" placeholder="K-SET50" />
        </label>
        <label>
          Name
          <input data-asset-field="name" type="text" value="${escapeHtml(asset.name)}" placeholder="K SET50 Index Fund" />
        </label>
        <label>
          Type
          <input data-asset-field="type" type="text" value="${escapeHtml(asset.type)}" placeholder="Fund" />
        </label>
        <button class="danger-action compact-action" data-remove-asset type="button">Delete</button>
      </div>
    `)
    .join("");

  container.querySelectorAll("[data-remove-asset]").forEach((button) => {
    button.addEventListener("click", () => {
      button.closest(".asset-row").remove();
      if (container.querySelectorAll(".asset-row").length === 0) appendInvestmentAssetRow();
    });
  });
}

function appendInvestmentAssetRow(asset = { code: "", name: "", type: "" }) {
  const assets = [...assetsFromRows(), normalizeAssetCatalog([asset])[0] || asset];
  renderInvestmentAssetRows(assets);
}

function renderLoanRows(loans) {
  const container = document.getElementById("loanRows");
  const rows = loans.length > 0 ? loans : [emptyLoan()];
  container.innerHTML = rows.map((loan) => `
    <div class="loan-row" data-loan-id="${escapeHtml(loan.id)}">
      <label>Name<input data-loan-field="name" type="text" value="${escapeHtml(loan.name)}" placeholder="Personal Loan" /></label>
      <label>Lender<input data-loan-field="lender" type="text" value="${escapeHtml(loan.lender)}" placeholder="Bank / lender" /></label>
      <label>Loan Type<select data-loan-field="loanType"><option value="personal">Personal Loan</option></select></label>
      <label>Currency<input data-loan-field="currency" type="text" maxlength="8" value="${escapeHtml(loan.currency)}" /></label>
      <label>Interest Method<select data-loan-field="interestMethod"><option value="reducing_balance">Reducing Balance</option></select></label>
      <label>Rate<input data-loan-field="rateValue" type="number" min="0" step="0.0001" value="${escapeHtml(loan.rateValue)}" /></label>
      <label>Rate Unit<select data-loan-field="rateUnit"><option value="annual" ${loan.rateUnit === "annual" ? "selected" : ""}>Annual</option><option value="monthly" ${loan.rateUnit === "monthly" ? "selected" : ""}>Monthly</option></select></label>
      <label>Term (months)<input data-loan-field="termMonths" type="number" min="1" step="1" value="${escapeHtml(loan.termMonths)}" /></label>
      <label>Start Date<input data-loan-field="startDate" type="date" value="${escapeHtml(loan.startDate)}" /></label>
      <label>First Due Date<input data-loan-field="firstDueDate" type="date" value="${escapeHtml(loan.firstDueDate)}" /></label>
      <label>Scheduled Payment<input data-loan-field="scheduledPayment" type="number" min="0" step="0.01" value="${loan.scheduledPayment > 0 ? escapeHtml(loan.scheduledPayment) : ""}" placeholder="Optional" /></label>
      <label class="checkbox-label"><input data-loan-field="active" type="checkbox" ${loan.active ? "checked" : ""} /> Active</label>
      <button class="danger-action compact-action" data-remove-loan type="button">Remove Loan</button>
    </div>
  `).join("");

  container.querySelectorAll("[data-remove-loan]").forEach((button) => {
    button.addEventListener("click", () => {
      const row = button.closest(".loan-row");
      const loanId = text(row.dataset.loanId);
      const hasHistory = allLocalTransactions().some((entry) => entry.table === SHEETS.loan && entry.data.loan_id === loanId);
      if (hasHistory && !window.confirm("This loan has transactions. Removing it will make those records invalid; marking it inactive is safer. Remove it anyway?")) return;
      row.remove();
      if (container.querySelectorAll(".loan-row").length === 0) appendLoanRow();
    });
  });
}

function appendLoanRow(loan = emptyLoan()) {
  renderLoanRows([...loansFromRows(), loan]);
}

function emptyLoan() {
  return {
    id: crypto.randomUUID(),
    name: "",
    lender: "",
    loanType: "personal",
    currency: "THB",
    interestMethod: "reducing_balance",
    rateValue: "",
    rateUnit: "annual",
    termMonths: "",
    startDate: today,
    firstDueDate: today,
    scheduledPayment: "",
    active: true,
  };
}

function dataForGoogleSheet(payload) {
  if (payload.table === SHEETS.movement) {
    return {
      ...payload.data,
      account_group: ["opening_balance", "opening_credit_card_balance"].includes(payload.data.movement_type) ? text(payload.data.account_group) : "",
      from_account_group: ["transfer", "credit_card_payment"].includes(payload.data.movement_type) ? text(payload.data.from_account_group) : "",
      to_account_group: ["transfer", "credit_card_payment"].includes(payload.data.movement_type) ? text(payload.data.to_account_group) : "",
    };
  }

  if (payload.table !== SHEETS.investment) return payload.data;

  return {
    ...payload.data,
    calculated_amount: calculatedAmountForEntry(payload),
    source_cash_group: normalizeSourceCashGroup(payload.data.source_cash_group),
  };
}

function persistTransactions() {
  localStorage.setItem(STORAGE_KEYS.pending, JSON.stringify(state.pending));
  localStorage.setItem(STORAGE_KEYS.uploaded, JSON.stringify(state.uploaded));
}

function readTransactions(key) {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return [];
  }
}

function syncSettingsFromSheet() {
  if (!state.endpoint) return;

  getRemoteSettings([SETTING_KEYS.cash, SETTING_KEYS.creditCard, SETTING_KEYS.investment, SETTING_KEYS.loan])
    .then((remoteSettings) => {
      let changed = false;
      const remoteCashSettings = remoteSettings[SETTING_KEYS.cash];
      const remoteCreditCardSettings = remoteSettings[SETTING_KEYS.creditCard];
      const remoteInvestmentSettings = remoteSettings[SETTING_KEYS.investment];
      const remoteLoanSettings = remoteSettings[SETTING_KEYS.loan];

      if (hasAnyListValue(remoteCashSettings)) {
        state.cashSettings = normalizeCashSettings(remoteCashSettings);
        localStorage.setItem(STORAGE_KEYS.cashSettings, JSON.stringify(state.cashSettings));
        changed = true;
      }

      if (hasAnyListValue(remoteCreditCardSettings)) {
        state.creditCardSettings = normalizeCreditCardSettings(remoteCreditCardSettings);
        localStorage.setItem(STORAGE_KEYS.creditCardSettings, JSON.stringify(state.creditCardSettings));
        changed = true;
      }

      if (hasAnyListValue(remoteInvestmentSettings)) {
        state.investmentSettings = normalizeInvestmentSettings(remoteInvestmentSettings);
        localStorage.setItem(STORAGE_KEYS.investmentSettings, JSON.stringify(state.investmentSettings));
        changed = true;
      }

      if (hasAnyListValue(remoteLoanSettings)) {
        state.loanSettings = normalizeLoanSettings(remoteLoanSettings);
        localStorage.setItem(STORAGE_KEYS.loanSettings, JSON.stringify(state.loanSettings));
        changed = true;
      }

      if (changed) {
        renderCashDropdowns();
        renderCreditCardDropdowns();
        renderInvestmentDropdowns();
        renderMovementDropdowns();
        renderOpeningHoldingDropdowns();
        renderTransferDropdowns();
        renderLoanDropdowns();
        renderInitialLoanFields();
        renderLoanPaymentEstimate();
        investmentAmountManuallyEdited = false;
        renderInvestmentAmounts({ forceAmount: true });
        renderSettingsInputs();
        render();
        showToast("Settings synced from Google Sheet");
      }
    })
    .catch((error) => {
      console.warn("Settings sync skipped", error);
    });
}

function getRemoteTransactions(tables) {
  return new Promise((resolve, reject) => {
    const callbackName = `assetTrackerTransactions_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const script = document.createElement("script");
    const timeoutId = window.setTimeout(() => {
      cleanup();
      reject(new Error("Transaction load timed out"));
    }, 10000);

    window[callbackName] = (response) => {
      cleanup();
      if (!response || response.ok === false) {
        reject(new Error(response?.error || "Transaction load failed"));
        return;
      }
      resolve({
        cash: response.transactions?.[SHEETS.cash] || [],
        investment: response.transactions?.[SHEETS.investment] || [],
        movement: response.transactions?.[SHEETS.movement] || [],
        openingHolding: response.transactions?.[SHEETS.openingHolding] || [],
        loan: response.transactions?.[SHEETS.loan] || [],
      });
    };

    script.onerror = () => {
      cleanup();
      reject(new Error("Transaction load script failed"));
    };

    script.src = withQueryParams(state.endpoint, {
      action: "getTransactions",
      callback: callbackName,
      tables: tables.join(","),
      token: state.writeToken,
    });
    document.head.appendChild(script);

    function cleanup() {
      window.clearTimeout(timeoutId);
      delete window[callbackName];
      script.remove();
    }
  });
}

function getRemoteSettings(keys) {
  return new Promise((resolve, reject) => {
    const callbackName = `assetTrackerSettings_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const script = document.createElement("script");
    const timeoutId = window.setTimeout(() => {
      cleanup();
      reject(new Error("Settings sync timed out"));
    }, 8000);

    window[callbackName] = (response) => {
      cleanup();
      if (!response || response.ok === false) {
        reject(new Error(response?.error || "Settings sync failed"));
        return;
      }
      resolve(response.settings || {});
    };

    script.onerror = () => {
      cleanup();
      reject(new Error("Settings sync script failed"));
    };

    script.src = withQueryParams(state.endpoint, {
      action: "getSettings",
      callback: callbackName,
      keys: keys.join(","),
      token: state.writeToken,
    });
    document.head.appendChild(script);

    function cleanup() {
      window.clearTimeout(timeoutId);
      delete window[callbackName];
      script.remove();
    }
  });
}

function pingEndpoint(endpoint, token) {
  return new Promise((resolve, reject) => {
    const callbackName = `assetTrackerPing_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
    const script = document.createElement("script");
    const timeoutId = window.setTimeout(() => {
      cleanup();
      reject(new Error("Connection check timed out"));
    }, 8000);

    window[callbackName] = (response) => {
      cleanup();
      if (!response || response.ok === false) {
        reject(new Error(response?.error || "Endpoint returned an error"));
        return;
      }
      resolve(response);
    };

    script.onerror = () => {
      cleanup();
      reject(new Error("Connection script failed"));
    };

    script.src = withQueryParams(endpoint, {
      action: "ping",
      callback: callbackName,
      token,
    });
    document.head.appendChild(script);

    function cleanup() {
      window.clearTimeout(timeoutId);
      delete window[callbackName];
      script.remove();
    }
  });
}

function withQueryParams(url, params) {
  const separator = url.includes("?") ? "&" : "?";
  const query = Object.entries(params)
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
    .join("&");
  return `${url}${separator}${query}`;
}

function hasAnyListValue(settings) {
  return Boolean(settings && Object.values(settings).some((value) => Array.isArray(value) && value.length > 0));
}

function readCashSettings() {
  try {
    return normalizeCashSettings(JSON.parse(localStorage.getItem(STORAGE_KEYS.cashSettings)) || {});
  } catch {
    return normalizeCashSettings({});
  }
}

function normalizeCashSettings(settings) {
  return {
    incomeCategories: normalizeList(settings.incomeCategories, DEFAULT_CASH_SETTINGS.incomeCategories),
    expenseCategories: normalizeList(settings.expenseCategories, DEFAULT_CASH_SETTINGS.expenseCategories),
    accounts: normalizeList(settings.accounts, DEFAULT_CASH_SETTINGS.accounts).filter((account) => account.toLowerCase() !== "credit card"),
  };
}

function readCreditCardSettings() {
  try {
    return normalizeCreditCardSettings(JSON.parse(localStorage.getItem(STORAGE_KEYS.creditCardSettings)) || {});
  } catch {
    return normalizeCreditCardSettings({});
  }
}

function normalizeCreditCardSettings(settings) {
  const seen = new Set();
  const cards = Array.isArray(settings.cards) ? settings.cards : DEFAULT_CREDIT_CARD_SETTINGS.cards;
  return {
    cards: cards.map((card) => ({
      id: text(card.id) || crypto.randomUUID(),
      name: text(card.name),
      issuer: text(card.issuer),
      network: text(card.network),
      productType: text(card.productType || card.product_type),
      creditLimit: toNumber(card.creditLimit ?? card.credit_limit),
      currency: text(card.currency || "THB").toUpperCase(),
      last4: text(card.last4).replace(/\D/g, "").slice(-4),
      active: card.active !== false,
    })).filter((card) => {
      if (!card.id || !card.name || !card.issuer || !card.network || !card.productType || !(card.creditLimit > 0) || !card.currency || seen.has(card.id)) return false;
      seen.add(card.id);
      return true;
    }),
  };
}

function migrateLegacyCreditCardLocalData() {
  state.pending = state.pending.filter((entry) => !isLegacyCreditCardTransaction(entry));
  state.uploaded = state.uploaded.filter((entry) => !isLegacyCreditCardTransaction(entry));
  localStorage.setItem(STORAGE_KEYS.cashSettings, JSON.stringify(state.cashSettings));
  localStorage.setItem(STORAGE_KEYS.creditCardSettings, JSON.stringify(state.creditCardSettings));
  persistTransactions();
}

function readInvestmentSettings() {
  try {
    return normalizeInvestmentSettings(JSON.parse(localStorage.getItem(STORAGE_KEYS.investmentSettings)) || {});
  } catch {
    return normalizeInvestmentSettings({});
  }
}

function normalizeInvestmentSettings(settings) {
  const legacyAccounts = normalizeList(settings.accounts, []);
  const investmentCashAccounts = normalizeList(
    settings.investmentCashAccounts,
    legacyAccounts.length > 0 ? legacyAccounts : DEFAULT_INVESTMENT_SETTINGS.investmentCashAccounts,
  );
  const assetHoldingAccounts = normalizeList(
    settings.assetHoldingAccounts,
    legacyAccounts.length > 0 ? legacyAccounts : DEFAULT_INVESTMENT_SETTINGS.assetHoldingAccounts,
  );

  return {
    assets: normalizeAssetCatalog(settings.assets || migrateLegacyInvestmentAssets(settings)),
    investmentCashAccounts,
    assetHoldingAccounts,
    accounts: assetHoldingAccounts,
  };
}

function readLoanSettings() {
  try {
    return normalizeLoanSettings(JSON.parse(localStorage.getItem(STORAGE_KEYS.loanSettings)) || {});
  } catch {
    return normalizeLoanSettings({});
  }
}

function normalizeLoanSettings(settings) {
  const loans = Array.isArray(settings.loans) ? settings.loans : DEFAULT_LOAN_SETTINGS.loans;
  const seen = new Set();
  return {
    loans: loans.map((loan) => ({
      id: text(loan.id) || crypto.randomUUID(),
      name: text(loan.name),
      lender: text(loan.lender),
      loanType: "personal",
      currency: text(loan.currency || "THB").toUpperCase(),
      interestMethod: "reducing_balance",
      rateValue: Math.max(0, toNumber(loan.rateValue ?? loan.rate_value)),
      rateUnit: text(loan.rateUnit || loan.rate_unit) === "monthly" ? "monthly" : "annual",
      termMonths: Math.trunc(toNumber(loan.termMonths ?? loan.term_months)),
      startDate: text(loan.startDate || loan.start_date),
      firstDueDate: text(loan.firstDueDate || loan.first_due_date),
      scheduledPayment: Math.max(0, toNumber(loan.scheduledPayment ?? loan.scheduled_payment)),
      active: loan.active !== false,
    })).filter((loan) => {
      if (!loan.id || !loan.name || !loan.lender || !loan.currency || !(loan.termMonths > 0) || !loan.startDate || !loan.firstDueDate || seen.has(loan.id)) return false;
      seen.add(loan.id);
      return true;
    }),
  };
}

function migrateLegacyInvestmentAssets(settings) {
  const names = Array.isArray(settings.assetNames) ? settings.assetNames.map(text).filter(Boolean) : [];
  const types = Array.isArray(settings.assetTypes) ? settings.assetTypes.map(text).filter(Boolean) : [];

  return names.map((name, index) => ({
    code: makeAssetCode(name),
    name,
    type: types[index] || types[0] || "Unassigned",
  }));
}

function normalizeAssetCatalog(values) {
  if (!Array.isArray(values)) return [...DEFAULT_INVESTMENT_SETTINGS.assets];

  const seen = new Set();
  return values
    .map((asset) => ({
      code: text(asset.code || asset.ticker).toUpperCase(),
      name: text(asset.name || asset.asset_name || asset.code || asset.ticker),
      type: text(asset.type || asset.asset_type || "Unassigned"),
    }))
    .filter((asset) => {
      if (!asset.code || seen.has(asset.code)) return false;
      seen.add(asset.code);
      return true;
    });
}

function normalizeList(values, fallback) {
  const normalized = Array.isArray(values)
    ? [...new Set(values.map(text).filter(Boolean))]
    : [];
  return normalized.length > 0 ? normalized : [...fallback];
}

function linesFromTextarea(id) {
  return document.getElementById(id).value.split("\n");
}

function assetsFromRows() {
  return Array.from(document.querySelectorAll("#investmentAssetRows .asset-row"))
    .map((row) => ({
      code: text(row.querySelector('[data-asset-field="code"]').value).toUpperCase(),
      name: text(row.querySelector('[data-asset-field="name"]').value),
      type: text(row.querySelector('[data-asset-field="type"]').value),
    }))
    .filter((asset) => asset.code || asset.name || asset.type);
}

function creditCardsFromRows() {
  return Array.from(document.querySelectorAll("#creditCardRows .credit-card-row")).map((row) => ({
    id: text(row.dataset.cardId) || crypto.randomUUID(),
    name: text(row.querySelector('[data-card-field="name"]').value),
    issuer: text(row.querySelector('[data-card-field="issuer"]').value),
    network: text(row.querySelector('[data-card-field="network"]').value),
    productType: text(row.querySelector('[data-card-field="productType"]').value),
    creditLimit: toNumber(row.querySelector('[data-card-field="creditLimit"]').value),
    currency: text(row.querySelector('[data-card-field="currency"]').value).toUpperCase(),
    last4: text(row.querySelector('[data-card-field="last4"]').value),
    active: row.querySelector('[data-card-field="active"]').checked,
  })).filter((card) => card.name || card.issuer || card.network || card.productType || card.creditLimit || card.last4);
}

function findCreditCard(id) {
  const normalizedId = text(id);
  return state.creditCardSettings.cards.find((card) => card.id === normalizedId);
}

function creditCardDisplayName(card) {
  return card.last4 ? `${card.name} •••• ${card.last4}` : card.name;
}

function loansFromRows() {
  return Array.from(document.querySelectorAll("#loanRows .loan-row")).map((row) => ({
    id: text(row.dataset.loanId) || crypto.randomUUID(),
    name: text(row.querySelector('[data-loan-field="name"]').value),
    lender: text(row.querySelector('[data-loan-field="lender"]').value),
    loanType: text(row.querySelector('[data-loan-field="loanType"]').value),
    currency: text(row.querySelector('[data-loan-field="currency"]').value).toUpperCase(),
    interestMethod: text(row.querySelector('[data-loan-field="interestMethod"]').value),
    rateValue: toNumber(row.querySelector('[data-loan-field="rateValue"]').value),
    rateUnit: text(row.querySelector('[data-loan-field="rateUnit"]').value),
    termMonths: Math.trunc(toNumber(row.querySelector('[data-loan-field="termMonths"]').value)),
    startDate: text(row.querySelector('[data-loan-field="startDate"]').value),
    firstDueDate: text(row.querySelector('[data-loan-field="firstDueDate"]').value),
    scheduledPayment: toNumber(row.querySelector('[data-loan-field="scheduledPayment"]').value),
    active: row.querySelector('[data-loan-field="active"]').checked,
  })).filter((loan) => loan.name || loan.lender || loan.rateValue || loan.termMonths);
}

function validateLoanCatalogRows(loans) {
  const errors = [];
  loans.forEach((loan, index) => {
    const label = `Loan row ${index + 1}`;
    if (!loan.name) errors.push(`${label}: name is required`);
    if (!loan.lender) errors.push(`${label}: lender is required`);
    if (!loan.currency) errors.push(`${label}: currency is required`);
    if (loan.loanType !== "personal") errors.push(`${label}: only personal loans are supported`);
    if (loan.interestMethod !== "reducing_balance") errors.push(`${label}: only reducing balance is supported`);
    if (!(loan.rateValue >= 0)) errors.push(`${label}: rate cannot be negative`);
    if (!Number.isInteger(loan.termMonths) || loan.termMonths <= 0) errors.push(`${label}: term must be a positive whole number`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(loan.startDate)) errors.push(`${label}: start date is required`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(loan.firstDueDate)) errors.push(`${label}: first due date is required`);
    if (!(loan.scheduledPayment >= 0)) errors.push(`${label}: scheduled payment cannot be negative`);
    if (!["annual", "monthly"].includes(loan.rateUnit)) errors.push(`${label}: rate unit is invalid`);
  });
  const currencies = new Set(loans.map((loan) => loan.currency).filter(Boolean));
  if (currencies.size > 1) errors.push("Loan MVP requires one shared currency because Dashboard has no FX conversion");
  return errors;
}

function calculateInvestmentFormulaAmount(units, price, fee) {
  return addDecimalStrings(multiplyDecimalStrings(units, price), fee);
}

function multiplyDecimalStrings(left, right) {
  const leftParts = decimalParts(left);
  const rightParts = decimalParts(right);
  return decimalFromParts(leftParts.value * rightParts.value, leftParts.scale + rightParts.scale);
}

function addDecimalStrings(left, right) {
  const leftParts = decimalParts(left);
  const rightParts = decimalParts(right);
  const scale = Math.max(leftParts.scale, rightParts.scale);
  const leftValue = leftParts.value * pow10(scale - leftParts.scale);
  const rightValue = rightParts.value * pow10(scale - rightParts.scale);
  return decimalFromParts(leftValue + rightValue, scale);
}

function decimalParts(value) {
  const normalized = decimalInputToString(value);
  const match = normalized.match(/^(-?)(\d*)(?:\.(\d*))?$/);

  if (!match) {
    return { scale: 0, value: 0n };
  }

  const sign = match[1] === "-" ? -1n : 1n;
  const whole = match[2] || "0";
  const fraction = match[3] || "";
  const digits = `${whole}${fraction}`.replace(/^0+(?=\d)/, "") || "0";

  return {
    scale: fraction.length,
    value: BigInt(digits) * sign,
  };
}

function decimalInputToString(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value.toFixed(20).replace(/0+$/, "").replace(/\.$/, "");
  }

  return text(value).replaceAll(",", "");
}

function decimalFromParts(value, scale) {
  const sign = value < 0n ? "-" : "";
  const absolute = value < 0n ? -value : value;
  const digits = absolute.toString().padStart(scale + 1, "0");
  const whole = scale > 0 ? digits.slice(0, -scale) : digits;
  const fraction = scale > 0 ? digits.slice(-scale).replace(/0+$/, "") : "";

  return fraction ? `${sign}${whole}.${fraction}` : `${sign}${whole}`;
}

function unitsToScaled(value) {
  const parts = decimalParts(value);
  const scaleDiff = UNIT_DECIMAL_PLACES - parts.scale;

  if (scaleDiff >= 0) {
    return parts.value * pow10(scaleDiff);
  }

  const divisor = pow10(-scaleDiff);
  const quotient = parts.value / divisor;
  const remainder = parts.value < 0n ? -(parts.value % divisor) : parts.value % divisor;
  const rounded = remainder * 2n >= divisor
    ? quotient + (parts.value < 0n ? -1n : 1n)
    : quotient;

  return rounded;
}

function formatUnitsFromScaled(value) {
  return decimalFromParts(value, UNIT_DECIMAL_PLACES);
}

function pow10(power) {
  return BigInt(`1${"0".repeat(power)}`);
}

function findInvestmentAsset(code) {
  const normalizedCode = text(code).toUpperCase();
  return state.investmentSettings.assets.find((asset) => asset.code === normalizedCode);
}

function findLoan(id) {
  const normalizedId = text(id);
  return state.loanSettings.loans.find((loan) => loan.id === normalizedId);
}

function normalizeLoanEventType(value) {
  const eventType = text(value);
  return eventType === "extra_principal" ? "extra_payment" : eventType;
}

function normalizeLoanPaymentType(value) {
  const eventType = normalizeLoanEventType(value);
  return ["regular_payment", "extra_payment", "settlement"].includes(eventType) ? eventType : "regular_payment";
}

function loanPaymentTypeForForm(value) {
  return normalizeLoanPaymentType(value);
}

function loanPaymentTypeLabel(value) {
  const labels = {
    regular_payment: "Loan payment",
    extra_payment: "Extra principal",
    settlement: "Loan settlement",
  };
  return labels[normalizeLoanPaymentType(value)];
}

function loanEventLabel(value) {
  const eventType = normalizeLoanEventType(value);
  if (eventType === "disbursement") return "Loan disbursement";
  if (eventType === "opening_balance") return "Opening loan";
  return loanPaymentTypeLabel(eventType);
}

function monthlyLoanRate(loan) {
  if (!loan) return 0;
  const rate = Math.max(0, Number(loan.rateValue || 0)) / 100;
  return loan.rateUnit === "monthly" ? rate : rate / 12;
}

function remainingLoanPeriods(loan, excludeId = "") {
  if (!loan) return 1;
  const paymentCount = allLocalTransactions().filter((entry) => entry.id !== excludeId
    && entry.table === SHEETS.loan
    && entry.data.loan_id === loan.id
    && normalizeLoanEventType(entry.data.event_type) === "regular_payment").length;
  return Math.max(1, Number(loan.termMonths || 1) - paymentCount);
}

function calculateAmortizedPayment(principal, monthlyRate, periods) {
  const balance = Math.max(0, Number(principal || 0));
  const count = Math.max(1, Math.trunc(Number(periods || 1)));
  if (!(balance > 0)) return { payment: 0, interest: 0, principal: 0 };
  const interest = balance * monthlyRate;
  const payment = monthlyRate === 0
    ? balance / count
    : balance * monthlyRate * ((1 + monthlyRate) ** count) / (((1 + monthlyRate) ** count) - 1);
  return {
    payment: roundMoney(Math.min(payment, balance + interest)),
    interest: roundMoney(interest),
    principal: roundMoney(Math.max(0, Math.min(balance, payment - interest))),
  };
}

function calculateLoanPaymentEstimate(loan, balance, excludeId = "") {
  if (!loan || !(balance > 0)) return { payment: 0, interest: 0, principal: 0, remaining: Math.max(0, Number(balance || 0)) };
  const calculated = calculateAmortizedPayment(balance, monthlyLoanRate(loan), remainingLoanPeriods(loan, excludeId));
  const scheduled = Number(loan.scheduledPayment || 0);
  const payment = scheduled > 0 ? Math.min(scheduled, balance + calculated.interest) : calculated.payment;
  const principal = Math.max(0, Math.min(balance, payment - calculated.interest));
  return {
    payment: roundMoney(payment),
    interest: calculated.interest,
    principal: roundMoney(principal),
    remaining: roundMoney(Math.max(0, balance - principal)),
  };
}

function loanRateLabel(loan) {
  return `${formatRate(loan.rateValue)}% ${loan.rateUnit === "monthly" ? "monthly" : "annual"}`;
}

function nextLoanDueDate(loan) {
  if (!loan?.firstDueDate) return today;
  const paymentCount = allLocalTransactions().filter((entry) => entry.table === SHEETS.loan
    && entry.data.loan_id === loan.id
    && normalizeLoanEventType(entry.data.event_type) === "regular_payment").length;
  return addMonthsToDate(loan.firstDueDate, paymentCount);
}

function addMonthsToDate(value, months) {
  const parts = text(value).split("-").map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isFinite(part))) return today;
  const date = new Date(Date.UTC(parts[0], parts[1] - 1 + months, 1));
  const lastDay = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  const day = Math.min(parts[2], lastDay);
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function roundMoney(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

function accountGroupLabel(group) {
  return group === "investment_cash" ? "Investment Cash" : "Cash";
}

function transactionFromSheetRow(table, data) {
  const isCash = table === SHEETS.cash;
  const isLoan = table === SHEETS.loan;
  const isMovement = table === SHEETS.movement;
  const isOpeningHolding = table === SHEETS.openingHolding;
  const normalizedData = normalizeSheetData(table, data);
  const id = isCash
    ? `sheet:${table}:${data.transaction_id || data.created_at || crypto.randomUUID()}`
    : isLoan
      ? `sheet:${table}:${data.loan_transaction_id || data.created_at || crypto.randomUUID()}`
    : isMovement
      ? `sheet:${table}:${data.movement_id || data.created_at || crypto.randomUUID()}`
      : isOpeningHolding
        ? `sheet:${table}:${data.holding_id || data.created_at || crypto.randomUUID()}`
        : `sheet:${table}:${data.investment_id || data.created_at || crypto.randomUUID()}`;
  const createdAt = text(data.created_at) || new Date().toISOString();
  const amount = isCash
    ? (normalizedData.type === "expense" && normalizedData.account_group === "credit_card"
      ? creditCardExpenseAmount({ data: normalizedData })
      : normalizedData.amount)
    : isMovement
      ? normalizedData.amount
      : isLoan
        ? normalizedData.total_amount
        : isOpeningHolding
          ? normalizedData.cost_basis
          : normalizedData.total_amount;
  const currency = normalizedData.currency;
  const movementType = normalizeMovementType(normalizedData.movement_type);
  const label = isCash
    ? (normalizedData.account_group === "credit_card"
      ? `${normalizedData.category} · ${normalizedData.account}${installmentSummarySuffix(normalizedData)}`
      : normalizedData.category)
    : isLoan
      ? `${loanEventLabel(normalizedData.event_type)}: ${normalizedData.loan_name}`
      : isMovement
        ? movementSummaryLabel(normalizedData)
        : text(normalizedData.ticker || normalizedData.asset_name);

  return {
    table,
    id,
    createdAt,
    updatedAt: createdAt,
    uploadedAt: createdAt,
    status: "uploaded",
    data: normalizedData,
    summary: {
      kind: isCash ? normalizedData.type : isLoan ? normalizedData.event_type : isMovement ? movementType : isOpeningHolding ? "opening_investment" : "investment",
      label,
      amount,
      currency,
    },
  };
}

function movementSummaryLabel(data) {
  const movementType = normalizeMovementType(data.movement_type);
  if (movementType === "transfer") {
    const fromGroup = normalizeCashAccountGroup(data.from_account_group);
    const toGroup = normalizeCashAccountGroup(data.to_account_group);
    return `${accountGroupLabel(fromGroup)}: ${text(data.from_account)} -> ${accountGroupLabel(toGroup)}: ${text(data.to_account)}`;
  }

  if (movementType === "credit_card_payment") return `${text(data.from_account)} -> ${text(data.to_account)}`;
  if (movementType === "opening_credit_card_balance") return `Opening debt: ${text(data.account)}`;

  return `${accountGroupLabel(text(data.account_group))}: ${text(data.account)}`;
}

function normalizeSheetData(table, data) {
  if (table === SHEETS.cash) {
    const amount = toNumber(data.amount);
    const paymentMode = normalizePaymentMode(data.payment_mode);
    const installmentMonths = paymentMode === "installment" ? toNumber(data.installment_months) : 0;
    const installmentInterestMode = paymentMode === "installment"
      ? normalizeInstallmentInterestMode(data.installment_interest_mode)
      : "none";
    const installmentInterestPeriod = installmentInterestMode === "flat"
      ? normalizeInstallmentInterestPeriod(data.installment_interest_period)
      : "";
    const installmentInterestRate = installmentInterestMode === "flat" ? toNumber(data.installment_interest_rate) : 0;
    const calculatedTerms = calculateInstallmentTerms(
      amount,
      installmentMonths,
      installmentInterestMode,
      installmentInterestPeriod,
      installmentInterestRate,
    );
    return {
      transaction_id: text(data.transaction_id),
      created_at: text(data.created_at),
      date: text(data.date),
      type: text(data.type),
      category: text(data.category),
      account_group: text(data.account_group) === "credit_card" ? "credit_card" : "cash",
      account: text(data.account),
      credit_card_id: text(data.credit_card_id),
      payment_mode: paymentMode,
      installment_months: installmentMonths,
      installment_monthly_amount: paymentMode === "installment"
        ? (toNumber(data.installment_monthly_amount) || calculatedTerms.monthlyAmount)
        : 0,
      installment_interest_mode: installmentInterestMode,
      installment_interest_period: installmentInterestPeriod,
      installment_interest_rate: installmentInterestRate,
      installment_total_interest: paymentMode === "installment"
        ? toNumber(data.installment_total_interest)
        : 0,
      installment_total_repayable: paymentMode === "installment"
        ? (toNumber(data.installment_total_repayable) || calculatedTerms.totalRepayable)
        : 0,
      amount,
      currency: text(data.currency).toUpperCase(),
      note: text(data.note),
    };
  }

  if (table === SHEETS.movement) {
    return {
      movement_id: text(data.movement_id),
      created_at: text(data.created_at),
      date: text(data.date),
      movement_type: normalizeMovementType(data.movement_type),
      account_group: text(data.account_group),
      account: text(data.account),
      from_account_group: normalizeMovementAccountGroup(data.from_account_group),
      from_account: text(data.from_account),
      to_account_group: normalizeMovementAccountGroup(data.to_account_group),
      to_account: text(data.to_account),
      credit_card_id: text(data.credit_card_id),
      amount: toNumber(data.amount),
      currency: text(data.currency).toUpperCase(),
      note: text(data.note),
    };
  }

  if (table === SHEETS.loan) {
    return {
      loan_transaction_id: text(data.loan_transaction_id),
      created_at: text(data.created_at),
      date: text(data.date),
      event_type: normalizeLoanEventType(data.event_type),
      loan_id: text(data.loan_id),
      loan_name: text(data.loan_name),
      lender: text(data.lender),
      cash_account: text(data.cash_account),
      principal_amount: toNumber(data.principal_amount),
      interest_amount: toNumber(data.interest_amount),
      fee_amount: toNumber(data.fee_amount),
      total_amount: toNumber(data.total_amount),
      balance_after: toNumber(data.balance_after),
      balance_source: text(data.balance_source) === "reported" ? "reported" : "derived",
      allocation_mode: text(data.allocation_mode) === "exact" ? "exact" : "estimate",
      currency: text(data.currency).toUpperCase(),
      note: text(data.note),
    };
  }

  if (table === SHEETS.openingHolding) {
    return {
      holding_id: text(data.holding_id),
      created_at: text(data.created_at),
      date: text(data.date),
      asset_name: text(data.asset_name),
      asset_type: text(data.asset_type),
      ticker: text(data.ticker).toUpperCase(),
      account: text(data.account),
      units: toNumber(data.units),
      cost_basis: toNumber(data.cost_basis),
      currency: text(data.currency).toUpperCase(),
      note: text(data.note),
    };
  }

  return {
    investment_id: text(data.investment_id),
    created_at: text(data.created_at),
    date: text(data.date),
    action: text(data.action),
    asset_name: text(data.asset_name),
    asset_type: text(data.asset_type),
    ticker: text(data.ticker).toUpperCase(),
    account: text(data.account),
    source_cash_group: normalizeSourceCashGroup(data.source_cash_group),
    source_cash_account: text(data.source_cash_account),
    destination_investment_account: text(data.destination_investment_account || data.account),
    units: toNumber(data.units),
    price: toNumber(data.price),
    fee: toNumber(data.fee),
    total_amount: toNumber(data.total_amount),
    currency: text(data.currency).toUpperCase(),
    note: text(data.note),
    calculated_amount: toNumber(data.calculated_amount),
  };
}

function normalizeMovementType(value) {
  const movementType = text(value);
  return ["opening_balance", "transfer", "credit_card_payment", "opening_credit_card_balance"].includes(movementType)
    ? movementType
    : "opening_balance";
}

function normalizeMovementAccountGroup(value) {
  return text(value) === "credit_card" ? "credit_card" : normalizeCashAccountGroup(value);
}

function isLegacyCreditCardTransaction(entry) {
  const isLegacyName = (value) => text(value).toLowerCase() === "credit card";
  if (entry.table === SHEETS.cash) {
    return cashTransactionAccountGroup(entry) === "cash" && isLegacyName(entry.data.account);
  }
  if (entry.table === SHEETS.investment) {
    return investmentSourceCashGroup(entry) === "cash" && isLegacyName(entry.data.source_cash_account);
  }
  if (entry.table !== SHEETS.movement) return false;
  if (entry.data.movement_type === "opening_balance") {
    return normalizeCashAccountGroup(entry.data.account_group) === "cash" && isLegacyName(entry.data.account);
  }
  if (entry.data.movement_type === "transfer") {
    const legacyFrom = normalizeCashAccountGroup(entry.data.from_account_group) === "cash" && isLegacyName(entry.data.from_account);
    const legacyTo = normalizeCashAccountGroup(entry.data.to_account_group) === "cash" && isLegacyName(entry.data.to_account);
    return legacyFrom || legacyTo;
  }
  return entry.data.movement_type === "credit_card_payment" && isLegacyName(entry.data.from_account);
}

function mergeTransactionsByRemoteId(existing, incoming) {
  const merged = [...existing];
  const seen = new Set(existing.map(transactionRemoteKey));

  incoming.forEach((entry) => {
    const key = transactionRemoteKey(entry);
    if (seen.has(key)) return;
    seen.add(key);
    merged.push(entry);
  });

  return merged.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

function transactionRemoteKey(entry) {
  if (entry.table === SHEETS.cash) return `${entry.table}:${entry.data.transaction_id || entry.id}`;
  if (entry.table === SHEETS.investment) return `${entry.table}:${entry.data.investment_id || entry.id}`;
  if (entry.table === SHEETS.movement) return `${entry.table}:${entry.data.movement_id || entry.id}`;
  if (entry.table === SHEETS.openingHolding) return `${entry.table}:${entry.data.holding_id || entry.id}`;
  if (entry.table === SHEETS.loan) return `${entry.table}:${entry.data.loan_transaction_id || entry.id}`;
  return `${entry.table}:${entry.id}`;
}

function makeAssetCode(value) {
  return text(value)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function resetFormDates() {
  document.querySelectorAll('input[type="date"]:not(.history-filter-date)').forEach((input) => {
    input.value = today;
  });
}

function showDraftConfirmation(payload, validation, wasEdited) {
  const issueCount = validation.errors.length;
  const title = wasEdited
    ? "Local draft updated"
    : issueCount > 0
      ? `Draft saved with ${issueCount} item${issueCount === 1 ? "" : "s"} to fix`
      : "Draft saved in this browser";
  const amount = Number(payload.summary?.amount || 0);
  const detail = [
    text(payload.summary?.label),
    amount ? `${formatMoney(amount)} ${text(payload.summary?.currency)}` : "",
  ].filter(Boolean).join(" · ");
  const message = issueCount > 0
    ? `${detail ? `${detail}. ` : ""}Review the draft before uploading.`
    : `${detail ? `${detail}. ` : ""}${wasEdited ? "Changes remain local and have not been uploaded." : "Not uploaded yet."}`;
  showStructuredToast({
    title,
    message,
    tone: issueCount > 0 ? "warning" : "default",
    duration: 7000,
    actions: [
      { label: issueCount > 0 ? "Review issues" : "Review draft", tab: "upload", dismiss: true },
      { label: "Dismiss", dismiss: true },
    ],
  });
}

function showStructuredToast({ title, message = "", tone = "default", duration = 4200, actions = [] }) {
  const toast = document.getElementById("toast");
  window.clearTimeout(toastTimer);
  document.getElementById("toastTitle").textContent = title;
  document.getElementById("toastMessage").textContent = message;
  document.getElementById("toastActions").innerHTML = actions.map((action) => (
    `<button class="toast-action"${action.tab ? ` data-open-tab="${escapeHtml(action.tab)}"` : ""}${action.dismiss ? " data-toast-dismiss" : ""} type="button">${escapeHtml(action.label)}</button>`
  )).join("");
  toast.classList.toggle("warning", tone === "warning");
  toast.setAttribute("aria-hidden", "false");
  toast.classList.add("show");
  toastTimer = window.setTimeout(hideToast, duration);
}

function showToast(message, tone = "default") {
  showStructuredToast({ title: message, tone });
}

function hideToast() {
  const toast = document.getElementById("toast");
  window.clearTimeout(toastTimer);
  toast.classList.remove("show");
  toast.setAttribute("aria-hidden", "true");
}

function setInlineStatus(elementId, message, tone = "default") {
  const element = document.getElementById(elementId);
  if (!element) return;
  element.textContent = message;
  element.classList.toggle("warning", tone === "warning");
}

function formatMoney(value) {
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));
}

function formatRate(value) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 4,
  }).format(Number(value || 0));
}

function formatUnits(value) {
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 8,
  }).format(Number(value || 0));
}

function toNumber(value) {
  return Number.parseFloat(value || "0") || 0;
}

function text(value) {
  return String(value || "").trim();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}
