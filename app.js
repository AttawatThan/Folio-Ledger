const STORAGE_KEYS = {
  cashSettings: "assetTrackerCashSettings",
  endpoint: "assetTrackerEndpoint",
  investmentSettings: "assetTrackerInvestmentSettings",
  legacyEntries: "assetTrackerRecentEntries",
  pending: "assetTrackerPendingTransactions",
  uploaded: "assetTrackerUploadedTransactions",
  writeToken: "assetTrackerWriteToken",
};

const DEFAULT_CASH_SETTINGS = {
  incomeCategories: ["Salary", "Bonus", "Interest", "Dividend", "Other Income"],
  expenseCategories: ["Food", "Transport", "Shopping", "Housing", "Utilities", "Health", "Travel", "Other Expense"],
  accounts: ["Cash", "Bank", "Credit Card", "Wallet"],
};

const DEFAULT_INVESTMENT_SETTINGS = {
  assets: [],
  investmentCashAccounts: [],
  assetHoldingAccounts: [],
};

const UNIT_DECIMAL_PLACES = 8;

const SETTING_KEYS = {
  cash: "cash_dropdown_options",
  investment: "investment_dropdown_options",
};

const SHEETS = {
  cash: "cash_transactions",
  investment: "investment_transactions",
  movement: "account_movements",
  openingHolding: "investment_opening_holdings",
};

const editState = {
  cash: null,
  investment: null,
  movement: null,
  openingHolding: null,
  transfer: null,
};

const state = {
  cashSettings: readCashSettings(),
  endpoint: localStorage.getItem(STORAGE_KEYS.endpoint) || "",
  investmentSettings: readInvestmentSettings(),
  pending: readTransactions(STORAGE_KEYS.pending),
  uploaded: readTransactions(STORAGE_KEYS.uploaded),
  writeToken: localStorage.getItem(STORAGE_KEYS.writeToken) || "",
};

let investmentAmountManuallyEdited = false;

const today = new Date().toISOString().slice(0, 10);

document.querySelectorAll('input[type="date"]').forEach((input) => {
  input.value = today;
});

document.querySelectorAll(".tab-button").forEach((button) => {
  button.addEventListener("click", () => showTab(button.dataset.tab));
});

document.getElementById("cashForm").addEventListener("submit", (event) => {
  handleDraftSubmit(event, "cash", buildCashPayload);
});

document.querySelector('#cashForm select[name="type"]').addEventListener("change", () => {
  renderCashDropdowns();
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

document.getElementById("uploadButton").addEventListener("click", () => {
  uploadValidPendingTransactions();
});

document.getElementById("loadUploadedButton").addEventListener("click", () => {
  loadUploadedTransactionsFromSheet();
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
renderInvestmentDropdowns();
renderMovementDropdowns();
renderOpeningHoldingDropdowns();
renderTransferDropdowns();
renderInvestmentAmounts({ forceAmount: true });
renderSettingsInputs();
render();
syncSettingsFromSheet();

function showTab(tabName) {
  document.querySelectorAll(".tab-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.tab === tabName);
  });

  document.querySelectorAll("[data-panel]").forEach((panel) => {
    panel.classList.toggle("active", panel.dataset.panel === tabName);
  });
}

function handleDraftSubmit(event, kind, buildPayload) {
  event.preventDefault();
  const form = event.currentTarget;
  const payload = buildPayload(new FormData(form));
  const editingId = editState[kind];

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
      showToast("Pending transaction updated");
    }
    editState[kind] = null;
  } else {
    state.pending = [payload, ...state.pending];
    showToast("Saved as pending draft");
  }

  persistTransactions();
  form.reset();
  resetFormDates();
  renderCashDropdowns();
  renderInvestmentDropdowns();
  renderMovementDropdowns();
  renderOpeningHoldingDropdowns();
  renderTransferDropdowns();
  investmentAmountManuallyEdited = false;
  renderInvestmentAmounts({ forceAmount: true });
  updateFormMode("cash");
  updateFormMode("investment");
  updateFormMode("movement");
  updateFormMode("openingHolding");
  updateFormMode("transfer");
  render();
}

function buildCashPayload(formData) {
  const amount = toNumber(formData.get("amount"));
  const type = text(formData.get("type"));
  const category = text(formData.get("category"));
  const currency = text(formData.get("currency")).toUpperCase();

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
      account: text(formData.get("account")),
      amount,
      currency,
      note: text(formData.get("note")),
    },
    summary: {
      kind: type,
      label: category,
      amount,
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
    setInlineStatus("uploadStatus", `Upload completed. ${uploadedIds.length} transaction(s) uploaded.`);
    showToast(`Uploaded ${uploadedIds.length} transaction(s)`);
  } else {
    setInlineStatus("uploadStatus", `Upload partially completed. ${uploadedIds.length} uploaded, ${validEntries.length - uploadedIds.length} still pending.`, "warning");
    showToast(`Uploaded ${uploadedIds.length}; some transactions remain pending.`, "warning");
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
    const remoteRows = await getRemoteTransactions([SHEETS.cash, SHEETS.investment, SHEETS.movement, SHEETS.openingHolding]);
    const uploaded = [
      ...remoteRows.cash.map((data) => transactionFromSheetRow(SHEETS.cash, data)),
      ...remoteRows.investment.map((data) => transactionFromSheetRow(SHEETS.investment, data)),
      ...remoteRows.movement.map((data) => transactionFromSheetRow(SHEETS.movement, data)),
      ...remoteRows.openingHolding.map((data) => transactionFromSheetRow(SHEETS.openingHolding, data)),
    ];

    state.uploaded = mergeTransactionsByRemoteId(state.uploaded, uploaded);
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
    upsertRemoteSetting(SETTING_KEYS.investment, state.investmentSettings),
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
  }
}

