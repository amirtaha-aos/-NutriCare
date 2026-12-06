import axios from 'axios';
import {auth} from './managedIdentity';
import EncryptedStorage from 'react-native-encrypted-storage';
const defaults={url:'https://nutricare-care-api.amirhazzar6.workers.dev/api',token:''};
import i18n from '../i18n';
export const getConnection = async () => {
 const raw = await EncryptedStorage.getItem('nutricare.connection');
 if(!raw)return defaults;
 const stored=JSON.parse(raw);
 return stored.url==='http://10.0.2.2:3001/api' ? defaults : stored;
};
export const saveConnection = async (url: string, token: string) => {
 const clean=url.trim().replace(/\/$/,'');
 if(!/^https:\/\//.test(clean)&&!/^http:\/\/(10\.0\.2\.2|127\.0\.0\.1|localhost)(:\d+)?\/api$/.test(clean)) throw Error('Use HTTPS, or the local emulator address.');
 if(clean===defaults.url){await EncryptedStorage.removeItem('nutricare.connection');return;}
 if(!clean.endsWith('/api')||token.trim().length<32)throw Error('Enter the server URL ending in /api and its connection token.');
 await EncryptedStorage.setItem('nutricare.connection',JSON.stringify({url:clean,token:token.trim()}));
};
export async function aiRequest(kind: 'food'|'lab'|'drugs'|'chat'|'status'|'movement', payload: any = {}) {
 const connection=await getConnection();
 const url=connection.url;
 let token=connection.token;
 if(!token && url===defaults.url && url.startsWith('https://')){
   if(!auth || !await auth.credentialsManager.hasValidCredentials())throw Error('Please sign in to use the analysis service.');
   token=(await auth.credentialsManager.getCredentials()).accessToken;
 }
 try {
  const response=await axios({url:`${url}/${kind==='status'?'status':`ai/${kind}`}`,method:kind==='status'?'get':'post',timeout:75000,headers:{Authorization:`Bearer ${token}`},data:kind==='status'?undefined:{...payload,language:i18n.language}});
  return response.data.data;
 } catch(error:any) {
  const message=error.response?.data?.message || 'Unable to reach the analysis server. Check your connection settings.';
  if(!error.response)error.response={status:503,data:{success:false,message}};
  throw error;
 }
}
