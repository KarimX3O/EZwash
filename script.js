// --- 1. إعدادات وقاعدة بيانات IndexedDB ---
const dbName = "LaundryDB";
const storeName = "receiptsStore";

function openDB() {
  if (typeof EZWashDB !== "undefined") return EZWashDB.openDB();
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 4);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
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
    request.onsuccess = () => resolve(request.result);
    request.onerror = (event) => reject(event.target.error);
  });
}

// --- 2. متغيرات النظام الأساسية ---
let selectedNumber = null;
let totalPrice = 0;
let selectedPickupDate = null;
let currentCategory = 'm'; // ← تتبع القسم الحالي

// المصفوفات الافتراضية
let TikitM = [
  { id: 1, name: "سروال", pric: 6 }, { id: 2, name: "قميجة", pric: 6 },
  { id: 3, name: "جلابة", pric: 6 }, { id: 4, name: "فيستة", pric: 6 },
  { id: 5, name: "جاكيطة", pric: 6 }, { id: 6, name: "مونطو", pric: 6 },
  { id: 7, name: "تكشطة", pric: 12 }, { id: 8, name: "قفطان", pric: 6 },
  { id: 9, name: "شورط", pric: 5 }, { id: 10, name: "كونبلي", pric: 12 },
  { id: 11, name: "صاية", pric: 6 }, { id: 12, name: "كسوة بنات طويلة", pric: 6 },
  { id: 13, name: "تريكو", pric: 6 }, { id: 14, name: "فوطة", pric: 3 }
];

let TikitS = [
  { id: 1, name: "سروال", pric: 10 }, { id: 2, name: "قميجة", pric: 10 },
  { id: 3, name: "جلابة", pric: 15 }, { id: 4, name: "فيستة", pric: 17 },
  { id: 5, name: "جاكيطة", pric: 15 }, { id: 6, name: "مونطو", pric: 20 },
  { id: 7, name: "تكشطة", pric: 30 }, { id: 8, name: "قفطان", pric: 15 },
  { id: 9, name: "سبرديلة", pric: 20 }, { id: 10, name: "شورط", pric: 10 },
  { id: 11, name: "كونبلي", pric: 30 }, { id: 12, name: "صاية", pric: 10 },
  { id: 13, name: "كسوة بنات طويلة", pric: 12 }, { id: 14, name: "تريكو", pric: 12 },
  { id: 15, name: "مانطا", pric: 35 }, { id: 16, name: "فوطة", pric: 10 },
  { id: 17, name: "كوفرلي", pric: 35 }, { id: 18, name: "زربية", pric: 20, byMeter: true }
];

let TikitSB = [
  { id: 1, name: "سروال", pric: 30 }, { id: 2, name: "قميجة", pric: 30 },
  { id: 3, name: "جلابة", pric: 30 }, { id: 4, name: "فيستة", pric: 30 },
  { id: 5, name: "جاكيطة", pric: 30 }, { id: 6, name: "مونطو", pric: 30 },
  { id: 7, name: "شورط", pric: 30 }, { id: 8, name: "كونبلي", pric: 30 },
  { id: 9, name: "صاية", pric: 30 }, { id: 10, name: "كسوة بنات طويلة", pric: 30 },
  { id: 11, name: "تريكو", pric: 30 }
];

let currentList = TikitM;

// --- 2.5 إعدادات المحل: الاسم ورقم الهاتف (أول مرة فقط) ---
function checkFirstTimeSetup() {
  const shopName = localStorage.getItem('shopName');
  const shopPhone = localStorage.getItem('shopPhone');
  if (!shopName || !shopPhone) {
    const modal = document.getElementById('setupModal');
    if (modal) modal.style.display = 'flex';
  }
  updateSidebarShopInfo(); // ← عرض المعلومات الحالية فوق القائمة الجانبية
}

