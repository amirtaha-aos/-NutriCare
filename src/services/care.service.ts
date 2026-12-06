import axios from 'axios';
import {auth} from './managedIdentity';
import EncryptedStorage from 'react-native-encrypted-storage';
import {getConnection} from './aiGateway.service';
import settings from './auth0.config.json';
const KEY='nutricare.managed-session.v1';

const listeners=new Set<()=>void>();
export const onCareSessionChange=(fn:()=>void)=>{listeners.add(fn);return ()=>{listeners.delete(fn);};};
const changed=()=>listeners.forEach(fn=>fn());
export const managedSignInConfigured=()=>!!(auth&&settings.audience);
export async function savedCareAccount(){const raw=await EncryptedStorage.getItem(KEY);const saved=raw?JSON.parse(raw):null;const {url}=await getConnection();return saved?.url===url?saved.account:null;}
export async function careRequest(path:string,method='GET',body?:unknown,overrideToken?:string){
 const {url}=await getConnection();
 let token=overrideToken;
 if(!token){if(!auth||!await savedCareAccount())throw Error('Please sign in to your care account.');try{token=(await auth.credentialsManager.getCredentials()).accessToken;}catch{await EncryptedStorage.removeItem(KEY);changed();throw Error('Your session expired. Please sign in again.');}}
 try{const r=await axios({url:`${url}/care/${path}`,method,timeout:85000,headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},data:body?{...body as object,language:'en'}:undefined});return r.data.data;}
 catch(e:any){if(e.response?.status===401&&!overrideToken){await EncryptedStorage.removeItem(KEY);changed();}throw Error(e.response?.data?.message||(e.code==='ECONNABORTED'?'The request timed out. Refresh to check whether it was saved.':'Unable to reach the care server. New information has not been saved.'));}
}
export async function managedSignIn(portal:'patient'|'clinician',signup=false){
 if(!auth)throw Error('Managed sign-in needs to be connected by the app owner.');
 const credentials=await auth.webAuth.authorize({scope:'openid profile email offline_access',audience:settings.audience,additionalParameters:{ui_locales:'en',prompt:'login',...(signup?{screen_hint:'signup'}:{})}});
 const session=await careRequest('session','GET',undefined,credentials.accessToken);
 if(session.account.role!==portal)throw Error(portal==='clinician'?'This account does not have administrator access. Use Patient access.':'This is an administrator account. Use Admin access.');
 await auth.credentialsManager.saveCredentials(credentials);
 const {url}=await getConnection();await EncryptedStorage.setItem(KEY,JSON.stringify({url,account:session.account}));changed();return session;
}
export async function careLogout(){
 if(auth)await auth.credentialsManager.clearCredentials();
 await EncryptedStorage.removeItem(KEY);changed();
 // The next authorization always requests fresh login, so browser SSO cannot silently switch accounts.
}