function deleteTransaction(id) {
  const pendingIndex = state.pending.findIndex((entry) => entry.id === id);
  const uploadedIndex = state.uploaded.findIndex((entry) => entry.id === id);

  if (pendingIndex === -1 && uploadedIndex === -1) return;

  if (pendingIndex >= 0) {
    const entry = state.pending[pendingIndex];
    state.pending.splice(pendingIndex, 1);
    if (editState.cash === entry.id) cancelEdit("cash");
    if (editState.investment === entry.id) cancelEdit("investment");
    if (editState.movement === entry.id) cancelEdit("movement");
    if (editState.openingHolding === entry.id) cancelEdit("openingHolding");
    if (editState.transfer === entry.id) cancelEdit("transfer");
  }

  if (uploadedIndex >= 0) {
    state.uploaded.splice(uploadedIndex, 1);
  }

  persistTransactions();
  render();
  showToast("Transaction deleted locally");
}

function fillCashForm(entry) {
  const form = document.getElementById("cashForm");
  form.elements.date.value = entry.data.date;
  form.elements.type.value = entry.data.type;
  renderCashDropdowns();
  form.elements.category.value = entry.data.category;
  form.elements.account.value = entry.data.account;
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

function cancelEdit(kind) {
  editState[kind] = null;
  const form = document.getElementById(`${kind}Form`);
  form.reset();
  resetFormDates();
  renderCashDropdowns();
  renderInvestmentDropdowns();
  renderMovementDropdowns();
  renderOpeningHoldingDropdowns();
  renderTransferDropdowns();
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
  }[kind];

  document.getElementById(`${kind}FormMode`).textContent = isEditing ? config.editText : config.idleText;
  document.getElementById(config.saveButtonId).textContent = isEditing ? config.updateText : config.saveText;
  document.getElementById(config.cancelButtonId).classList.toggle("hidden", !isEditing);
}

