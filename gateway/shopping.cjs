const {need,CareError}=require('./care-store.cjs');

// Package mass is taken from the listing label. Unknown weights stay unknown.
function packageGrams(title){
 const text=String(title).replace(/[۰-۹]/g,c=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(c))).replace(/[٠-٩]/g,c=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
 const match=text.match(/(\d+(?:[.,]\d+)?)\s*(کیلوگرم|کیلو\s*گرمی?|کیلویی?|kg|گرمی?|گرم|grams?|gr|g)(?![a-z])/i);
 if(!match)return null;
 const amount=Number(match[1].replace(',','.'))*(/کیلو|kg/i.test(match[2])?1000:1);
 return amount>0&&amount<=50000?amount:null;
}
function allowedFoods(offer,catalog){
 const title=String(offer.title);
 const exact=catalog.filter(f=>f.name.trim().toLowerCase()===title.trim().toLowerCase());
 if(exact.length)return exact.map(f=>f.id);
 if(/خوراک|کنسرو|کیک|شکلات|بیسکویت|چیپس|موسیر|میوه‌ای|شنیسل|شنیتسل|سوخاری|ناگت|کباب|سوسیس|کالباس|ساندویچ|ماست.*(?:بادمجان|خیار|اسفناج|بورانی)|خیار\s*شور|ترشی|کمپوت|مربا|رب گوجه|سس|دودی|یونانی|چکیده|طعم.?دار/.test(title))return [];
 const families=[[/سیب\s*زمینی/,/^Potatoes/],[/خیار/,/^Cucumber/],[/گوجه/,/^Tomatoes/],[/عدس/,/^Lentils/],[/برنج/,/^Rice,/],[/مرغ/,/^Chicken,/],[/سیب/,/^Apples,/],[/ماست/,/^Yogurt,/],[/نان/,/^Bread,/],[/لوبیا/,/^Beans,/],[/گردو/,/^Nuts, walnuts/],[/ماهی/,/^Fish,/]];
 const family=families.find(([pattern])=>pattern.test(title));
 if(!family)return [];
 if(/مرغ/.test(title)&&!/تازه|بدون استخوان|بدون پوست|خام|مرغ گرم/.test(title))return [];
 if(/ماست/.test(title)&&!/کم[\s‌]?چرب|پر[\s‌]?چرب/.test(title))return [];
 return catalog.filter(f=>family[1].test(f.name)||family[0].test(f.name)).filter(f=>!(/ماست/.test(title)&&/پر[\s‌]?چرب/.test(title)&&/low fat|کم.?چرب/.test(f.name))).filter(f=>!(/ماست/.test(title)&&/کم[\s‌]?چرب/.test(title)&&/whole milk|پرچرب/.test(f.name))).filter(f=>!(/نان/.test(title)&&!/سبوس|کامل/.test(title)&&/whole.wheat|سبوس|کامل/.test(f.name))).filter(f=>!(/نان/.test(title)&&/pita/i.test(f.name)&&!/پیتا/.test(title))).filter(f=>!(/نان/.test(title)&&/پیتا/.test(title)&&!/pita|پیتا/i.test(f.name))).map(f=>f.id);
}
function shoppingForPlan(plan,output,offers,budget){
 need(Array.isArray(output.shopping)&&output.shopping.length>0,'No shopping basket was returned. Regenerate the plan.',502);
 const items=offers.items,usage=new Map();
 for(const meal of plan.meals)for(const ingredient of meal.items){
  const offer=items.find(o=>o.id===ingredient.offerId);
  need(offer,'Every recipe ingredient must link to an available product.',502);
  if(offer.allowedFoodIds)need(offer.allowedFoodIds.includes(ingredient.food.id),'A recipe ingredient does not match the linked store product.',502);
  need(Number.isFinite(ingredient.purchaseGrams)&&ingredient.purchaseGrams>0,'Recipe ingredient purchase weight is missing.',502);
  usage.set(offer.id,(usage.get(offer.id)||0)+ingredient.purchaseGrams);
 }
 const seen=new Set();
 const shopping=output.shopping.map(line=>{
  const offer=items.find(o=>o.id===line.offerId);
  need(offer&&!seen.has(offer.id)&&usage.has(offer.id),'Shopping basket has an unknown, unused or duplicate product.',502);
  seen.add(offer.id);
  need(Number.isInteger(line.quantity)&&line.quantity>0&&line.quantity<=100,'Package quantity must be a whole number from 1 to 100.',502);
  const requiredGrams=Math.round(usage.get(offer.id)*100)/100;
  const quantity=offer.packageGrams?Math.ceil(requiredGrams/offer.packageGrams):line.quantity;
  need(offer.stock==null||quantity<=offer.stock,'The recipe needs more packages than the store reports in stock. Regenerate with other products.',422);
  if(offer.packageGrams)need(quantity*offer.packageGrams+0.01>=requiredGrams,'Selected packages do not cover the ingredient weights in the full plan.',422);
  return {...offer,quantity,requiredGrams,remainingGrams:offer.packageGrams?Math.round((quantity*offer.packageGrams-requiredGrams)*100)/100:null,quantityVerified:!!offer.packageGrams&&offer.stock!=null};
 });
 need(seen.size===usage.size,'The shopping basket is missing recipe ingredients.',502);
 const total=shopping.reduce((sum,o)=>sum+o.quantity*o.priceToman,0);
 need(budget==null||total<=budget,'The suggested basket exceeds your food budget. Try different nearby foods or regenerate the plan.',422);
 return {shopping,shoppingTotalToman:total,pricesCheckedAt:offers.checkedAt};
}

