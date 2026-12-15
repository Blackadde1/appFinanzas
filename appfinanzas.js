const STORAGE_KEY = "finanzas_minimal_v3";
const MONTH_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const MONTH_NAMES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"
];

const historyStacks = {
  monthly: { undo: [], redo: [] },
  daily: { undo: [], redo: [] }
};
let isApplyingHistory = false;
let activeView = "finance";

function getMonthKey(year, monthIndex) {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
}

function getDaysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function getTodayIsoDate() {
  const now = new Date();
  const yyyy = String(now.getFullYear());
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function buildDailyItems(year, monthIndex, existingDaily = []) {
  const totalDays = getDaysInMonth(year, monthIndex);
  const shortName = MONTH_SHORT[monthIndex];
  return Array.from({ length: totalDays }, (_, idx) => {
    const dayNum = idx + 1;
    const prev = existingDaily[idx] || {};
    return {
      day: `${String(dayNum).padStart(2, "0")}-${shortName}`,
      amount: Number(prev.amount) || 0,
      income: Number(prev.income) || 0,
      item: prev.item || "",
      color: prev.color || "",
     sales: Number(prev.sales) || 0,
    plannedExpense: Number(prev.plannedExpense) || 0,
    realizedExpense: Number(prev.realizedExpense) || 0,
    bizDetail: prev.bizDetail || "",
    salesEntries: Array.isArray(prev.salesEntries) ? prev.salesEntries : [],
    expenseEntries: Array.isArray(prev.expenseEntries) ? prev.expenseEntries : [],
    entries: Array.isArray(prev.entries) ? prev.entries : []
    };
  });
}

function createMonthSheet(year, monthIndex, sourceFixed = null) {
  const defaultFixed = [
    { name: "Comida", amount: 0, income: 0, color: "#f8d7da" },
    { name: "Internet", amount: 0, income: 0, color: "#f8d7da" },
    { name: "Plan", amount: 0, income: 0, color: "#f8d7da" },
    { name: "Aseo personal", amount: 0, income: 0, color: "#f8d7da" }
  ];

  const fixedItems = sourceFixed
    ? sourceFixed.map((r) => ({ ...r }))
    : defaultFixed;

  return {
    year,
    monthIndex,
    label: `${MONTH_NAMES[monthIndex]} ${year}`,
    fixedItems,
    dailyItems: buildDailyItems(year, monthIndex)
  };
}

function createInitialState() {
  const now = new Date();
  const currentKey = getMonthKey(now.getFullYear(), now.getMonth());
  return {
    darkMode: false,
    currentMonthKey: currentKey,
    sheets: {
      [currentKey]: createMonthSheet(now.getFullYear(), now.getMonth())
    },
    remindersEnabled: true,
    reminders: [
      { id: 1, title: "Internet", date: getTodayIsoDate(), day: now.getDate(), time: "09:00", lastNotified: "" }
    ]
  };
}

let appState = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw);
    if (!parsed.sheets || !parsed.currentMonthKey || !parsed.sheets[parsed.currentMonthKey]) {
      return createInitialState();
    }
    return parsed;
  } catch (e) {
    return createInitialState();
  }
}

  function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
  } catch (err) {
    console.error("No se pudo guardar en localStorage:", err);
  }
  renderTotals();
  renderBusinessView();
}


function getCurrentSheet() {
  return appState.sheets[appState.currentMonthKey];
}

function snapshotMonthly() {
  const sheet = getCurrentSheet();
  return JSON.parse(JSON.stringify(sheet.fixedItems || []));
}

function snapshotDaily() {
  const sheet = getCurrentSheet();
  return JSON.parse(JSON.stringify(sheet.dailyItems || []));
}

function recordMonthlyHistory() {
  if (isApplyingHistory) return;
  const snap = snapshotMonthly();
  const last = historyStacks.monthly.undo[historyStacks.monthly.undo.length - 1];
  if (JSON.stringify(last) !== JSON.stringify(snap)) {
    historyStacks.monthly.undo.push(snap);
    historyStacks.monthly.redo = [];
    updateHistoryButtons();
  }
}

function recordDailyHistory() {
  if (isApplyingHistory) return;
  const snap = snapshotDaily();
  const last = historyStacks.daily.undo[historyStacks.daily.undo.length - 1];
  if (JSON.stringify(last) !== JSON.stringify(snap)) {
    historyStacks.daily.undo.push(snap);
    historyStacks.daily.redo = [];
    updateHistoryButtons();
  }
}

function undoMonthly() {
  if (!historyStacks.monthly.undo.length) return;
  const sheet = getCurrentSheet();
  historyStacks.monthly.redo.push(snapshotMonthly());
  isApplyingHistory = true;
  sheet.fixedItems = historyStacks.monthly.undo.pop();
  saveState();
  renderMonthly();
  isApplyingHistory = false;
  updateHistoryButtons();
}

function redoMonthly() {
  if (!historyStacks.monthly.redo.length) return;
  const sheet = getCurrentSheet();
  historyStacks.monthly.undo.push(snapshotMonthly());
  isApplyingHistory = true;
  sheet.fixedItems = historyStacks.monthly.redo.pop();
  saveState();
  renderMonthly();
  isApplyingHistory = false;
  updateHistoryButtons();
}

function undoDaily() {
  if (!historyStacks.daily.undo.length) return;
  const sheet = getCurrentSheet();
  historyStacks.daily.redo.push(snapshotDaily());
  isApplyingHistory = true;
  sheet.dailyItems = historyStacks.daily.undo.pop();
  saveState();
  renderDaily();
  isApplyingHistory = false;
  updateHistoryButtons();
}