function saveShopSetup() {
  const nameInput = document.getElementById('setupShopName');
  const phoneInput = document.getElementById('setupShopPhone');
  if (!nameInput || !phoneInput) return;
  const name = nameInput.value.trim();
  const phone = phoneInput.value.trim();
  if (!name || !phone) {
    alert('⚠️ المرجو إدخال اسم المحل ورقم الهاتف قبل المتابعة.');
    return;
  }
  localStorage.setItem('shopName', name);
  localStorage.setItem('shopPhone', phone);
  const pinInput = document.getElementById('setupDeletePin');
  if (pinInput && pinInput.value.trim()) {
    localStorage.setItem('deletePin', pinInput.value.trim());
  }
  const modal = document.getElementById('setupModal');
  if (modal) modal.style.display = 'none';
  updateSidebarShopInfo(); // ← تحديث العرض فورًا بعد الحفظ
}

// يفتح نفس النافذة لاحقًا إلا بغى يبدل الاسم أو الرقم
function openShopSettings() {
  const modal = document.getElementById('setupModal');
  const nameInput = document.getElementById('setupShopName');
  const phoneInput = document.getElementById('setupShopPhone');
  const pinInput = document.getElementById('setupDeletePin');
  if (!modal || !nameInput || !phoneInput) return;
  nameInput.value = localStorage.getItem('shopName') || '';
  phoneInput.value = localStorage.getItem('shopPhone') || '';
  if (pinInput) pinInput.value = localStorage.getItem('deletePin') || '2004';
  modal.style.display = 'flex';
}

// يعرض اسم المحل ورقم الهاتف فوق القائمة الجانبية
function updateSidebarShopInfo() {
  const nameElem = document.getElementById('sidebarShopName');
  const phoneElem = document.getElementById('sidebarShopPhone');
  if (nameElem) nameElem.textContent = localStorage.getItem('shopName') || 'اسم المحل';
  if (phoneElem) phoneElem.textContent = localStorage.getItem('shopPhone') || 'رقم الهاتف';
}

// --- 2.6 التحكم فـ القائمة الجانبية ---
function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  if (!sidebar || !overlay) return;
  sidebar.classList.toggle('open');
  overlay.classList.toggle('open');
}

function closeSidebar() {
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebarOverlay');
  if (sidebar) sidebar.classList.remove('open');
  if (overlay) overlay.classList.remove('open');
}

// --- 3. التاريخ والوقت ---
const today = new Date();
const dateString = today.toLocaleDateString('ar-MA');
const dateElement = document.getElementById("todayDate");
if (dateElement) dateElement.textContent = dateString;

// --- 4. دالات العرض والتحكم ---

// ✅ مُصححة: كتراكم الأرقام بدل ما تبدلها، وتتجاهل الصفر في البداية
function selectNumber(num, evt) {
  if (num === 0 && !selectedNumber) return;
  selectedNumber = (selectedNumber || 0) * 10 + num;

  // تحديث العرض المرئي للرقم المختار
  const display = document.getElementById("numberDisplay");
  if (display) display.textContent = selectedNumber;

  // تفعيل شكل الزر المضغوط بدون مسح تحديد الأزرار السابقة
  const e = evt || window.event;
  if (e && e.target) e.target.classList.add('selected');
}

// ✅ جديدة: لمسح الرقم المُركّب في حالة الغلط (زر ❌ أو "مسح")
function clearSelectedNumber() {
  selectedNumber = null;
  const display = document.getElementById("numberDisplay");
  if (display) display.textContent = "";
  document.querySelectorAll('.numbers button').forEach(btn => btn.classList.remove('selected'));
}

function createItemHTML(item) {
  const priceDisplay = item.byMeter ? `${item.pric}DH /متر` : `${item.pric}DH`;
  return `<div class="item-name">${item.name}</div>
          <div class="item-price">${priceDisplay}</div>`;
}

