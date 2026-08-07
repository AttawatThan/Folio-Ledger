const APP_CONFIG = {
  writeToken: "",
};

const SHEET_HEADERS = {
  cash_transactions: [
    "transaction_id",
    "created_at",
    "date",
    "type",
    "category",
    "account",
    "amount",
    "currency",
    "note",
    "account_group",
    "credit_card_id",
    "payment_mode",
    "installment_months",
    "installment_monthly_amount",
    "installment_interest_mode",
    "installment_interest_period",
    "installment_interest_rate",
    "installment_total_interest",
    "installment_total_repayable",
  ],
  investment_transactions: [
    "investment_id",
    "created_at",
    "date",
    "action",
    "asset_name",
    "asset_type",
    "ticker",
    "account",
    "units",
    "price",
    "fee",
    "total_amount",
    "currency",
    "note",
    "calculated_amount",
    "source_cash_account",
    "destination_investment_account",
    "source_cash_group",
  ],
  account_movements: [
    "movement_id",
    "created_at",
    "date",
    "movement_type",
    "account_group",
    "account",
    "amount",
    "currency",
    "note",
    "from_account_group",
    "from_account",
    "to_account_group",
    "to_account",
    "credit_card_id",
  ],
  investment_opening_holdings: [
    "holding_id",
    "created_at",
    "date",
    "asset_name",
    "asset_type",
    "ticker",
    "account",
    "units",
    "cost_basis",
    "currency",
    "note",
  ],
  loan_transactions: [
    "loan_transaction_id",
    "created_at",
    "date",
    "event_type",
    "loan_id",
    "loan_name",
    "lender",
    "cash_account",
    "principal_amount",
    "interest_amount",
    "fee_amount",
    "total_amount",
    "balance_after",
    "balance_source",
    "allocation_mode",
    "currency",
    "note",
  ],
  settings: [
    "setting_key",
    "updated_at",
    "value_json",
  ],
};

function doGet(event) {
  const params = event && event.parameter ? event.parameter : {};

  if (params.action === "ping") {
    return ping(params);
  }

  if (params.action === "getSettings") {
    return getSettings(params);
  }

  if (params.action === "getTransactions") {
    return getTransactions(params);
  }

  return jsonOrJsonpResponse({
    ok: true,
    message: "FolioLedger endpoint is ready.",
    sheets: Object.keys(SHEET_HEADERS),
  }, params.callback);
}

function doPost(event) {
  try {
    const body = JSON.parse(event.postData.contents || "{}");

    if (APP_CONFIG.writeToken && body.token !== APP_CONFIG.writeToken) {
      throw new Error("Invalid write token");
    }

    if (body.action === "upsertSetting") {
      return upsertSetting(body);
    }

    if (body.action !== "append") {
      throw new Error("Unsupported action: " + body.action);
    }

    const table = body.table;
    const headers = SHEET_HEADERS[table];

    if (!headers) {
      throw new Error("Unknown table: " + table);
    }

    const sheet = ensureSheet(table, headers);
    const row = headers.map((header) => sanitizeSheetValue(body.data && body.data[header] !== undefined ? body.data[header] : ""));
    sheet.appendRow(row);

    return jsonResponse({
      ok: true,
      table,
      row: sheet.getLastRow(),
    });
  } catch (error) {
    return jsonResponse({
      ok: false,
      error: error.message,
    });
  }
}

function upsertSetting(body) {
  const settingKey = String(body.setting_key || "").trim();
  const valueJson = String(body.value_json || "").trim();

  if (!settingKey) {
    throw new Error("Missing setting_key");
  }

  if (!valueJson) {
    throw new Error("Missing value_json");
  }

  JSON.parse(valueJson);

  const headers = SHEET_HEADERS.settings;
  const sheet = ensureSheet("settings", headers);
  const lastRow = sheet.getLastRow();
  const now = new Date().toISOString();

  if (lastRow > 1) {
    const keys = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let index = 0; index < keys.length; index += 1) {
      if (keys[index][0] === settingKey) {
        const rowNumber = index + 2;
        sheet.getRange(rowNumber, 1, 1, headers.length).setValues([[settingKey, now, valueJson]]);
        return jsonResponse({
          ok: true,
          action: "upsertSetting",
          setting_key: settingKey,
          row: rowNumber,
        });
      }
    }
  }

  sheet.appendRow([settingKey, now, valueJson]);

  return jsonResponse({
    ok: true,
    action: "upsertSetting",
    setting_key: settingKey,
    row: sheet.getLastRow(),
  });
}