function redoDaily() {
  if (!historyStacks.daily.redo.length) return;
  const sheet = getCurrentSheet();
  historyStacks.daily.undo.push(snapshotDaily());
  isApplyingHistory = true;
  sheet.dailyItems = historyStacks.daily.redo.pop();
  saveState();
  renderDaily();
  isApplyingHistory = false;
  updateHistoryButtons();
}

function updateHistoryButtons() {
  const uM = document.getElementById("undo-monthly-btn");
  const rM = document.getElementById("redo-monthly-btn");
  const uD = document.getElementById("undo-daily-btn");
  const rD = document.getElementById("redo-daily-btn");
  if (uM) uM.disabled = historyStacks.monthly.undo.length === 0;
  if (rM) rM.disabled = historyStacks.monthly.redo.length === 0;
  if (uD) uD.disabled = historyStacks.daily.undo.length === 0;
  if (rD) rD.disabled = historyStacks.daily.redo.length === 0;
}

function resetSheetToDefaults() {
  const confirmed = window.confirm(
    "¿Seguro que deseas vaciar y restablecer a predeterminado los valores y colores de las celdas de este mes?"
  );
  if (!confirmed) return;

  recordMonthlyHistory();
  recordDailyHistory();

  const sheet = getCurrentSheet();
  const fresh = createMonthSheet(sheet.year, sheet.monthIndex);
  sheet.fixedItems = fresh.fixedItems.map((item) => ({
    ...item,
    color: ""
  }));
  sheet.dailyItems = fresh.dailyItems.map((dayRow) => ({
    ...dayRow,
    color: ""
  }));

  saveState();
  renderAll();
}

function bindToolbarActions() {
  const resetBtn = document.getElementById("reset-defaults-btn");
  const uM = document.getElementById("undo-monthly-btn");
  const rM = document.getElementById("redo-monthly-btn");
  const uD = document.getElementById("undo-daily-btn");
  const rD = document.getElementById("redo-daily-btn");

  if (resetBtn) resetBtn.onclick = resetSheetToDefaults;
  if (uM) uM.onclick = undoMonthly;
  if (rM) rM.onclick = redoMonthly;
  if (uD) uD.onclick = undoDaily;
  if (rD) rD.onclick = redoDaily;
}

function formatCOP(value) {
  const num = Number(value) || 0;
  return "$ " + num.toLocaleString("es-CO", { maximumFractionDigits: 0 });
}

function formatInputNumber(value) {
  const num = Number(value) || 0;
  return num.toLocaleString("es-CO", { maximumFractionDigits: 0 });
}

function parseRawNumber(rawValue) {
  const cleaned = String(rawValue || "").replace(/[^0-9-]/g, "");
  const parsed = parseFloat(cleaned);
  return Number.isNaN(parsed) ? 0 : parsed;
}

function applyTheme() {
  document.body.classList.toggle("dark-mode", Boolean(appState.darkMode));
  const btn = document.getElementById("theme-toggle-btn");
  if (btn) {
    btn.textContent = appState.darkMode ? "Modo claro" : "Modo oscuro";
  }
}

function toggleDarkMode() {
  appState.darkMode = !appState.darkMode;
  applyTheme();
  saveState();
  renderMonthly();
  renderDaily();
}

function renderMonthSelector() {
  const select = document.getElementById("month-select");
  const keys = Object.keys(appState.sheets).sort();
  select.innerHTML = "";
  keys.forEach((k) => {
    const opt = document.createElement("option");
    opt.value = k;
    opt.textContent = appState.sheets[k].label;
    opt.selected = k === appState.currentMonthKey;
    select.appendChild(opt);
   
  });

  const sheet = getCurrentSheet();
  document.getElementById("monthly-title").textContent = `Planeacion mensual - ${sheet.label}`;
  document.getElementById("daily-title").textContent = `Monitoreo diario - ${sheet.label}`;
   const bizTitle = document.getElementById("business-title");
  const bizDailyTitle = document.getElementById("business-daily-title");
  if (bizTitle) bizTitle.textContent = `Negocio - ${sheet.label}`;
  if (bizDailyTitle) bizDailyTitle.textContent = `Registro diario de negocio - ${sheet.label}`;
}

function switchMonth(key) {
  if (appState.sheets[key]) {
    appState.currentMonthKey = key;
    historyStacks.monthly = { undo: [], redo: [] };
    historyStacks.daily = { undo: [], redo: [] };
    saveState();
    renderAll();
  }
}

function createNextMonthSheet() {
  const current = getCurrentSheet();
  let nextYear = current.year;
  let nextMonth = current.monthIndex + 1;
  if (nextMonth > 11) {
    nextMonth = 0;
    nextYear += 1;
  }
  const nextKey = getMonthKey(nextYear, nextMonth);
  if (!appState.sheets[nextKey]) {
    appState.sheets[nextKey] = createMonthSheet(nextYear, nextMonth, current.fixedItems);
  }
  appState.currentMonthKey = nextKey;
  historyStacks.monthly = { undo: [], redo: [] };
  historyStacks.daily = { undo: [], redo: [] };
  saveState();
  renderAll();
}

function applyRowTint(el, hexColor) {
  if (hexColor) {
    el.style.backgroundColor = hexColor;
    el.classList.add("dark-custom-tint");
  } else {
    el.style.backgroundColor = "";
    el.classList.remove("dark-custom-tint");
  }
}