function renderItems(list) {
  const container = document.getElementById("itemsContainer");
  if (!container) return;
  container.innerHTML = "";
  list.forEach(item => {
    const div = document.createElement("div");
    div.className = "item";
    div.innerHTML = createItemHTML(item);
    div.onclick = () => item.byMeter ? addClothingByMeter(item.name, item.pric) : addClothing(item.name, item.pric);
    container.appendChild(div);
  });
}

function showCategory(cat) {
  currentCategory = cat;
  if (cat === 'm') currentList = TikitM;
  else if (cat === 's') currentList = TikitS;
  else if (cat === 'sb') currentList = TikitSB;
  const tabs = document.querySelectorAll(".tab");
  if (tabs.length > 0) {
    tabs.forEach(tab => tab.classList.remove("active"));
    if (cat === 'm') tabs[0].classList.add("active");
    else if (cat === 's') tabs[1].classList.add("active");
    else if (cat === 'sb') tabs[2].classList.add("active");
  }
  renderItems(currentList);
}

// --- 5. دالات العمليات ---
function addClothingByMeter(item, price) {
  let meters = parseFloat(prompt(`أدخل عدد الأمتار ل: ${item}`));
  if (isNaN(meters) || meters <= 0) {
    alert("⚠️ المرجو إدخال عدد أمتار صحيح!");
    return;
  }
  updateBill(item, price, meters, true, currentCategory);
}

function addClothing(item, price) {
  const quantity = selectedNumber || 1;
  updateBill(item, price, quantity, false, currentCategory);
  clearSelectedNumber(); // ✅ استعمال الدالة الموحدة بدل تكرار نفس السطرين
}

function updateBill(item, price, amount, isMeter, category = currentCategory) {
  const output = document.getElementById("output");
  if (!output) return;
  let lines = output.value.trim().split("\n").filter(l => l !== "");
  let updated = false;
  const unit = isMeter ? "متر " : "";

  const uniqueKey = `${category}|${item}`;

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes(`[${uniqueKey}]`)) {
      let parts = lines[i].split(" ");
      let oldAmount = parseFloat(parts[0]);
      let newAmount = +(oldAmount + amount).toFixed(2);
      let lineTotal = +(price * newAmount).toFixed(2);
      lines[i] = `${newAmount} ${unit}${item} [${uniqueKey}] ----------------->${lineTotal}`;
      updated = true;
      break;
    }
  }
  if (!updated) {
    let lineTotal = +(price * amount).toFixed(2);
    lines.push(`${amount} ${unit}${item} [${uniqueKey}] ----------------->${lineTotal}`);
  }
  output.value = lines.join("\n");
  totalPrice = +(totalPrice + price * amount).toFixed(2);
  const totalElem = document.getElementById("total");
  if (totalElem) totalElem.textContent = `المجموع: ${totalPrice} درهم`;
}

function clearAll() {
  const output = document.getElementById("output");
  const total = document.getElementById("total");
  const receiptId = document.getElementById("receiptId");
  if (output) output.value = "";
  if (total) total.textContent = "المجموع: 0 درهم";
  if (receiptId) receiptId.textContent = "----";
  totalPrice = 0;
  selectedPickupDate = null;
  clearSelectedNumber(); // ✅ موحّدة الآن، كتمسح selectedNumber والعرض والأزرار
  const whatsappNum = document.getElementById("whatsappNumber");
  const clientName = document.getElementById("nameclione");
  const fastWash = document.getElementById("fastWash");
  const paid = document.getElementById("paid");
  if (whatsappNum) whatsappNum.value = "";
  if (clientName) clientName.value = "";
  if (fastWash) fastWash.checked = false;
  if (paid) paid.checked = false;
  const banner = document.getElementById("pickupBanner");
  if (banner) banner.style.display = "none";
}

