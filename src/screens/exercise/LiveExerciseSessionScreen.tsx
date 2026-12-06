import React,{useState} from 'react';
import {Alert,NativeModules,Platform} from 'react-native';
import {Page,Card,Copy,Button} from '../../components/Practical';
import api from '../../services/api.config';
export default function LiveExerciseSessionScreen({navigation,route}:any){
 const {exerciseType,exerciseName}=route.params;
 const [busy,setBusy]=useState(false),[result,setResult]=useState<any>(null);
 const start=async()=>{setBusy(true);try{if(Platform.OS!=='android'||!NativeModules.PoseCoach)throw Error('Live pose tracking is available in the Android build.');setResult(await NativeModules.PoseCoach.start(exerciseType));}catch(e:any){if(e.code!=='CANCELLED')Alert.alert('Camera session unavailable',e.message);}finally{setBusy(false);}};
 const save=async()=>{if(!result||result.totalReps<1)return;setBusy(true);try{await api.post('/exercise/log',{type:'strength',name:exerciseName,duration:result.durationSeconds/60,intensity:'moderate',source:'camera-pose',poseStats:{correctReps:result.correctReps,incorrectReps:result.incorrectReps,totalReps:result.totalReps,trackedFrames:result.trackedFrames},notes:`Camera pose session: ${result.correctReps} correct, ${result.incorrectReps} flagged. Landmark-based form estimate.`,date:new Date().toISOString()});navigation.popToTop();}catch(e:any){Alert.alert('Unable to save workout',e.message);}finally{setBusy(false);}};
 return <Page title={`Live ${exerciseName}`}><Card><Copy>Place the phone at waist height, step back and turn sideways. Keep shoulders, hips, knees and feet in view. For push-ups, include hands and ankles.</Copy><Copy>The camera shows tracked joints and their connections. Green feedback confirms a completed repetition; an error tone flags shallow or misaligned attempts. Low-confidence tracking pauses counting.</Copy><Copy>Form feedback is an estimate from a single camera angle. Frames are processed on this phone and are not uploaded or recorded. Use media volume for sounds.</Copy></Card>
 <Button title={result?'Open camera for a new session':'Open live camera'} disabled={busy} onPress={start}/>
 {result&&<Card><Copy>Correct: {result.correctReps} · Flagged: {result.incorrectReps}</Copy><Copy>{Math.round(result.durationSeconds)} seconds · {result.trackedFrames} tracked frames</Copy>{!result.totalReps&&<Copy>No complete repetitions detected. Position the whole body sideways and complete a full movement.</Copy>}<Button title="Save camera workout" disabled={busy||result.totalReps<1||result.durationSeconds<1} onPress={save}/></Card>}
 <Button title="Use manual timer instead" disabled={busy} onPress={()=>navigation.navigate('ManualExerciseSession',route.params)}/>
 </Page>;
}