function renderMonthly() {
  const sheet = getCurrentSheet();
  const tbody = document.getElementById("monthly-body");
  tbody.innerHTML = "";

  sheet.fixedItems.forEach((row, index) => {
    const tr = document.createElement("tr");

    const tdName = document.createElement("td");

    const flexName = document.createElement("div");
    flexName.className = "cell-flex";

    const inputName = document.createElement("input");
    inputName.type = "text";
    inputName.value = row.name;
    inputName.onfocus = () => recordMonthlyHistory();
    inputName.oninput = (e) => {
      sheet.fixedItems[index].name = e.target.value;
      saveState();
    };

    const btnDel = document.createElement("button");
    btnDel.type = "button";
    btnDel.className = "btn-del";
    btnDel.textContent = "x";
    btnDel.title = "Eliminar rubro";
    btnDel.onclick = () => removeFixedRow(index);

    flexName.appendChild(inputName);
    flexName.appendChild(btnDel);
    tdName.appendChild(flexName);

    const tdExpense = document.createElement("td");
    tdExpense.className = "val-gasto";
    const inputExpense = document.createElement("input");
    inputExpense.type = "text";
    inputExpense.inputMode = "numeric";
    inputExpense.value = formatInputNumber(row.amount);
    inputExpense.onfocus = () => {
      recordMonthlyHistory();
      inputExpense.value = row.amount ? String(row.amount) : "";
    };
    inputExpense.oninput = (e) => {
      sheet.fixedItems[index].amount = parseRawNumber(e.target.value);
      saveState();
    };
    inputExpense.onblur = (e) => {
      const val = parseRawNumber(e.target.value);
      sheet.fixedItems[index].amount = val;
      e.target.value = formatInputNumber(val);
      saveState();
    };
    tdExpense.appendChild(inputExpense);

    const tdIncome = document.createElement("td");
    const updateIncomeCellColor = (val) => {
      tdIncome.classList.remove("val-ingreso", "val-na");
      if ((Number(val) || 0) > 0) {
        tdIncome.classList.add("val-ingreso");
      } else {
        tdIncome.classList.add("val-na");
      }
    };
    updateIncomeCellColor(row.income);

    const inputIncome = document.createElement("input");
    inputIncome.type = "text";
    inputIncome.inputMode = "numeric";
    inputIncome.value = formatInputNumber(row.income);
    inputIncome.onfocus = () => {
      recordMonthlyHistory();
      inputIncome.value = row.income ? String(row.income) : "";
    };
    inputIncome.oninput = (e) => {
      const val = parseRawNumber(e.target.value);
      sheet.fixedItems[index].income = val;
      updateIncomeCellColor(val);
      saveState();
    };
    inputIncome.onblur = (e) => {
      const val = parseRawNumber(e.target.value);
      sheet.fixedItems[index].income = val;
      e.target.value = formatInputNumber(val);
      updateIncomeCellColor(val);
      saveState();
    };
    tdIncome.appendChild(inputIncome);

    tr.appendChild(tdName);
    tr.appendChild(tdExpense);
    tr.appendChild(tdIncome);
    tbody.appendChild(tr);
  });
}

function removeFixedRow(index) {
  recordMonthlyHistory();
  const sheet = getCurrentSheet();
  sheet.fixedItems.splice(index, 1);
  saveState();
  renderMonthly();
}

function addFixedRow() {
  recordMonthlyHistory();
  const sheet = getCurrentSheet();
  sheet.fixedItems.push({
    name: "Nuevo rubro",
    amount: 0,
    income: 0,
    color: ""
  });
  saveState();
  renderMonthly();
}

function recalculateDailyFromEntries(row) {
  if (!Array.isArray(row.entries)) {
    row.entries = [];
  }
  if (row.entries.length > 0) {
    const sum = row.entries.reduce((acc, entry) => acc + (Number(entry.amount) || 0), 0);
    row.amount = sum;
    row.item = row.entries
      .map((entry) => (entry.amount > 0 ? `${entry.label} (${formatCOP(entry.amount)})` : entry.label))
      .join(", ");
  }
}

function addDailyAmountValue(dayIndex) {
  const sheet = getCurrentSheet();
  const row = sheet.dailyItems[dayIndex];
  if (!row) return;

  const rawInput = window.prompt("Valor a sumar en pesos:", "");
  if (rawInput === null) return;

  const cleanNum = parseFloat(String(rawInput).replace(/[^0-9.-]/g, ""));
  if (Number.isNaN(cleanNum)) return;

  recordDailyHistory();

  if (Array.isArray(row.entries) && row.entries.length > 0) {
    row.entries.push({
      id: Date.now() + Math.random(),
      label: "Extra",
      amount: cleanNum
    });
    recalculateDailyFromEntries(row);
  } else {
    row.amount = (Number(row.amount) || 0) + cleanNum;
  }

  saveState();
  renderDaily();
}

function addDailyTagEntry(dayIndex) {
  const sheet = getCurrentSheet();
  const row = sheet.dailyItems[dayIndex];
  if (!row) return;

  const labelInput = window.prompt("Etiqueta o concepto (ej. Comida, Transporte):", "");
  if (labelInput === null) return;
  const label = labelInput.trim();
  if (!label) return;

  const amountInput = window.prompt(`Monto en pesos para "${label}":`, "0");
  if (amountInput === null) return;
  const amount = parseFloat(String(amountInput).replace(/[^0-9.-]/g, "")) || 0;

  recordDailyHistory();

  if (!Array.isArray(row.entries)) {
    row.entries = [];
  }

  if (row.entries.length === 0 && (Number(row.amount) > 0 || row.item.trim() !== "")) {
    row.entries.push({
      id: Date.now() - 1,
      label: row.item.trim() || "General",
      amount: Number(row.amount) || 0
    });
  }

  row.entries.push({
    id: Date.now() + Math.random(),
    label,
    amount
  });

  recalculateDailyFromEntries(row);
  saveState();
  renderDaily();
}

