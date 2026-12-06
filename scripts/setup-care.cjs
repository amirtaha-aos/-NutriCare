// Run locally on the server. Never bundle clinician credentials into the mobile app.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {CareStore}=require('../gateway/care-store.cjs');
const root=path.resolve(__dirname,'..'),envPath=path.join(root,'gateway/.env');
if(!fs.existsSync(envPath))require('./setup-local.cjs');
let env=fs.readFileSync(envPath,'utf8');let key=env.match(/^CARE_STORAGE_KEY=([a-f0-9]{64})$/m)?.[1];
if(!key){key=crypto.randomBytes(32).toString('hex');env+='\nCARE_STORAGE_KEY='+key+'\n';fs.writeFileSync(envPath,env,{mode:0o600});fs.chmodSync(envPath,0o600);}
const file=path.join(root,'gateway/data/care.enc');const store=new CareStore({file,key});
if(!store.state.accounts.some(a=>a.role==='clinician')){
 const account=store.provision(process.argv[2]||'Local nutrition clinician','clinician');
 fs.writeFileSync(path.join(root,'gateway/care-access.json'),JSON.stringify({server:'http://10.0.2.2:3001/api',...account},null,2),{mode:0o600,flag:'wx'});
 console.log('Clinician access created in gateway/care-access.json (private, do not commit).');
}else console.log('Clinical storage already configured; existing accounts preserved.');
console.log('Restart the gateway, then open the Plan tab and sign in with the clinician token. Create patient access from the clinician panel.');
