import React from 'react';
import {ScrollView,View,Text,TouchableOpacity,StyleSheet,TextInput} from 'react-native';
export const Page=({title,children,scrollRef,...props}:any)=><ScrollView ref={scrollRef} {...props} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled"><Text style={s.title}>{title}</Text>{children}</ScrollView>;
export const Card=({children}:any)=><View style={s.card}>{children}</View>;
export const Copy=({children}:any)=><Text style={s.copy}>{children}</Text>;
export const Button=({title,onPress,disabled=false}:any)=><TouchableOpacity accessibilityRole="button" disabled={disabled} onPress={onPress} style={[s.button,disabled&&{opacity:.45}]}><Text style={s.label}>{title}</Text></TouchableOpacity>;
export const Field=({label,...props}:any)=><View style={{marginVertical:8}}><Copy>{label}</Copy><TextInput {...props} accessibilityLabel={label} style={s.input} placeholderTextColor="#637269"/></View>;
const s=StyleSheet.create({page:{padding:20,paddingTop:30,paddingBottom:55,backgroundColor:'#edf6ee',flexGrow:1},title:{fontSize:27,fontWeight:'700',color:'#245632',marginBottom:20},card:{padding:18,borderRadius:18,backgroundColor:'white',marginVertical:8},copy:{fontSize:16,lineHeight:25,color:'#304238',marginVertical:4},button:{padding:15,borderRadius:12,backgroundColor:'#367d43',marginVertical:9,alignItems:'center'},label:{color:'white',fontSize:16,fontWeight:'600'},input:{borderWidth:1,borderColor:'#a6b7a8',borderRadius:10,padding:12,color:'#203426',backgroundColor:'white',fontSize:16}});
