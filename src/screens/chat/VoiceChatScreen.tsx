import React,{useState,useEffect} from 'react';
import {Alert,NativeModules} from 'react-native';
import Tts from 'react-native-tts';
import i18n from '../../i18n';
import api from '../../services/api.config';
import {Page,Card,Copy,Field,Button} from '../../components/Practical';
export default function VoiceChatScreen({navigation}:any){
 const [text,setText]=useState(''),[reply,setReply]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>()=>{Tts.stop().catch(()=>{});},[]);
 const record=async()=>{try{if(!NativeModules.NutriDevice)throw Error('Install the updated Android build.');setText(await NativeModules.NutriDevice.recognize(i18n.language==='fa'?'fa-IR':'en-US'));}catch(e:any){if(e.code!=='CANCELLED')Alert.alert('Voice input unavailable',e.message)}};
 const send=async()=>{setBusy(true);try{const r=await api.post('/chat/voice',{transcribedText:text});setReply(r.data.data.reply);}catch(e:any){Alert.alert('Analysis unavailable',e.response?.data?.message||e.message)}finally{setBusy(false)}};
 const speak=async()=>{try{await Tts.getInitStatus();await Tts.setDefaultLanguage(i18n.language==='fa'?'fa-IR':'en-US');Tts.speak(reply);}catch{Alert.alert('Speech unavailable','Install a text-to-speech engine and the selected language, or read the text response.')}};
 return <Page title="Voice assistant"><Copy>Speech is transcribed by your device’s speech service. Review the text before sending it to your configured AI provider.</Copy><Button title="Record speech" onPress={record} disabled={busy}/><Field label="Review your message" value={text} onChangeText={setText} multiline/><Button title="Send reviewed text" onPress={send} disabled={busy||!text.trim()}/>{!!reply&&<Card><Copy>{reply}</Copy><Button title="Read response aloud" onPress={speak}/></Card>}<Button title="Back" onPress={()=>navigation.goBack()}/></Page>;
}
