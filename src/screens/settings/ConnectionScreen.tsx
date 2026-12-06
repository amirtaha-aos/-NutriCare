import React,{useState,useEffect} from 'react';
import {Alert} from 'react-native';
import {Page,Card,Copy,Field,Button} from '../../components/Practical';
import {getConnection,saveConnection,aiRequest} from '../../services/aiGateway.service';
export default function ConnectionScreen(){
 const [url,setUrl]=useState(''),[token,setToken]=useState(''),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{getConnection().then(c=>{setUrl(c.url);setToken(c.token)}).catch(()=>setStatus('Unable to read connection settings.'));},[]);
 const check=async()=>{setBusy(true);try{await saveConnection(url,token);const r=await aiRequest('status');setStatus(r.configured?`Connected · ${r.provider} · ${r.model}${r.testOnly?" · Synthetic test data only":""}`:'Server connected. The AI API key is not configured.');}catch(e:any){setStatus(e.response?.data?.message||e.message)}finally{setBusy(false)}};
 return <Page title="AI service connection"><Card><Copy>Daily tracking works offline. Selected photos and required context are sent to the AI provider only when you request analysis.</Copy><Copy>Provider API keys stay on the server. These settings are for the local server connection.</Copy></Card><Field label="Server URL" value={url} onChangeText={setUrl} autoCapitalize="none"/><Field label="Connection token (not the provider API key)" value={token} onChangeText={setToken} secureTextEntry autoCapitalize="none"/><Button title={busy?'Checking…':'Save and check connection'} onPress={check} disabled={busy}/>{!!status&&<Card><Copy>{status}</Copy></Card>}</Page>;
}
