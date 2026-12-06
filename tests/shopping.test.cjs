const {test}=require('node:test');
const assert=require('node:assert/strict');
const {packageGrams,shoppingForPlan}=require('../gateway/shopping.cjs');
test('package quantities cover every recipe across the week and cannot exceed stock or budget',()=>{
 const offers={checkedAt:'2026-12-05',items:[{id:'rice',packageGrams:1000,priceToman:100,stock:3}]};
 const plan={meals:[{items:[{offerId:'rice',purchaseGrams:700}]},{items:[{offerId:'rice',purchaseGrams:600}]}]};
 const basket=quantity=>({shopping:[{offerId:'rice',quantity}]});
 assert.equal(shoppingForPlan(plan,basket(1),offers,500).shopping[0].quantity,2);
 assert.throws(()=>shoppingForPlan({meals:[{items:[{offerId:'rice',purchaseGrams:3100}]}]},basket(4),offers,500),/stock/);
 assert.throws(()=>shoppingForPlan(plan,basket(2),offers,150),/budget/);
 const good=shoppingForPlan(plan,basket(2),offers,500);assert.equal(good.shopping[0].remainingGrams,700);assert.equal(good.shoppingTotalToman,200);
 assert.throws(()=>shoppingForPlan(plan,{shopping:[{offerId:'fake',quantity:1}]},offers,500));
 assert.throws(()=>shoppingForPlan({meals:[{items:[{offerId:'other',purchaseGrams:1}]}]},basket(2),offers,500));
});
test('Persian package mass is parsed and unknown volume or serving size is not invented',()=>{
 assert.equal(packageGrams('برنج ۲ کیلوگرمی'),2000);assert.equal(packageGrams('عدس ۹۰۰ گرمی'),900);assert.equal(packageGrams('شیر 1 لیتری'),null);assert.equal(packageGrams('تخم مرغ 30 عددی'),null);
});
test('store products cannot be substituted for unrelated ingredients or a different yogurt fat level',()=>{
 const {allowedFoods}=require('../gateway/shopping.cjs');
 const catalog=[{id:'cucumber',name:'Cucumber, raw'},{id:'spinach',name:'Spinach, raw'},{id:'low',name:'Yogurt, plain, low fat'},{id:'whole',name:'Yogurt, plain, whole milk'}];
 assert.deepEqual(allowedFoods({title:'خیار 250 گرمی'},catalog),['cucumber']);
 assert.deepEqual(allowedFoods({title:'ماست پرچرب 900 گرمی'},catalog),['whole']);
 const offer={id:'c',stock:10,packageGrams:250,priceToman:100,allowedFoodIds:['cucumber']};
 assert.throws(()=>shoppingForPlan({meals:[{items:[{food:{id:'spinach'},offerId:'c',purchaseGrams:50}]}]},{shopping:[{offerId:'c',quantity:1}]},{items:[offer]},1000),/does not match/);
});

