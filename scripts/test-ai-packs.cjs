// Run with node --test scripts/test-ai-packs.cjs. Never contacts Razorpay or a database.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require("typescript");
const fs = require("node:fs");
const path = require("node:path");

function load(name, imports = {}) {
  const file = path.join(__dirname, "../src/lib/payments", name + ".ts");
  const { outputText } = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  new Function("exports", "require", outputText)(exports, key => {
    assert.ok(key in imports, "Unexpected import " + key);
    return imports[key];
  });
  return exports;
}

const plans = load("razorpay-plans");
const { AI_TOOLS, purchasedAccess, ownsPlan, RAZORPAY_PLANS } = plans;

test("one-time packs, bundle and previous purchases", () => {
  assert.equal(RAZORPAY_PLANS.combo.amountPaise, 5900);
  assert.deepEqual(plans.toolIds.map(id => AI_TOOLS[id].limit), [4, 2, 10, 5]);
  const all = {};
  for (const id of plans.toolIds) {
    assert.equal(RAZORPAY_PLANS[id].amountPaise, 1900);
    const single = purchasedAccess(id, 1900, "INR");
    assert.deepEqual(single, { [AI_TOOLS[id].unlocked]: true });
    assert.ok(!ownsPlan(single, "combo"));
    Object.assign(all, single);
  }
  assert.deepEqual(purchasedAccess("combo", 5900, "INR"), all);
  assert.ok(ownsPlan(all, "combo"));
  assert.deepEqual(purchasedAccess("combo", 2900, "INR"), {hasUnlockedTenQuestions:true, hasUnlockedResume:true});
  assert.throws(() => purchasedAccess("combo", 1900, "INR"));
  assert.throws(() => purchasedAccess("pdf", 1900, "USD"));
});

for (const id of plans.toolIds) test(id + " enforces the final slot, refunds failures and honors ownership", async () => {
  const { used, limit, unlocked } = AI_TOOLS[id];
  const row = { [used]: limit - 1, [unlocked]: false };
  const db = { profile: {
    upsert: async () => ({ ...row }),
    updateManyAndReturn: async ({where, data}) => {
      if (row[used] >= where[used].lt) return [];
      row[used] += data[used].increment;
      return [{ ...row }];
    },
    update: async ({data}) => { row[used] -= data[used].decrement; },
  }};
  const { withFreeUse } = load("ai-usage", {"@/lib/db": {db}, "./razorpay-plans":plans});
  const use = fn => withFreeUse("student", id, fn);
  await assert.rejects(use(async () => { throw Error("offline"); }));
  assert.equal(row[used], limit - 1);
  let calls = 0;
  const generate = async () => { calls++; return Response.json({}); };
  const results = await Promise.all([use(generate), use(generate)]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 403]);
  assert.equal(calls, 1);
  row[unlocked] = true;
  assert.equal((await use(generate)).status, 200);
  assert.equal(row[used], limit);
});

test("an outdated client blocks AI calls without exposing Prisma diagnostics", async t => {
  const error = Object.assign(new Error("Unknown argument doubtsUsed"), { name: "PrismaClientValidationError" });
  const db = { profile: { upsert: async () => { throw error; } } };
  const { withFreeUse } = load("ai-usage", {"@/lib/db": {db}, "./razorpay-plans":plans});
  t.mock.method(console, "error", () => {});
  const result = await withFreeUse("student", "doubts", () => assert.fail("AI should not run"));
  assert.equal(result.status, 503);
  assert.doesNotMatch(await result.text(), /Prisma|doubtsUsed|Unknown argument/);
});

test("settlement requires matching captured INR payment and can be replayed safely", async () => {
  const order = { planId:"doubts", userId:"student", currency:"INR", amount:1900 };
  const profile = {hasUnlockedPdf:true};
  const db = {
    payment: {findUnique: async () => order, update: ({data}) => Object.assign(order, data)},
    profile: {upsert: ({update}) => Object.assign(profile, update)},
    $transaction: async ops => Promise.all(ops),
  };
  const { settle } = load("settle", {"@/lib/db":{db}, "./razorpay-plans":plans});
  const receipt = { status:"captured", amount:1900, currency:"INR", id:"pay_1", order_id:"order_1" };
  for (const mismatch of [{amount:1}, {status:"authorized"}, {currency:"USD"}, {order_id:"other"}]) {
    assert.equal(await settle("order_1", {...receipt, ...mismatch}), null);
  }
  assert.equal(profile.hasUnlockedDoubts, undefined);
  await settle("order_1", receipt);
  await settle("order_1", receipt);
  assert.equal(order.status, "paid");
  assert.deepEqual(profile, {hasUnlockedPdf:true, hasUnlockedDoubts:true});
});