function validateTransaction(entry) {
  const errors = [];

  if (entry.table === SHEETS.cash) {
    requireFields(entry.data, ["transaction_id", "created_at", "date", "type", "category", "account", "currency"], errors);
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
    } else {
      errors.push("Movement type is invalid");
    }
    if (!(Number(entry.data.amount) > 0)) errors.push("Amount must be greater than 0");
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

  state.endpoint = endpoint;
  state.writeToken = writeToken;
  state.cashSettings = cashSettings;
  state.investmentSettings = investmentSettings;
  localStorage.setItem(STORAGE_KEYS.endpoint, endpoint);
  localStorage.setItem(STORAGE_KEYS.writeToken, writeToken);
  localStorage.setItem(STORAGE_KEYS.cashSettings, JSON.stringify(cashSettings));
  localStorage.setItem(STORAGE_KEYS.investmentSettings, JSON.stringify(investmentSettings));
  renderCashDropdowns();
  renderInvestmentDropdowns();
  renderMovementDropdowns();
  renderOpeningHoldingDropdowns();
  renderTransferDropdowns();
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
  state.investmentSettings = normalizeInvestmentSettings({});
  localStorage.setItem(STORAGE_KEYS.cashSettings, JSON.stringify(state.cashSettings));
  localStorage.setItem(STORAGE_KEYS.investmentSettings, JSON.stringify(state.investmentSettings));
  renderCashDropdowns();
  renderInvestmentDropdowns();
  renderMovementDropdowns();
  renderOpeningHoldingDropdowns();
  renderTransferDropdowns();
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
  state.writeToken = "";
  state.pending = [];
  state.uploaded = [];
  state.cashSettings = normalizeCashSettings({});
  state.investmentSettings = normalizeInvestmentSettings({});
  editState.cash = null;
  editState.investment = null;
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
  editState.investment = null;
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
  editState.investment = null;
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
  document.getElementById("investmentForm").reset();
  document.getElementById("movementForm").reset();
  document.getElementById("openingHoldingForm").reset();
  document.getElementById("transferForm").reset();
  resetFormDates();
  renderCashDropdowns();
  renderInvestmentDropdowns();
  renderMovementDropdowns();
  renderOpeningHoldingDropdowns();
  renderTransferDropdowns();
  investmentAmountManuallyEdited = false;
  renderInvestmentAmounts({ forceAmount: true });
  updateFormMode("cash");
  updateFormMode("investment");
  updateFormMode("movement");
  updateFormMode("openingHolding");
  updateFormMode("transfer");
}

function render() {
  renderDashboard();
  renderSummary();
  renderUploadList();
  renderHistory();
}

function renderDashboard() {
  const entries = allLocalTransactions();
  const balances = accountBalances(entries);
  const openingCash = openingCashTotal(entries);
  const openingInvestmentCash = openingInvestmentCashTotal(entries);
  const openingInvestmentCostBasis = entries.reduce((total, entry) => total + openingHoldingCostBasis(entry), 0);
  const cashTotals = entries.reduce(
    (next, entry) => {
      if (entry.table !== SHEETS.cash) return next;
      const amount = Number(entry.data.amount || 0);
      if (entry.data.type === "income") next.income += amount;
      if (entry.data.type === "expense") next.expense += amount;
      return next;
    },
    { income: 0, expense: 0 },
  );
  const investmentBuyCost = entries.reduce((total, entry) => total + investmentBuyAmount(entry), 0);
  const investmentBuyCostFromCash = entries.reduce((total, entry) => total + investmentBuyAmountFromSource(entry, "cash"), 0);
  const investmentBuyCostFromInvestmentCash = entries.reduce((total, entry) => total + investmentBuyAmountFromSource(entry, "investment_cash"), 0);
  const endingInvestmentCostBasis = openingInvestmentCostBasis + investmentBuyCost;
  const endingCash = sumGroupValues(balances.cash);
  const endingInvestmentCash = sumGroupValues(balances.investmentCash);
  const netAssetEstimate = endingCash + endingInvestmentCash + endingInvestmentCostBasis;

  document.getElementById("dashboardOpeningCash").textContent = formatMoney(openingCash);
  document.getElementById("dashboardOpeningInvestmentCash").textContent = formatMoney(openingInvestmentCash);
  document.getElementById("dashboardIncome").textContent = formatMoney(cashTotals.income);
  document.getElementById("dashboardExpense").textContent = formatMoney(cashTotals.expense);
  document.getElementById("dashboardInvestmentBuyFromCash").textContent = formatMoney(investmentBuyCostFromCash);
  document.getElementById("dashboardInvestmentBuyFromInvestmentCash").textContent = formatMoney(investmentBuyCostFromInvestmentCash);
  document.getElementById("dashboardInvestmentBuyTotal").textContent = formatMoney(investmentBuyCost);
  document.getElementById("dashboardEndingCash").textContent = formatMoney(endingCash);
  document.getElementById("dashboardOpeningInvestmentCostBasis").textContent = formatMoney(openingInvestmentCostBasis);
  document.getElementById("dashboardEndingInvestmentCostBasis").textContent = formatMoney(endingInvestmentCostBasis);
  document.getElementById("dashboardEndingInvestmentCash").textContent = formatMoney(endingInvestmentCash);
  document.getElementById("dashboardNetAsset").textContent = formatMoney(netAssetEstimate);
  document.getElementById("dashboardPending").textContent = String(state.pending.length);
  document.getElementById("dashboardUploaded").textContent = String(state.uploaded.length);

  renderMetricList("cashBalanceList", balances.cash, "No cash balances yet.");
  renderMetricList("investmentCashBalanceList", balances.investmentCash, "No investment cash balances yet.");
  renderMetricList("assetTypeSummaryList", groupInvestments(entries, "asset_type"));
  renderMetricList("investmentAccountSummaryList", groupInvestments(entries, "destination_investment_account"));
  renderHoldingsList(entries);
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
        if (entry.data.type === "income") addToGroup(balances.cash, entry.data.account, amount);
        if (entry.data.type === "expense") addToGroup(balances.cash, entry.data.account, -amount);
      }

      if (entry.table === SHEETS.investment && entry.data.action === "buy") {
        const amount = Number(entry.data.total_amount || 0);
        const sourceCashGroup = investmentSourceCashGroup(entry);
        const targetGroup = sourceCashGroup === "investment_cash" ? balances.investmentCash : balances.cash;
        addToGroup(targetGroup, entry.data.source_cash_account || "Unassigned", -amount);
      }

      return balances;
    },
    { cash: {}, investmentCash: {} },
  );
}

