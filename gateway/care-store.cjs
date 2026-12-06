const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const hash=token=>crypto.createHash('sha256').update(token).digest('hex');
class CareError extends Error {constructor(message,status=400){super(message);this.status=status;}}
const need=(ok,message,status=400)=>{if(!ok)throw new CareError(message,status);};
class CareStore {
 constructor({file,key,storage}){
  need(/^[a-f0-9]{64}$/i.test(key||''),'CARE_STORAGE_KEY must be 32 random bytes encoded as hex.',503);
  this.storage=storage;this.file=file;this.key=Buffer.from(key,'hex');
  this.state={accounts:[],patients:[],foods:[],plans:[],intakes:[],audit:[]};
  const b=storage?storage.read():(fs.existsSync(file)?fs.readFileSync(file):null);
  if(b){
   const dec=crypto.createDecipheriv('aes-256-gcm',this.key,b.subarray(0,12));dec.setAuthTag(b.subarray(12,28));
   this.state=JSON.parse(Buffer.concat([dec.update(b.subarray(28)),dec.final()]).toString());
  }
 }
 update(fn){
  const next=structuredClone(this.state);const result=fn(next);
  const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',this.key,iv);
  const encrypted=Buffer.concat([cipher.update(Buffer.from(JSON.stringify(next),"utf8")),cipher.final()]);
  const bytes=Buffer.concat([iv,cipher.getAuthTag(),encrypted]);
  if(this.storage)this.storage.write(bytes);else this.writeFile(bytes);
  this.state=next;return structuredClone(result??null);
 }
 writeFile(bytes){
  fs.mkdirSync(path.dirname(this.file),{recursive:true,mode:0o700});
  const tmp=this.file+'.tmp';const fd=fs.openSync(tmp,'w',0o600);
  try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  fs.renameSync(tmp,this.file);
 }
 actor(token){return this.state.accounts.find(a=>!a.revoked&&a.tokenHash===hash(token||''));}
 provision(name,role,doctorId){
  need(['clinician','patient'].includes(role),'Invalid role');
  const token=crypto.randomBytes(32).toString('base64url'),id=crypto.randomUUID();
  const account=this.update(s=>{
   if(role==='patient')need(s.accounts.some(a=>a.id===doctorId&&a.role==='clinician'),'Clinician not found',404);
   const a={id,name:String(name).trim().slice(0,120),role,doctorId,tokenHash:hash(token)};need(a.name,'Name required');s.accounts.push(a);
   if(role==='patient')s.patients.push({id,name:a.name,doctorId,revision:0,profile:{},medications:[],labs:[],drugAnalysis:null,updatedAt:new Date().toISOString()});
   audit(s,a.id,'account.created',id);return {id,name:a.name,role,doctorId};
  });return {...account,token};
 }
}
function audit(s,actorId,action,subjectId,details={}){s.audit.push({id:crypto.randomUUID(),actorId,action,subjectId,details,at:new Date().toISOString()});}
module.exports={CareStore,CareError,need,audit,hash};
