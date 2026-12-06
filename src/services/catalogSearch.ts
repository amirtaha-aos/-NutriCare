import rows from './foodReference';
import ingredients from './drugReference';

const digits='۰۱۲۳۴۵۶۷۸۹';
export function normalize(value:string){
  return value.toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/\u200c/g,' ').replace(/[۰-۹]/g,c=>String(digits.indexOf(c))).trim();
}
export const referenceFoods=rows.split('\n').map(line=>{
  const [id,name,aliases,...values]=line.split('\t');
  const nutrition=Object.fromEntries(['calories','protein','carbs','fats','fiber','sugar','sodium'].flatMap((key,i)=>values[i]!==''?[[key,Number(values[i])]]:[]));
  return {id:'fdc'+id,name,description:aliases+' · USDA SR Legacy '+id,servingSize:'100',servingUnit:'g',nutrition};
});
export function foodMatches(food:any,query:string){
  const term=normalize(query);
  if(/^\d+(\.\d+)?$/.test(term))return Math.round(food.nutrition.calories)===Math.round(Number(term));
  const haystack=normalize(food.name+' '+food.description);
  return term.split(/\s+/).every(word=>haystack.includes(word));
}
const drugNames=ingredients.split('\n');
const aliases:Record<string,string>={'متفورمین':'metformin','انسولین':'insulin','دیابت':'metformin|insulin|gliclazide|glipizide|sitagliptin|semaglutide|empagliflozin','دیابتی':'metformin|insulin|gliclazide|glipizide|sitagliptin|semaglutide|empagliflozin','گلی بنکلامید':'glyburide','گلیکلازید':'gliclazide','سیتاگلیپتین':'sitagliptin','امپاگلیفلوزین':'empagliflozin','آسپیرین':'aspirin','آسپرین':'aspirin','استامینوفن':'acetaminophen','لووتیروکسین':'levothyroxine','آتورواستاتین':'atorvastatin','لوزارتان':'losartan','آملودیپین':'amlodipine','ایبوپروفن':'ibuprofen'};
export function searchDrugs(text:string){
  const term=normalize(text);if(term.length<2)return [];
  const terms=[term,...Object.entries(aliases).filter(([alias])=>alias.startsWith(term)).flatMap(([,v])=>v.split('|'))];
  return drugNames.filter(name=>terms.some(t=>name.toLowerCase().startsWith(t))).slice(0,10);
}
