const {test}=require('node:test'),assert=require('node:assert/strict');
const {patientSummary,selectPatients,matchesCategory,nextSection}=require('../gateway/clinic-directory.cjs');
const patient={id:'p',name:'علی كریمی',doctorId:'d',revision:4,profile:{},labs:[{status:'review_required'}],updatedAt:'2026-12-05'};
const state={accounts:[{id:'p',email:'p@example.test'}],intakes:[],plans:[{id:'old',patientId:'p',status:'pending',version:1,contextRevision:4},{id:'approved',patientId:'p',status:'approved',version:2,contextRevision:4}]};
test('directory classifies the latest plan and does not inflate work with older drafts',()=>{
 const p=patientSummary(state,patient);assert.equal(p.plans,0);assert.equal(p.active,1);assert.equal(p.labs,1);assert.equal(p.latestPlan.version,2);
 assert.ok(matchesCategory(p,'active'));assert.ok(matchesCategory(p,'labs'));assert.ok(!matchesCategory(p,'plans'));assert.equal(nextSection(p,'labs'),'records');
 const changed=patientSummary(state,{...patient,revision:5});assert.equal(changed.renew,1);assert.equal(changed.active,0);assert.equal(nextSection(changed,'renew'),'plans');
});
test('name/email/ID search, Persian normalization, categories and sorting use real row data',()=>{
 const a=patientSummary(state,patient),b={...a,id:'b',name:'Bea',email:'b@example.test',latestPlan:null,active:0,labs:0,plans:1,lastActivity:'2026-12-06'};
 assert.deepEqual(selectPatients([a,b],'علی کریمی').map(p=>p.id),['p']);assert.equal(selectPatients([a,b],'b@example.test')[0].id,'b');
 assert.deepEqual(selectPatients([a,b],'','active').map(p=>p.id),['p']);assert.equal(selectPatients([a,b],'','new').length,1);
 assert.equal(selectPatients([a,b],'','all','priority')[0].id,'b');assert.equal(selectPatients([a,b],'','all','recent')[0].id,'b');
 assert.equal(selectPatients([a,b],'no-match').length,0);
});