function removeDailyTagEntry(dayIndex, entryId) {
  const sheet = getCurrentSheet();
  const row = sheet.dailyItems[dayIndex];
  if (!row || !Array.isArray(row.entries)) return;

  recordDailyHistory();

  row.entries = row.entries.filter((entry) => entry.id !== entryId);
  if (row.entries.length > 0) {
    recalculateDailyFromEntries(row);
  } else {
    row.amount = 0;
    row.item = "";
  }

  saveState();
  renderDaily();
}

function renderDaily() {
  const sheet = getCurrentSheet();
  sheet.dailyItems = buildDailyItems(sheet.year, sheet.monthIndex, sheet.dailyItems);

  const tbody = document.getElementById("daily-body");
  tbody.innerHTML = "";

  sheet.dailyItems.forEach((row, index) => {
    const tr = document.createElement("tr");
    applyRowTint(tr, row.color);

    const tdDay = document.createElement("td");
    const flexDay = document.createElement("div");
    flexDay.className = "cell-flex";

    const spanDay = document.createElement("span");
    spanDay.className = "day-label";
    spanDay.textContent = row.day;

    const colorPicker = document.createElement("input");
    colorPicker.type = "color";
    colorPicker.value = row.color || "#ffffff";
    colorPicker.title = "Color del dia";
    colorPicker.onfocus = () => recordDailyHistory();
    colorPicker.oninput = (e) => {
      sheet.dailyItems[index].color = e.target.value;
      applyRowTint(tr, e.target.value);
      saveState();
    };

    flexDay.appendChild(spanDay);
    flexDay.appendChild(colorPicker);
    tdDay.appendChild(flexDay);

    const tdAmount = document.createElement("td");
    const inputAmount = document.createElement("input");
    inputAmount.type = "text";
    inputAmount.inputMode = "numeric";
    inputAmount.value = formatInputNumber(row.amount);
    inputAmount.onfocus = () => {
      recordDailyHistory();
      inputAmount.value = row.amount ? String(row.amount) : "";
    };
    inputAmount.oninput = (e) => {
      sheet.dailyItems[index].amount = parseRawNumber(e.target.value);
      sheet.dailyItems[index].entries = [];
      saveState();
    };
    inputAmount.onblur = (e) => {
      const val = parseRawNumber(e.target.value);
      sheet.dailyItems[index].amount = val;
      e.target.value = formatInputNumber(val);
      saveState();
    };
    tdAmount.appendChild(inputAmount);

    const tdItem = document.createElement("td");
    const wrapItem = document.createElement("div");
    wrapItem.className = "daily-cell-wrap";

    const inputItem = document.createElement("input");
    inputItem.type = "text";
    inputItem.value = row.item;
    inputItem.placeholder = "Detalle";
    inputItem.onfocus = () => recordDailyHistory();
    inputItem.oninput = (e) => {
      sheet.dailyItems[index].item = e.target.value;
      saveState();
    };

    const btnAddTag = document.createElement("button");
    btnAddTag.type = "button";
    btnAddTag.className = "daily-add-btn";
    btnAddTag.textContent = "+";
    btnAddTag.title = "Agregar etiqueta y monto";
    btnAddTag.onclick = () => addDailyTagEntry(index);

    wrapItem.appendChild(inputItem);
    wrapItem.appendChild(btnAddTag);
    tdItem.appendChild(wrapItem);

    if (Array.isArray(row.entries) && row.entries.length > 0) {
      const tagsRow = document.createElement("div");
      tagsRow.className = "daily-tags-row";

      row.entries.forEach((entry) => {
        const chip = document.createElement("span");
        chip.className = "daily-tag-chip";

        const chipText = document.createElement("span");
        chipText.textContent = entry.amount > 0 ? `${entry.label}: ${formatCOP(entry.amount)}` : entry.label;

        const chipDel = document.createElement("button");
        chipDel.type = "button";
        chipDel.className = "daily-tag-remove";
        chipDel.textContent = "x";
        chipDel.title = "Quitar etiqueta";
        chipDel.onclick = () => removeDailyTagEntry(index, entry.id);

        chip.appendChild(chipText);
        chip.appendChild(chipDel);
        tagsRow.appendChild(chip);
      });

      tdItem.appendChild(tagsRow);
    }

    const tdDailyIncome = document.createElement("td");
    const inputDailyIncome = document.createElement("input");
    inputDailyIncome.type = "text";
    inputDailyIncome.inputMode = "numeric";
    inputDailyIncome.value = formatInputNumber(row.income);
    inputDailyIncome.onfocus = () => {
      recordDailyHistory();
      inputDailyIncome.value = row.income ? String(row.income) : "";
    };
    inputDailyIncome.oninput = (e) => {
      sheet.dailyItems[index].income = parseRawNumber(e.target.value);
      saveState();
    };
    inputDailyIncome.onblur = (e) => {
      const val = parseRawNumber(e.target.value);
      sheet.dailyItems[index].income = val;
      e.target.value = formatInputNumber(val);
      saveState();
    };
    tdDailyIncome.appendChild(inputDailyIncome);

    tr.appendChild(tdDay);
    tr.appendChild(tdAmount);
    tr.appendChild(tdItem);
    tr.appendChild(tdDailyIncome);
    tbody.appendChild(tr);
  });
}

