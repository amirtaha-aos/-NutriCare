const crypto=require('node:crypto');
const {need,audit}=require('./care-store.cjs');
const id=()=>crypto.randomUUID();
const now=()=>new Date().toISOString();
const num=(n,label,min=0,max=1000000)=>{need(typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max,`Invalid ${label}`);return n;};
const str=(v,label,max=2000)=>{need(typeof v==='string'&&v.trim().length>0&&v.length<=max,`${label} is required (max ${max})`);return v.trim();};
const nutrients=['calories','protein','carbs','fats'];
function profile(input){
 const p={mealMode:['cook','ready','mixed'].includes(input.mealMode)?input.mealMode:'cook'};if(input.weeklyBudgetToman!=null)p.weeklyBudgetToman=num(input.weeklyBudgetToman,'Weekly budget',0,1e10);
 for(const k of ['age','weight','height','dailyBudget'])if(input[k]!=null)p[k]=num(input[k],k,k==='dailyBudget'?0:1,k==='age'?120:k==='dailyBudget'?1e10:1000);
 for(const k of ['gender','activity','goals','allergies','conditions','preferences','restrictions','location','currency','dietaryHistory'])p[k]=input[k]==null?'':String(input[k]).trim().slice(0,4000);
 need(p.currency===''||/^[A-Z]{3}$/.test(p.currency),'Use a three-letter currency such as IRR');
 return p;
}
function medications(items){need(Array.isArray(items)&&items.length<=40,'Maximum 40 medications');return items.map(m=>({name:str(m.name,'Medication'),dosage:str(m.dosage,'Dose'),frequency:str(m.frequency,'Frequency'),notes:String(m.notes||'').slice(0,1000)}));}
function food(input,doctorId){
 const n={};for(const k of nutrients)n[k]=num(input.nutrients?.[k],k,0,k==='calories'?1000:100);
 need(n.protein+n.carbs+n.fats<=101,'Macronutrients cannot exceed 100 g per 100 g');
 const price=input.pricePer100g==null?null:num(input.pricePer100g,'price');
 if(price!==null)need(/^[A-Z]{3}$/.test(input.currency||''),'Use a three-letter currency such as IRR');
 return {id:id(),doctorId,name:str(input.name,'Food name',200),source:str(input.source,'Nutrition source and version',500),nutrients:n,pricePer100g:price,currency:price===null?'':str(input.currency,'Currency',3).toUpperCase(),allergens:String(input.allergens||'').slice(0,500),createdAt:now()};
}
function clinicalRevision(p){return p.clinicalRevision??p.revision;}
function touch(s,p,clinical=true){const prior=clinicalRevision(p);p.revision++;p.clinicalRevision=prior+(clinical?1:0);p.updatedAt=now();if(clinical)for(const plan of s.plans)if(plan.patientId===p.id&&plan.status==='approved'){plan.status='superseded';plan.supersededReason='Patient records changed; a new approval is required.';}}
const {totals,presentPlan}=require('./nutrition.cjs');
function draft(s,p,input,actorId,provenance){
 need(Array.isArray(input.meals)&&input.meals.length>0&&input.meals.length<=28,'Provide 1 to 28 prescribed meals');
 const duration=num(input.duration??1,'duration',1,7);need(Number.isInteger(duration),'Whole days only');
 const meals=input.meals.map(m=>{
  const day=num(m.day,'day',1,duration);need(Number.isInteger(day),'Whole day required');
  need(Array.isArray(m.items)&&m.items.length>0&&m.items.length<=20,'Each meal needs 1 to 20 foods');
  const items=m.items.map(i=>{const f=s.foods.find(f=>f.id===i.foodId&&f.doctorId===p.doctorId);need(f,'Food must come from the clinician nutrition catalog');return {id:id(),food:structuredClone(f),grams:num(i.grams,'prescribed grams',1,3000),...(i.offerId?{offerId:str(i.offerId,'Offer ID',200),purchaseGrams:num(i.purchaseGrams,'Ingredient purchase weight',1,5000)}:{})};});
  return {id:id(),day,name:str(m.name,'Meal name',200),instructions:String(m.instructions||'').slice(0,3000),items,nutrients:totals(items)};
 });
 for(let day=1;day<=duration;day++)need(meals.some(m=>m.day===day),'Each plan day must contain meals');
 const warnings=[];for(const k of ['age','weight','height','gender','activity','goals','allergies','conditions','dietaryHistory'])if(!p.profile[k])warnings.push(`Missing patient field: ${k}`);
 if(p.labs.some(l=>l.status!=='reviewed'))warnings.push('Laboratory reports need clinician verification.');
 if(p.medications.length&&(!p.drugAnalysis||p.drugAnalysis.status!=='complete'))warnings.push('Medication interaction analysis is incomplete.');
 const daily=Array.from({length:duration},(_,i)=>{
  const items=meals.filter(m=>m.day===i+1).flatMap(m=>m.items);
  const priced=items.every(i=>i.food.pricePer100g!==null&&i.food.currency===p.profile.currency);
  const cost=priced?Math.round(items.reduce((v,i)=>v+i.grams*i.food.pricePer100g/100,0)*100)/100:null;
  if(cost===null)warnings.push(`Day ${i+1}: budget cannot be checked without matching currency and prices.`);
  if(cost!==null&&p.profile.dailyBudget!=null&&cost>p.profile.dailyBudget)warnings.push(`Day ${i+1}: cost exceeds the stated daily budget.`);
  return {day:i+1,nutrients:totals(items),cost,currency:p.profile.currency||''};
 });
 const activityPlan=(input.activityPlan||[]).slice(0,7).map(a=>({day:num(a.day,'Activity day',1,duration),name:str(a.name,'Activity name',200),durationMinutes:num(a.durationMinutes,'Activity duration',0,120),instructions:str(a.instructions,'Activity instructions',2000)}));
 return presentPlan({activityPlan,id:id(),patientId:p.id,doctorId:p.doctorId,version:1+Math.max(0,...s.plans.filter(v=>v.patientId===p.id).map(v=>v.version)),status:'pending',title:str(input.title,'Plan title',200),duration,meals,daily,rationale:String(input.rationale||'').slice(0,8000),warnings:[...warnings,...(Array.isArray(input.warnings)?input.warnings.map(String).slice(0,30):[])],contextRevision:p.revision,contextClinicalRevision:clinicalRevision(p),context:{...structuredClone(p),labs:p.labs.map(({imageBase64,...l})=>l)},provenance,createdBy:actorId,createdAt:now()});
}
function intakeResult(entry,rows){
 const prescribed=entry.meal.items;need(Array.isArray(rows)&&rows.length===prescribed.length,'Provide one measurement for every prescribed food');
 const seen=new Set();const items=rows.map(r=>{
  need(!seen.has(r.itemId),'Duplicate food measurement');seen.add(r.itemId);
  const original=prescribed.find(i=>i.id===r.itemId);need(original,'Unknown meal item');
  const served=num(r.servedGrams,'served mass',0,5000),left=num(r.leftoverGrams,'leftovers',0,5000),extra=num(r.extraGrams??0,'extra serving',0,5000),spill=num(r.spilledGrams??0,'spillage',0,5000);
  need(left+spill<=served+extra,'Leftovers plus spillage exceed available food');
  return {itemId:r.itemId,food:original.food,servedGrams:served,leftoverGrams:left,extraGrams:extra,spilledGrams:spill,grams:Math.round((served+extra-left-spill)*100)/100,confidence:r.confidence==null?null:num(r.confidence,'confidence',0,1)};
 });
 return {items,nutrients:totals(items),prescribedNutrients:entry.meal.nutrients,energyDifference:Math.round((totals(items).calories-entry.meal.nutrients.calories)*100)/100};
}
module.exports={id,now,num,str,profile,medications,food,touch,clinicalRevision,draft,intakeResult,nutrients};
