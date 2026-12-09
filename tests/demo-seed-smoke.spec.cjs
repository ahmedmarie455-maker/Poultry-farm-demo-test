const { test, expect } = require("@playwright/test");

test("demo boots with isolated synthetic full-cycle data", async ({ page }) => {
  const pageErrors = [];
  const consoleErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("console", message => { if (message.type() === "error") consoleErrors.push(message.text()); });
  await page.goto("/?demo=1", { waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForTimeout(8000);

  const state = await page.evaluate(() => ({
    seed: localStorage.getItem("mar3y_demo_test_seed_v1"),
    storageKey: localStorage.getItem("mar3y_demo_test_db") !== null,
    legacyStorage: localStorage.getItem("mar3y_erp_v7_db") !== null,
    cloudUrl: window.DB?.settings?.cloudWebhookUrl || "",
    cloudToken: window.DB?.settings?.cloudBackupToken || "",
    demoMode: window.DB?.settings?.demoMode,
    managementRatePct: window.DB?.settings?.managementRatePct,
    partners: window.DB?.partners?.length || 0,
    partnerTx: window.DB?.partnerTx?.length || 0,
    fundingValidatorPresent: !!window.PartnerFundingValidation,
    capexContributions: (window.DB?.partnerTx || []).filter(x => x.capitalClass === "capex").reduce((s, x) => s + Number(x.amount || 0), 0),
    opexContributions: (window.DB?.partnerTx || []).filter(x => x.capitalClass === "opex").reduce((s, x) => s + Number(x.amount || 0), 0),
    managerCapexContributions: (window.DB?.partnerTx || []).filter(x => x.partnerId === "DEMO-MANAGER" && x.capitalClass === "capex").reduce((s, x) => s + Number(x.amount || 0), 0),
    managerOpexContributions: (window.DB?.partnerTx || []).filter(x => x.partnerId === "DEMO-MANAGER" && x.capitalClass === "opex").reduce((s, x) => s + Number(x.amount || 0), 0),
    duplicateFundingPayments: (() => {
      const rows = (window.DB?.partnerTx || []).filter(x => ["capex", "opex"].includes(String(x.capitalClass || "").toLowerCase()));
      const keys = rows.map(x => [x.partnerId, x.capitalClass, x.date, Number(x.amount || 0).toFixed(2), x.type].join("|"));
      return keys.length - new Set(keys).size;
    })(),
    cycles: (window.DB?.cycles || []).map(c => ({
      status: c.status, logs: (c.logs || []).length, initialCount: c.initialCount,
      snapshot: !!c.profitAllocationSnapshot,
      managementRatePct: c.profitAllocationSnapshot?.managementRatePct,
      managementAllocation: c.profitAllocationSnapshot?.managementAllocation,
      netProfit: c.profitAllocationSnapshot?.netProfit,
      residualProfit: c.profitAllocationSnapshot?.residualProfit
    })),
    sales: window.DB?.sales?.length || 0,
    feedPurchase: (window.DB?.purchases || []).reduce((s, p) => s + Number(p.total || 0), 0),
    capexExpenses: (window.DB?.expenses || []).filter(x => x.isCapex).reduce((s, x) => s + Number(x.amount || 0), 0),
    opexExpenses: (window.DB?.expenses || []).filter(x => !x.isCapex).reduce((s, x) => s + Number(x.amount || 0), 0)
      + (window.DB?.purchases || []).reduce((s, x) => s + Number(x.total || 0), 0)
      + (window.DB?.dailyLabor || []).reduce((s, x) => s + Number(x.total || (Number(x.days || 0) * Number(x.dailyRate || 0))), 0),
    loginError: document.getElementById("login-error")?.innerText || "",
    bodyText: document.body.innerText.slice(0, 700)
  }));
  console.log("DEMO_SMOKE_DEBUG", JSON.stringify({ state, pageErrors, consoleErrors }));

  expect(state.seed, JSON.stringify({ state, pageErrors, consoleErrors })).toBe("complete");
  expect(state.storageKey).toBe(true);
  expect(state.legacyStorage).toBe(false);
  expect(state.cloudUrl).toBe("");
  expect(state.cloudToken).toBe("");
  expect(state.demoMode).toBe(true);
  expect(state.managementRatePct).toBe(25);
  expect(state.partners).toBe(4);
  expect(state.partnerTx).toBe(8);
  expect(state.fundingValidatorPresent).toBe(true);
  expect(state.capexContributions).toBe(100000);
  expect(state.opexContributions).toBe(146500);
  expect(state.opexContributions).toBe(state.opexExpenses);
  expect(state.managerCapexContributions).toBe(25000);
  expect(state.managerOpexContributions).toBe(36625);
  expect(state.managerCapexContributions / state.capexContributions * 100).toBe(25);
  expect(state.managerOpexContributions / state.opexContributions * 100).toBe(25);
  expect(state.duplicateFundingPayments).toBe(0);
  expect(state.cycles).toHaveLength(1);
  expect(state.cycles[0].status).toBe("مغلقة");
  expect(state.cycles[0].logs).toBe(36);
  expect(state.cycles[0].initialCount).toBe(1000);
  expect(state.cycles[0].snapshot).toBe(true);
  expect(state.cycles[0].managementRatePct).toBe(25);
  const eligibleProfit = Math.max(0, state.cycles[0].netProfit);
  expect(state.cycles[0].managementAllocation).toBe(Math.round(eligibleProfit * 0.25 * 100) / 100);
  expect(state.cycles[0].residualProfit).toBe(Math.round((eligibleProfit - state.cycles[0].managementAllocation) * 100) / 100);
  expect(state.sales).toBe(1);
  expect(state.feedPurchase).toBe(112500);
  expect(state.capexExpenses).toBe(100000);
  expect(pageErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);

  await page.reload({ waitUntil: "domcontentloaded", timeout: 45000 });
  await page.waitForTimeout(1500);
  const afterReload = await page.evaluate(() => ({
    seed: localStorage.getItem("mar3y_demo_test_seed_v1"),
    partnerTx: (window.DB?.partnerTx || []).length,
    fundingReceipts: [...(window.DB?.treasuryTx || []), ...(window.DB?.bankTx || [])]
      .filter(tx => tx.refType === "partnerTx").length
  }));
  expect(afterReload.seed).toBe("complete");
  expect(afterReload.partnerTx).toBe(8);
  expect(afterReload.fundingReceipts).toBe(8);
});