// --- 6. الإرسال والأرشفة ---
async function sendToWhatsapp() {
  const outputElem = document.getElementById("output");
  const numElem = document.getElementById("whatsappNumber");
  const nameElem = document.getElementById("nameclione");
  if (!outputElem || !numElem) return;
  let output = outputElem.value;
  const number = numElem.value.trim();
  const name = nameElem ? nameElem.value.trim() : "";
  const isFast = document.getElementById("fastWash")?.checked || false;
  const isPaid = document.getElementById("paid")?.checked || false;
  if (!number || !output) {
    alert("المرجو إدخال رقم واتساب واختيار الملابس أولاً.");
    return;
  }

  let lastId = parseInt(localStorage.getItem('lastReceiptId') || "0") + 1;
  let formattedId = lastId.toString().padStart(4, '0');
  const ridElem = document.getElementById("receiptId");
  if (ridElem) ridElem.textContent = formattedId;
  localStorage.setItem('lastReceiptId', lastId);

  const qrCode = (typeof EZWashQR !== 'undefined')
    ? EZWashQR.generateReceiptQRCode()
    : `EZW-ID-${formattedId}`;

  const dateISO = (typeof EZWashDB !== 'undefined')
    ? EZWashDB.toLocalDateISO()
    : new Date().toISOString().slice(0, 10);

  const receiptRecord = {
    id: formattedId, qrCode: qrCode, date: dateString, dateISO: dateISO, name: name,
    number: number, content: output, total: totalPrice,
    fast: isFast, paid: isPaid,
    pickupDate: selectedPickupDate || null,
    delivered: false
  };

  try {
    const db = await openDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(receiptRecord);
      tx.oncomplete = resolve;
      tx.onerror = reject;
    });
    if (isPaid && typeof EZWashDB !== 'undefined') {
      await EZWashDB.addIncomeEntry(db, receiptRecord, totalPrice, { dateISO, source: "new" });
    }
  } catch (err) { console.error("❌ فشل الحفظ:", err); }

  const cleanOutput = output.split('\n').map(line => {
    return line.replace(/\s\[.*?\]\s/, ' ');
  }).join('\n');

  let pickupLine = "";
  if (selectedPickupDate) {
    const d = new Date(selectedPickupDate);
    const formatted = d.toLocaleDateString('ar-MA', { weekday: 'long', day: 'numeric', month: 'long' });
    pickupLine = `\n📅 موعد الاستلام: ${formatted}`;
  }

  // ← استعمال اسم المحل ورقم الهاتف المحفوظين بدل النص الثابت
  const shopName = localStorage.getItem('shopName') || 'مصبنة البهجة';
  const shopPhone = localStorage.getItem('shopPhone') || '';
  const contactLine = shopPhone ? `\n📞 للتواصل: ${shopPhone}` : '';

  let receiptContent = `السلام عليكم ${shopName} ترحب بيكم 👋\nوصل رقم: ${formattedId}\nرمز الاستلام: ${qrCode}\nالتاريخ: ${dateString}\nالاسم: ${name}\n\n${cleanOutput}\n---------------------\n💰 المجموع: ${totalPrice} درهم${pickupLine}\n${isPaid ? "✅ تم الدفع" : ""}${contactLine}\nشكرا على ثقتكم 🙏`;
  let phone = (typeof EZWashQR !== 'undefined')
    ? EZWashQR.normalizePhoneMA(number)
    : (number.startsWith("0") ? "212" + number.substring(1) : (number.startsWith("212") ? number : "212" + number));
  const shortWaMessage = `السلام عليكم، شكراً على ثقتك 🙏`;
  const whatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(shortWaMessage)}`;
  const fallbackWhatsappUrl = `https://wa.me/${phone}?text=${encodeURIComponent(receiptContent)}`;

  clearAll();

  if (typeof EZWashQR !== 'undefined' && typeof qrcode === 'function') {
    try {
      await EZWashQR.openReceiptCardModal(receiptRecord, { whatsappUrl });
      return;
    } catch (err) {
      console.error("❌ تعذر توليد بطاقة QR:", err);
    }
  }
  window.open(fallbackWhatsappUrl, '_blank');
}

