// Reference recipes are estimates, not image analysis or personalized medical prescriptions.
type RecordData = Record<string, any>;
const ingredients: Record<string,{name:string; calories:number;protein:number;carbs:number;fat:number;unit:string;grams:number;tags:string[]}>={
 oats:{name:'Oats (certified gluten-free if needed)',calories:150,protein:5,carbs:27,fat:3,unit:'40 g dry',grams:40,tags:[]},
 banana:{name:'Banana',calories:105,protein:1.3,carbs:27,fat:.4,unit:'1 medium',grams:118,tags:[]},
 yogurt:{name:'Greek yogurt',calories:100,protein:17,carbs:6,fat:.7,unit:'170 g',grams:170,tags:['dairy']},
 rice:{name:'Cooked brown rice',calories:216,protein:5,carbs:45,fat:1.8,unit:'1 cup cooked',grams:195,tags:[]},
 lentils:{name:'Cooked lentils',calories:230,protein:18,carbs:40,fat:.8,unit:'1 cup cooked',grams:198,tags:[]},
 chicken:{name:'Cooked chicken breast (halal-certified if needed)',calories:165,protein:31,carbs:0,fat:3.6,unit:'100 g cooked',grams:100,tags:['meat']},
 vegetables:{name:'Mixed vegetables',calories:60,protein:3,carbs:12,fat:.5,unit:'1 cup',grams:150,tags:[]},
 egg:{name:'Boiled egg',calories:78,protein:6.3,carbs:.6,fat:5.3,unit:'1 large',grams:50,tags:['egg']},
 apple:{name:'Apple',calories:95,protein:.5,carbs:25,fat:.3,unit:'1 medium',grams:182,tags:[]},
 avocado:{name:'Avocado',calories:160,protein:2,carbs:9,fat:15,unit:'100 g',grams:100,tags:[]},
};
export function makeMealPlan(user:RecordData,params:RecordData){
 const duration=Number(params.duration || 7);
 if(!Number.isInteger(duration)||duration<1||duration>31)throw Error('Choose 1–31 days.');
 const prefs=params.preferences||{};
 const allowed=(id:string)=>{const t=ingredients[id].tags;return !(prefs.vegan&&(t.includes('meat')||t.includes('dairy')||t.includes('egg')))&&!(prefs.vegetarian&&t.includes('meat'))&&!(prefs.dairyFree&&t.includes('dairy'));};
 const counts:Record<string,number>={};
 const recipe=(name:string,ids:string[])=>{
  const valid=ids.filter(allowed); if(!valid.length)throw Error('No matching recipe.');
  const nutrition={calories:0,protein:0,carbs:0,fat:0};
  valid.forEach(id=>{counts[id]=(counts[id]||0)+1;for(const k of Object.keys(nutrition) as (keyof typeof nutrition)[])nutrition[k]+=ingredients[id][k];});
  return {name,ingredients:valid.map(id=>({name:ingredients[id].name,amount:ingredients[id].unit,category:'Food'})),instructions:'Use the listed cooked quantities. Prepare oats with water; wash produce and combine the ingredients. Check ingredient labels for your dietary restrictions.',prepTime:20,...Object.fromEntries(Object.entries(nutrition).map(([k,v])=>[k,Math.round(v*10)/10]))};
 };
 const meals=Array.from({length:duration},(_,i)=>{
  const breakfast=recipe('Oat and banana bowl',prefs.vegan||prefs.dairyFree?['oats','banana']:['oats','banana','yogurt']);
  const lunch=recipe('Rice and vegetable bowl',prefs.vegan||prefs.vegetarian||i%2===0?['rice','lentils','vegetables']:['rice','chicken','vegetables']);
  const dinner=recipe('Lentil and vegetable plate',['lentils','rice','vegetables','avocado']);
  const morningSnack=recipe('Fruit snack',prefs.vegan?['apple','banana']:['apple','egg']);
  const dishes=[breakfast,lunch,dinner,morningSnack];
  return {day:i+1,breakfast,lunch,dinner,morningSnack,totalCalories:sum(dishes,'calories'),totalProtein:sum(dishes,'protein'),totalCarbs:sum(dishes,'carbs'),totalFat:sum(dishes,'fat')};
 });
 return {_id:'plan_'+Date.now(),userId:user.id,title:params.title || 'Recipe-based meal plan',duration,budget:Number(params.budget)||0,location:params.location||'',preferences:prefs,meals,shoppingList:[{category:'Ingredients',items:Object.entries(counts).map(([id,n])=>({name:ingredients[id].name,amount:`${Math.round(ingredients[id].grams*n)} g total`,estimatedCost:null}))}],totalEstimatedCost:null,nutritionSummary:{avgDailyCalories:sum(meals,'totalCalories')/duration,avgDailyProtein:sum(meals,'totalProtein')/duration,avgDailyCarbs:sum(meals,'totalCarbs')/duration,avgDailyFat:sum(meals,'totalFat')/duration},isActive:false,createdAt:new Date().toISOString(),source:'reference-recipes',notes:'Reference portions; nutrition is estimated. Prices are not available. Adjust portions to your own goals.'};
}
function sum(items:RecordData[],key:string){return Math.round(items.reduce((n,x)=>n+Number(x[key]||0),0)*10)/10;}
export function workoutTemplate(userId:string){return {_id:'workout_'+Date.now(),userId,title:'Starter workout template',description:'A general template. Choose comfortable intensity and log completed sessions yourself.',difficulty:'beginner',duration:1,isActive:false,createdAt:new Date().toISOString(),dailyWorkouts:[{day:1,name:'Walk',exercises:[{name:'Walking',duration:20}]},{day:3,name:'Walk',exercises:[{name:'Walking',duration:20}]},{day:5,name:'Walk',exercises:[{name:'Walking',duration:20}]}]};}
export function exerciseGuidance(id:string){
 const entries:Record<string,RecordData>={
 squat:{name:'Squat',muscleGroups:['legs','glutes'],steps:['Stand with feet comfortably apart.','Bend hips and knees within a comfortable range.','Keep knees aligned with feet.','Return to standing without rushing.']},
 pushup:{name:'Push-up',muscleGroups:['chest','arms'],steps:['Start against a wall or on the floor.','Keep your body aligned.','Bend elbows slowly within a comfortable range.','Push back to the starting position.']},
 plank:{name:'Plank',muscleGroups:['core'],steps:['Support your body on forearms and knees or toes.','Keep your trunk aligned.','Breathe normally.','Stop when you cannot maintain comfortable form.']}
 };
 const e=entries[id];if(!e)throw Error('Exercise guide not found.');
 return {exercise:id,exerciseName:e.name,name:e.name,difficulty:'beginner',targetMuscles:e.muscleGroups,muscleGroups:e.muscleGroups,description:'General exercise guide, not live camera feedback.',exerciseType:id,keyPoints:e.steps,instructions:e.steps,steps:e.steps,commonMistakes:[],tips:['Use a comfortable range of motion.','Stop if you feel pain.'],benefits:[],safetyTips:['Choose a suitable variation for your ability.'],breathing:'Breathe normally.',equipment:'None (bodyweight)'};
}
export function labTrends(labs:RecordData[]){
 const groups:Record<string,RecordData[]>={};
 for(const lab of labs)for(const v of lab.results?.extractedValues || []){
  const key=String(v.parameter).trim().toLowerCase()+'|'+String(v.unit).trim();
  const n=Number(v.value);if(!String(v.value).trim()||!Number.isFinite(n))continue;
  (groups[key] ||= []).push({parameter:v.parameter,value:n,unit:v.unit,date:lab.testDate,status:v.status});
 }
 return {trends:Object.values(groups).filter(x=>x.length>=2).map(points=>({parameter:points[0].parameter,unit:points[0].unit,points:points.sort((a,b)=>a.date.localeCompare(b.date))})),message:'Only matching names and units with numeric values are compared. Verify extracted values against the original reports.'};
}
