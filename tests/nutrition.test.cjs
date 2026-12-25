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

const context = {};
vm.createContext(context);
for (const name of ["foodSearchTerms", "foodNameMatches", "foodResultScore", "localizedGenericFoodName", "sourceNumber", "kcalToKj", "nutrientValue", "productNutrition", "quantityFactor", "scaleNutritionValues", "fillMissingNutrition", "aggregateMealNutrition", "formatNutrientTotal", "nutritionDataStatus", "evaluateNutrientMood", "evaluateDailyBalance"]) {
  vm.runInContext(extractFunction(name), context);
}

assert.deepEqual(Array.from(context.foodSearchTerms("jablko")), ["jablko", "jablka", "apple", "apples"]);
assert.equal(context.foodNameMatches(["Jablko čerstvé"], "apple"), true);
assert.equal(context.foodNameMatches(["Fresh apple"], "jablko"), true);
assert.equal(context.foodNameMatches(["Jablka červená"], "jablko"), true);
assert.equal(context.foodNameMatches(["Hruška"], "jablko"), false);
assert.equal(context.foodNameMatches(["Banán"], "banana"), true);
assert.equal(context.foodNameMatches(["Pomeranč"], "orange"), true);
assert.equal(context.localizedGenericFoodName("Apples, raw, with skin", "jablko"), "Jablko");
assert.equal(context.localizedGenericFoodName("Bananas, raw", "banán"), "Banán");
assert.equal(context.localizedGenericFoodName("Pears, raw", "hruška"), "Hruška");
assert.equal(context.localizedGenericFoodName("Apple juice", "jablko"), "Apple juice", "Do not relabel juice as a whole apple.");
assert.equal(context.localizedGenericFoodName("Apples, raw", "hruška"), "Apples, raw", "Do not relabel a result for a different fruit.");
assert.equal(context.foodNameMatches(["Carrots, raw"], "mrkev"), true);
assert.equal(context.foodNameMatches(["Tomatoes, raw"], "rajče"), true);
assert.equal(context.foodNameMatches(["Chicken, broilers or fryers, breast, meat only, raw"], "kuřecí prsa"), true);
assert.equal(context.localizedGenericFoodName("Carrots, raw", "mrkev"), "Mrkev");
assert.equal(context.localizedGenericFoodName("Tomatoes, raw", "rajče"), "Rajče");
assert.equal(context.localizedGenericFoodName("Potatoes, flesh and skin, raw", "brambory"), "Brambory");
assert.equal(context.localizedGenericFoodName("Milk, whole, 3.25% milkfat", "mléko"), "Mléko");
assert.equal(context.localizedGenericFoodName("Chicken, broilers or fryers, breast, meat only, raw", "kuřecí prsa"), "Kuřecí prsa");
assert.equal(context.localizedGenericFoodName("Carrot cake", "mrkev"), "Carrot cake", "Do not relabel processed carrot foods as raw carrots.");
assert.equal(context.localizedGenericFoodName("Tomato sauce", "rajče"), "Tomato sauce", "Do not relabel processed tomato foods as raw tomatoes.");


assert.equal(context.foodNameMatches(["Jahody"], "strawberry"), true);

const genericApple = {_generic:true,source_label:"Data: USDA FoodData Central via CalorTracker"};
const brandedJuice = {_generic:false,source_label:"kCalori · Open Food Facts (ODbL)"};
assert.ok(context.foodResultScore(genericApple, true) > context.foodResultScore(brandedJuice, true), "Generic USDA apple must rank above branded apple products for fruit searches.");
assert.ok(context.foodResultScore(genericApple, true) > context.foodResultScore(genericApple, false), "Generic produce must receive a boost only for fruit searches.");

assert.equal(context.sourceNumber(null), null);
assert.equal(context.sourceNumber(undefined), null);
assert.equal(context.sourceNumber(""), null);
assert.equal(context.sourceNumber("   "), null);
assert.equal(context.sourceNumber("not-a-number"), null);
assert.equal(context.sourceNumber("0"), 0);
assert.equal(context.sourceNumber(0), 0);
assert.equal(context.sourceNumber("12.5"), 12.5);

