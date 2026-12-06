import React,{useState} from 'react';
import {Alert} from 'react-native';
import {Page,Copy,Field,Button} from '../../components/Practical';
import api from '../../services/api.config';
export default function CustomFoodScreen({navigation}:any){
 const [data,setData]=useState<Record<string,string>>({name:'',servingSize:'1',servingUnit:'serving',calories:'',protein:'',carbs:'',fats:''}),[busy,setBusy]=useState(false);
 const save=async()=>{setBusy(true);try{if(['calories','protein','carbs','fats'].some(k=>!data[k].trim()))throw Error('Fill every nutrition value (use 0 when the label says zero).');await api.post('/foods/custom',{name:data.name,servingSize:data.servingSize,servingUnit:data.servingUnit,nutrition:Object.fromEntries(['calories','protein','carbs','fats'].map(k=>[k,Number(data[k])]))});Alert.alert('Saved','Search for this food in Add Meal.');navigation.goBack();}catch(e:any){Alert.alert('Unable to save',e.response?.data?.message||e.message)}finally{setBusy(false)}};
 return <Page title="Add food from label"><Copy>Enter the values for one serving exactly as shown on the package. This food is saved on your device.</Copy>{Object.keys(data).map(k=><Field key={k} label={k} value={data[k]} onChangeText={(v:string)=>setData({...data,[k]:v})} keyboardType={['name','servingUnit'].includes(k)?'default':'decimal-pad'}/>)}<Button title="Save food" onPress={save} disabled={busy}/></Page>;
}
