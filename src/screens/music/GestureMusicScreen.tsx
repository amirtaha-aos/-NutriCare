import React,{useEffect,useState} from 'react';
import {Alert,NativeModules} from 'react-native';
import {Page,Card,Copy,Button} from '../../components/Practical';
const device=NativeModules.NutriDevice;
export default function MusicScreen({navigation}:any){
 const [uri,setUri]=useState(''),[playing,setPlaying]=useState(false),[loaded,setLoaded]=useState(false);
 useEffect(()=>()=>device?.stopAudio(),[]);
 const select=async()=>{try{if(!device)throw Error('Install the updated Android build to use the audio picker.');const file=await device.pickAudio();device.stopAudio();setUri(file);setPlaying(false);setLoaded(false);}catch(e:any){if(e.code!=='CANCELLED')Alert.alert('Audio',e.message)}};
 const play=async()=>{try{if(playing)await device.pauseAudio();else if(loaded)await device.resumeAudio();else{await device.playAudio(uri);setLoaded(true)}setPlaying(!playing)}catch(e:any){Alert.alert('Audio',e.message)}};
 return <Page title="Music player"><Card><Copy>Select an audio file from your device. Playback uses the actual file. Camera gesture control is not available in this edition.</Copy><Copy>{uri?'Audio file selected':'No file selected'}</Copy></Card><Button title="Choose audio file" onPress={select}/><Button title={playing?'Pause':'Play / resume'} onPress={play} disabled={!uri}/><Button title="Stop" onPress={()=>{device?.stopAudio();setLoaded(false);setPlaying(false)}}/><Button title="Back" onPress={()=>navigation.goBack()}/></Page>;
}