// Missing nutrients must stay missing; a real zero must remain a real zero.
const incomplete = context.productNutrition({
  nutriments: {
    "energy-kj_100g": 418.4,
    "proteins_100g": 0,
    "carbohydrates_100g": 20
  }
}, "g");
assert.ok(Math.abs(incomplete.kcal - 100) < 1e-9);
assert.equal(incomplete.protein, 0);
assert.equal(incomplete.carbs, 20);
assert.equal(incomplete.fat, null);
assert.equal(incomplete.fiber, null);

const exactMl = context.productNutrition({
  nutriments: {
    "energy-kcal_100ml": 52,
    "proteins_100ml": 3.4,
    "carbohydrates_100ml": 4.8,
    "fat_100ml": 1.5
  }
}, "ml");
assert.equal(exactMl.kcal, 52);
assert.equal(exactMl.protein, 3.4);
assert.equal(exactMl.approximate, false);

// ml fallback from per-100-g data is explicitly marked as approximate.
const liquidFallback = context.productNutrition({
  nutriments: {
    "energy-kcal_100g": 60,
    "proteins_100g": 3,
    "carbohydrates_100g": 5,
    "fat_100g": 2
  }
}, "ml");
assert.equal(liquidFallback.kcal, 60);
assert.equal(liquidFallback.approximate, true);

assert.equal(context.quantityFactor(150, "g"), 1.5);
assert.equal(context.quantityFactor(200, "ml"), 2);
assert.equal(context.quantityFactor(2, "ks"), 2);

const perPiece = context.scaleNutritionValues({
  kcal: 250, protein: 8, carbs: 40, fat: 4, fiber: null, approximate: false
}, 0.43);
assert.equal(perPiece.kcal, 107.5);
assert.equal(perPiece.protein, 3.44);
assert.equal(perPiece.fiber, null);
assert.equal(perPiece.approximate, false);

const completed = context.fillMissingNutrition({
  kcal: 250, protein: 8, carbs: null, fat: 4, fiber: null
}, { kcal: 326, protein: 10, carbs: 58, fat: 5.4 });
assert.equal(completed.kcal, 250);
assert.equal(completed.carbs, 58);
assert.equal(completed.estimatedDefaults, true);
const untouched = context.fillMissingNutrition({
  kcal: 250, protein: 8, carbs: 40, fat: 4, fiber: null
}, { kcal: 326, protein: 10, carbs: 58, fat: 5.4 });
assert.equal(untouched.estimatedDefaults, false);

// kCalori's null values must not be coerced to numeric zero.
assert.match(source, /\["energy-kcal_"\+suffix\]:sourceNumber\(f\.kcal\)/);
assert.match(source, /\["fat_"\+suffix\]:sourceNumber\(f\.fat\)/);


const completeTotals = context.aggregateMealNutrition([
  {energy_kcal:100,protein_g:2,carbs_g:20,fat_g:0,fiber_g:3},
  {energy_kcal:50,protein_g:1,carbs_g:10,fat_g:2,fiber_g:1}
]);
assert.equal(completeTotals.kcal,150);
assert.equal(completeTotals.kcalComplete,true);
assert.equal(completeTotals.fat,2, "A genuine zero must not make a complete total appear missing.");
assert.equal(completeTotals.fatCount,2);
assert.equal(completeTotals.fiber,4);
assert.equal(context.formatNutrientTotal(2,2,2,"g"),"2.0 g");

const partialTotals = context.aggregateMealNutrition([
  {energy_kcal:100,protein_g:2,carbs_g:20,fat_g:null,fiber_g:null},
  {energy_kcal:null,protein_g:1,carbs_g:10,fat_g:2,fiber_g:1}
]);
assert.equal(partialTotals.kcal,100);
assert.equal(partialTotals.kcalComplete,false);
assert.equal(partialTotals.protein,3);
assert.equal(partialTotals.proteinComplete,true);
assert.equal(partialTotals.fat,2);
assert.equal(partialTotals.fatComplete,false);
assert.equal(partialTotals.fiber,1);
assert.equal(partialTotals.fiberComplete,false);
assert.equal(context.formatNutrientTotal(2,1,2,"g"),"2.0 g*");
assert.equal(context.formatNutrientTotal(null,0,2,"g"),"—");