function balanceGroupForCashGroup(balances, group) {
  return normalizeCashAccountGroup(group) === "investment_cash" ? balances.investmentCash : balances.cash;
}

function sumGroupValues(group) {
  return Object.values(group).reduce((total, amount) => total + Number(amount || 0), 0);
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

function renderMetricList(elementId, groups, emptyText = "No investment data yet.") {
  const element = document.getElementById(elementId);
  const rows = Object.entries(groups).sort((a, b) => b[1] - a[1]);

  if (rows.length === 0) {
    element.innerHTML = `<div class="history-empty">${escapeHtml(emptyText)}</div>`;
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
    element.innerHTML = '<div class="history-empty">No holdings yet.</div>';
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
      if (entry.table === SHEETS.cash && entry.summary.kind === "income") next.income += amount;
      if (entry.table === SHEETS.cash && entry.summary.kind === "expense") next.expense += amount;
      if (entry.table === SHEETS.investment && entry.data.action === "buy") next.invested += amount;
      if (entry.table === SHEETS.openingHolding) next.invested += amount;
      return next;
    },
    { income: 0, expense: 0, invested: 0 },
  );

  document.getElementById("pendingCount").textContent = String(state.pending.length);
  document.getElementById("incomeTotal").textContent = formatMoney(totals.income);
  document.getElementById("expenseTotal").textContent = formatMoney(totals.expense);
  document.getElementById("investedTotal").textContent = formatMoney(totals.invested);
}

