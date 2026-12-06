import axios, { AxiosError } from 'axios';
import { localApiService } from './localApi.service';
// On-device records are encrypted. Only explicit AI analysis uses the gateway.
export const apiClient = axios.create({
 baseURL:'local://nutricare', timeout:80000,
 headers:{'Content-Type':'application/json'},
 adapter:async config=>{
  const result=await localApiService.handle(config);
  const response={data:result.data,status:result.status,statusText:result.status>=400?'Error':'OK',headers:{},config,request:null};
  if(result.status>=400)throw new AxiosError((result.data as any).message || 'Request failed',String(result.status),config,null,response);
  return response;
 }
});
export default apiClient;
