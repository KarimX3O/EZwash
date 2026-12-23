// --- EZWash Shared IndexedDB & Income Ledger Module (v4) ---
(function (global) {
  const DB_NAME = "LaundryDB";
  const DB_VERSION = 4;

  function toWesternDigits(str) {
    return String(str ?? "")
      .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
      .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d));
  }

  function toLocalDateISO(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    if (isNaN(d.getTime())) {
      const now = new Date();
      return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    }
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function toLocalMonthISO(dateISO) {
    const s = String(dateISO || toLocalDateISO());
    return s.slice(0, 7);
  }

  function toLocalTimeStr(date = new Date()) {
    const d = date instanceof Date ? date : new Date(date);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  function parseLegacyDateToISO(rawDate) {
    const s = toWesternDigits(rawDate).trim();
    if (!s) return toLocalDateISO();

    // YYYY/MM/DD or YYYY-MM-DD
    let m = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (m) {
      return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
    }

    // DD/MM/YYYY or D/M/YYYY (common ar-MA locale format)
    m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (m) {
      const a = parseInt(m[1], 10);
      const b = parseInt(m[2], 10);
      const year = m[3];
      // If second part > 12, it must be day (MM/DD/YYYY)
      const day = b > 12 ? b : a;
      const month = b > 12 ? a : b;
      return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }

    return toLocalDateISO();
  }

  function roundMoney(n) {
    return Math.round((parseFloat(n) || 0) * 100) / 100;
  }

  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains("receiptsStore")) {
          db.createObjectStore("receiptsStore", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("itemsStore")) {
          db.createObjectStore("itemsStore", { keyPath: "type" });
        }
        if (!db.objectStoreNames.contains("debtPayments")) {
          db.createObjectStore("debtPayments", { keyPath: "receiptId" });
        }
        if (!db.objectStoreNames.contains("incomeStore")) {
          db.createObjectStore("incomeStore", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("closedReceiptsStore")) {
          db.createObjectStore("closedReceiptsStore", { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function getAllFromStore(db, storeName) {
    return new Promise((resolve) => {
      if (!db.objectStoreNames.contains(storeName)) {
        resolve([]);
        return;
      }
      const req = db.transaction(storeName, "readonly").objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => resolve([]);
    });
  }

  function buildIncomeEntry(receipt, amount, dateISO, source = "payment") {
    const now = Date.now();
    const safeDateISO = dateISO || toLocalDateISO();
    const rand = Math.random().toString(36).slice(2, 7);
    return {
      id: `inc_${String(receipt?.id || "0")}_${now}_${rand}`,
      receiptId: String(receipt?.id || ""),
      qrCode: String(receipt?.qrCode || (receipt?.id ? `EZW-ID-${receipt.id}` : "")),
      name: String(receipt?.name || "زبون"),
      number: String(receipt?.number || ""),
      amount: roundMoney(amount),
      dateISO: safeDateISO,
      monthISO: toLocalMonthISO(safeDateISO),
      time: toLocalTimeStr(new Date(now)),
      createdAt: now,
      source,
      fast: !!receipt?.fast
    };
  }

  function addIncomeEntry(db, receipt, amount, options = {}) {
    const amt = roundMoney(amount);
    if (amt <= 0) return Promise.resolve(null);
    const entry = buildIncomeEntry(
      receipt,
      amt,
      options.dateISO || toLocalDateISO(),
      options.source || "payment"
    );
    return new Promise((resolve, reject) => {
      const tx = db.transaction("incomeStore", "readwrite");
      tx.objectStore("incomeStore").put(entry);
      tx.oncomplete = () => resolve(entry);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function recordPaymentDelta(db, receipt, prevPaidBeforeAction, amountAddedNow, source = "payment") {
    if (!receipt) return;
    const allIncome = await getAllFromStore(db, "incomeStore");
    const existingForReceipt = allIncome.filter((e) => String(e.receiptId) === String(receipt.id));
    const loggedSum = roundMoney(existingForReceipt.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0));

    const prevPaid = roundMoney(prevPaidBeforeAction);
    const added = roundMoney(amountAddedNow);
    const toWrite = [];

    // Migrate any pre-existing paid balance that wasn't recorded in incomeStore yet
    if (prevPaid > loggedSum) {
      const legacyDate = receipt.dateISO || parseLegacyDateToISO(receipt.date);
      toWrite.push(buildIncomeEntry(receipt, prevPaid - loggedSum, legacyDate, "legacy"));
    }

    if (added > 0) {
      toWrite.push(buildIncomeEntry(receipt, added, toLocalDateISO(), source));
    }

    if (toWrite.length === 0) return;

    await new Promise((resolve, reject) => {
      const tx = db.transaction("incomeStore", "readwrite");
      const store = tx.objectStore("incomeStore");
      toWrite.forEach((item) => store.put(item));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  }

  async function closeAndDeleteReceipt(db, receipt, currentPaid = 0) {
    if (!receipt) throw new Error("لا يوجد وصل لحذفه");

    const total = roundMoney(receipt.total);
    const effectivePaid = receipt.paid ? total : Math.min(total, roundMoney(currentPaid));
    if (!receipt.paid && effectivePaid < total) {
      throw new Error("لا يمكن إنهاء وحذف الوصل قبل تسجيل الدفع الكامل.");
    }

    const allIncome = await getAllFromStore(db, "incomeStore");
    const existingForReceipt = allIncome.filter((e) => String(e.receiptId) === String(receipt.id));
    const loggedSum = roundMoney(existingForReceipt.reduce((s, e) => s + (parseFloat(e.amount) || 0), 0));

    const now = Date.now();
    const closedDateISO = toLocalDateISO(new Date(now));
    const closedTime = toLocalTimeStr(new Date(now));
    const missingIncome = roundMoney(effectivePaid - loggedSum);

    const tombstone = {
      id: String(receipt.id),
      qrCode: String(receipt.qrCode || `EZW-ID-${receipt.id}`),
      name: String(receipt.name || "زبون"),
      number: String(receipt.number || ""),
      total,
      paidAmount: effectivePaid,
      receiptDate: String(receipt.date || ""),
      receiptDateISO: receipt.dateISO || parseLegacyDateToISO(receipt.date),
      closedAt: now,
      closedDateISO,
      closedTime,
      fast: !!receipt.fast
    };

    const incomeToAdd = missingIncome > 0
      ? buildIncomeEntry(
          receipt,
          missingIncome,
          receipt.dateISO || parseLegacyDateToISO(receipt.date),
          "close"
        )
      : null;

    await new Promise((resolve, reject) => {
      const tx = db.transaction(
        ["receiptsStore", "debtPayments", "incomeStore", "closedReceiptsStore"],
        "readwrite"
      );
      if (incomeToAdd) {
        tx.objectStore("incomeStore").put(incomeToAdd);
      }
      tx.objectStore("closedReceiptsStore").put(tombstone);
      tx.objectStore("receiptsStore").delete(receipt.id);
      tx.objectStore("debtPayments").delete(receipt.id);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });

    return { tombstone, incomeAdded: incomeToAdd };
  }

  async function findClosedReceiptByQR(db, rawCode) {
    const cleaned = String(rawCode || "").trim().toUpperCase();
    if (!cleaned) return null;

    const closed = await getAllFromStore(db, "closedReceiptsStore");

    let found = closed.find((r) => r.qrCode && String(r.qrCode).trim().toUpperCase() === cleaned);
    if (found) return found;

    const stripped = cleaned.replace(/^EZW-ID-/, "").replace(/^#/, "").trim();
    found = closed.find((r) => r.id && String(r.id).trim().toUpperCase() === stripped);
    if (found) return found;

    if (/^\d+$/.test(stripped)) {
      const padded = stripped.padStart(4, "0");
      found = closed.find((r) => String(r.id || "").trim() === padded);
      if (found) return found;
    }

    return null;
  }

  // Returns unified list of income entries without double counting:
  // Uses incomeStore entries + unlogged legacy active receipts (created before v4).
  async function getUnifiedIncomeEntries(db) {
    const [incomeEntries, receipts, debtPayments, closedReceipts] = await Promise.all([
      getAllFromStore(db, "incomeStore"),
      getAllFromStore(db, "receiptsStore"),
      getAllFromStore(db, "debtPayments"),
      getAllFromStore(db, "closedReceiptsStore")
    ]);

    const loggedReceiptIds = new Set(incomeEntries.map((e) => String(e.receiptId)));
    const closedMap = new Map(closedReceipts.map((c) => [String(c.id), c]));
    const payMap = new Map(debtPayments.map((p) => [String(p.receiptId), roundMoney(p.amountPaid)]));

    const unified = incomeEntries.map((e) => ({
      ...e,
      amount: roundMoney(e.amount),
      dateISO: e.dateISO || parseLegacyDateToISO(e.date),
      monthISO: e.monthISO || toLocalMonthISO(e.dateISO || parseLegacyDateToISO(e.date)),
      isClosed: closedMap.has(String(e.receiptId)),
      closedDateISO: closedMap.get(String(e.receiptId))?.closedDateISO || null
    }));

    // Include any legacy paid or partially paid active receipts not yet logged in incomeStore
    receipts.forEach((r) => {
      const rid = String(r.id);
      if (loggedReceiptIds.has(rid)) return;
      const total = roundMoney(r.total);
      const partial = payMap.get(rid) || 0;
      const paidAmt = r.paid ? total : Math.min(total, partial);
      if (paidAmt <= 0) return;

      const dateISO = r.dateISO || parseLegacyDateToISO(r.date);
      unified.push({
        id: `legacy_${rid}`,
        receiptId: rid,
        qrCode: String(r.qrCode || `EZW-ID-${rid}`),
        name: String(r.name || "زبون"),
        number: String(r.number || ""),
        amount: paidAmt,
        dateISO,
        monthISO: toLocalMonthISO(dateISO),
        time: "",
        createdAt: 0,
        source: "legacy",
        fast: !!r.fast,
        isClosed: false,
        closedDateISO: null
      });
    });

    unified.sort((a, b) => {
      if (b.dateISO !== a.dateISO) return b.dateISO.localeCompare(a.dateISO);
      return (b.createdAt || 0) - (a.createdAt || 0);
    });

    return { entries: unified, receipts, debtPayments, closedReceipts };
  }

  global.EZWashDB = {
    DB_NAME,
    DB_VERSION,
    openDB,
    getAllFromStore,
    toLocalDateISO,
    toLocalMonthISO,
    toLocalTimeStr,
    parseLegacyDateToISO,
    roundMoney,
    addIncomeEntry,
    recordPaymentDelta,
    closeAndDeleteReceipt,
    findClosedReceiptByQR,
    getUnifiedIncomeEntries
  };
})(window);