const missingTotals = context.aggregateMealNutrition([
  {energy_kcal:null,protein_g:"",carbs_g:undefined,fat_g:null,fiber_g:null}
]);
assert.equal(missingTotals.kcal,null);
assert.equal(missingTotals.protein,null);
assert.equal(missingTotals.kcalComplete,false);
assert.equal(missingTotals.fatComplete,false);
assert.equal(context.kcalToKj(null),"—", "Missing energy must not be shown as zero.");
assert.equal(context.kcalToKj(0),"0", "A real zero energy value must remain zero.");

console.log("PASS: daily and meal totals preserve missing values, partial sums, and real zeros.");
console.log("PASS: missing vs. true-zero nutrients, kcal/kJ conversion,");
console.log("      approximate ml fallback, and g/ml/piece scaling.");

assert.equal(context.nutritionDataStatus(2,2),"complete");
assert.equal(context.nutritionDataStatus(1,2),"partial");
assert.equal(context.nutritionDataStatus(0,2),"missing");
assert.equal(context.nutritionDataStatus(0,0),"missing");
assert.match(source,/updateNutrientCardStatus\("proteinDataStatus"/);
assert.match(source,/Částečné údaje/);
console.log("PASS: nutrient indicators distinguish complete, partial, and missing source data.");

const balancedDay=context.aggregateMealNutrition([
  {energy_kcal:500,protein_g:20,carbs_g:65,fat_g:17.775,fiber_g:7.5},
  {energy_kcal:500,protein_g:20,carbs_g:65,fat_g:17.775,fiber_g:7.5}
]);
assert.equal(context.evaluateDailyBalance(balancedDay,1000).state,"good");
assert.equal(context.evaluateDailyBalance(balancedDay,1150).state,"near");
assert.equal(context.evaluateDailyBalance(balancedDay,1600).state,"outside");
const partialDay=context.aggregateMealNutrition([
  {energy_kcal:500,protein_g:15,carbs_g:60,fat_g:null,fiber_g:5}
]);
assert.equal(context.evaluateDailyBalance(partialDay,500).state,"partial");
assert.equal(context.evaluateDailyBalance(balancedDay,null).state,"missing");
assert.equal(context.evaluateDailyBalance(context.aggregateMealNutrition([]),1000).state,"missing");
assert.equal(context.evaluateNutrientMood("protein",balancedDay).state,"good");
assert.equal(context.evaluateNutrientMood("carbs",balancedDay).state,"good");
assert.equal(context.evaluateNutrientMood("fat",balancedDay).state,"good");
assert.equal(context.evaluateNutrientMood("fiber",balancedDay).state,"good");
const nearProtein=context.aggregateMealNutrition([{energy_kcal:1000,protein_g:22.8,carbs_g:130,fat_g:35.55,fiber_g:15}]);
assert.equal(context.evaluateNutrientMood("protein",nearProtein).state,"near");
const lowProtein=context.aggregateMealNutrition([{energy_kcal:1000,protein_g:15,carbs_g:130,fat_g:35.55,fiber_g:15}]);
assert.equal(context.evaluateNutrientMood("protein",lowProtein).state,"outside");
const partialMood=context.aggregateMealNutrition([{energy_kcal:1000,protein_g:40,carbs_g:130,fat_g:null,fiber_g:15}]);
assert.equal(context.evaluateNutrientMood("fat",partialMood).state,"missing");
assert.equal(context.evaluateNutrientMood("fiber",context.aggregateMealNutrition([{energy_kcal:1000,protein_g:40,carbs_g:130,fat_g:35.55,fiber_g:null}])).state,"missing");
console.log("PASS: daily gauge combines energy balance, nutrients, and activity-adjusted expenditure; missing data is never scored.");
