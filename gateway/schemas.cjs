const str={type:'string'}, num={type:'number',minimum:0}, bool={type:'boolean'};
const arr=items=>({type:'array',items,maxItems:100});
const obj=properties=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const choice=(...values)=>({type:'string',enum:values});
const nutrition=obj({calories:num,protein:num,carbs:num,fats:num,fiber:num,sugar:num,sodium:num});
const schemas={
 plan:obj({title:str,duration:{type:'number',minimum:1,maximum:7},rationale:str,warnings:arr(str),meals:arr(obj({day:{type:'number',minimum:1,maximum:7},name:str,instructions:str,items:arr(obj({foodId:str,grams:{type:'number',minimum:1,maximum:3000}}))}))}),
 paired:obj({items:arr(obj({itemId:str,servedGrams:num,leftoverGrams:num,confidence:{type:'number',minimum:0,maximum:1}})),limitations:arr(str)}),
 food:obj({foodItems:arr(obj({name:str,estimatedAmount:str,nutrition,confidence:{type:'number',minimum:0,maximum:1}})),recommendations:arr(str),limitations:arr(str)}),
 lab:obj({overallAssessment:obj({severity:choice('unknown','normal','concerning','critical'),summary:str,keyFindings:arr(str)}),extractedValues:arr(obj({parameter:str,value:str,unit:str,normalRange:str,status:choice('unknown','normal','high','low','critical'),interpretation:str})),abnormalities:arr(obj({parameter:str,value:str,status:str,significance:str,possibleCauses:arr(str)})),limitations:arr(str),nextSteps:arr(str)}),
 drugs:obj({severity:choice('unknown','none','mild','moderate','severe'),hasInteractions:bool,urgency:choice('unknown','routine','consult','urgent'),summary:str,interactions:arr(obj({medications:arr(str),severity:str,description:str,recommendation:str})),unrecognizedMedications:arr(str),limitations:arr(str)}),
 movement:obj({summary:str,observations:arr(str),limitations:arr(str)}),
 chat:obj({reply:str})
};
function validate(value,schema,path='result'){
 if(schema.type==='object'){
  if(!value||typeof value!=='object'||Array.isArray(value))throw Error(path+' must be an object');
  for(const key of schema.required)if(!(key in value))throw Error(path+'.'+key+' missing');
  for(const key of Object.keys(value)){if(!schema.properties[key])throw Error(path+'.'+key+' unexpected');validate(value[key],schema.properties[key],path+'.'+key);}
 }else if(schema.type==='array'){
  if(!Array.isArray(value)||value.length>schema.maxItems||(schema.minItems!==undefined&&value.length<schema.minItems))throw Error(path+' invalid array');
  value.forEach((v,i)=>validate(v,schema.items,path+'['+i+']'));
 }else if(typeof value!==schema.type||(schema.type==='number'&&!Number.isFinite(value)))throw Error(path+' invalid type');
 if(schema.enum&&!schema.enum.includes(value))throw Error(path+' invalid value');
 if(schema.minimum!==undefined&&value<schema.minimum)throw Error(path+' below minimum');
 if(schema.maximum!==undefined&&value>schema.maximum)throw Error(path+' above maximum');
 if(typeof value==='string'&&value.length>12000)throw Error(path+' too long');
 return value;
}
module.exports={schemas,validate};
