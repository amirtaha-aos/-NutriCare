const {createRemoteJWKSet,jwtVerify}=require('jose');
const {need,audit,hash}=require('./care-store.cjs');
function createManagedAuth({store,domain=process.env.AUTH0_DOMAIN,clientId=process.env.AUTH0_CLIENT_ID,audience=process.env.AUTH0_AUDIENCE,adminEmails=process.env.CARE_ADMIN_EMAILS||'',adminAccountId=process.env.CARE_ADMIN_ACCOUNT_ID,defaultDoctorId=process.env.CARE_DEFAULT_DOCTOR_ID,fetchImpl=fetch,verify}={}){
 const configured=!!(domain&&clientId&&audience);
 if(domain)need(/^[a-z0-9][a-z0-9.-]+$/.test(domain),'Invalid Auth0 domain',503);
 const issuer=`https://${domain}/`,admins=adminEmails.toLowerCase().split(',').map(s=>s.trim()).filter(Boolean);
 const jwks=configured?createRemoteJWKSet(new URL('.well-known/jwks.json',issuer)):null;
 const cache=new Map();
 return {config:{configured,domain:configured?domain:null,clientId:configured?clientId:null,audience:configured?audience:null},async actor(token){
  need(configured,'Managed sign-in is not configured on this server.',503);
  let payload;try{payload=verify?await verify(token):(await jwtVerify(token,jwks,{issuer,audience,algorithms:['RS256']})).payload;}catch{need(false,'Sign-in expired or invalid. Please sign in again.',401);}
  need(payload.sub&&payload.azp===clientId,'This session was not issued for NutriCare.',401);
  const subject=issuer+payload.sub;
  const existing=store.state.accounts.find(a=>a.externalSubject===subject);
  if(existing){need(!existing.revoked,'This account is disabled.',403);return existing;}
  const cacheKey=hash(token);let profile=cache.get(cacheKey);
  if(!profile||profile.until<Date.now()){
   const response=await fetchImpl(issuer+'userinfo',{headers:{Authorization:'Bearer '+token},signal:AbortSignal.timeout(15000)});
   need(response.ok,'Unable to verify your sign-in. Please try again.',401);profile={data:await response.json(),until:Date.now()+60000};
   if(cache.size>100)cache.clear();cache.set(cacheKey,profile);
  }
  const u=profile.data;need(u.sub===payload.sub&&u.email_verified===true&&typeof u.email==='string','Verify your email address with the sign-in provider, then sign in again.',403);
  const linked=store.state.accounts.find(a=>a.externalSubject===subject);if(linked){need(!linked.revoked,'This account is disabled.',403);return linked;}
  const email=u.email.toLowerCase().trim();let account=store.state.accounts.find(a=>a.email===email);
  need(!account?.revoked,'This account is disabled.',403);
  need(!account?.externalSubject||account.externalSubject===subject,'This email already belongs to a different sign-in identity. Use the original sign-in method.',409);
  const isAdmin=admins.includes(email);
  if(!account&&isAdmin&&adminAccountId){account=store.state.accounts.find(a=>a.id===adminAccountId);need(account?.role==='clinician'&&!account.externalSubject,'Administrator account is unavailable.',409);}
  if(!account){
   if(isAdmin)account=store.provision(u.name||email,'clinician');
   else {
    const doctors=store.state.accounts.filter(a=>a.role==='clinician'&&!a.revoked);const doctorId=defaultDoctorId||(doctors.length===1?doctors[0].id:null);
    need(doctorId,'Your account needs a clinician invitation before you can access care records.',403);
    account=store.provision(u.name||email,'patient',doctorId);
   }
  }
  return store.update(s=>{const a=s.accounts.find(v=>v.id===account.id);need(!a.externalSubject||a.externalSubject===subject,'Account already linked.',409);a.externalSubject=subject;a.email=email;delete a.tokenHash;a.name=u.name||a.name;a.emailVerified=true;a.authProvider='auth0';audit(s,a.id,'account.identity_linked',a.id);return a;});
 }};
}
module.exports={createManagedAuth};
