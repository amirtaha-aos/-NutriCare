// A synthetic text-only smoke test. Never prints keys or sends patient records.
const path=require('node:path');process.loadEnvFile(path.resolve(__dirname,'../gateway/.env'));
const {createProvider}=require('../gateway/provider.cjs');
(async()=>{const p=createProvider({provider:'gemini'});if(!p.ready)throw Error('GEMINI_API_KEY is missing from gateway/.env.');const r=await p.analyze('chat',{message:'Technical connectivity test only. Reply with the word Connected.',language:'en'});console.log(JSON.stringify({connected:true,provider:r.provenance.provider,model:r.provenance.model,testOnly:true,reply:r.reply}));})().catch(e=>{console.error(e.message);process.exitCode=1;});