class StockError extends CareError {
 constructor(foodIds){super('Nearby stock cannot cover these recipes. Automatic alternatives were exhausted; refresh the nearby listings or change the delivery area.',422);this.code='STOCK_UNAVAILABLE';this.foodIds=[...new Set(foodIds)];}
}
// Change only the store product, never the prescribed food identity or serving size.
// A different food/recipe requires another AI draft and the same clinician approval.
function allocatePlanProducts(input,offers){
 const output=structuredClone(input),items=offers.items;
 const remaining=new Map(items.map(o=>[o.id,Number.isFinite(o.stock)&&o.packageGrams>0?Math.floor(Math.min(100,o.stock))*Math.round(o.packageGrams*100):null]));
 const substitutions=[];
 for(const meal of output.meals){
  const allocated=[];
  for(const row of meal.items){
   const original=items.find(o=>o.id===row.offerId);
   need(original,'Every recipe ingredient must link to an available product.',502);
   if(original.allowedFoodIds)need(original.allowedFoodIds.includes(row.foodId),'A recipe ingredient does not match the linked store product.',502);
   need(Number.isFinite(row.purchaseGrams)&&row.purchaseGrams>=1&&row.purchaseGrams<=5000,'Recipe ingredient purchase weight is missing.',502);
   need(Number.isFinite(row.grams)&&row.grams>=1&&row.grams<=3000,'Invalid prescribed grams');
   if(!original.packageGrams||remaining.get(original.id)==null){allocated.push(row);continue;}
   const candidates=items.filter(o=>o.packageGrams>0&&remaining.get(o.id)>0&&(o.id===original.id||original.allowedFoodIds?.includes(row.foodId)&&o.source===original.source&&o.allowedFoodIds?.includes(row.foodId)))
    .sort((a,b)=>a.priceToman/a.packageGrams-b.priceToman/b.packageGrams||(a.id===original.id?-1:b.id===original.id?1:a.id.localeCompare(b.id)));
   const required=Math.round(row.purchaseGrams*100);
   if(candidates.reduce((n,o)=>n+remaining.get(o.id),0)<required)throw new StockError([row.foodId]);
   let left=required,served=0;
   for(const offer of candidates){
    if(!left)break;
    const take=Math.min(left,remaining.get(offer.id));
    const grams=left===take?Math.round((row.grams-served)*100)/100:Math.round(row.grams*take/required*100)/100;
    // Avoid a tiny split changing the clinical serving or exceeding the domain limits.
    if(grams<1||left>take&&row.grams-served-grams<1)continue;
    allocated.push({...row,offerId:offer.id,purchaseGrams:take/100,grams});
    remaining.set(offer.id,remaining.get(offer.id)-take);left-=take;served+=grams;
    if(offer.id!==original.id)substitutions.push({from:original.id,to:offer.id,foodId:row.foodId,purchaseGrams:take/100,fromTitle:original.title,toTitle:offer.title});
   }
   if(left)throw new StockError([row.foodId]);
  }
  if(allocated.length>20)throw new StockError(meal.items.map(i=>i.foodId));
  meal.items=allocated;
 }
 const usage=new Map();for(const meal of output.meals)for(const row of meal.items)usage.set(row.offerId,(usage.get(row.offerId)||0)+row.purchaseGrams);
 output.shopping=[...usage].map(([offerId,grams])=>{const offer=items.find(o=>o.id===offerId);return {offerId,quantity:offer.packageGrams?Math.ceil(Math.round(grams*100)/Math.round(offer.packageGrams*100)):input.shopping?.find(o=>o.offerId===offerId)?.quantity};});
 output.stockSubstitutions=substitutions;
 const pairs=new Map(substitutions.map(s=>[s.from+'>'+s.to,s]));
 output.warnings=[...(output.warnings||[]),...[...pairs.values()].map(s=>`Store product substituted with a compatible in-stock listing: ${s.fromTitle} → ${s.toTitle}. Food identity and total prescribed portions are unchanged.`)];
 return output;
}

module.exports={packageGrams,allowedFoods,shoppingForPlan,allocatePlanProducts,StockError};