function renderTotals() {
  const sheet = getCurrentSheet();
  const totalExpenses = sheet.fixedItems.reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
  const totalIncome = sheet.fixedItems.reduce((acc, r) => acc + (Number(r.income) || 0), 0);
  const totalDaily = sheet.dailyItems.reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
  const totalDailyIncome = sheet.dailyItems.reduce((acc, r) => acc + (Number(r.income) || 0), 0);

  // Casilla amarilla junto a Total gastos: Ingreso mensual - Total gastos fijos
  const disponibleTrasFijos = totalIncome - totalExpenses;

  // Queda salario del mes actual (se actualiza a medida que se rellenan los dias)
  const restanteDiario = totalIncome + totalDailyIncome - totalDaily;

  // Queda salario del mes anterior inmediato (si existe)
  const sortedKeys = Object.keys(appState.sheets).sort();
  const currentIdx = sortedKeys.indexOf(appState.currentMonthKey);
  let quedaSalarioMesAnterior = 0;
  if (currentIdx > 0) {
    const prevKey = sortedKeys[currentIdx - 1];
    const prevSheet = appState.sheets[prevKey];
    const prevIncome = (prevSheet.fixedItems || []).reduce((acc, r) => acc + (Number(r.income) || 0), 0);
    const prevDaily = (prevSheet.dailyItems || []).reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
    const prevDailyIncome = (prevSheet.dailyItems || []).reduce((acc, r) => acc + (Number(r.income) || 0), 0);
    quedaSalarioMesAnterior = prevIncome + prevDailyIncome - prevDaily;
  }

  // Ahorro: queda salario del mes actual + queda salario del mes anterior
  const ahorroTotal = restanteDiario + quedaSalarioMesAnterior;

  const elTotalExpenses = document.getElementById("total-expenses");
  const elTotalIncome = document.getElementById("total-income");
  const elEstimatedSavings = document.getElementById("estimated-savings");
  const elDailyTotal = document.getElementById("daily-total");

  if (elTotalExpenses) {
    elTotalExpenses.textContent = formatCOP(totalExpenses);
    elTotalExpenses.classList.add("val-gasto");
  }
  if (elTotalIncome) {
    elTotalIncome.textContent = formatCOP(disponibleTrasFijos);
    elTotalIncome.classList.remove("val-ingreso");
    elTotalIncome.classList.add("val-ahorro");
  }
  if (elEstimatedSavings) {
    elEstimatedSavings.innerHTML = "";

    const amountSpan = document.createElement("span");
    amountSpan.textContent = formatCOP(ahorroTotal);

    const badge = document.createElement("span");
    badge.className = "fixed-source-badge";

    const formulaNote = document.createElement("span");
    formulaNote.className = "fixed-formula-note";
    formulaNote.textContent = `Queda salario mes (${formatCOP(restanteDiario)}) + Mes anterior (${formatCOP(quedaSalarioMesAnterior)})`;

    elEstimatedSavings.appendChild(amountSpan);
    elEstimatedSavings.appendChild(badge);
    elEstimatedSavings.appendChild(formulaNote);
    elEstimatedSavings.classList.add("val-ahorro");
  }
  if (elDailyTotal) {
    elDailyTotal.textContent = `Total diario: ${formatCOP(totalDaily)} | Queda salario: ${formatCOP(restanteDiario)}`;
  }
}

function updateClock() {
  const now = new Date();
  const formattedTime = now.toLocaleTimeString("es-CO", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true
  });
  const clockEl = document.getElementById("live-clock");
  if (clockEl) {
    clockEl.textContent = formattedTime;
  }
  checkDueReminders(now);
}

function toggleOptionsPanel() {
  const panel = document.getElementById("options-panel");
  panel.classList.toggle("open");
  renderOptionsState();
}

function renderOptionsState() {
  document.getElementById("reminders-enabled").checked = Boolean(appState.remindersEnabled);
  const dateInput = document.getElementById("rem-date");
  if (dateInput && !dateInput.value) {
    dateInput.value = getTodayIsoDate();
  }

  const statusEl = document.getElementById("notif-status");
  if (!("Notification" in window)) {
    statusEl.textContent = "Este navegador no soporta notificaciones nativas; usa el boton Calendario en cada recordatorio.";
  } else if (Notification.permission === "granted") {
    statusEl.textContent = "Notificaciones del navegador habilitadas.";
  } else if (Notification.permission === "denied") {
    statusEl.textContent = "Notificaciones bloqueadas en el navegador. Revisalas en ajustes del sitio.";
  } else {
    statusEl.textContent = "Notificaciones pendientes de permiso.";
  }
  renderRemindersList();
}

async function requestNotificationPermission() {
  if (!("Notification" in window)) {
    renderOptionsState();
    return;
  }
  await Notification.requestPermission();
  renderOptionsState();
}

function toggleRemindersEnabled(enabled) {
  appState.remindersEnabled = enabled;
  saveState();
  renderOptionsState();
}

