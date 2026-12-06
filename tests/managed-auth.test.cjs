const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {generateKeyPair,SignJWT,jwtVerify}=require('jose');
const {CareStore}=require('../gateway/care-store.cjs');
const {createManagedAuth}=require('../gateway/managed-auth.cjs');
const {createServer}=require('../gateway/server.cjs');
const {createProvider}=require('../gateway/provider.cjs');
async function fixture(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nc-identity-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const store=new CareStore({file:path.join(dir,'care.enc'),key:'ab'.repeat(32)});const doctor=store.provision('Clinic administrator','clinician');
 const {privateKey,publicKey}=await generateKeyPair('RS256');let profile={sub:'auth0|admin',email:'admin@example.test',email_verified:true,name:'Administrator'};
 const auth=createManagedAuth({store,domain:'example.auth0.com',clientId:'test-client',audience:'https://nutricare.test/api',adminEmails:'admin@example.test',adminAccountId:doctor.id,defaultDoctorId:doctor.id,verify:async token=>(await jwtVerify(token,publicKey,{issuer:'https://example.auth0.com/',audience:'https://nutricare.test/api',algorithms:['RS256']})).payload,fetchImpl:async()=>({ok:true,json:async()=>profile})});
 const token=async(sub='auth0|admin',extra={})=>new SignJWT({azp:'test-client',...extra}).setProtectedHeader({alg:'RS256'}).setSubject(sub).setIssuer('https://example.auth0.com/').setAudience('https://nutricare.test/api').setExpirationTime('1h').sign(privateKey);
 return {store,doctor,auth,token,profile:v=>{profile=v;}};
}
test('verified designated admin links existing account; no password or token is stored',async t=>{
 const x=await fixture(t);const token=await x.token();const a=await x.auth.actor(token);assert.equal(a.id,x.doctor.id);assert.equal(a.role,'clinician');assert.equal(a.tokenHash,undefined);assert.equal(x.store.actor(x.doctor.token),undefined);assert.equal(x.store.state.accounts.length,1);assert.equal((await x.auth.actor(token)).id,a.id);
});
test('patient sign-up cannot grant administrator role, and creates a separate assigned record',async t=>{
 const x=await fixture(t);x.profile({sub:'google-oauth2|patient',email:'patient@example.test',email_verified:true,name:'Patient'});
 const a=await x.auth.actor(await x.token('google-oauth2|patient',{role:'clinician',admin:true}));assert.equal(a.role,'patient');assert.equal(a.doctorId,x.doctor.id);assert.equal(x.store.state.patients.length,1);
});
test('rejects unverified email, tampered JWT and wrong application',async t=>{
 const x=await fixture(t);x.profile({sub:'auth0|admin',email:'admin@example.test',email_verified:false});await assert.rejects(x.auth.actor(await x.token()),/Verify your email/);await assert.rejects(x.auth.actor('not.a.jwt'),/expired or invalid/);await assert.rejects(x.auth.actor(await x.token('auth0|admin',{azp:'other-client'})),/not issued/);assert.equal(x.store.state.accounts.length,1);
});
test('provider subject cannot be replaced by another identity sharing the email',async t=>{
 const x=await fixture(t);await x.auth.actor(await x.token());x.profile({sub:'google-oauth2|other',email:'admin@example.test',email_verified:true});await assert.rejects(x.auth.actor(await x.token('google-oauth2|other')),/different sign-in identity/);
});
test('concurrent first sign-ins produce one patient and revoked identity is denied',async t=>{
 const x=await fixture(t);x.profile({sub:'auth0|patient',email:'patient@example.test',email_verified:true});const token=await x.token('auth0|patient');const [a,b]=await Promise.all([x.auth.actor(token),x.auth.actor(token)]);assert.equal(a.id,b.id);assert.equal(x.store.state.patients.length,1);x.store.update(s=>{s.accounts.find(v=>v.id===a.id).revoked=true;});await assert.rejects(x.auth.actor(token),/disabled/);
});
test('managed API limits dashboard and invitation creation to clinician; patient cannot read another record',async t=>{
 const x=await fixture(t);const adminToken=await x.token();await x.auth.actor(adminToken);
 x.profile({sub:'auth0|patient',email:'patient@example.test',email_verified:true});const patientToken=await x.token('auth0|patient');await x.auth.actor(patientToken);
 const server=createServer({token:'legacy-'.repeat(8),provider:createProvider({apiKey:''}),careStore:x.store,managedAuth:x.auth});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>server.close(r)));
 const call=async(token,route,method='GET',body)=>{const r=await fetch(`http://127.0.0.1:${server.address().port}/api/care/${route}`,{method,headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined});return {status:r.status,body:await r.json()};};
 assert.equal((await call(patientToken,'dashboard')).status,403);assert.equal((await call(adminToken,'dashboard')).body.data.patients,1);
 const invite=await call(adminToken,'patients','POST',{name:'Invited patient',email:'invite@example.test'});assert.equal(invite.status,200);assert.equal(invite.body.data.token,undefined);assert.equal((await call(patientToken,`patients/${invite.body.data.id}`)).status,404);assert.equal((await call(patientToken,'patients','POST',{name:'Escalation',email:'other@example.test'})).status,403);
 x.profile({sub:'auth0|invited',email:'invite@example.test',email_verified:true});assert.equal((await x.auth.actor(await x.token('auth0|invited'))).id,invite.body.data.id);
});