function ping(params) {
  try {
    if (APP_CONFIG.writeToken && params.token !== APP_CONFIG.writeToken) {
      throw new Error("Invalid write token");
    }

    return jsonOrJsonpResponse({
      ok: true,
      message: "Connection validated. Apps Script endpoint is ready.",
      sheets: Object.keys(SHEET_HEADERS),
      server_time: new Date().toISOString(),
    }, params.callback);
  } catch (error) {
    return jsonOrJsonpResponse({
      ok: false,
      error: error.message,
      sheets: [],
    }, params.callback);
  }
}

function getSettings(params) {
  try {
    if (APP_CONFIG.writeToken && params.token !== APP_CONFIG.writeToken) {
      throw new Error("Invalid write token");
    }

    const requestedKeys = String(params.keys || "")
      .split(",")
      .map((key) => key.trim())
      .filter(Boolean);
    const settings = {};
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName("settings");

    if (sheet && sheet.getLastRow() > 1) {
      const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, 3).getValues();
      rows.forEach((row) => {
        const settingKey = String(row[0] || "").trim();
        if (!settingKey) return;
        if (requestedKeys.length > 0 && requestedKeys.indexOf(settingKey) === -1) return;

        try {
          settings[settingKey] = JSON.parse(row[2] || "{}");
        } catch (error) {
          settings[settingKey] = null;
        }
      });
    }

    return jsonOrJsonpResponse({
      ok: true,
      settings,
    }, params.callback);
  } catch (error) {
    return jsonOrJsonpResponse({
      ok: false,
      error: error.message,
      settings: {},
    }, params.callback);
  }
}

function getTransactions(params) {
  try {
    if (APP_CONFIG.writeToken && params.token !== APP_CONFIG.writeToken) {
      throw new Error("Invalid write token");
    }

    const requestedTables = String(params.tables || "")
      .split(",")
      .map((table) => table.trim())
      .filter(Boolean);
    const tables = requestedTables.length > 0
      ? requestedTables
      : ["cash_transactions", "investment_transactions", "account_movements", "investment_opening_holdings", "loan_transactions"];
    const limit = Math.max(1, Math.min(Number(params.limit || 500), 2000));
    const transactions = {};

    tables.forEach((table) => {
      const headers = SHEET_HEADERS[table];
      if (!headers || table === "settings") return;

      const sheet = ensureSheet(table, headers);
      transactions[table] = readSheetRows(sheet, limit);
    });

    return jsonOrJsonpResponse({
      ok: true,
      transactions,
    }, params.callback);
  } catch (error) {
    return jsonOrJsonpResponse({
      ok: false,
      error: error.message,
      transactions: {},
    }, params.callback);
  }
}

function readSheetRows(sheet, limit) {
  const lastRow = sheet.getLastRow();
  const lastColumn = sheet.getLastColumn();

  if (lastRow <= 1 || lastColumn === 0) {
    return [];
  }

  const headers = sheet.getRange(1, 1, 1, lastColumn).getValues()[0].map((header) => String(header || "").trim());
  const startRow = Math.max(2, lastRow - limit + 1);
  const values = sheet.getRange(startRow, 1, lastRow - startRow + 1, lastColumn).getValues();

  return values
    .map((row) => {
      const item = {};
      headers.forEach((header, index) => {
        if (header) item[header] = row[index];
      });
      return item;
    })
    .filter((row) => Object.values(row).some((value) => value !== ""));
}

function sanitizeSheetValue(value) {
  if (typeof value !== "string") {
    return value;
  }

  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

function setupSheets() {
  Object.keys(SHEET_HEADERS).forEach((sheetName) => {
    ensureSheet(sheetName, SHEET_HEADERS[sheetName]);
  });
}

function ensureSheet(sheetName, headers) {
  const spreadsheet = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = spreadsheet.getSheetByName(sheetName);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(sheetName);
  }

  const lastColumn = Math.max(sheet.getLastColumn(), headers.length);
  const firstRow = sheet.getRange(1, 1, 1, lastColumn).getValues()[0];
  const hasHeaders = firstRow.some((value) => value !== "");

  if (!hasHeaders) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, headers.length);
  } else {
    const existingHeaders = firstRow.map((value) => String(value || "").trim());
    const missingHeaders = headers.filter((header) => existingHeaders.indexOf(header) === -1);

    if (missingHeaders.length > 0) {
      const appendAt = sheet.getLastColumn() + 1;
      sheet.getRange(1, appendAt, 1, missingHeaders.length).setValues([missingHeaders]);
      sheet.autoResizeColumns(appendAt, missingHeaders.length);
    }
  }

  return sheet;
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function jsonOrJsonpResponse(payload, callback) {
  const safeCallback = String(callback || "").trim();

  if (safeCallback && /^[A-Za-z_$][0-9A-Za-z_$]*(\.[A-Za-z_$][0-9A-Za-z_$]*)*$/.test(safeCallback)) {
    return ContentService
      .createTextOutput(safeCallback + "(" + JSON.stringify(payload) + ");")
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  return jsonResponse(payload);
}