const {allocatePlanProducts,StockError}=require('../gateway/shopping.cjs');
const o=(id,stock,packageGrams=1000,foodId='rice',priceToman=100)=>({id,title:id,source:'market',stock,packageGrams,priceToman,allowedFoodIds:[foodId]});
const input=(amounts)=>({warnings:[],shopping:[{offerId:'one',quantity:1}],meals:amounts.map(n=>({day:1,name:'Recipe',items:[{foodId:'rice',grams:n/2,purchaseGrams:n,offerId:'one'}]}))});
const plan=output=>({meals:output.meals.map(m=>({...m,items:m.items.map(i=>({...i,food:{id:i.foodId}}))}))});
test('short stock is automatically covered by matching products across all meals, with portions preserved',()=>{
 const offers={items:[o('one',1),o('two',2,500)],checkedAt:'now'},original=input([700,600]);
 const output=allocatePlanProducts(original,offers),basket=shoppingForPlan(plan(output),output,offers,1000);
 assert.equal(basket.shoppingTotalToman,200);assert.equal(output.stockSubstitutions.length,1);
 assert.equal(output.meals[1].items.reduce((s,i)=>s+i.grams,0),300);
 assert.equal(output.meals.flatMap(m=>m.items).reduce((s,i)=>s+i.purchaseGrams,0),1300);
 assert.equal(original.meals[1].items.length,1,'provider result is not mutated');
 assert.ok(output.warnings.some(w=>w.includes('substituted')));
});
test('allocation cannot cross food identity, source or unknown stock/weights',()=>{
 for(const alt of [o('two',20,1000,'nuts'),{...o('two',20),source:'food'},o('two',null),o('two',20,null)])
 assert.throws(()=>allocatePlanProducts(input([1500]),{items:[o('one',1),alt]}),e=>e instanceof StockError&&e.foodIds.includes('rice'));
});
test('shared products cannot have their stock counted again for another food',()=>{
 const offers={items:[{...o('one',1),allowedFoodIds:['rice','other']}]},data=input([600,600]);data.meals[1].items[0].foodId='other';
 assert.throws(()=>allocatePlanProducts(data,offers),StockError);
});
test('zero-stock original is replaced and missing original or mismatched nutrition identity stays invalid',()=>{
 const offers={items:[o('one',0),o('two',2)]};
 assert.equal(allocatePlanProducts(input([500]),offers).meals[0].items[0].offerId,'two');
 assert.throws(()=>allocatePlanProducts(input([500]),{items:[o('two',5)]}),/available product/);
 assert.throws(()=>allocatePlanProducts(input([500]),{items:[o('one',5,1000,'nuts')]}),/does not match/);
});
test('replacement still enforces the full basket budget and server package arithmetic',()=>{
 const offers={items:[o('one',0),o('two',2,500,'rice',120)]};const output=allocatePlanProducts(input([800]),offers);
 assert.equal(output.shopping[0].quantity,2);
 assert.throws(()=>shoppingForPlan(plan(output),output,offers,239),/budget/);
 assert.equal(shoppingForPlan(plan(output),output,offers,240).shopping[0].remainingGrams,200);
});

test('prepared schnitzel and mixed yogurt cannot use raw chicken or plain-yogurt nutrition',()=>{
 const {allowedFoods}=require('../gateway/shopping.cjs');
 const catalog=[{id:'raw-chicken',name:'Chicken, broiler or fryers, breast, raw'},{id:'plain',name:'Yogurt, plain, low fat'},{id:'cucumber',name:'Cucumber, raw'}];
 for(const title of ['شنیسل سینه مرغ پمینا کاله 1 کیلوگرمی','ماست بادمجان ماهشام 185 گرمی','ماست و خیار 900 گرمی'])assert.deepEqual(allowedFoods({title},catalog),[]);
 assert.deepEqual(allowedFoods({title:'سینه مرغ تازه 1 کیلوگرمی'},catalog),['raw-chicken']);
 assert.deepEqual(allowedFoods({title:'ماست کم چرب 900 گرمی'},catalog),['plain']);
});
test('potatoes, pickled cucumber and burger bread cannot silently use apple, raw cucumber or pita nutrition',()=>{
 const {allowedFoods}=require('../gateway/shopping.cjs');const catalog=[{id:'apple',name:'Apples, raw'},{id:'potato',name:'Potatoes, boiled'},{id:'cucumber',name:'Cucumber, raw'},{id:'pita',name:'Bread, pita, white, unenriched'},{id:'white',name:'Bread, white, commercially prepared'}];
 assert.deepEqual(allowedFoods({title:'سیب زمینی 2 کیلوگرمی'},catalog),['potato']);
 assert.deepEqual(allowedFoods({title:'خیار شور ممتاز مهرام 650 گرمی'},catalog),[]);
 assert.deepEqual(allowedFoods({title:'نان برگر نان سحر 80 گرمی'},catalog),['white']);
 assert.deepEqual(allowedFoods({title:'نان پیتا 370 گرمی'},catalog),['pita']);
});

test('smoked poultry, Greek yogurt and unspecified yogurt are not plain raw ingredients',()=>{
 const {allowedFoods}=require('../gateway/shopping.cjs');const catalog=[{id:'raw',name:'Chicken, breast, raw'},{id:'low',name:'Yogurt, plain, low fat'},{id:'whole',name:'Yogurt, plain, whole milk'}];
 for(const title of ['سینه مرغ دودی دارا 500 گرمی','ماست چکیده یونانی دامداران 1 کیلوگرمی','ماست ساده 900 گرمی'])assert.deepEqual(allowedFoods({title},catalog),[]);
 assert.deepEqual(allowedFoods({title:'سینه مرغ تازه 1 کیلوگرمی'},catalog),['raw']);
 assert.deepEqual(allowedFoods({title:'ماست کم‌چرب 900 گرمی'},catalog),['low']);
});