function downloadReminderIcs(reminder) {
  if (!reminder || !reminder.date) return;
  const partsDate = reminder.date.split("-");
  if (partsDate.length !== 3) return;

  const year = partsDate[0];
  const month = partsDate[1];
  const day = partsDate[2];
  const timeParts = (reminder.time || "09:00").split(":");
  const hh = String(timeParts[0] || "09").padStart(2, "0");
  const mm = String(timeParts[1] || "00").padStart(2, "0");

  const startStamp = `${year}${month}${day}T${hh}${mm}00`;
  const endHour = String((parseInt(hh, 10) + 1) % 24).padStart(2, "0");
  const endStamp = `${year}${month}${day}T${endHour}${mm}00`;
  const uid = `finanzas-${reminder.id || Date.now()}@local`;

  const icsContent = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Finanzas Minimal//ES",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTART:${startStamp}`,
    `DTEND:${endStamp}`,
    `SUMMARY:Pago: ${reminder.title}`,
    "DESCRIPTION:Recordatorio creado en Finanzas Minimal",
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");

  const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `recordatorio-${reminder.date}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function addReminder() {
  const titleInput = document.getElementById("rem-title");
  const dateInput = document.getElementById("rem-date");
  const timeInput = document.getElementById("rem-time");

  const title = titleInput.value.trim();
  const dateVal = dateInput.value;
  const timeVal = (timeInput.value || "09:00").slice(0, 5);

  if (!title || !dateVal) return;

  const dayNum = parseInt(dateVal.split("-")[2], 10) || 1;
  const newReminder = {
    id: Date.now(),
    title,
    date: dateVal,
    day: dayNum,
    time: timeVal,
    lastNotified: ""
  };

  appState.reminders.push(newReminder);
  titleInput.value = "";
  saveState();
  renderRemindersList();
  downloadReminderIcs(newReminder);
}

function deleteReminder(id) {
  appState.reminders = appState.reminders.filter((r) => r.id !== id);
  saveState();
  renderRemindersList();
}

function renderRemindersList() {
  const list = document.getElementById("reminder-list");
  list.innerHTML = "";

  if (!appState.reminders.length) {
    const empty = document.createElement("div");
    empty.className = "empty-text";
    empty.textContent = "Sin recordatorios configurados.";
    list.appendChild(empty);
    return;
  }

  appState.reminders.forEach((r) => {
    const item = document.createElement("div");
    item.className = "reminder-item";

    const info = document.createElement("span");
    const fechaTexto = r.date ? r.date : `Dia ${r.day}`;
    info.textContent = `${r.title} - ${fechaTexto} a las ${r.time}`;

    const actions = document.createElement("div");
    actions.className = "reminder-actions";

    if (r.date) {
      const calBtn = document.createElement("button");
      calBtn.type = "button";
      calBtn.className = "btn btn-sm";
      calBtn.textContent = "Calendario";
      calBtn.onclick = () => downloadReminderIcs(r);
      actions.appendChild(calBtn);
    }

    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn-del";
    delBtn.textContent = "x";
    delBtn.onclick = () => deleteReminder(r.id);
    actions.appendChild(delBtn);

    item.appendChild(info);
    item.appendChild(actions);
    list.appendChild(item);
  });
}

function checkDueReminders(now) {
  if (!appState.remindersEnabled) return;
  const yyyy = String(now.getFullYear());
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const todayStr = `${yyyy}-${mm}-${dd}`;
  const dayNum = now.getDate();
  const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
  const stamp = `${todayStr} ${hhmm}`;

  let changed = false;
  appState.reminders.forEach((r) => {
    const matchesDate = r.date ? r.date === todayStr : Number(r.day) === dayNum;
    if (matchesDate && r.time === hhmm && r.lastNotified !== stamp) {
      r.lastNotified = stamp;
      changed = true;
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("Recordatorio de pago", {
          body: `${r.title} programado para hoy (${r.time}).`
        });
      }
    }
  });

  if (changed) {
    saveState();
  }
}

function exportLocalBackup() {
  try {
    const dataStr = JSON.stringify(appState, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `finanzas-respaldo-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (err) {
    console.error("Error al exportar respaldo:", err);
  }
}

function triggerImportBackup() {
  const input = document.getElementById("import-file-input");
  if (input) {
    input.value = "";
    input.click();
  }
}

function handleImportBackup(event) {
  const file = event.target.files && event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const imported = JSON.parse(e.target.result);
      if (!imported || !imported.sheets || !imported.currentMonthKey || !imported.sheets[imported.currentMonthKey]) {
        return;
      }
      appState = imported;
      historyStacks.monthly = { undo: [], redo: [] };
      historyStacks.daily = { undo: [], redo: [] };
      saveState();
      renderAll();
    } catch (err) {
      console.error("Archivo de respaldo no valido:", err);
    }
  };
  reader.readAsText(file);
}

function generateLocalTips() {
  const sheet = getCurrentSheet();
  const totalExpenses = sheet.fixedItems.reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
  const totalIncome = sheet.fixedItems.reduce((acc, r) => acc + (Number(r.income) || 0), 0);
  const totalDaily = sheet.dailyItems.reduce((acc, r) => acc + (Number(r.amount) || 0), 0);
  const balance = totalIncome - (totalExpenses + totalDaily);

  const tips = [];
  if (totalIncome > 0) {
    const ratio = ((totalExpenses + totalDaily) / totalIncome) * 100;
    tips.push(`Compromiso actual del ingreso en ${sheet.label}: ${ratio.toFixed(1)}%.`);
  }
  if (balance < 0) {
    tips.push("Tus gastos planeados y diarios superan el ingreso registrado. Revisa compras diarias no esenciales.");
  } else {
    tips.push(`Margen disponible actual: ${formatCOP(balance)}. Separa una parte al inicio del mes.`);
  }
  if (totalDaily > 0) {
    tips.push(`Llevas ${formatCOP(totalDaily)} en consumos diarios. Revisa que cada compra tenga claro su proposito.`);
  }

  const box = document.getElementById("local-tips");
  box.innerHTML = "<strong>Diagnostico rapido:</strong><ul class='tips-list'>" +
    tips.map((t) => `<li>${t}</li>`).join("") + "</ul>";
}

