import React, {useEffect, useRef, useState} from 'react';
import {AppRegistry, BackHandler, Pressable, ScrollView, StatusBar, StyleSheet, Text, View} from 'react-native';

const fa = (n: number) => String(n).replace(/[0-9]/g, c => '۰۱۲۳۴۵۶۷۸۹'[+c]);
const pages = ['پرونده', 'برنامه', 'ثبت وعده', 'گزارش'];
const food = {name:'خوراک برنج و سبزیجات', served:200, kcalPerGram:2};
function Button({label, onPress, secondary=false}:{label:string; onPress:()=>void; secondary?:boolean}) {
  return <Pressable accessibilityRole="button" onPress={onPress} style={({pressed})=>[s.button, secondary && s.secondary, pressed && {opacity:.7}]}><Text style={[s.buttonText, secondary && {color:'#1e5847'}]}>{label}</Text></Pressable>;
}
function Row({title, value}:{title:string; value:string}) {
  return <View style={s.row}><Text style={s.rowTitle}>{title}</Text><Text style={s.rowValue}>{value}</Text></View>;
}
function Presentation(){
  const [page,setPage]=useState(0);
  const [approved,approve]=useState(false);
  const [left,setLeft]=useState(40);
  const [record,setRecord]=useState<number|null>(null);
  const scroll=useRef<ScrollView>(null);
  const grams=food.served-left;
  useEffect(()=>{scroll.current?.scrollTo({y:0,animated:false});const sub=BackHandler.addEventListener('hardwareBackPress',()=>{if(page===0)return false;setPage(page-1);return true;});return ()=>sub.remove();},[page]);
  function reset(){approve(false);setRecord(null);setLeft(40);setPage(0);}
  return <View style={s.shell}><StatusBar translucent={false} backgroundColor="#f4f6ef" barStyle="dark-content"/>
    <View style={s.top}><Text style={s.brand}>NutriCare</Text><Text style={s.tag}>نسخهٔ نمایشی  •  آفلاین</Text></View>
    <View style={s.steps}>{pages.map((title,i)=><View key={title} style={s.step}><View style={[s.line,i<=page && {backgroundColor:'#28785d'}]}/><Text style={[s.stepLabel,i===page && {color:'#174c39',fontWeight:'bold'}]}>{title}</Text></View>)}</View>
    <ScrollView ref={scroll} contentContainerStyle={s.body}>
      <View style={s.hero}><Text style={s.kicker}>{['پروندهٔ فرضی بیمار','میز کار پزشک','دفتر غذای بیمار','خلاصهٔ روز بیمار'][page]}</Text><Text accessibilityRole="header" style={s.heroTitle}>{['سارا احمدی','بازبینی ناهار','چه مقدار باقی ماند؟','گزارش مصرف'][page]}</Text><Text style={s.heroSub}>{['۳۲ ساله  •  هدف: پیگیری مصرف وعده‌ها','برنامهٔ سارا برای بررسی آماده است.','باقی‌مانده را انتخاب و وعده را ثبت کنید.','بر اساس آخرین وعدهٔ ثبت‌شدهٔ سارا'][page]}</Text></View>
      {page===0 && <View style={s.card}><Text style={s.heading}>مشخصات پرونده</Text><Row title="قد" value="۱۶۵ سانتی‌متر"/><Row title="وزن" value="۶۴ کیلوگرم"/><Row title="فعالیت روزمره" value="پیاده‌روی سبک"/><Row title="ترجیح غذایی" value="گیاهی"/></View>}
      {page===1 && <View style={s.card}><Text style={s.heading}>{food.name}</Text><Row title="وعده" value="ناهار"/><Row title="وزن برنامه‌ریزی‌شده" value="۲۰۰ گرم"/><Row title="انرژی نمونه در ۱۰۰ گرم" value="۲۰۰ کیلوکالری"/><Row title="انرژی کل وعده" value="۴۰۰ کیلوکالری"/><Row title="وضعیت" value={approved?'تأییدشده':'در انتظار تأیید'}/></View>}
      {page===2 && <View style={s.card}><Text style={s.heading}>{food.name}</Text><Row title="وزن سرو‌شده" value="۲۰۰ گرم"/><Text style={s.label}>وزن باقی‌مانده (گرم)</Text><View style={s.choices}>{[0,20,40,80].map(n=><Pressable accessibilityRole="radio" accessibilityState={{checked:left===n}} onPress={()=>setLeft(n)} key={n} style={[s.choice,left===n && {backgroundColor:'#245c48'}]}><Text style={[s.bold,left===n && {color:'white'}]}>{fa(n)}</Text></Pressable>)}</View><Row title="مصرف محاسبه‌شده" value={fa(grams)+' گرم'}/></View>}
      {page===3 && record!==null && <View style={s.card}><Text style={s.heading}>{food.name}</Text><Text style={s.metric}>{fa(record*food.kcalPerGram)} کیلوکالری</Text><View style={s.track}><View style={{height:10,width:(100*record/food.served)+'%' as `${number}%`,backgroundColor:'#388365'}}/></View><Row title="سهم مصرف‌شده از وعده" value={fa(record/food.served*100)+'٪'}/><Row title="وزن مصرف‌شده" value={fa(record)+' گرم'}/><Row title="وضعیت برنامه" value="تأییدشده توسط پزشک"/></View>}
      <Button label={['مشاهدهٔ برنامهٔ غذایی',approved?'ادامه به ثبت وعده':'تأیید برنامه و ادامه','ثبت وعده و نمایش گزارش','شروع دوبارهٔ ارائه'][page]} onPress={()=>{if(page===3){reset();return;}if(page===1)approve(true);if(page===2)setRecord(grams);setPage(page+1);}}/>
      {page>0 && <Button secondary label="بازگشت" onPress={()=>setPage(page-1)}/>}
    </ScrollView></View>;
}
const s=StyleSheet.create({
 shell:{flex:1,backgroundColor:'#f4f6ef'},top:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:22,paddingVertical:14},brand:{color:'#194734',fontSize:26,fontWeight:'900'},tag:{color:'#52705c',fontSize:13},steps:{flexDirection:'row-reverse',gap:6,paddingHorizontal:22},step:{flex:1},line:{height:4,backgroundColor:'#dce4d9',borderRadius:3},stepLabel:{textAlign:'center',fontSize:12,color:'#677569',marginVertical:6},body:{padding:20,gap:14,paddingBottom:36},hero:{backgroundColor:'#194c39',borderRadius:22,padding:24},kicker:{textAlign:'right',color:'#b8e3bc',fontSize:14,fontWeight:'bold'},heroTitle:{textAlign:'right',color:'#fff',fontSize:32,fontWeight:'bold',marginVertical:8},heroSub:{textAlign:'right',color:'#def0df',fontSize:15,lineHeight:24},card:{backgroundColor:'white',borderRadius:20,padding:19},heading:{textAlign:'right',fontSize:20,fontWeight:'bold',color:'#213b2d',marginBottom:8},row:{flexDirection:'row-reverse',alignItems:'center',justifyContent:'space-between',gap:10,paddingVertical:12,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#dce4d9'},rowTitle:{color:'#55675b',fontSize:14},rowValue:{flexShrink:1,fontSize:15,fontWeight:'bold',color:'#243f32'},button:{alignItems:'center',backgroundColor:'#245c48',padding:15,borderRadius:14},buttonText:{color:'white',fontSize:16,fontWeight:'bold'},secondary:{backgroundColor:'#e4ede3'},label:{textAlign:'right',color:'#334d40',marginVertical:14},choices:{flexDirection:'row-reverse',gap:8},choice:{flex:1,alignItems:'center',backgroundColor:'#edf2ea',paddingVertical:12,borderRadius:9},bold:{fontWeight:'bold',color:'#245c48',fontSize:18},metric:{textAlign:'right',fontSize:28,fontWeight:'bold',color:'#245c48',marginVertical:12},track:{height:10,backgroundColor:'#e5ede3',borderRadius:6,overflow:'hidden',alignItems:'flex-end'}
});
AppRegistry.registerComponent('NutriCare',()=>Presentation);
