const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const source = fs.readFileSync("app.js", "utf8");

function extractFunction(name) {
  const marker = `function ${name}(`;
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `Production function ${name} must exist`);
  const open = source.indexOf("{", start);
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === "{") depth++;
    if (source[i] === "}") {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`Could not extract ${name}`);
}

const context = { activities: [], activityTypes: {} };
vm.createContext(context);
for (const name of ["basalEnergy", "estimateDailyEnergy", "activityEnergyTotal"]) {
  vm.runInContext(extractFunction(name), context);
}

const profile = {
  age: 35, height_cm: 175, weight_kg: 70, sex: "male",
  activity_factor: 1.2
};
const bmr = context.basalEnergy(profile);
assert.equal(bmr, 10 * 70 + 6.25 * 175 - 5 * 35 + 5);
assert.equal(context.estimateDailyEnergy(profile), bmr * 1.2);

for (const factor of [1.375, 1.55, 1.725, 1.9]) {
  profile.activity_factor = factor;
  assert.equal(context.estimateDailyEnergy(profile), bmr * factor);
}
for (const invalid of [undefined, null, "", "abc", 1, 2, 99]) {
  profile.activity_factor = invalid;
  assert.equal(context.estimateDailyEnergy(profile), bmr * 1.2);
}
profile.activity_factor = 1.55;
assert.equal(context.estimateDailyEnergy({ ...profile, age: 17 }), null);

context.activities = [{ energy_kcal: 100 }, { energy_kcal: 75 }, { energy_kcal: null }];
assert.equal(context.activityEnergyTotal(), 175);

// Guard the production path: the daily estimate plus separately logged net activity.
assert.match(source, /const expenditure=base===null\?null:base\+activity;/);
assert.match(source, /\(met-1\)\*weight\*minutes\/60/);

console.log("PASS: profile activity factors, safe fallback, adult-profile guard,");
console.log("      separate activity summation, and net-activity formula.");
