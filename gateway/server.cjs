const http=require('node:http'),crypto=require('node:crypto');
const {createProvider,ServiceError}=require('./provider.cjs');
const {createCareApi}=require('./care-api.cjs');
function createServer({provider=createProvider(),token=process.env.GATEWAY_TOKEN,careStore,managedAuth}={}){
 if(!token||token.length<32)throw Error('GATEWAY_TOKEN must be at least 32 characters. Run npm run setup:local.');
 const care=careStore?createCareApi({store:careStore,provider,managedAuth}):null;
 const counters=new Map();let active=0;
 return http.createServer(async(req,res)=>{
  const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify(data));};
  if((req.url||'').split('?')[0].startsWith('/api/care/')){if(!care)return send(503,{success:false,message:'Clinical workflow storage is not configured. Run setup:care.'});return care(req,res,(req.url||'').split('?')[0]);}
  const auth=Buffer.from(req.headers.authorization||'');const expected=Buffer.from('Bearer '+token);
  if(auth.length!==expected.length||!crypto.timingSafeEqual(auth,expected))return send(401,{success:false,message:'Connection token is missing or invalid.',code:'UNAUTHORIZED'});
  const path=(req.url||'').split('?')[0];
  if(req.method==='GET'&&path==='/api/status')return send(200,{success:true,data:{configured:provider.ready,provider:provider.provider||'OpenRouter',model:provider.model,testOnly:!!provider.testOnly}});
  const kind={'/api/ai/food':'food','/api/ai/lab':'lab','/api/ai/drugs':'drugs','/api/ai/chat':'chat','/api/ai/movement':'movement'}[path];
  if(req.method!=='POST'||!kind)return send(404,{success:false,message:'Not found.'});
  const bucket=Math.floor(Date.now()/60000);if(!counters.has(bucket)){counters.clear();counters.set(bucket,0);}
  if(counters.get(bucket)>=20||active>=2)return send(429,{success:false,message:'Please wait before starting another analysis.'});
  counters.set(bucket,counters.get(bucket)+1);active++;
  try{
   if(!String(req.headers['content-type']).startsWith('application/json'))throw new ServiceError('JSON required.',415);
   const chunks=[];let size=0;
   for await(const chunk of req){size+=chunk.length;if(size>9*1024*1024)throw new ServiceError('Image/request too large.',413);chunks.push(chunk);}
   let body;try{body=JSON.parse(Buffer.concat(chunks).toString());}catch{throw new ServiceError('Invalid JSON.',400);}
   if(!body||Array.isArray(body)||typeof body!=='object')throw new ServiceError('Invalid request.',400);
   const result=await provider.analyze(kind,body);send(200,{success:true,data:result});
  }catch(e){send(e.status||500,{success:false,code:e.code||'SERVER_ERROR',message:e.status?e.message:'The analysis could not be completed.'});}finally{active--;}
 });
}
if(require.main===module){const {CareStore}=require('./care-store.cjs');const path=require('node:path');const careStore=process.env.CARE_STORAGE_KEY?new CareStore({key:process.env.CARE_STORAGE_KEY,file:path.resolve(process.env.CARE_DATA_FILE||'gateway/data/care.enc')}):undefined;const server=createServer({careStore});server.requestTimeout=90000;server.listen(Number(process.env.PORT||3001),process.env.HOST||'127.0.0.1',()=>console.log('NutriCare AI gateway ready on port '+(process.env.PORT||3001)));}
module.exports={createServer};
