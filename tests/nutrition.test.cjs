const {test}=require('node:test'),assert=require('node:assert/strict');
const {presentPlan,formatNutrition,cleanNutritionProse}=require('../gateway/nutrition.cjs');
const food={id:'rice',name:'Synthetic food',source:'Fixture per 100 g',nutrients:{calories:123.45,protein:10.1,carbs:20.2,fats:3.3}};
const meal=(day,grams)=>({id:day+'-'+grams,day,name:'Meal',instructions:'Serve the measured portion.',items:[{food,grams}],nutrients:{calories:9999,protein:9999,carbs:9999,fats:9999}});
const plan={id:'fixture',version:1,duration:2,title:'Synthetic plan',provenance:{provider:'fixture'},meals:[meal(1,100),meal(1,50),meal(2,200)],daily:[{day:1,nutrients:{calories:9000},cost:10,currency:'Toman'}],rationale:'Planned intake is 1800-2000 kcal per day. Respect the recorded restrictions.',warnings:['Provides 80 g protein daily.','Metformin dose recorded: 500 mg.']};
test('all totals derive from frozen food references and edible portions, never AI totals',()=>{
 const p=presentPlan(plan);
 assert.equal(p.meals[0].nutrients.calories,123.45);assert.equal(p.meals[1].nutrients.calories,61.73);
 assert.equal(p.daily[0].nutrients.calories,185.18);assert.equal(p.daily[1].nutrients.calories,246.9);
 assert.equal(p.nutrition.weekly.calories,432.08);assert.equal(p.nutrition.average.calories,216.04);
 assert.equal(p.daily[0].cost,10);assert.ok(!p.rationale.includes('2000'));assert.equal(p.rationale,'Respect the recorded restrictions.');
 assert.deepEqual(p.warnings,['Metformin dose recorded: 500 mg.']);assert.ok(p.nutritionSummary.includes('185.18–246.9 kcal'));
 assert.equal(plan.meals[0].nutrients.calories,9999,'saved approval snapshot is not mutated');
});
test('displayed day and week values are exact sums of displayed meal and day values',()=>{
 const p=presentPlan({...plan,meals:Array.from({length:6},(_,i)=>meal(i<3?1:2,1))});
 for(const day of p.daily)assert.equal(day.nutrients.calories,3.69);
 assert.equal(p.nutrition.weekly.calories,7.38);
 assert.equal(formatNutrition(p.daily[0].nutrients),'3.69 kcal · Protein 0.3 g · Carbs 0.6 g · Fat 0.09 g');
 assert.deepEqual(presentPlan(p),p,'presentation can run on server, app and PDF without drift');
});
test('AI nutrition claims are excluded in both languages while recipe masses and doses survive',()=>{
 assert.equal(cleanNutritionProse('Cook 150 g rice. Estimated energy is 1800 kcal. Take records of the 500 mg dose.'),'Cook 150 g rice. Take records of the 500 mg dose.');
 assert.equal(cleanNutritionProse('انرژی ۱۸۰۰ کالری است. وزن برنج ۱۵۰ گرم است.'),'وزن برنج ۱۵۰ گرم است.');
 assert.equal(cleanNutritionProse('Protein: 70 g daily. Add 150 g rice.'),'Add 150 g rice.');
});
test('verified clinician goals are retained separately from calculated intake',()=>{
 const p=presentPlan({...plan,provenance:{source:'clinician'},rationale:'Clinician energy target: 2000 kcal.'});
 assert.equal(p.rationale,'Clinician energy target: 2000 kcal.');assert.equal(p.daily[0].nutrients.calories,185.18);
});
test('missing composition data cannot silently become zero-calorie food',()=>{
 assert.throws(()=>presentPlan({...plan,meals:[{...meal(1,100),items:[{food:{nutrients:{}},grams:100}]}]}),/valid food sources/);
});
module.exports={plan,food};