async function askAiAgent() {
  const question = document.getElementById("ai-question").value.trim();
  const output = document.getElementById("ai-response");
  if (!question) {
    output.textContent = "Escribe una pregunta antes de consultar.";
    return;
  }

  output.textContent =
    "Modo local activo: para respuestas de IA en tiempo real, conecta este boton a tu endpoint backend con tu clave de API pasando solo los totales del mes y tu consulta.";
}


function toggleBusinessView() {
  activeView = activeView === "finance" ? "business" : "finance";
  applyActiveView();
}

function applyActiveView() {
  const financeEl = document.getElementById("finance-view");
  const businessEl = document.getElementById("business-view");
  const toggleBtn = document.getElementById("view-toggle-btn");

  const isBiz = activeView === "business";
  if (financeEl) financeEl.classList.toggle("hidden-view", isBiz);
  if (businessEl) businessEl.classList.toggle("hidden-view", !isBiz);
  if (toggleBtn) toggleBtn.textContent = isBiz ? "Finanzas" : "Negocio";
}

function recalculateBusinessDayEntries(row, type) {
  const entriesKey = type === "sales" ? "salesEntries" : "expenseEntries";
  const fieldKey = type === "sales" ? "sales" : "realizedExpense";
  if (!Array.isArray(row[entriesKey])) {
    row[entriesKey] = [];
  }
  if (row[entriesKey].length > 0) {
    row[fieldKey] = row[entriesKey].reduce((acc, entry) => acc + (Number(entry.amount) || 0), 0);
  }
}

function addBusinessTagEntry(dayIndex, type) {
  const sheet = getCurrentSheet();
  const row = sheet.dailyItems[dayIndex];
  if (!row) return;

  const isSales = type === "sales";
  const entriesKey = isSales ? "salesEntries" : "expenseEntries";
  const fieldKey = isSales ? "sales" : "realizedExpense";

  const labelInput = window.prompt(
    isSales ? "Nombre de la venta (ej. Fresa con crema):" : "Nombre del gasto (ej. Fresas, Vasos):",
    ""
  );
  if (labelInput === null) return;
  const label = labelInput.trim();
  if (!label) return;

  const amountInput = window.prompt(`Valor en pesos para "${label}":`, "0");
  if (amountInput === null) return;
  const amount = parseFloat(String(amountInput).replace(/[^0-9.-]/g, "")) || 0;

  recordDailyHistory();

  if (!Array.isArray(row[entriesKey])) {
    row[entriesKey] = [];
  }

  if (row[entriesKey].length === 0 && (Number(row[fieldKey]) || 0) > 0) {
    row[entriesKey].push({
      id: Date.now() - 1,
      label: isSales ? "Venta" : "Gasto",
      amount: Number(row[fieldKey]) || 0
    });
  }

  row[entriesKey].push({
    id: Date.now() + Math.random(),
    label,
    amount
  });

  recalculateBusinessDayEntries(row, type);
  saveState();
  renderBusinessView();
}

function removeBusinessTagEntry(dayIndex, type, entryId) {
  const sheet = getCurrentSheet();
  const row = sheet.dailyItems[dayIndex];
  if (!row) return;

  const isSales = type === "sales";
  const entriesKey = isSales ? "salesEntries" : "expenseEntries";
  const fieldKey = isSales ? "sales" : "realizedExpense";
  if (!Array.isArray(row[entriesKey])) return;

  recordDailyHistory();

  row[entriesKey] = row[entriesKey].filter((entry) => entry.id !== entryId);
  if (row[entriesKey].length > 0) {
    recalculateBusinessDayEntries(row, type);
  } else {
    row[fieldKey] = 0;
  }

  saveState();
  renderBusinessView();
}

