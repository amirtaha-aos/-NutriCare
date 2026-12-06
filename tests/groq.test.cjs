const {test}=require('node:test'),assert=require('node:assert/strict');
const {createProvider}=require('../gateway/provider.cjs');
const image=Buffer.from([137,80,78,71,13,10,26,10,0]).toString('base64');
const food={foodItems:[{name:'Synthetic fixture',estimatedAmount:'100 g',nutrition:{calories:100,protein:2,carbs:20,fats:1,fiber:0,sugar:0,sodium:0},confidence:.7}],recommendations:[],limitations:['Test fixture']};
const lab={overallAssessment:{severity:'unknown',summary:'Synthetic report',keyFindings:[]},extractedValues:[{parameter:'Test marker',value:'10',unit:'test units',normalRange:'5–15',status:'unknown',interpretation:'Test only'}],abnormalities:[],limitations:['Synthetic report'],nextSteps:[]};
const drugs={severity:'unknown',hasInteractions:false,urgency:'consult',summary:'Test only',interactions:[],unrecognizedMedications:['Synthetic drug'],limitations:['No clinical screening']};
for(const [kind,input,output] of [['food',{imageBase64:image},food],['lab',{imageBase64:image},lab],['drugs',{medications:[{name:'Synthetic drug'}]},drugs],['paired',{beforeBase64:image,afterBase64:image},{items:[{itemId:'test-item',servedGrams:100,leftoverGrams:20,confidence:.6}],limitations:[]}]] ){
 test(`direct Groq ${kind} uses the correct endpoint, structured output and no OpenRouter routing`,async()=>{
 let calls=0;const p=createProvider({provider:'groq',apiKey:'synthetic-key',fetchImpl:async(url,options)=>{calls++;assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');assert.equal(options.headers.Authorization,'Bearer synthetic-key');const b=JSON.parse(options.body);assert.equal(b.model,'qwen/qwen3.8-27b');assert.ok(!b.messages[0].content.includes('technical evaluation with synthetic examples'));assert.equal(b.provider,undefined);assert.equal(b.response_format.type,'json_object');const images=b.messages[1].content.filter(c=>c.type==='image_url');assert.equal(images.length,kind==='drugs'?0:kind==='paired'?2:1);return {ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify(output)}}]})};}});
 const result=await p.analyze(kind,input);assert.equal(calls,1);assert.equal(result.provenance.provider,'Groq');assert.equal(result.provenance.testOnly,undefined);assert.equal(result.requiresReview,true);
 });
}
test('Groq missing key never makes a network request',async()=>{const p=createProvider({provider:'groq',apiKey:'',fetchImpl:async()=>{throw Error('Network must not run');}});await assert.rejects(p.analyze('food',{imageBase64:image}),e=>e.code==='AI_NOT_CONFIGURED');});
test('Groq quota errors do not retry or fall back to a paid provider',async()=>{let calls=0;const p=createProvider({provider:'groq',apiKey:'x',fetchImpl:async()=>{calls++;return {ok:false,status:429};}});await assert.rejects(p.analyze('food',{imageBase64:image}),e=>e.status===429);assert.equal(calls,1);});
test('Groq malformed output and refusals cannot become saved results',async()=>{for(const choice of [{finish_reason:'length',message:{content:'{}'}},{finish_reason:'stop',message:{refusal:'blocked'}},{finish_reason:'stop',message:{content:JSON.stringify({foodItems:[]})}}]){const p=createProvider({provider:'groq',apiKey:'x',fetchImpl:async()=>({ok:true,json:async()=>({choices:[choice]})})});await assert.rejects(p.analyze('food',{imageBase64:image}),e=>e.code==='INVALID_AI_RESPONSE');}});
test('plan rate limit retries once after the provider delay within the request deadline',async()=>{
 let calls=0;const delays=[];const output={title:'Synthetic menu',duration:1,rationale:'Test',warnings:[],meals:[{day:1,name:'Lunch',instructions:'Test',items:[{foodId:'f',grams:100}]}]};
 const p=createProvider({provider:'groq',apiKey:'x',sleepImpl:async ms=>delays.push(ms),fetchImpl:async()=>++calls===1?{ok:false,status:429,headers:new Headers({'retry-after':'2'})}:{ok:true,json:async()=>({choices:[{finish_reason:'stop',message:{content:JSON.stringify(output)}}]})}});
 const result=await p.analyze('plan',{duration:1});assert.equal(calls,2);assert.deepEqual(delays,[2000]);assert.equal(result.meals.length,1);
});
test('plan retries cannot wait beyond the deadline or repeatedly spend free quota',async()=>{
 for(const delay of ['50','2']){let calls=0;const p=createProvider({provider:'groq',apiKey:'x',sleepImpl:async()=>{},fetchImpl:async()=>{calls++;return {ok:false,status:429,headers:new Headers({'retry-after':delay})};}});await assert.rejects(p.analyze('plan',{duration:1,timeoutMs:delay==='50'?60000:5000}),e=>e.status===429);assert.equal(calls,1);}
 let calls=0;const p=createProvider({provider:'groq',apiKey:'x',sleepImpl:async()=>{},fetchImpl:async()=>{calls++;return {ok:false,status:429,headers:new Headers({'retry-after':'2'})};}});await assert.rejects(p.analyze('plan',{duration:1}),e=>e.status===429);assert.equal(calls,2);
});
