// Run after setting AUTH0_DOMAIN, AUTH0_CLIENT_ID and AUTH0_AUDIENCE in gateway/.env.
// Client ID/domain are public; client secrets must never enter the mobile bundle.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');process.loadEnvFile(path.join(root,'gateway/.env'));
const domain=(process.env.AUTH0_DOMAIN||'').trim(),clientId=(process.env.AUTH0_CLIENT_ID||'').trim(),audience=(process.env.AUTH0_AUDIENCE||'').trim();
if(!/^[a-z0-9][a-z0-9.-]+$/.test(domain)||!clientId||!audience)throw Error('Set AUTH0_DOMAIN (hostname only), AUTH0_CLIENT_ID and AUTH0_AUDIENCE in gateway/.env first.');
fs.writeFileSync(path.join(root,'src/services/auth0.config.json'),JSON.stringify({domain,clientId,audience},null,2)+'\n');
console.log('Public mobile identity configuration written. Rebuild Android and restart the gateway.');
console.log(`Allowed callback and logout URL: com.nutricare.auth0://${domain}/android/com.nutricare/callback`);