function renderUploadList() {
  const uploadList = document.getElementById("uploadList");

  if (state.pending.length === 0) {
    uploadList.innerHTML = '<div class="history-empty">No pending transactions.</div>';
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

  if (state.uploaded.length === 0) {
    historyList.innerHTML = '<div class="history-empty">No uploaded transactions yet.</div>';
    return;
  }

  historyList.innerHTML = state.uploaded
    .map((entry) => renderTransactionRow(entry, { deletable: true, editable: false, validation: { valid: true, errors: [] } }))
    .join("");

  historyList.querySelectorAll("[data-delete-id]").forEach((button) => {
    button.addEventListener("click", () => deleteTransaction(button.dataset.deleteId));
  });
}

function renderTransactionRow(entry, options) {
  const validation = options.validation;
  const date = entry.data.date || entry.createdAt.slice(0, 10);
  const title = entry.summary.label || entry.table;
  const amount = entry.summary.amount ? `${formatMoney(entry.summary.amount)} ${entry.summary.currency}` : entry.summary.kind;
  const statusClass = validation.valid ? "status-good" : "status-bad";
  const statusText = validation.valid ? entry.status : validation.errors.join(", ");
  const editAction = options.editable
    ? `<button class="secondary-action compact-action" data-edit-id="${escapeHtml(entry.id)}" type="button">Edit</button>`
    : "";
  const deleteAction = options.deletable
    ? `<button class="danger-action compact-action" data-delete-id="${escapeHtml(entry.id)}" type="button">Delete</button>`
    : "";

  return `
    <article class="history-row transaction-row">
      <small>${escapeHtml(date)}<br>${escapeHtml(entry.table)}</small>
      <div>
        <strong>${escapeHtml(title)}</strong>
        <span class="${statusClass}">${escapeHtml(statusText)}</span>
      </div>
      <span>${escapeHtml(amount)}</span>
      <div class="row-actions">${editAction}${deleteAction}</div>
    </article>
  `;
}

function renderCashDropdowns() {
  const cashForm = document.getElementById("cashForm");
  const type = cashForm.elements.type.value;
  const categorySelect = cashForm.elements.category;
  const accountSelect = cashForm.elements.account;
  const categories = type === "expense"
    ? state.cashSettings.expenseCategories
    : state.cashSettings.incomeCategories;

  renderOptions(categorySelect, categories);
  renderOptions(accountSelect, state.cashSettings.accounts);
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
  renderOptionsWithPlaceholder(form.elements.sourceCashAccount, sourceAccounts, sourcePlaceholder);
  renderOptionsWithPlaceholder(form.elements.account, state.investmentSettings.assetHoldingAccounts, "Set asset holding accounts in Settings");
  syncSelectedInvestmentAsset();
}

function renderOpeningHoldingDropdowns() {
  const form = document.getElementById("openingHoldingForm");
  renderAssetOptions(form.elements.ticker, state.investmentSettings.assets, "Set investment assets in Settings");
  renderOptionsWithPlaceholder(form.elements.account, state.investmentSettings.assetHoldingAccounts, "Set asset holding accounts in Settings");
  syncSelectedOpeningHoldingAsset();
}

function renderMovementDropdowns() {
  const form = document.getElementById("movementForm");
  const group = normalizeCashAccountGroup(form.elements.accountGroup.value);
  const accounts = cashAccountsForGroup(group);
  const placeholder = cashAccountPlaceholder(group);

  form.elements.accountGroup.value = group;
  renderOptionsWithPlaceholder(form.elements.account, accounts, placeholder);
}

function renderTransferDropdowns() {
  const form = document.getElementById("transferForm");
  const fromGroup = normalizeCashAccountGroup(form.elements.fromAccountGroup.value);
  const toGroup = normalizeCashAccountGroup(form.elements.toAccountGroup.value);

  form.elements.fromAccountGroup.value = fromGroup;
  form.elements.toAccountGroup.value = toGroup;
  renderOptionsWithPlaceholder(form.elements.fromAccount, cashAccountsForGroup(fromGroup), cashAccountPlaceholder(fromGroup));
  renderOptionsWithPlaceholder(form.elements.toAccount, cashAccountsForGroup(toGroup), cashAccountPlaceholder(toGroup));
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

function renderOptionsWithPlaceholder(select, values, placeholder) {
  const previousValue = select.value;
  const optionHtml = values
    .map((value) => `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`)
    .join("");
  select.innerHTML = `<option value="">${escapeHtml(placeholder)}</option>${optionHtml}`;

  if (values.includes(previousValue)) {
    select.value = previousValue;
  }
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
  renderInvestmentAssetRows(state.investmentSettings.assets);
  document.getElementById("investmentCashAccountsInput").value = state.investmentSettings.investmentCashAccounts.join("\n");
  document.getElementById("assetHoldingAccountsInput").value = state.investmentSettings.assetHoldingAccounts.join("\n");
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

function dataForGoogleSheet(payload) {
  if (payload.table === SHEETS.movement) {
    return {
      ...payload.data,
      account_group: payload.data.movement_type === "opening_balance" ? normalizeCashAccountGroup(payload.data.account_group) : "",
      from_account_group: payload.data.movement_type === "transfer" ? normalizeCashAccountGroup(payload.data.from_account_group) : "",
      to_account_group: payload.data.movement_type === "transfer" ? normalizeCashAccountGroup(payload.data.to_account_group) : "",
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

  getRemoteSettings([SETTING_KEYS.cash, SETTING_KEYS.investment])
    .then((remoteSettings) => {
      let changed = false;
      const remoteCashSettings = remoteSettings[SETTING_KEYS.cash];
      const remoteInvestmentSettings = remoteSettings[SETTING_KEYS.investment];

      if (hasAnyListValue(remoteCashSettings)) {
        state.cashSettings = normalizeCashSettings(remoteCashSettings);
        localStorage.setItem(STORAGE_KEYS.cashSettings, JSON.stringify(state.cashSettings));
        changed = true;
      }

      if (hasAnyListValue(remoteInvestmentSettings)) {
        state.investmentSettings = normalizeInvestmentSettings(remoteInvestmentSettings);
        localStorage.setItem(STORAGE_KEYS.investmentSettings, JSON.stringify(state.investmentSettings));
        changed = true;
      }

      if (changed) {
        renderCashDropdowns();
        renderInvestmentDropdowns();
        renderMovementDropdowns();
        renderOpeningHoldingDropdowns();
        renderTransferDropdowns();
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
    accounts: normalizeList(settings.accounts, DEFAULT_CASH_SETTINGS.accounts),
  };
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

function accountGroupLabel(group) {
  return group === "investment_cash" ? "Investment Cash" : "Cash";
}

function transactionFromSheetRow(table, data) {
  const isCash = table === SHEETS.cash;
  const isMovement = table === SHEETS.movement;
  const isOpeningHolding = table === SHEETS.openingHolding;
  const id = isCash
    ? `sheet:${table}:${data.transaction_id || data.created_at || crypto.randomUUID()}`
    : isMovement
      ? `sheet:${table}:${data.movement_id || data.created_at || crypto.randomUUID()}`
      : isOpeningHolding
        ? `sheet:${table}:${data.holding_id || data.created_at || crypto.randomUUID()}`
        : `sheet:${table}:${data.investment_id || data.created_at || crypto.randomUUID()}`;
  const createdAt = text(data.created_at) || new Date().toISOString();
  const amount = isCash || isMovement
    ? toNumber(data.amount)
    : isOpeningHolding
      ? toNumber(data.cost_basis)
      : toNumber(data.total_amount);
  const currency = text(data.currency).toUpperCase();
  const movementType = text(data.movement_type) === "transfer" ? "transfer" : "opening_balance";
  const label = isCash
    ? text(data.category)
    : isMovement
      ? movementSummaryLabel(data)
      : text(data.ticker || data.asset_name);

  return {
    table,
    id,
    createdAt,
    updatedAt: createdAt,
    uploadedAt: createdAt,
    status: "uploaded",
    data: normalizeSheetData(table, data),
    summary: {
      kind: isCash ? text(data.type) : isMovement ? movementType : isOpeningHolding ? "opening_investment" : "investment",
      label,
      amount,
      currency,
    },
  };
}

function movementSummaryLabel(data) {
  if (text(data.movement_type) === "transfer") {
    const fromGroup = normalizeCashAccountGroup(data.from_account_group);
    const toGroup = normalizeCashAccountGroup(data.to_account_group);
    return `${accountGroupLabel(fromGroup)}: ${text(data.from_account)} -> ${accountGroupLabel(toGroup)}: ${text(data.to_account)}`;
  }

  return `${accountGroupLabel(text(data.account_group))}: ${text(data.account)}`;
}

function normalizeSheetData(table, data) {
  if (table === SHEETS.cash) {
    return {
      transaction_id: text(data.transaction_id),
      created_at: text(data.created_at),
      date: text(data.date),
      type: text(data.type),
      category: text(data.category),
      account: text(data.account),
      amount: toNumber(data.amount),
      currency: text(data.currency).toUpperCase(),
      note: text(data.note),
    };
  }

  if (table === SHEETS.movement) {
    return {
      movement_id: text(data.movement_id),
      created_at: text(data.created_at),
      date: text(data.date),
      movement_type: text(data.movement_type) === "transfer" ? "transfer" : "opening_balance",
      account_group: text(data.account_group),
      account: text(data.account),
      from_account_group: normalizeCashAccountGroup(data.from_account_group),
      from_account: text(data.from_account),
      to_account_group: normalizeCashAccountGroup(data.to_account_group),
      to_account: text(data.to_account),
      amount: toNumber(data.amount),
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
  return `${entry.table}:${entry.id}`;
}

function makeAssetCode(value) {
  return text(value)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function resetFormDates() {
  document.querySelectorAll('input[type="date"]').forEach((input) => {
    input.value = today;
  });
}

function showToast(message, tone = "default") {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.toggle("warning", tone === "warning");
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 3200);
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
