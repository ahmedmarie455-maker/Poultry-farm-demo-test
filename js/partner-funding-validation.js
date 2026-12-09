(function (root, factory) {
  const api = factory();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.PartnerFundingValidation = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function money(value, label) {
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0) throw new TypeError(label + " must be a positive finite amount");
    return Math.round((number + Number.EPSILON) * 100) / 100;
  }

  function validateFunding(input) {
    const args = input || {};
    const partners = Array.isArray(args.partners) ? args.partners : [];
    const transactions = Array.isArray(args.transactions) ? args.transactions : [];
    const cashTransactions = Array.isArray(args.cashTransactions)
      ? args.cashTransactions
      : (typeof globalThis !== "undefined" && globalThis.DB
        ? [...(globalThis.DB.treasuryTx || []), ...(globalThis.DB.bankTx || [])]
        : []);
    const managerId = String(args.managerPartnerId || "");
    const expected = args.expectedTotals || {};
    if (!managerId || !partners.some(p => String(p.id) === managerId)) throw new Error("A valid manager partner is required.");

    const partnerIds = new Set(partners.map(p => String(p.id)));
    if (partnerIds.size !== partners.length) throw new Error("Duplicate partner IDs are not allowed.");

    const seenIds = new Set();
    const seenPayments = new Set();
    const totals = { capex: 0, opex: 0 };
    const managerTotals = { capex: 0, opex: 0 };

    for (const [index, tx] of transactions.entries()) {
      const partnerId = String(tx.partnerId || "");
      const capitalClass = String(tx.capitalClass || "").toLowerCase();
      if (!partnerIds.has(partnerId)) throw new Error("Funding transaction references an unknown partner at index " + index + ".");
      if (capitalClass !== "capex" && capitalClass !== "opex") throw new Error("Funding transaction has an invalid capital class at index " + index + ".");
      if (tx.type !== "إيداع رأس مال") throw new Error("Funding transaction must be a capital contribution at index " + index + ".");
      const amount = money(tx.amount, "transactions[" + index + "].amount");
      if (!tx.accountMethod || !tx.accountId) throw new Error("Funding contribution is missing its paid account at index " + index + ".");
      if (!tx.id) throw new Error("Funding contribution is missing its transaction ID at index " + index + ".");
      const linkedCash = cashTransactions.filter(effect => effect.refType === "partnerTx" && String(effect.refId) === String(tx.id));
      if (linkedCash.length !== 1 || linkedCash[0].type !== "وارد" ||
          Math.abs(Number(linkedCash[0].amount) - amount) > 0.01) {
        throw new Error("Funding contribution " + tx.id + " must have exactly one matching paid cash/bank receipt.");
      }
      if (tx.id != null && String(tx.id)) {
        const id = String(tx.id);
        if (seenIds.has(id)) throw new Error("Duplicate funding transaction ID: " + id);
        seenIds.add(id);
      }
      const paymentKey = [partnerId, capitalClass, String(tx.date || ""), amount.toFixed(2), String(tx.type)].join("|");
      if (seenPayments.has(paymentKey)) throw new Error("Duplicate funding payment detected for partner " + partnerId + " (" + capitalClass + ").");
      seenPayments.add(paymentKey);
      totals[capitalClass] = Math.round((totals[capitalClass] + amount + Number.EPSILON) * 100) / 100;
      if (partnerId === managerId) managerTotals[capitalClass] = Math.round((managerTotals[capitalClass] + amount + Number.EPSILON) * 100) / 100;
    }

    for (const capitalClass of ["capex", "opex"]) {
      const expectedTotal = money(expected[capitalClass], "expectedTotals." + capitalClass);
      if (Math.abs(totals[capitalClass] - expectedTotal) > 0.01) {
        throw new Error(capitalClass.toUpperCase() + " funding total mismatch: expected " + expectedTotal + ", got " + totals[capitalClass] + ".");
      }
      const expectedManagerAmount = Math.round((expectedTotal * 0.25 + Number.EPSILON) * 100) / 100;
      if (Math.abs(managerTotals[capitalClass] - expectedManagerAmount) > 0.01) {
        throw new Error("Manager " + capitalClass.toUpperCase() + " contribution must equal 25% (" + expectedManagerAmount + "), got " + managerTotals[capitalClass] + ".");
      }
    }

    return {
      totals,
      managerTotals,
      managerPct: {
        capex: Math.round(managerTotals.capex / totals.capex * 10000) / 100,
        opex: Math.round(managerTotals.opex / totals.opex * 10000) / 100
      },
      transactionCount: transactions.length,
      linkedReceiptCount: transactions.length,
      uniquePaymentCount: seenPayments.size
    };
  }

  return Object.freeze({ validateFunding });
});