// --- 6.5 تعديل الوصل: حذف قطعة معينة أو تنقيص كميتها ---

// يحلل سطور الوصل ويحولها لمصفوفة أشياء يسهل التعامل معها
function parseBillLines() {
  const output = document.getElementById("output");
  if (!output) return [];
  const re = /^([\d.]+) (متر )?(.+) \[(.+?)\] ----------------->([\d.]+)$/;
  return output.value.trim().split("\n").filter(l => l !== "").map(line => {
    const m = line.match(re);
    if (!m) return null;
    const amount = parseFloat(m[1]);
    const subtotal = parseFloat(m[5]);
    return {
      amount,
      isMeter: !!m[2],
      itemName: m[3],
      uniqueKey: m[4],
      subtotal,
      unitPrice: subtotal / amount // ← ثمن الوحدة محسوب من السطر نفسه
    };
  }).filter(Boolean);
}

// يعيد بناء نص الوصل انطلاقا من مصفوفة الأشياء
function rebuildOutputFromItems(items) {
  const output = document.getElementById("output");
  if (!output) return;
  output.value = items.map(it => {
    const unit = it.isMeter ? "متر " : "";
    return `${it.amount} ${unit}${it.itemName} [${it.uniqueKey}] ----------------->${it.subtotal}`;
  }).join("\n");
}

// يعيد حساب المجموع الكلي انطلاقا من مصفوفة الأشياء
function recalcTotal(items) {
  totalPrice = +items.reduce((sum, it) => sum + it.subtotal, 0).toFixed(2);
  const totalElem = document.getElementById("total");
  if (totalElem) totalElem.textContent = `المجموع: ${totalPrice} درهم`;
}

// فتح نافذة تعديل الوصل
function openEditBillModal() {
  const items = parseBillLines();
  if (items.length === 0) {
    alert("⚠️ الوصل فارغ، ماكاين والو للتعديل.");
    return;
  }
  renderEditBillList(items);
  const modal = document.getElementById('editBillModal');
  if (modal) modal.style.display = 'flex';
}

function closeEditBillModal() {
  const modal = document.getElementById('editBillModal');
  if (modal) modal.style.display = 'none';
}

// يعرض لائحة القطع داخل نافذة التعديل، كل قطعة مع زر تنقيص وزر حذف كامل
function renderEditBillList(items) {
  const container = document.getElementById('editBillList');
  if (!container) return;
  container.innerHTML = '';
  items.forEach((it, index) => {
    const unitLabel = it.isMeter ? 'متر ' : '';
    const row = document.createElement('div');
    row.className = 'edit-bill-row';
    row.innerHTML = `
      <span class="edit-bill-name">${it.amount} ${unitLabel}${it.itemName}</span>
      <span class="edit-bill-price">${it.subtotal}DH</span>
      <div class="edit-bill-actions">
        <button onclick="decreaseItemQty(${index})" title="تنقيص وحدة واحدة">➖</button>
        <button onclick="deleteItemFully(${index})" title="حذف القطعة كاملة">🗑️</button>
      </div>
    `;
    container.appendChild(row);
  });
}

// تنقيص وحدة واحدة من قطعة معينة (لو وحدة واحدة باقية كتحذف كاملة)
function decreaseItemQty(index) {
  const items = parseBillLines();
  const it = items[index];
  if (!it) return;
  if (it.amount <= 1) {
    items.splice(index, 1);
  } else {
    it.amount -= 1;
    it.subtotal = +(it.unitPrice * it.amount).toFixed(2);
  }
  rebuildOutputFromItems(items);
  recalcTotal(items);
  if (items.length === 0) closeEditBillModal();
  else renderEditBillList(items);
}

// حذف قطعة معينة بالكامل من الوصل بغض النظر عن الكمية
function deleteItemFully(index) {
  const items = parseBillLines();
  if (!items[index]) return;
  items.splice(index, 1);
  rebuildOutputFromItems(items);
  recalcTotal(items);
  if (items.length === 0) closeEditBillModal();
  else renderEditBillList(items);
}

