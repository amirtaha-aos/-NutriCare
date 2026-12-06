import { DurableObject } from 'cloudflare:workers';
import { Buffer } from 'node:buffer';
import { Readable } from 'node:stream';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import api from '../care-api.cjs';
import auth from '../managed-auth.cjs';
import persistence from '../care-store.cjs';
import providers from '../provider.cjs';

const json = (body,status=200) => Response.json(body,{status,headers:{'Cache-Control':'no-store'}});

class SqlFile {
  constructor(storage) {
    this.storage = storage;
    storage.sql.exec('CREATE TABLE IF NOT EXISTS encrypted_chunks (part INTEGER PRIMARY KEY, bytes BLOB NOT NULL)');
  }
  read() {
    const rows = this.storage.sql.exec('SELECT bytes FROM encrypted_chunks ORDER BY part').toArray();
    return rows.length ? Buffer.concat(rows.map(row=>Buffer.from(row.bytes))) : null;
  }
  write(bytes) {
    this.storage.transactionSync(()=>{
      const sql=this.storage.sql;
      sql.exec('DELETE FROM encrypted_chunks');
      for(let offset=0;offset<bytes.length;offset+=65536){
        sql.exec('INSERT INTO encrypted_chunks VALUES (?,?)',offset,Uint8Array.from(bytes.subarray(offset,offset+65536)).buffer);
      }
    });
  }
}

export class Clinic extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    const store=new persistence.CareStore({key:env.CARE_STORAGE_KEY,storage:new SqlFile(ctx.storage)});
    const clinicians=(env.CARE_ADMIN_EMAILS||'').split(',').map(s=>s.trim().toLowerCase()).filter(Boolean);
    if(!store.state.accounts.length && clinicians.length===1) {
      store.update(s=>s.accounts.push({id:crypto.randomUUID(),role:'clinician',name:'NutriCare clinician',email:clinicians[0]}));
    }
    this.analysisMinute=-1;
    this.analysisCount=0;
    this.activeAnalyses=0;
    const issuer='https://'+env.AUTH0_DOMAIN+'/';
    const keys=createRemoteJWKSet(new URL('.well-known/jwks.json',issuer));
    this.identity=auth.createManagedAuth({store,domain:env.AUTH0_DOMAIN,clientId:env.AUTH0_CLIENT_ID,audience:env.AUTH0_AUDIENCE,adminEmails:env.CARE_ADMIN_EMAILS,adminAccountId:'',defaultDoctorId:'',verify:async token=>(await jwtVerify(token,keys,{issuer,audience:env.AUTH0_AUDIENCE,algorithms:['RS256']})).payload});
    this.provider=providers.createProvider({provider:env.AI_PROVIDER||'groq',apiKey:env.GROQ_API_KEY||'',model:env.GROQ_MODEL,testOnly:env.AI_TEST_ONLY==='true'});
    this.care=api.createCareApi({store,provider:this.provider,managedAuth:this.identity});
  }
  async fetch(request) {
    const path=new URL(request.url).pathname;
    try {
      if(path.startsWith('/api/care/')){
        const req= request.body ? Readable.fromWeb(request.body) : Readable.from([]);
        req.method=request.method;
        req.headers=Object.fromEntries(request.headers);
        let status=500, response;
        const res={writeHead(code){status=code;},end(body){response=new Response(body,{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});}};
        await this.care(req,res,path);
        return response;
      }
      const token=(request.headers.get('authorization')||'').replace(/^Bearer /,'');
      if(!token || token.split('.').length!==3)return json({success:false,message:'Please sign in.'},401);
      await this.identity.actor(token);
      const p=this.provider;
      if(path==='/api/status' && request.method==='GET')return json({success:true,data:{configured:p.ready,provider:p.provider,model:p.model,testOnly:p.testOnly}});
      const kind=path.match(/^\/api\/ai\/(food|lab|drugs|chat|movement)$/)?.[1];
      if(!kind || request.method!=='POST')return json({success:false,message:'Route not found.'},404);
      const minute=Math.floor(Date.now()/60000);
      if(this.analysisMinute!==minute){this.analysisMinute=minute;this.analysisCount=0;}
      if(this.analysisCount>=20 || this.activeAnalyses>=2)return json({success:false,message:'Please retry shortly.'},429);
      this.analysisCount++;
      this.activeAnalyses++;
      try {
      const reader=request.body?.getReader(),chunks=[];let size=0;
      if(!reader)return json({success:false,message:'JSON required.'},400);
      for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>9*1024*1024){await reader.cancel();return json({success:false,message:'Payload too large.'},413);}chunks.push(value);}
      let payload;try{payload=JSON.parse(Buffer.concat(chunks).toString());}catch{return json({success:false,message:'Invalid JSON.'},400);}
      return json({success:true,data:await p.analyze(kind,payload)});
      } finally { this.activeAnalyses--; }
    }catch(error){return json({success:false,message:error.status?error.message:'Unable to complete this request.'},error.status||500);}
  }
}
export default {fetch(request,env){return env.CLINIC.get(env.CLINIC.idFromName('nutricare')).fetch(request);}};
