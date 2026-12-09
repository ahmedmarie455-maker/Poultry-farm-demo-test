const test = require("node:test");
const assert = require("node:assert/strict");
const { validateFunding } = require("../js/partner-funding-validation.js");
const PartnerAllocationEngine = require("../js/partner-allocation-engine.js");

const partners = [
  { id: "P1", name: "Partner 1" },
  { id: "P2", name: "Partner 2" },
  { id: "P3", name: "Partner 3" },
  { id: "MGR", name: "Manager" }
];

function tx(id, partnerId, capitalClass, amount, date) {
  return { id, partnerId, capitalClass, amount, date: date || (capitalClass === "capex" ? "2026-09-25" : "2026-10-01"), type: "إيداع رأس مال", accountMethod: "نقدي (خزنة)", accountId: "CASH-1" };
}

function validTransactions() {
  return [
    tx("c1", "P1", "capex", 25000), tx("c2", "P2", "capex", 25000),
    tx("c3", "P3", "capex", 25000), tx("cm", "MGR", "capex", 25000),
    tx("o1", "P1", "opex", 36625), tx("o2", "P2", "opex", 36625),
    tx("o3", "P3", "opex", 36625), tx("om", "MGR", "opex", 36625)
  ];
}

const input = transactions => ({
  partners,
  transactions,
  cashTransactions: transactions.map(row => ({
    id: "receipt-" + row.id, refType: "partnerTx", refId: row.id,
    type: "وارد", amount: row.amount, date: row.date
  })),
  managerPartnerId: "MGR",
  expectedTotals: { capex: 100000, opex: 146500 }
});

test("accepts exact CAPEX and OPEX totals with manager funding 25% of each", () => {
  const result = validateFunding(input(validTransactions()));
  assert.deepEqual(result.totals, { capex: 100000, opex: 146500 });
  assert.deepEqual(result.managerTotals, { capex: 25000, opex: 36625 });
  assert.deepEqual(result.managerPct, { capex: 25, opex: 25 });
  assert.equal(result.transactionCount, 8);
  assert.equal(result.uniquePaymentCount, 8);
  assert.equal(result.linkedReceiptCount, 8);
});

test("rejects manager CAPEX contribution below 25%", () => {
  const rows = validTransactions();
  rows[3] = tx("cm", "MGR", "capex", 24999);
  rows[0] = tx("c1", "P1", "capex", 25001);
  assert.throws(() => validateFunding(input(rows)), /CAPEX contribution must equal 25%/);
});

test("rejects manager OPEX contribution below 25%", () => {
  const rows = validTransactions();
  rows[7] = tx("om", "MGR", "opex", 36624);
  rows[4] = tx("o1", "P1", "opex", 36626);
  assert.throws(() => validateFunding(input(rows)), /OPEX contribution must equal 25%/);
});

test("rejects duplicate transaction IDs", () => {
  const rows = validTransactions();
  rows[7].id = rows[0].id;
  const payload = input(rows);
  payload.cashTransactions = payload.cashTransactions.filter((receipt, index) => index !== 7);
  assert.throws(() => validateFunding(payload), /Duplicate funding transaction ID/);
});

test("rejects duplicate logical payments even when IDs differ", () => {
  const rows = validTransactions();
  rows.push({ ...rows[0], id: "different-id" });
  assert.throws(() => validateFunding(input(rows)), /Duplicate funding payment detected/);
});

test("rejects unknown partners and invalid capital classes", () => {
  const unknownPartner = validTransactions();
  unknownPartner[0] = tx("c1", "NOT-A-PARTNER", "capex", 25000);
  assert.throws(() => validateFunding(input(unknownPartner)), /unknown partner/);

  const invalidClass = validTransactions();
  invalidClass[0] = tx("c1", "P1", "other", 25000);
  assert.throws(() => validateFunding(input(invalidClass)), /invalid capital class/);
});

test("rejects non-capital, zero, negative, and non-finite contributions", () => {
  const wrongType = validTransactions();
  wrongType[0].type = "مصروف";
  assert.throws(() => validateFunding(input(wrongType)), /must be a capital contribution/);

  for (const amount of [0, -1, NaN, Infinity]) {
    const rows = validTransactions();
    rows[0].amount = amount;
    assert.throws(() => validateFunding(input(rows)), /positive finite amount/);
  }
});

test("rejects incorrect funding totals even when manager percentage is correct", () => {
  const rows = validTransactions();
  rows[0].amount = 26000;
  assert.throws(() => validateFunding(input(rows)), /CAPEX funding total mismatch/);
});

test("requires an identified manager present in the partner list", () => {
  assert.throws(() => validateFunding({ ...input(validTransactions()), managerPartnerId: "missing" }), /valid manager partner/);
});

test("rejects a contribution without its matching paid cash receipt", () => {
  const payload = input(validTransactions());
  payload.cashTransactions.pop();
  assert.throws(() => validateFunding(payload), /exactly one matching paid cash\/bank receipt/);
});

test("rejects duplicated cash receipts for a single contribution", () => {
  const payload = input(validTransactions());
  payload.cashTransactions.push({ ...payload.cashTransactions[0], id: "duplicate-receipt" });
  assert.throws(() => validateFunding(payload), /exactly one matching paid cash\/bank receipt/);
});

test("rejects a contribution without an account method or account ID", () => {
  const rows = validTransactions();
  rows[0].accountId = "";
  assert.throws(() => validateFunding(input(rows)), /missing its paid account/);
});

test("keeps the manager fee separate and distributes the residual by actual capital balances", () => {
  const result = PartnerAllocationEngine.calculateByCapital({
    netProfit: 100000,
    managementRatePct: 25,
    partners: [
      { partnerId: "P1", closingCapitalBalance: 50000 },
      { partnerId: "P2", closingCapitalBalance: 25000 },
      { partnerId: "P3", closingCapitalBalance: 25000 },
      { partnerId: "MGR", closingCapitalBalance: 25000 }
    ]
  });
  assert.equal(result.managementAllocation, 25000);
  assert.equal(result.residualProfit, 75000);
  assert.equal(result.totalPartnerAllocation, 75000);
  assert.equal(result.capitalPercentages.find(row => row.partnerId === "P1").allocation, 30000);
  assert.equal(result.capitalPercentages.find(row => row.partnerId === "MGR").allocation, 15000);
});

test("does not pay a management fee or partner distribution on non-positive profit", () => {
  const result = PartnerAllocationEngine.calculateByCapital({
    netProfit: -1000,
    managementRatePct: 25,
    partners: [{ partnerId: "MGR", closingCapitalBalance: 25000 }]
  });
  assert.equal(result.managementAllocation, 0);
  assert.equal(result.totalPartnerAllocation, 0);
  assert.equal(result.isDistributable, false);
});

test("uses the live demo database receipts when the seed calls the validator without an explicit receipt list", () => {
  const payload = input(validTransactions());
  const previousDB = globalThis.DB;
  globalThis.DB = {
    treasuryTx: payload.cashTransactions,
    bankTx: []
  };
  try {
    const result = validateFunding({
      partners: payload.partners,
      transactions: payload.transactions,
      managerPartnerId: payload.managerPartnerId,
      expectedTotals: payload.expectedTotals
    });
    assert.equal(result.linkedReceiptCount, 8);
  } finally {
    if (previousDB === undefined) delete globalThis.DB;
    else globalThis.DB = previousDB;
  }
});
