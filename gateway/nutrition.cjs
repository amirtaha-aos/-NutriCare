// Shared by the gateway, mobile screens and printed report. No provider totals are used.
const keys=['calories','protein','carbs','fats'];
const round=n=>Math.round((n+Number.EPSILON)*100)/100;
const formatNumber=n=>String(round(n));
function sumNutrition(rows){return Object.fromEntries(keys.map(k=>[k,round(rows.reduce((n,row)=>n+row[k],0))]));}
function totals(items){
 return sumNutrition(items.map(item=>Object.fromEntries(keys.map(k=>{
  const value=item.food?.nutrients?.[k];
  if(!Number.isFinite(value)||value<0||!Number.isFinite(item.grams)||item.grams<0)throw Error('Nutrition cannot be calculated without valid food sources and portions.');
  return [k,item.grams*value/100];
 }))));
}
function formatNutrition(n){return n?`${formatNumber(n.calories)} kcal · Protein ${formatNumber(n.protein)} g · Carbs ${formatNumber(n.carbs)} g · Fat ${formatNumber(n.fats)} g`:'Nutrition unavailable';}
// Numeric nutrition claims in generated prose are not a second source of totals.
// Serving weights, dates and medication doses remain intact.
function cleanNutritionProse(value){
 const energy=/(?:\d[\d.,\s–—~\-]*\s*(?:kcal|kilocalories?|calories?|کالری|کیلوکالری))|(?:(?:energy|calori[ec]|انرژی|کالری)[^.!?\n]{0,45}\d)/i;
 const macro=/(?:\d[\d.,]*\s*(?:g|grams?|گرم)\s*(?:of\s+)?(?:protein|carb(?:ohydrate)?s?|fat|پروتئین|کربوهیدرات|چربی))|(?:(?:protein|carb(?:ohydrate)?s?|fat|پروتئین|کربوهیدرات|چربی)[^.!?\n]{0,25}\d[\d.,]*\s*(?:g\b|grams?|گرم))/i;
 return String(value||'').replace(/([.!?])\s+/g,'$1\n').split(/\n+/).filter(sentence=>{
  const normalized=sentence.replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
  return !energy.test(normalized)&&!macro.test(normalized);
 }).join(' ').trim();
}
function presentPlan(plan){
 if(!Array.isArray(plan.meals)||!plan.meals.length)return {...plan};
 const clean=/^clinician(?:-revision)?$/.test(plan.provenance?.source||'')?v=>String(v||''):cleanNutritionProse;
 const meals=plan.meals.map(meal=>({...meal,name:clean(meal.name)||'Prescribed meal',instructions:clean(meal.instructions),nutrients:totals(meal.items)}));
 const daily=Array.from({length:plan.duration},(_,i)=>({...plan.daily?.find(d=>d.day===i+1),day:i+1,nutrients:sumNutrition(meals.filter(m=>m.day===i+1).map(m=>m.nutrients))}));
 const weekly=sumNutrition(daily.map(d=>d.nutrients));
 const average=Object.fromEntries(keys.map(k=>[k,round(weekly[k]/plan.duration)]));
 const min=Math.min(...daily.map(d=>d.nutrients.calories)),max=Math.max(...daily.map(d=>d.nutrients.calories));
 const nutritionSummary=`Calculated daily energy: ${formatNumber(min)}${min===max?'':'–'+formatNumber(max)} kcal. Average: ${formatNumber(average.calories)} kcal/day. Total for ${plan.duration} days: ${formatNumber(weekly.calories)} kcal. Based on saved edible portions and food references.`;
 return {...plan,title:clean(plan.title)||'Meal plan',meals,daily,rationale:clean(plan.rationale),warnings:(plan.warnings||[]).map(clean).filter(Boolean),nutrition:{version:1,weekly,average,minCalories:min,maxCalories:max},nutritionSummary};
}
module.exports={round,formatNumber,formatNutrition,sumNutrition,totals,cleanNutritionProse,presentPlan};
