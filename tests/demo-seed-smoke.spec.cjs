const { test, expect } = require("@playwright/test");

test("demo boots with isolated synthetic full-cycle data", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.goto("/?demo=1");
  await expect.poll(async () => page.evaluate(() => localStorage.getItem("mar3y_demo_test_seed_v1")), { timeout: 60000 }).toBe("complete");

  const state = await page.evaluate(() => ({
    storageKey: localStorage.getItem("mar3y_demo_test_db") !== null,
    legacyStorage: localStorage.getItem("mar3y_erp_v7_db") !== null,
    cloudUrl: DB.settings.cloudWebhookUrl || "",
    cloudToken: DB.settings.cloudBackupToken || "",
    demoMode: DB.settings.demoMode,
    partners: DB.partners.length,
    partnerTx: DB.partnerTx.length,
    capexContributions: DB.partnerTx.filter(x => x.capitalClass === "capex").reduce((s, x) => s + Number(x.amount || 0), 0),
    opexContributions: DB.partnerTx.filter(x => x.capitalClass === "opex").reduce((s, x) => s + Number(x.amount || 0), 0),
    cycles: DB.cycles.map(c => ({ status: c.status, logs: (c.logs || []).length, initialCount: c.initialCount, snapshot: !!c.profitAllocationSnapshot })),
    sales: DB.sales.length,
    feedPurchase: DB.purchases.reduce((s, p) => s + Number(p.total || 0), 0),
    capexExpenses: DB.expenses.filter(x => x.isCapex).reduce((s, x) => s + Number(x.amount || 0), 0)
  }));

  expect(state.storageKey).toBe(true);
  expect(state.legacyStorage).toBe(false);
  expect(state.cloudUrl).toBe("");
  expect(state.cloudToken).toBe("");
  expect(state.demoMode).toBe(true);
  expect(state.partners).toBe(4);
  expect(state.partnerTx).toBe(8);
  expect(state.capexContributions).toBe(100000);
  expect(state.opexContributions).toBe(150000);
  expect(state.cycles).toHaveLength(1);
  expect(state.cycles[0].status).toBe("مغلقة");
  expect(state.cycles[0].logs).toBe(36);
  expect(state.cycles[0].initialCount).toBe(1000);
  expect(state.cycles[0].snapshot).toBe(true);
  expect(state.sales).toBe(1);
  expect(state.feedPurchase).toBe(112500);
  expect(state.capexExpenses).toBe(100000);
  expect(pageErrors).toEqual([]);
});
