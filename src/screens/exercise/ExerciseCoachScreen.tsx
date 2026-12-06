import React,{useState} from 'react';
import {Text,TouchableOpacity,View,StyleSheet} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import {Page,Card,Copy,Button} from '../../components/Practical';
export default function ExerciseCoachScreen({navigation}:any){
 const [type,setType]=useState('squat');
 const name=type==='squat'?'Squat':'Push-up';
 return <Page title="Live movement coach"><Card><Text style={styles.title}>Train with live joint tracking</Text><Copy>Open the camera to see joint landmarks and a connected skeleton. Complete full repetitions to receive form feedback and separate correct / flagged counts.</Copy></Card>
 <View style={styles.choices}>{[['squat','Squat','human-handsdown'],['pushup','Push-up','arm-flex']].map(([id,label,icon])=><TouchableOpacity accessibilityRole="button" accessibilityState={{selected:type===id}} key={id} onPress={()=>setType(id)} style={[styles.choice,type===id&&styles.active]}><Icon name={icon} size={36} color={type===id?'white':'#285D46'}/><Text style={[styles.name,type===id&&{color:'white'}]}>{label}</Text></TouchableOpacity>)}</View>
 <Card><Text style={styles.title}>How counting works</Text><Copy>{type==='squat'?'Stand straight, lower into a squat, then return to standing. Shallow attempts or excessive forward lean are flagged.':'Start with straight arms and an aligned body, lower your chest, then extend your arms. Shallow attempts, bent knees or a misaligned trunk are flagged.'}</Copy><Copy>One person, a clear side view and the full body are needed. Tracking loss cancels the unfinished attempt; pausing never adds a repetition.</Copy><Copy>Correct repetitions use a confirmation tone. Flagged form uses an error tone. Frames stay on your device.</Copy></Card>
 <Button title={`Start live ${name} session`} onPress={()=>navigation.navigate('ExerciseSession',{exerciseType:type,exerciseName:name})}/>
 <Button title="Manual workout timer" onPress={()=>navigation.navigate('ManualExerciseSession',{exerciseType:type,exerciseName:name})}/>
 </Page>;
}
const styles=StyleSheet.create({title:{fontSize:20,fontWeight:'700',color:'#214C38',marginBottom:8},choices:{flexDirection:'row',gap:12,marginVertical:14},choice:{flex:1,padding:24,borderRadius:18,backgroundColor:'#DFEDE3',alignItems:'center',gap:12},active:{backgroundColor:'#2C7456'},name:{fontSize:18,fontWeight:'700',color:'#285D46'}});
