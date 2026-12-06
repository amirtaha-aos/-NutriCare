const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('fs'),vm=require('vm'),path=require('path');
const ts=require('typescript');const root=path.resolve(__dirname,'..');
function setup(legacy){let account={id:"patient-a",name:"Patient A",email:"a@example.test"};const encrypted=new Map(),plain=new Map(legacy?[['nutricare2.localApi.v1',JSON.stringify(legacy)]]:[]);const adapter=map=>({getItem:async k=>map.get(k)||null,setItem:async(k,v)=>map.set(k,v),removeItem:async k=>map.delete(k)});const cache=new Map();let analysisCalls=[];
 function load(file){if(cache.has(file))return cache.get(file).exports;const module={exports:{}};cache.set(file,module);const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,esModuleInterop:true}}).outputText;
 const localRequire=name=>{if(name==='./care.service')return {savedCareAccount:async()=>account};if(name==='@react-native-async-storage/async-storage')return adapter(plain);if(name==='react-native-encrypted-storage')return adapter(encrypted);if(name==='./aiGateway.service')return {aiRequest:async(kind,payload)=>{analysisCalls.push({kind,payload});throw Object.assign(Error('not configured'),{response:{status:503,data:{message:'AI not configured'}}})}};if(name.startsWith('.'))return load(path.resolve(path.dirname(file),name+'.ts'));return require(name)};
 vm.runInNewContext('(function(require,module,exports){'+code+'\n})',{URLSearchParams,console,Date,Promise})(localRequire,module,module.exports);return module.exports;
 }
 const api=load(path.join(root,'src/services/localApi.service.ts')).localApiService;
 const call=(url,method='get',data={},params={})=>api.handle({url,method,data,params,baseURL:'local://nutricare'});
 return {call,encrypted,plain,load,analysisCalls,setAccount:a=>{account=a;}};
}
test('concurrent meal writes are serialized and persisted',async()=>{const s=setup();await Promise.all(Array.from({length:12},()=>s.call('/meals','post',{foodId:'food_apple',servings:1})));const r=await s.call('/meals/daily');assert.equal(r.data.data.meals.length,12);assert.equal(r.data.data.totalCalories,1140);assert.equal(s.encrypted.size,1);assert.equal(s.plain.size,0)});
test('unknown barcode never defaults to apple and invalid serving counts fail',async()=>{const s=setup();assert.equal((await s.call('/nutrition/scan-barcode','post',{barcode:'unknown'})).status,404);for(const servings of [-1,0,'abc',101])assert.equal((await s.call('/meals','post',{foodId:'food_apple',servings})).status,400)});
test('manual food label flows through search, meal totals and deletion',async()=>{const s=setup();const f=(await s.call('/foods/custom','post',{name:'My bread',nutrition:{calories:80,protein:3,carbs:15,fats:1}})).data.data;assert.ok(f.id);const m=(await s.call('/meals','post',{foodId:f.id,servings:2})).data.data;assert.equal(m.nutrition.calories,160);await s.call('/meals/'+m.id,'delete');assert.equal((await s.call('/meals/daily')).data.data.totalCalories,0)});
test('unconfigured lab analysis saves no success record',async()=>{const s=setup();await assert.rejects(s.call('/health/lab-test','post',{imageBase64:'test',testType:'test'}));assert.equal((await s.call('/health/profile')).data.data.labTests.length,0);assert.equal(s.analysisCalls[0].kind,'lab')});
test('new managed accounts never inherit unassigned legacy records',async()=>{const legacy={users:[{id:'old',password:'old-secret'}],currentUserId:'old',medications:[{name:'Private medication'}],labTests:[]};const s=setup(legacy);const r=(await s.call('/health/profile')).data.data;assert.equal(r.medications.length,0);assert.equal(r.labTests.length,0);assert.equal(s.plain.size,1);assert.ok(![...s.encrypted.values()][0].includes('old-secret'));});
test('account switch isolates personal records and signed-out requests are denied',async()=>{const s=setup();await s.call('/meals','post',{foodId:'food_apple',servings:1});s.setAccount({id:'patient-b',name:'Patient B'});assert.equal((await s.call('/meals/daily')).data.data.meals.length,0);s.setAccount({id:'patient-a',name:'Patient A'});assert.equal((await s.call('/meals/daily')).data.data.meals.length,1);s.setAccount(null);assert.equal((await s.call('/meals/daily')).status,401);});
test('recipe preferences are respected and shopping amounts follow duration',()=>{const s=setup();const {makeMealPlan}=s.load(path.join(root,'src/services/realLogic.ts'));const p=makeMealPlan({id:'a'},{duration:3,preferences:{vegan:true,dairyFree:true}});const text=JSON.stringify(p.meals).toLowerCase();for(const word of ['chicken','yogurt','milk','egg'])assert.ok(!text.includes(word));assert.equal(p.meals.length,3);assert.equal(p.totalEstimatedCost,null);assert.throws(()=>makeMealPlan({id:'a'},{duration:-1}))});
test('workout templates persist and activation is real',async()=>{const s=setup();assert.equal((await s.call('/workout-plan')).data.data.length,0);const p=(await s.call('/workout-plan/generate','post')).data.data;await s.call('/workout-plan/'+p._id+'/activate','post');assert.equal((await s.call('/workout-plan')).data.data[0].isActive,true)});
test('exercise guide has every field used by the screen',async()=>{const s=setup();const g=(await s.call('/exercise-analysis/guidance/squat')).data.data;assert.equal(g.difficulty,'beginner');assert.ok(Array.isArray(g.keyPoints));assert.equal(typeof g.equipment,'string');assert.equal((await s.call('/exercise-analysis/analyze-position','post',{})).status,503)});
test('real errors reject axios calls',async()=>{const s=setup();const client=s.load(path.join(root,'src/services/api.config.ts')).apiClient;await assert.rejects(client.get('/not-found'),e=>e.response.status===404)});
test('lab trends only compare numeric values with matching units',()=>{const s=setup();const {labTrends}=s.load(path.join(root,'src/services/realLogic.ts'));const r=labTrends([{testDate:'2026-01-01',results:{extractedValues:[{parameter:'X',value:'2',unit:'mg'}]}},{testDate:'2026-01-02',results:{extractedValues:[{parameter:'X',value:'3',unit:'mg'},{parameter:'X',value:'4',unit:'g'}]}}]);assert.equal(r.trends.length,1);assert.equal(r.trends[0].points.length,2)});

test('USDA foods are searchable by Persian name and energy and log by 100 g serving',async()=>{
 const s=setup();
 const rice=(await s.call('/foods/search','get',{}, {query:'برنج',limit:20})).data.data.find(f=>f.id.startsWith('fdc'));
 assert.ok(rice);
 const byEnergy=(await s.call('/foods/search','get',{}, {query:String(Math.round(rice.nutrition.calories)),limit:20})).data.data;
 assert.ok(byEnergy.length);assert.ok(byEnergy.every(f=>Math.round(f.nutrition.calories)===Math.round(rice.nutrition.calories)));
 const added=(await s.call('/meals','post',{foodId:rice.id,servings:1.5})).data.data;
 assert.equal(rice.servingSize,'100');assert.ok(Math.abs(added.nutrition.calories-rice.nutrition.calories*1.5)<1);
});
test('medication search accepts Persian diabetes and generic ingredient names',()=>{
 const s=setup();const {searchDrugs}=s.load(path.join(root,'src/services/catalogSearch.ts'));
 assert.ok(searchDrugs('متفورمین').some(x=>x.toLowerCase()==='metformin'));
 assert.ok(searchDrugs('insulin').length);assert.deepEqual([...searchDrugs('')],[]);
});
