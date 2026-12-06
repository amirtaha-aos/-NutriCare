import React,{useEffect,useRef,useState} from 'react';
import {Alert,AppState} from 'react-native';
import {Page,Card,Copy,Button} from '../../components/Practical';
import {launchImageLibrary} from 'react-native-image-picker';
import {aiRequest} from '../../services/aiGateway.service';
import api from '../../services/api.config';
export default function ManualSessionScreen({navigation,route}:any){
 const [running,setRunning]=useState(false),[elapsed,setElapsed]=useState(0),[reps,setReps]=useState(0),[busy,setBusy]=useState(false);
 const [feedback,setFeedback]=useState('');
 const inspect=async()=>{setBusy(true);try{
  const result=await launchImageLibrary({mediaType:'photo',includeBase64:true,maxWidth:1200,maxHeight:1200,quality:0.8});
  if(result.didCancel)return;
  if(!result.assets?.[0]?.base64)throw Error('Choose a readable photo.');
  const report=await aiRequest('movement',{imageBase64:result.assets[0].base64,description:route.params.exerciseName});
  setFeedback([report.summary,...report.observations,...report.limitations].join(' · '));
 }catch(e:any){Alert.alert('Photo review unavailable',e.response?.data?.message||e.message);}finally{setBusy(false);}};
 const started=useRef(0),previous=useRef(0);
 useEffect(()=>{if(!running)return;const tick=()=>setElapsed(previous.current+Math.floor((Date.now()-started.current)/1000));const timer=setInterval(tick,500);const sub=AppState.addEventListener('change',tick);return()=>{clearInterval(timer);sub.remove()};},[running]);
 const toggle=()=>{if(running){previous.current=previous.current+Math.floor((Date.now()-started.current)/1000);setElapsed(previous.current);}else started.current=Date.now();setRunning(!running);};
 const save=async()=>{setBusy(true);const seconds=running?previous.current+Math.floor((Date.now()-started.current)/1000):elapsed;try{if(seconds<1)throw Error('Start the timer before saving.');await api.post('/exercise/log',{type:'strength',name:route.params.exerciseName,duration:seconds/60,intensity:'moderate',notes:`Manual session: ${reps} repetitions; ${seconds} seconds. ${feedback}`,date:new Date().toISOString()});setRunning(false);navigation.popToTop();}catch(e:any){Alert.alert('Unable to save',e.response?.data?.message||e.message)}finally{setBusy(false)}};
 return <Page title={route.params.exerciseName}><Card><Copy>Time your workout and log repetitions. For a single-photo posture review, choose an exercise image to send to the AI service.</Copy><Copy>{Math.floor(elapsed/60)}:{String(elapsed%60).padStart(2,'0')} · {reps} repetitions</Copy></Card><Button title="Analyze exercise photo" onPress={inspect} disabled={busy}/>{!!feedback&&<Card><Copy>{feedback}</Copy></Card>}<Button title={running?'Pause':'Start / resume'} onPress={toggle}/><Button title="+ One repetition" onPress={()=>setReps(reps+1)}/><Button title="Undo repetition" onPress={()=>setReps(Math.max(0,reps-1))} disabled={!reps}/><Button title="Save completed workout" onPress={save} disabled={busy}/><Button title="Back" onPress={()=>navigation.goBack()}/></Page>;
}