function renderBusinessView() {
  const sheet = getCurrentSheet();
  sheet.dailyItems = buildDailyItems(sheet.year, sheet.monthIndex, sheet.dailyItems);

  const tbody = document.getElementById("business-daily-body");
  const salesEl = document.getElementById("business-total-sales");
  const realizedEl = document.getElementById("business-realized-expenses");
  const netEl = document.getElementById("business-net-realized");
  const countEl = document.getElementById("business-count");
  const budgetInput = document.getElementById("business-budget-input");

  if (!tbody) return;

  const currentBudget = Number(sheet.businessBudget) || 0;
  if (budgetInput && document.activeElement !== budgetInput) {
    budgetInput.value = formatCOP(currentBudget);
    budgetInput.onfocus = () => {
      budgetInput.value = currentBudget ? String(currentBudget) : "";
    };
    budgetInput.oninput = (e) => {
      sheet.businessBudget = parseRawNumber(e.target.value);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
      } catch (err) {
        console.error("No se pudo guardar en localStorage:", err);
      }
      renderTotals();
    };
    budgetInput.onblur = (e) => {
      const val = parseRawNumber(e.target.value);
      sheet.businessBudget = val;
      e.target.value = formatCOP(val);
      saveState();
    };
  }

  let totalSales = 0;
  let plannedExpenses = 0;
  let realizedExpenses = 0;
  let activeRecords = 0;

  tbody.innerHTML = "";

  sheet.dailyItems.forEach((row, index) => {
    const sVal = Number(row.sales) || 0;
    const pVal = Number(row.plannedExpense) || 0;
    const rVal = Number(row.realizedExpense) || 0;
    const sEntries = Array.isArray(row.salesEntries) ? row.salesEntries : [];
    const eEntries = Array.isArray(row.expenseEntries) ? row.expenseEntries : [];

    totalSales += sVal;
    plannedExpenses += pVal;
    realizedExpenses += rVal;
    if (sVal > 0 || pVal > 0 || rVal > 0 || sEntries.length > 0 || eEntries.length > 0) {
      activeRecords += 1;
    }

    const tr = document.createElement("tr");

    const tdDay = document.createElement("td");
    tdDay.textContent = row.day;

    // Celda de Ventas con + y etiquetitas
    const tdSales = document.createElement("td");
    const wrapSales = document.createElement("div");
    wrapSales.className = "daily-cell-wrap";

    const inputSales = document.createElement("input");
    inputSales.type = "text";
    inputSales.inputMode = "numeric";
    inputSales.value = formatInputNumber(sVal);
    inputSales.onfocus = () => {
      recordDailyHistory();
      inputSales.value = row.sales ? String(row.sales) : "";
    };
    inputSales.oninput = (e) => {
      sheet.dailyItems[index].sales = parseRawNumber(e.target.value);
      sheet.dailyItems[index].salesEntries = [];
      saveState();
    };
    inputSales.onblur = (e) => {
      const val = parseRawNumber(e.target.value);
      sheet.dailyItems[index].sales = val;
      e.target.value = formatInputNumber(val);
      saveState();
    };

    const btnAddSale = document.createElement("button");
    btnAddSale.type = "button";
    btnAddSale.className = "daily-add-btn";
    btnAddSale.textContent = "+";
    btnAddSale.title = "Agregar venta y valor";
    btnAddSale.onclick = () => addBusinessTagEntry(index, "sales");

    wrapSales.appendChild(inputSales);
    wrapSales.appendChild(btnAddSale);
    tdSales.appendChild(wrapSales);

    if (sEntries.length > 0) {
      const salesTagsRow = document.createElement("div");
      salesTagsRow.className = "daily-tags-row";

      sEntries.forEach((entry) => {
        const chip = document.createElement("span");
        chip.className = "daily-tag-chip";

        const chipText = document.createElement("span");
        chipText.textContent = entry.amount > 0 ? `${entry.label}: ${formatCOP(entry.amount)}` : entry.label;

        const chipDel = document.createElement("button");
        chipDel.type = "button";
        chipDel.className = "daily-tag-remove";
        chipDel.textContent = "x";
        chipDel.title = "Quitar venta";
        chipDel.onclick = () => removeBusinessTagEntry(index, "sales", entry.id);

        chip.appendChild(chipText);
        chip.appendChild(chipDel);
        salesTagsRow.appendChild(chip);
      });

      tdSales.appendChild(salesTagsRow);
    }

    // Celda de Gastos con + y etiquetitas
    const tdExpense = document.createElement("td");
    const wrapExpense = document.createElement("div");
    wrapExpense.className = "daily-cell-wrap";

    const inputExpense = document.createElement("input");
    inputExpense.type = "text";
    inputExpense.inputMode = "numeric";
    inputExpense.value = formatInputNumber(rVal);
    inputExpense.onfocus = () => {
      recordDailyHistory();
      inputExpense.value = row.realizedExpense ? String(row.realizedExpense) : "";
    };
    inputExpense.oninput = (e) => {
      sheet.dailyItems[index].realizedExpense = parseRawNumber(e.target.value);
      sheet.dailyItems[index].expenseEntries = [];
      saveState();
    };
    inputExpense.onblur = (e) => {
      const val = parseRawNumber(e.target.value);
      sheet.dailyItems[index].realizedExpense = val;
      e.target.value = formatInputNumber(val);
      saveState();
    };

    const btnAddExpense = document.createElement("button");
    btnAddExpense.type = "button";
    btnAddExpense.className = "daily-add-btn";
    btnAddExpense.textContent = "+";
    btnAddExpense.title = "Agregar gasto y valor";
    btnAddExpense.onclick = () => addBusinessTagEntry(index, "expense");

    wrapExpense.appendChild(inputExpense);
    wrapExpense.appendChild(btnAddExpense);
    tdExpense.appendChild(wrapExpense);

    if (eEntries.length > 0) {
      const expTagsRow = document.createElement("div");
      expTagsRow.className = "daily-tags-row";

      eEntries.forEach((entry) => {
        const chip = document.createElement("span");
        chip.className = "daily-tag-chip";

        const chipText = document.createElement("span");
        chipText.textContent = entry.amount > 0 ? `${entry.label}: ${formatCOP(entry.amount)}` : entry.label;

        const chipDel = document.createElement("button");
        chipDel.type = "button";
        chipDel.className = "daily-tag-remove";
        chipDel.textContent = "x";
        chipDel.title = "Quitar gasto";
        chipDel.onclick = () => removeBusinessTagEntry(index, "expense", entry.id);

        chip.appendChild(chipText);
        chip.appendChild(chipDel);
        expTagsRow.appendChild(chip);
      });

      tdExpense.appendChild(expTagsRow);
    }

    tr.appendChild(tdDay);
    tr.appendChild(tdSales);
    tr.appendChild(tdExpense);
    tbody.appendChild(tr);
  });

  const netRealized = totalSales - realizedExpenses;

  if (salesEl) salesEl.textContent = formatCOP(totalSales);
  if (plannedEl) plannedEl.textContent = formatCOP(plannedExpenses);
  if (realizedEl) realizedEl.textContent = formatCOP(realizedExpenses);
  if (netEl) netEl.textContent = formatCOP(netRealized);
  if (countEl) countEl.textContent = `${activeRecords} ${activeRecords === 1 ? "registro" : "registros"}`;
}

function renderAll() {
  applyTheme();
  renderMonthSelector();
  renderMonthly();
  renderDaily();
  renderTotals();
  renderOptionsState();
  bindToolbarActions();
  updateHistoryButtons();
  renderBusinessView();
  applyActiveView();
}

renderAll();
updateClock();
setInterval(updateClock, 1000);