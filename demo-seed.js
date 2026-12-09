(function () {
"use strict";
const SEED_KEY = "mar3y_demo_test_seed_v1";
const DEMO_USER = "demo";
const DEMO_PASSWORD = "Mar3yDemo2026!";

function ensureFundingValidator() {
  if (window.PartnerFundingValidation) return Promise.resolve(window.PartnerFundingValidation);
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "./js/partner-funding-validation.js";
    script.onload = () => window.PartnerFundingValidation
      ? resolve(window.PartnerFundingValidation)
      : reject(new Error("Partner funding validator did not initialize."));
    script.onerror = () => reject(new Error("Could not load partner funding validator."));
    document.head.appendChild(script);
  });
}

async function seedDemo() {
  if (localStorage.getItem(SEED_KEY) === "complete") return;
  const authService = window.AuthService;
  const txService = window.TxService;
  const app = window.App;
  const missing = [!window.DB && "DB", !authService && "AuthService", !txService && "TxService", !app && "App"].filter(Boolean);
  if (missing.length) throw new Error("Demo prerequisites are missing: " + missing.join(", ") + ".");
  const fundingValidator = await ensureFundingValidator();

  DB.settings.farmName = "Mar3y Poultry Farm — DEMO";
  DB.settings.currency = "EGP";
  DB.settings.shedCapacityBirds = 1500;
  DB.settings.managementRatePct = 25;
  DB.settings.cloudWebhookUrl = "";
  DB.settings.cloudBackupToken = "";
  DB.settings.cloudAutoSync = false;
  DB.settings.lastCloudSync = "";

  if (!(DB.users || []).length) {
    const created = await authService.createLocalOwner("Demo Owner", DEMO_USER, DEMO_PASSWORD);
    if (!created.ok) throw new Error(created.error || "Could not create demo owner.");
  } else {
    authService.currentUser = DB.users[0];
    localStorage.setItem("mar3y_demo_test_session", DB.users[0].id);
  }

  const cashId = (DB.treasuries[0] || {}).id;
  if (!cashId) throw new Error("Demo cash account is missing.");

  const partners = [
    { id: "DEMO-P-1", name: "الشريك الأول — تجريبي", phone: "", ownershipPct: null, profitSharePct: null, manualPct: null },
    { id: "DEMO-P-2", name: "الشريك الثاني — تجريبي", phone: "", ownershipPct: null, profitSharePct: null, manualPct: null },
    { id: "DEMO-P-3", name: "الشريك الثالث — تجريبي", phone: "", ownershipPct: null, profitSharePct: null, manualPct: null },
    { id: "DEMO-MANAGER", name: "الشريك الرابع — المدير", phone: "", ownershipPct: null, profitSharePct: null, manualPct: null }
  ];
  const demoPartnerIds = new Set(partners.map(partner => partner.id));
  const previousDemoFunding = (DB.partnerTx || []).filter(tx =>
    demoPartnerIds.has(String(tx.partnerId)) && ["capex", "opex"].includes(String(tx.capitalClass || "").toLowerCase())
  );
  if (previousDemoFunding.length) {
    throw new Error("Partial demo funding already exists. Refusing to add the same synthetic payments again.");
  }
  DB.partners = partners;

  // This sample scenario funds CAPEX and OPEX equally across four partners.
  // Therefore the manager pays 25%; the other three share the remaining 75%.
  // This is sample data only, not a rule that other projects must split equally.
  // The separate 25% management allocation is calculated from positive net profit.
  for (const p of partners) {
    txService.savePartnerTx({
      date: "2026-09-25", partnerId: p.id, type: "إيداع رأس مال",
      capitalClass: "capex", amount: 25000, accountMethod: "نقدي (خزنة)",
      accountId: cashId, notes: "مساهمة تأسيس وإنشاءات تجريبية — 25%"
    });
  }
  TxService.saveExpense({
    date: "2026-09-26", category: "إنشاءات وتجهيزات", description: "تجهيز العنبر والمعدات — تجريبي",
    amount: 100000, isCapex: true, paymentMethod: "نقدي (خزنة)", accountId: cashId
  });

  for (const p of partners) {
    TxService.savePartnerTx({
      date: "2026-10-01", partnerId: p.id, type: "إيداع رأس مال",
      capitalClass: "opex", amount: 36625, accountMethod: "نقدي (خزنة)",
      accountId: cashId, notes: "تمويل مصروفات التشغيل للدورة التجريبية — 25%"
    });
  }

  const fundingTransactions = (DB.partnerTx || []).filter(tx =>
    demoPartnerIds.has(String(tx.partnerId)) && ["capex", "opex"].includes(String(tx.capitalClass || "").toLowerCase())
  );
  fundingValidator.validateFunding({
    partners,
    transactions: fundingTransactions,
    managerPartnerId: "DEMO-MANAGER",
    expectedTotals: { capex: 100000, opex: 146500 }
  });

  const supplier = TxService.saveParty("supplier", { name: "مورد الأعلاف — تجريبي", notes: "بيانات افتراضية" });
  const feed = {
    id: "DEMO-FEED-01", name: "علف نامي تجريبي 25%", category: "أعلاف",
    unit: "كيلو", unitCost: 25, openingQty: 0, openingUnitCost: 25,
    warehouseId: "WH-1", minQty: 300, qty: 0
  };
  DB.items = [feed];

  const cycle = TxService.saveCycle({
    name: "دورة تجريبية — 1,000 كتكوت", breed: "كب (Cobb 500)",
    startDate: "2026-10-01", endDate: "2026-11-05",
    plannedBirds: 1000, initialCount: 1000, chickPrice: 0, allocatedRent: 0
  });

  TxService.saveExpense({
    date: "2026-10-01", cycleId: cycle.id, category: "شراء كتاكيت",
    description: "شراء 1,000 كتكوت — تكلفة تجريبية", amount: 20000,
    paymentMethod: "نقدي (خزنة)", accountId: cashId
  });

  TxService.savePurchase({
    date: "2026-10-01", supplierId: supplier.id, cycleId: cycle.id,
    warehouseId: "WH-1",
    items: [{ itemId: feed.id, warehouseId: "WH-1", qty: 4500, unitPrice: 25 }],
    paid: 112500, paymentMethod: "نقدي (خزنة)", accountId: cashId,
    notes: "شراء علف للدورة التجريبية — 4,500 كجم"
  });

  const mortalities = { 2:1, 5:1, 9:2, 12:1, 15:1, 18:1, 21:2, 24:1, 27:1, 30:2, 33:1, 35:2, 36:4 };
  const start = new Date("2026-10-01T12:00:00");
  const rawFeed = Array.from({ length: 36 }, (_, i) => 40 + 140 * i / 35);
  const scale = 3960 / rawFeed.reduce((a, b) => a + b, 0);
  for (let day = 1; day <= 36; day++) {
    const date = new Date(start);
    date.setDate(start.getDate() + day - 1);
    const dateText = date.toISOString().slice(0, 10);
    const feedKg = Math.round(rawFeed[day - 1] * scale * 100) / 100;
    const standard = ProductionEngine.getStandardRow("كب (Cobb 500)", day);
    TxService.saveDailyLog(cycle.id, {
      date: dateText, mortality: mortalities[day] || 0, feedKg,
      feedItemId: feed.id, warehouseId: "WH-1",
      avgWeightG: day === 36 ? 2400 : standard.weightG,
      tempC: day < 10 ? 32 : 26, humidity: 60,
      medicineNotes: day === 7 ? "تحصين تجريبي — نيوكاسل" : day === 14 ? "تحصين تجريبي — جمبورو" : "",
      notes: "سجل يومي تجريبي — بيانات غير حقيقية"
    });
  }

  [
    ["2026-10-03", "أدوية وتحصينات", "أدوية وتحصينات الدورة", 5000],
    ["2026-10-05", "كهرباء وتدفئة (غاز/سولار)", "كهرباء وتدفئة", 4000],
    ["2026-10-06", "نشارة وفرشة", "نشارة وفرشة العنبر", 2000]
  ].forEach(([date, category, description, amount]) => TxService.saveExpense({
    date, cycleId: cycle.id, category, description, amount,
    paymentMethod: "نقدي (خزنة)", accountId: cashId
  }));

  TxService.saveDailyLabor({
    date: "2026-10-15", workerName: "عمالة العنبر — تجريبي",
    cycleId: cycle.id, days: 10, dailyRate: 300,
    paymentMethod: "نقدي (خزنة)", accountId: cashId,
    notes: "تكلفة عمالة تجريبية"
  });

  TxService.saveSale({
    date: "2026-11-05", cycleId: cycle.id, customerId: "",
    birdsCount: 980, totalWeightKg: 2352, pricePerKg: 65, paid: 152880,
    paymentMethod: "نقدي (خزنة)", accountId: cashId,
    notes: "بيع الطيور المتبقية — بيانات تجريبية"
  });

  TxService.saveCycle({ id: cycle.id, status: "مغلقة", endDate: "2026-11-05" });
  DB.settings.demoMode = true;
  DB.settings.demoNotice = "بيانات تجريبية بالكامل — لا تستخدمها في محاسبة فعلية.";
  if (!StorageEngine.save(DB, { skipCloud: true })) throw new Error("Could not persist demo data locally.");
  localStorage.setItem(SEED_KEY, "complete");
  app.enterApp();
  if (window.UI && UI.toast) UI.toast("تم تحميل بيانات المزرعة التجريبية بنجاح.", "success");
}

const originalInit = window.App.init.bind(window.App);
window.App.init = async function () {
  await originalInit();
  if (new URLSearchParams(location.search).get("demo") !== "1") return;
  try { await seedDemo(); }
  catch (error) {
    console.error("Demo seed failed:", error);
    const box = document.getElementById("login-error");
    if (box) {
      box.textContent = "تعذر تحميل البيانات التجريبية: " + (error.message || error);
      box.style.display = "flex";
    }
  }
};
})();