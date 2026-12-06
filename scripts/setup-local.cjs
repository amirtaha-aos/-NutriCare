const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),envPath=path.join(root,'gateway/.env');
let token;
if(fs.existsSync(envPath)){token=fs.readFileSync(envPath,'utf8').match(/^GATEWAY_TOKEN=(.+)$/m)?.[1];if(!token)throw Error('Existing .env has no GATEWAY_TOKEN.');}
else{token=crypto.randomBytes(32).toString('hex');fs.writeFileSync(envPath,`AI_PROVIDER=gemini\nGEMINI_API_KEY=\nGEMINI_MODEL=gemini-3.8-flash\nOPENROUTER_API_KEY=\nAI_MODEL=google/gemini-3.8-flash\nGATEWAY_TOKEN=${token}\nHOST=127.0.0.1\nPORT=3001\n`,{mode:0o600});}
fs.writeFileSync(path.join(root,'src/services/localConnection.ts'),`// Personal emulator pairing only; provider key is never included.\nexport default ${JSON.stringify({url:'http://10.0.2.2:3001/api',token})};\n`,{mode:0o600});
console.log('Local pairing configured. Set GEMINI_API_KEY in gateway/.env when ready.');