// --- 7. الموعد: فتح وإغلاق وتأكيد ---
function openPickupModal() {
  const output = document.getElementById('output');
  if (!output || !output.value.trim()) {
    alert('⚠️ المرجو اختيار الملابس أولاً.');
    return;
  }
  const container = document.getElementById('quickDaysBtns');
  container.innerHTML = '';
  const labels = ['غدًا', 'بعد غد', '3 أيام', '4 أيام', '5 أيام', 'أسبوع'];
  labels.forEach((lbl, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i + 1);
    const val = d.toISOString().split('T')[0];
    const btn = document.createElement('button');
    btn.className = 'qday-btn';
    btn.textContent = lbl;
    btn.onclick = () => {
      document.querySelectorAll('.qday-btn').forEach(b => b.classList.remove('selected'));
      btn.classList.add('selected');
      document.getElementById('customDate').value = val;
    };
    container.appendChild(btn);
  });
  const minDate = new Date().toISOString().split('T')[0];
  document.getElementById('customDate').min = minDate;
  if (selectedPickupDate) document.getElementById('customDate').value = selectedPickupDate;
  document.getElementById('pickupModal').style.display = 'flex';
}

function closePickupModal() {
  document.getElementById('pickupModal').style.display = 'none';
}

function confirmPickup() {
  const val = document.getElementById('customDate').value;
  if (!val) { alert('⚠️ اختر تاريخًا.'); return; }
  selectedPickupDate = val;
  const d = new Date(val);
  const formatted = d.toLocaleDateString('ar-MA', { weekday: 'long', day: 'numeric', month: 'long' });
  document.getElementById('bannerText').textContent = `📅 موعد الاستلام: ${formatted}`;
  document.getElementById('pickupBanner').style.display = 'flex';
  closePickupModal();
}

function clearPickup() {
  selectedPickupDate = null;
  document.getElementById('pickupBanner').style.display = 'none';
}

// --- 8. دالات التنقل ---
function showScanner() { window.location.href = 'scanner.html'; }
function showReceipts() { window.location.href = 'receipts.html'; }
function showRecei() { window.location.href = 'items.html'; }
function showIncome() { window.location.href = 'income.html'; }
function stats() { window.location.href = 'stats.html'; }
function showPickup() { window.location.href = 'pickup.html'; }

// --- 9. جلب الأثمنة من قاعدة البيانات عند التشغيل ---
async function loadPricesFromDB() {
  try {
    const db = await openDB();
    const tx = db.transaction("itemsStore", "readonly");
    const store = tx.objectStore("itemsStore");
    const reqM = store.get("m");
    const reqS = store.get("s");
    const reqSB = store.get("sb");
    reqM.onsuccess = () => { if (reqM.result) TikitM = reqM.result.data; };
    reqS.onsuccess = () => { if (reqS.result) TikitS = reqS.result.data; };
    reqSB.onsuccess = () => {
      if (reqSB.result) TikitSB = reqSB.result.data;
      if (document.getElementById("itemsContainer")) showCategory('m');
    };
  } catch (err) {
    console.warn("استخدام الأثمنة الافتراضية:", err);
    if (document.getElementById("itemsContainer")) showCategory('m');
  }
}

// --- 10. تشغيل التطبيق ---
window.addEventListener('load', () => {
  if (document.getElementById("itemsContainer")) {
    checkFirstTimeSetup(); // ← يفتح نافذة الإعدادات أول مرة فقط
    loadPricesFromDB();
    if (typeof EZWashQR !== 'undefined') {
      EZWashQR.setupGlobalScannerListener((code) => {
        window.location.href = `scanner.html?code=${encodeURIComponent(code)}`;
      });
    }
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(err => console.log('SW failed', err));
    }
  }
});
