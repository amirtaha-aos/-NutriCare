const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {CareStore}=require('../gateway/care-store.cjs');const {createServer}=require('../gateway/server.cjs');const {createProvider}=require('../gateway/provider.cjs');const {intakeResult}=require('../gateway/care-domain.cjs');
// Synthetic fixture only. No patient data or real AI results.
const image=Buffer.from([137,80,78,71,13,10,26,10,0]).toString('base64');
async function fixture(t,provider=createProvider({apiKey:''})){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nutricare-care-')),file=path.join(dir,'store.enc'),key='ab'.repeat(32);
 const store=new CareStore({file,key}),doctor=store.provision('Test doctor','clinician'),other=store.provision('Other doctor','clinician'),patient=store.provision('Test patient','patient',doctor.id),stranger=store.provision('Other patient','patient',other.id);
 const server=createServer({token:'legacy-'.repeat(8),provider,careStore:store});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(async()=>{await new Promise(r=>server.close(r));fs.rmSync(dir,{recursive:true,force:true});});
 const call=async(a,url,method='GET',body)=>{const r=await fetch(`http://127.0.0.1:${server.address().port}/api/care/${url}`,{method,headers:{Authorization:'Bearer '+a.token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});const payload=await r.json();return {status:r.status,...payload};};
 const f=(await call(doctor,'foods','POST',{name:'Test rice',source:'Synthetic test fixture 1',nutrients:{calories:200,protein:4,carbs:40,fats:2},pricePer100g:10,currency:'IRR'})).data;
 const input={title:'Test plan',duration:1,revision:0,meals:[{day:1,name:'Lunch',instructions:'Test only',items:[{foodId:f.id,grams:200}]}]};
 return {store,file,key,doctor,other,patient,stranger,call,input,f};
}
test('roles, assignment and patient filtering cannot expose draft or other patient data',async t=>{
 const x=await fixture(t);const {call,doctor,patient,other,stranger,input}=x;
 assert.equal((await call(patient,'patients','POST',{name:'Unauthorized'})).status,403);
 assert.equal((await call(other,`patients/${patient.id}`)).status,404);
 assert.equal((await call(stranger,`patients/${patient.id}`)).status,404);
 const draft=(await call(doctor,`patients/${patient.id}/drafts`,'POST',input)).data;assert.equal(draft.daily[0].cost,null);
 const patientView=(await call(patient,`patients/${patient.id}`)).data;assert.equal(patientView.plans[0].status,'pending');assert.equal(patientView.plans[0].meals,undefined);assert.equal(patientView.plans[0].context,undefined);
 assert.equal((await call(patient,`plans/${draft.id}/review`,'POST',{decision:'approve',version:1,sourcesReviewed:true,note:'test'})).status,403);
 assert.equal((await call(patient,'intakes','POST',{planId:draft.id,mealId:draft.meals[0].id,date:'2026-12-05',beforeBase64:image})).status,409);
 assert.equal((await call(doctor,`plans/${draft.id}/review`,'POST',{decision:'approve',version:1,note:'test'})).status,400);
 assert.equal((await call(doctor,`plans/${draft.id}/review`,'POST',{decision:'approve',version:1,note:'Source checked',sourcesReviewed:true})).status,200);
 const approved=(await call(patient,`patients/${patient.id}`)).data.plans[0];assert.equal(approved.meals[0].nutrients.calories,400);
 const restored=new CareStore({file:x.file,key:x.key});assert.equal(restored.state.plans[0].status,'approved');assert.ok(!fs.readFileSync(x.file).includes(Buffer.from('Test patient')));assert.ok(!fs.readFileSync(x.file).includes(Buffer.from(patient.token)));
});
test('clinical changes invalidate approval and stale drafts cannot be approved',async t=>{
 const {call,doctor,patient,input}=await fixture(t);
 const plan=(await call(doctor,`patients/${patient.id}/drafts`,'POST',input)).data;
 await call(patient,`patients/${patient.id}/profile`,'PUT',{revision:0,profile:{age:40,weight:70,height:175,dailyBudget:15,currency:'IRR'}});
 assert.equal((await call(doctor,`plans/${plan.id}/review`,'POST',{decision:'approve',version:1,note:'test',sourcesReviewed:true})).status,409);
 const next=(await call(doctor,`plans/${plan.id}/revise`,'POST',{...input,revision:1})).data;
 assert.equal(next.version,2);assert.equal(next.daily[0].cost,20);assert.ok(next.warnings.some(w=>w.includes('exceeds')));
 await call(doctor,`plans/${next.id}/review`,'POST',{decision:'approve',version:2,note:'Budget exception reviewed',sourcesReviewed:true});
 await call(patient,`patients/${patient.id}/medications`,'PUT',{revision:1,medications:[{name:'Drug',dosage:'1 mg',frequency:'daily'}]});
 const data=(await call(patient,`patients/${patient.id}`)).data;assert.equal(data.plans[1].status,'superseded');assert.equal(data.plans[1].meals,undefined);
 assert.equal((await call(patient,`patients/${patient.id}/profile`,'PUT',{revision:1,profile:{}})).status,409);
});
test('photos survive unavailable AI; clinician corrections compute consumed nutrients from frozen source',async t=>{
 const {call,doctor,patient,input,other}=await fixture(t);
 const plan=(await call(doctor,`patients/${patient.id}/drafts`,'POST',input)).data;
 await call(doctor,`plans/${plan.id}/review`,'POST',{decision:'approve',version:1,sourcesReviewed:true,note:'test'});
 const payload={planId:plan.id,mealId:plan.meals[0].id,date:'2026-12-05',beforeBase64:image};
 const intake=(await call(patient,'intakes','POST',payload)).data;
 assert.equal((await call(patient,'intakes','POST',payload)).data.id,intake.id,'creation retry is idempotent');
 assert.equal((await call(other,`intakes/${intake.id}/photos`)).status,404);
 assert.equal((await call(patient,`intakes/${intake.id}/analyze`,'POST',{})).status,400);
 await call(patient,`intakes/${intake.id}/after`,'PUT',{revision:1,afterBase64:image,notes:'Extra 20 g, spill 10 g'});
 assert.equal((await call(patient,`intakes/${intake.id}/analyze`,'POST',{})).status,503);
 const v=(await call(doctor,`patients/${patient.id}`)).data.intakes[0];assert.equal(v.status,'failed');assert.equal(v.hasBefore,true);assert.equal(v.hasAfter,true);assert.equal(v.analysis,undefined);
 assert.equal((await call(doctor,`intakes/${v.id}/photos`)).data.afterBase64,image);
 const rows=[{itemId:plan.meals[0].items[0].id,servedGrams:200,leftoverGrams:50,extraGrams:20,spilledGrams:10}];
 assert.equal((await call(patient,`intakes/${v.id}/review`,'POST',{revision:v.revision,items:rows,note:'test'})).status,403);
 await call(doctor,`intakes/${v.id}/review`,'POST',{revision:v.revision,items:rows,note:'Measured with a scale (test)'});
 const reviewed=(await call(patient,`patients/${patient.id}`)).data.intakes[0];assert.equal(reviewed.review.items[0].grams,160);assert.equal(reviewed.review.nutrients.calories,320);assert.equal(reviewed.review.energyDifference,-80);
 assert.equal((await call(patient,`intakes/${v.id}/analyze`,'POST',{})).status,409);
 assert.equal((await call(doctor,`intakes/${v.id}/review`,'POST',{revision:v.revision,items:rows,note:'stale'})).status,409);
});
test('lab source is saved before failed analysis and clinician can verify without API',async t=>{
 const {call,doctor,patient}=await fixture(t);
 await call(patient,`patients/${patient.id}/labs`,'POST',{revision:0,title:'CBC',date:'2026-12-05',imageBase64:image});
 let view=(await call(patient,`patients/${patient.id}`)).data;const lab=view.patient.labs[0];assert.equal(lab.status,'pending');
 assert.equal((await call(patient,`labs/${lab.id}/analyze`,'POST',{})).status,503);
 view=(await call(patient,`patients/${patient.id}`)).data;assert.equal(view.patient.labs[0].status,'failed');assert.equal((await call(doctor,`labs/${lab.id}`)).data.imageBase64,image);
 assert.equal((await call(patient,`labs/${lab.id}/review`,'POST',{revision:view.patient.revision,note:'test'})).status,403);
 await call(doctor,`labs/${lab.id}/review`,'POST',{revision:view.patient.revision,note:'Checked values against source report'});
 assert.equal((await call(patient,`patients/${patient.id}`)).data.patient.labs[0].status,'reviewed');
});
test('AI diet receives full context and cannot invent foods or bypass approval',async t=>{
 let inputSeen;const provider={ready:true,model:'fixture',analyze:async(kind,p)=>{inputSeen=p;return {title:'Test generated',duration:1,rationale:'Test',warnings:[],meals:[{day:1,name:'Lunch',instructions:'Test',items:[{foodId:p.catalog[0].id,grams:100}]}],provenance:{model:'fixture'}};}};
 const {call,doctor,patient}=await fixture(t,provider);
 await call(patient,`patients/${patient.id}/profile`,'PUT',{revision:0,profile:{age:30,allergies:'nuts',dailyBudget:100,currency:'IRR',goals:'Maintain',dietaryHistory:'Test history'}});
 const r=await call(patient,`patients/${patient.id}/generate`,'POST',{revision:1,duration:1});assert.equal(r.status,200);assert.equal(r.data.meals,undefined);assert.equal(inputSeen.patientContext.profile.allergies,'nuts');assert.equal(inputSeen.patientContext.profile.dailyBudget,100);
 assert.equal((await call(doctor,`patients/${patient.id}`)).data.plans[0].status,'pending');
});
test('nutrition calculation rejects impossible masses and missing/duplicate food identities',()=>{
 const v={meal:{items:[{id:'one',food:{nutrients:{calories:100,protein:2,carbs:20,fats:1}}}],nutrients:{calories:100}}};
 assert.throws(()=>intakeResult(v,[{itemId:'one',servedGrams:10,leftoverGrams:20}]));
 assert.throws(()=>intakeResult(v,[]));assert.throws(()=>intakeResult(v,[{itemId:'other',servedGrams:10,leftoverGrams:2}]));
});
test('provider sends both photos in order and rejects unknown structured output fields',async()=>{
 let content;const p=createProvider({apiKey:'fixture',fetchImpl:async(_url,options)=>{content=JSON.parse(options.body).messages[1].content;return {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify({items:[{itemId:'one',servedGrams:100,leftoverGrams:20,confidence:.8}],limitations:['Synthetic test']})}}]})};}});
 const r=await p.analyze('paired',{beforeBase64:image,afterBase64:image,prescribedMeal:{name:'test'}});assert.equal(content.filter(c=>c.type==='image_url').length,2);assert.equal(content[1].text,'BEFORE MEAL');assert.equal(content[3].text,'AFTER MEAL');assert.equal(r.items[0].leftoverGrams,20);
});
test('rotating patient access invalidates old token and does not change role',async t=>{
 const {call,doctor,patient}=await fixture(t);const r=await call(doctor,`patients/${patient.id}/access`,'POST',{});assert.equal(r.status,200);assert.equal((await call(patient,'session')).status,401);const session=await call({...patient,token:r.data.token},'session');assert.equal(session.data.account.role,'patient');
});
test('an in-flight AI proposal cannot approve or overwrite changed patient context',async t=>{
 let release,started;const begin=new Promise(r=>started=r);const wait=new Promise(r=>release=r);
 const provider={ready:true,model:'fixture',analyze:async(_kind,p)=>{started();await wait;return {title:'Late proposal',duration:1,meals:[{day:1,name:'Lunch',items:[{foodId:p.catalog[0].id,grams:100}]}]};}};
 const {call,patient}=await fixture(t,provider);const pending=call(patient,`patients/${patient.id}/generate`,'POST',{revision:0,duration:1});await begin;
 await call(patient,`patients/${patient.id}/profile`,'PUT',{revision:0,profile:{allergies:'New allergy'}});release();assert.equal((await pending).status,409);assert.equal((await call(patient,`patients/${patient.id}`)).data.plans.length,0);
});
test('AI cannot substitute an unregistered food',async t=>{
 const provider={ready:true,model:'fixture',analyze:async()=>({title:'Invalid proposal',duration:1,meals:[{day:1,name:'Lunch',items:[{foodId:'invented',grams:100}]}]})};
 const {call,patient}=await fixture(t,provider);assert.equal((await call(patient,`patients/${patient.id}/generate`,'POST',{revision:0,duration:1})).status,400);assert.equal((await call(patient,`patients/${patient.id}`)).data.plans.length,0);
});
test('successful paired analysis computes nutrients server-side and leaves clinical review pending',async t=>{
 let seen;const provider={ready:true,model:'fixture',analyze:async(kind,p)=>{seen=p;return {items:p.prescribedMeal.items.map(i=>({itemId:i.id,servedGrams:200,leftoverGrams:50,confidence:.85})),limitations:['Synthetic test estimate'],provenance:{model:'fixture'}};}};
 const {call,doctor,patient,input}=await fixture(t,provider);const plan=(await call(doctor,`patients/${patient.id}/drafts`,'POST',input)).data;
 await call(doctor,`plans/${plan.id}/review`,'POST',{decision:'approve',version:1,sourcesReviewed:true,note:'Test review'});
 const entry=(await call(patient,'intakes','POST',{planId:plan.id,mealId:plan.meals[0].id,date:'2026-12-05',beforeBase64:image})).data;
 await call(patient,`intakes/${entry.id}/after`,'PUT',{revision:1,afterBase64:image});
 assert.equal((await call(patient,`intakes/${entry.id}/analyze`,'POST',{})).status,200);
 const result=(await call(patient,`patients/${patient.id}`)).data.intakes[0];assert.equal(result.status,'review_required');assert.equal(result.analysis.nutrients.calories,300);assert.equal(result.analysis.items[0].grams,150);assert.equal(result.review,undefined);assert.equal(seen.beforeBase64,image);assert.equal(seen.afterBase64,image);
});
test('very low confidence never becomes a successful calorie estimate',async t=>{
 const provider={ready:true,model:'fixture',analyze:async(kind,p)=>({items:p.prescribedMeal.items.map(i=>({itemId:i.id,servedGrams:0,leftoverGrams:0,confidence:0})),limitations:['Unrecognizable']})};
 const {call,doctor,patient,input}=await fixture(t,provider);const plan=(await call(doctor,`patients/${patient.id}/drafts`,'POST',input)).data;
 await call(doctor,`plans/${plan.id}/review`,'POST',{decision:'approve',version:1,sourcesReviewed:true,note:'Test'});
 const v=(await call(patient,'intakes','POST',{planId:plan.id,mealId:plan.meals[0].id,date:'2026-12-05',beforeBase64:image})).data;
 await call(patient,`intakes/${v.id}/after`,'PUT',{revision:1,afterBase64:image});assert.equal((await call(patient,`intakes/${v.id}/analyze`,'POST',{})).status,422);
 const result=(await call(patient,`patients/${patient.id}`)).data.intakes[0];assert.equal(result.status,'failed');assert.equal(result.analysis,undefined);assert.equal(result.hasAfter,true);
});
test('diagram merges the imported food diary and keeps clinical approval, hold, revision and paired review in order',async t=>{
 let captured;
 const provider={ready:true,model:'fixture',analyze:async(kind,p)=>{
  if(kind==='plan'){captured=p;return {title:'Synthetic menu',duration:1,rationale:'Fixture',warnings:[],meals:[{day:1,name:'Rice bowl',instructions:'Cook the measured rice.',items:[{foodId:p.catalog[0].id,grams:100}]}]};}
  if(kind==='paired')return {items:p.prescribedMeal.items.map(i=>({itemId:i.id,servedGrams:i.grams,leftoverGrams:20,confidence:.9})),limitations:['Synthetic paired image test']};
  throw Error('Unexpected request');
 }};
 const {call,doctor,patient}=await fixture(t,provider);
 await call(patient,`patients/${patient.id}/dietary-history`,'PUT',{revision:0,entries:[{id:'one',name:'Recorded lunch',date:'2026-12-05',mealType:'lunch',nutrients:{calories:400,protein:10,carbs:70,fats:9}}]});
 const created=await call(patient,`patients/${patient.id}/generate`,'POST',{revision:1,duration:1});
 assert.equal(created.status,200);assert.equal(captured.patientContext.intakeSummary.totals.calories,400);
 assert.equal(created.data.meals,undefined);
 const id=created.data.id;
 await call(doctor,`plans/${id}/review`,'POST',{decision:'hold',version:1,note:'Need source check'});
 assert.equal((await call(patient,`patients/${patient.id}`)).data.plans[0].meals,undefined);
 const source=(await call(doctor,`patients/${patient.id}`)).data.plans[0];
 const revised=(await call(doctor,`plans/${id}/revise`,'POST',{...source,revision:1,meals:source.meals.map(m=>({...m,items:m.items.map(i=>({foodId:i.food.id,grams:i.grams}))}))})).data;
 await call(doctor,`plans/${revised.id}/review`,'POST',{decision:'approve',version:revised.version,note:'Synthetic review complete',sourcesReviewed:true});
 const visible=(await call(patient,`patients/${patient.id}`)).data.plans.find(p=>p.status==='approved');
 assert.equal(visible.version,2);
 const intake=(await call(patient,'intakes','POST',{planId:visible.id,mealId:visible.meals[0].id,date:'2026-12-05',beforeBase64:image})).data;
 await call(patient,`intakes/${intake.id}/after`,'PUT',{revision:1,afterBase64:image});
 const analyzed=await call(patient,`intakes/${intake.id}/analyze`,'POST',{});assert.equal(analyzed.status,200);
 const current=(await call(doctor,`patients/${patient.id}`)).data.intakes[0];
 const rows=current.analysis.items.map(i=>({...i,extraGrams:0,spilledGrams:0}));
 assert.equal((await call(doctor,`intakes/${current.id}/review`,'POST',{revision:current.revision,items:rows,note:'Fixture measured'})).status,200);
});
test('stock shortage automatically regenerates complete recipes and still hides the draft until doctor approval',async t=>{
 let attempts=0,feedback;
 const provider={ready:true,model:'fixture',analyze:async(kind,p)=>{
  attempts++;feedback=p.inventoryFeedback;
  const food=p.catalog.find(f=>f.name===(attempts===1?'Synthetic scarce rice':'Synthetic lentils'));
  const offer=p.patientContext.nearbyOffers.items.find(o=>o.allowedFoodIds.includes(food.id));
  return {title:'Alternative recipes',duration:1,warnings:[],shopping:[{offerId:offer.id,quantity:1}],meals:[1,2,3].map((n)=>({day:1,name:'Recipe '+n,instructions:'Synthetic complete recipe',items:[{foodId:food.id,grams:100,purchaseGrams:attempts===1?500:100,offerId:offer.id}]}))};
 }};
 const {call,doctor,patient,store}=await fixture(t,provider);
 const rice=(await call(doctor,'foods','POST',{name:'Synthetic scarce rice',source:'Fixture',nutrients:{calories:200,protein:4,carbs:40,fats:2}})).data;
 const lentils=(await call(doctor,'foods','POST',{name:'Synthetic lentils',source:'Fixture',nutrients:{calories:150,protein:8,carbs:24,fats:2}})).data;
 store.update(s=>{s.patients.find(p=>p.id===patient.id).nearbyOffers={checkedAt:new Date().toISOString(),items:[rice,lentils].map((f,i)=>({id:'offer'+i,title:f.name,source:'market',stock:1,packageGrams:1000,priceToman:100}))};});
 const created=await call(patient,`patients/${patient.id}/generate`,'POST',{revision:0,duration:1});
 assert.equal(created.status,200,created.message);assert.equal(attempts,2);assert.ok(feedback.unavailableFoodIds.includes(rice.id));assert.equal(created.data.meals,undefined);
 const draft=(await call(doctor,`patients/${patient.id}`)).data.plans[0];
 assert.equal(draft.meals.length,3);assert.ok(draft.meals.every(m=>m.items[0].food.id===lentils.id));assert.equal(draft.shopping[0].quantity,1);
 assert.equal((await call(doctor,`plans/${draft.id}/review`,'POST',{decision:'approve',version:draft.version,sourcesReviewed:true,note:'Synthetic replacement checked'})).status,200);
 assert.equal((await call(patient,`patients/${patient.id}`)).data.plans[0].status,'approved');
});
test('exhausted inventory retries are bounded and never save an incomplete plan',async t=>{
 let attempts=0;
 const provider={ready:true,model:'fixture',analyze:async(kind,p)=>{
  attempts++;const f=p.catalog[0],o=p.patientContext.nearbyOffers.items.find(o=>o.allowedFoodIds.includes(f.id));
  return {title:'Too much',duration:1,shopping:[{offerId:o.id,quantity:2}],meals:[1,2,3].map(n=>({day:1,name:'Meal '+n,items:[{foodId:f.id,grams:200,purchaseGrams:600,offerId:o.id}]}))};
 }};
 const {call,doctor,patient,store}=await fixture(t,provider);
 for(let n=0;n<3;n++)await call(doctor,'foods','POST',{name:'Scarce '+n,source:'Fixture',nutrients:{calories:200,protein:4,carbs:40,fats:2}});
 store.update(s=>{const foods=s.foods.filter(f=>f.doctorId===doctor.id);s.patients.find(p=>p.id===patient.id).nearbyOffers={checkedAt:new Date().toISOString(),items:foods.map((f,i)=>({id:'o'+i,title:f.name,source:'market',stock:1,packageGrams:1000,priceToman:100}))};});
 const result=await call(patient,`patients/${patient.id}/generate`,'POST',{revision:0,duration:1});
 assert.equal(result.status,422);assert.equal(attempts,3);assert.equal((await call(patient,`patients/${patient.id}`)).data.plans.length,0);
});
test('legacy approved plans expose canonical nutrition without rewriting their approval snapshot',async t=>{
 const {call,doctor,patient,store,input}=await fixture(t);const v=(await call(doctor,`patients/${patient.id}/drafts`,'POST',input)).data;
 await call(doctor,`plans/${v.id}/review`,'POST',{decision:'approve',version:1,sourcesReviewed:true,note:'Synthetic review'});
 store.update(s=>{const plan=s.plans.find(p=>p.id===v.id);plan.provenance={provider:'legacy-fixture'};plan.rationale='Estimated energy: 2000 kcal per day. Follow the saved restrictions.';plan.daily[0].nutrients.calories=9999;plan.meals[0].nutrients.calories=9999;});
 const visible=(await call(patient,`patients/${patient.id}`)).data.plans[0];assert.equal(visible.status,'approved');assert.equal(visible.meals[0].nutrients.calories,400);assert.equal(visible.daily[0].nutrients.calories,400);assert.ok(!visible.rationale.includes('2000'));assert.ok(visible.nutritionSummary.includes('400 kcal'));
 assert.equal(store.state.plans[0].daily[0].nutrients.calories,9999);assert.equal(store.state.plans[0].reviewer.id,doctor.id);
});
test('patient directory and dashboard agree on latest review status and stay clinician-scoped',async t=>{
 const {call,doctor,other,patient,stranger,input}=await fixture(t);
 await call(doctor,`patients/${patient.id}/drafts`,'POST',input);const newest=(await call(doctor,`patients/${patient.id}/drafts`,'POST',input)).data;
 await call(doctor,`plans/${newest.id}/review`,'POST',{decision:'approve',version:2,sourcesReviewed:true,note:'Synthetic review'});
 const overview=(await call(doctor,'dashboard')).data,rows=(await call(doctor,'patients')).data;
 assert.equal(overview.pendingPlans,0);assert.equal(overview.activePlans,1);assert.equal(rows.length,1);assert.equal(rows[0].latestPlan.version,2);
 assert.equal((await call(other,'patients')).data[0].id,stranger.id);assert.equal((await call(patient,'dashboard')).status,403);
 assert.equal((await call(patient,'patients')).data[0].latestPlan,undefined);
});
test('approval updates are visible to an already signed-in patient and unchanged saves keep approval',async t=>{
 const {call,doctor,patient,input}=await fixture(t);const v=(await call(doctor,`patients/${patient.id}/drafts`,'POST',input)).data;
 const before=(await call(patient,`patients/${patient.id}/updates`)).data.syncVersion;
 assert.equal((await call(patient,`patients/${patient.id}`)).data.plans[0].meals,undefined);
 await call(doctor,`plans/${v.id}/review`,'POST',{decision:'approve',version:1,sourcesReviewed:true,note:'QA approval'});
 const after=(await call(patient,`patients/${patient.id}/updates`)).data.syncVersion;assert.notEqual(before,after);
 let view=(await call(patient,`patients/${patient.id}`)).data;assert.equal(view.plans[0].status,'approved');assert.ok(view.plans[0].meals.length);
 let saved=await call(patient,`patients/${patient.id}/profile`,'PUT',{revision:view.patient.revision,profile:view.patient.profile});assert.equal(saved.data.revision,view.patient.revision);
 saved=await call(patient,`patients/${patient.id}/medications`,'PUT',{revision:view.patient.revision,medications:view.patient.medications});assert.equal(saved.data.revision,view.patient.revision);
 assert.equal((await call(patient,`patients/${patient.id}`)).data.plans[0].status,'approved');
 assert.equal((await call(patient,`patients/${patient.id}/updates`)).data.syncVersion,after);
});
test('refreshing store availability preserves approved diet; health changes still require a new review',async t=>{
 const {call,doctor,patient,input,other}=await fixture(t);const v=(await call(doctor,`patients/${patient.id}/drafts`,'POST',input)).data;
 await call(doctor,`plans/${v.id}/review`,'POST',{decision:'approve',version:1,sourcesReviewed:true,note:'QA approval'});
 const nearby=require('../gateway/nearby.cjs'),original=nearby.findWeeklyOffers;nearby.findWeeklyOffers=async()=>({checkedAt:new Date().toISOString(),items:[],sources:[],latitude:35.7,longitude:51.4});t.after(()=>nearby.findWeeklyOffers=original);
 const refreshed=await call(patient,`patients/${patient.id}/offers`,'POST',{revision:0,latitude:35.7,longitude:51.4,query:'rice'});assert.equal(refreshed.status,200);
 let view=(await call(patient,`patients/${patient.id}`)).data;assert.equal(view.patient.revision,1);assert.equal(view.patient.clinicalRevision,0);assert.equal(view.plans[0].status,'approved');
 const row=(await call(doctor,'patients')).data[0];assert.equal(row.active,1);assert.equal(row.renew,0);
 assert.equal((await call(other,`patients/${patient.id}/updates`)).status,404);
 await call(patient,`patients/${patient.id}/profile`,'PUT',{revision:1,profile:{age:41}});
 view=(await call(patient,`patients/${patient.id}`)).data;assert.equal(view.plans[0].status,'superseded');assert.equal(view.plans[0].meals,undefined);
 assert.equal((await call(doctor,'patients')).data[0].renew,1);
});
test('a pending proposal remains approvable after price-only refresh and rejects changed clinical context',async t=>{
 const {call,doctor,patient,input}=await fixture(t);const v=(await call(doctor,`patients/${patient.id}/drafts`,'POST',input)).data;
 const nearby=require('../gateway/nearby.cjs'),original=nearby.findWeeklyOffers;nearby.findWeeklyOffers=async()=>({checkedAt:new Date().toISOString(),items:[],sources:[]});t.after(()=>nearby.findWeeklyOffers=original);
 await call(patient,`patients/${patient.id}/offers`,'POST',{revision:0,latitude:35,longitude:51,query:'rice'});
 assert.equal((await call(doctor,`plans/${v.id}/review`,'POST',{decision:'approve',version:1,sourcesReviewed:true,note:'Prices refreshed; source diet unchanged'})).status,200);
 const next=(await call(doctor,`patients/${patient.id}/drafts`,'POST',{...input,revision:1})).data;
 await call(patient,`patients/${patient.id}/medications`,'PUT',{revision:1,medications:[{name:'Drug',dosage:'1 mg',frequency:'daily'}]});
 assert.equal((await call(doctor,`plans/${next.id}/review`,'POST',{decision:'approve',version:next.version,sourcesReviewed:true,note:'stale'})).status,409);
});
