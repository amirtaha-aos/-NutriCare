const {need,audit}=require('./care-store.cjs');
const D=require('./care-domain.cjs');
const {presentPlan}=require('./nutrition.cjs');
const {patientSummary}=require('./clinic-directory.cjs');
const {imageUrl}=require('./provider.cjs');
const publicAccount=({id,name,role,doctorId,email})=>({id,name,role,doctorId,email});
function createCareApi({store,provider,managedAuth}){
 const identity=managedAuth||require('./managed-auth.cjs').createManagedAuth({store});
 const running=new Set(),requests=new Map();
 const busy=async(key,fn)=>{need(!running.has(key),'An analysis is already running. Refresh shortly.',409);need(running.size<2,'Analysis queue is busy; retry shortly.',429);running.add(key);try{return await fn();}finally{running.delete(key);}};
 const clinician=a=>need(a.role==='clinician','Only the assigned clinician can perform this action.',403);
 const owner=(a,p)=>{need(p,'Record not found',404);need(a.id===p.id||(a.role==='clinician'&&a.id===p.doctorId),'Record not found',404);return p;};
 const patient=(a,pid)=>owner(a,store.state.patients.find(p=>p.id===pid));
 const plan=(a,pid)=>{const v=store.state.plans.find(p=>p.id===pid);need(v,'Plan not found',404);patient(a,v.patientId);return v;};
 const intake=(a,iid)=>{const v=store.state.intakes.find(i=>i.id===iid);need(v,'Meal record not found',404);patient(a,v.patientId);return v;};
 const change=(a,pid,revision,fn,action,clinical=true)=>store.update(s=>{const p=s.patients.find(p=>p.id===pid);need(p.revision===revision,'Records changed. Refresh and retry.',409);fn(p,s);D.touch(s,p,clinical);audit(s,a.id,action,p.id);return p;});
 const stamp=p=>require('node:crypto').createHash('sha256').update(JSON.stringify([p.revision,store.state.plans.filter(v=>v.patientId===p.id).map(v=>[v.id,v.version,v.status,v.approvedAt,v.reviewNote]),store.state.intakes.filter(v=>v.patientId===p.id).map(v=>[v.id,v.revision,v.status])])).digest('hex');
 function view(a,p){
  const plans=store.state.plans.filter(v=>v.patientId===p.id).map(v=>a.role==='clinician'||v.status==='approved'?presentPlan(v):{id:v.id,version:v.version,status:v.status,createdAt:v.createdAt,reviewNote:v.reviewNote});
  const labs=p.labs.map(({imageBase64,...l})=>l);
  return {syncVersion:stamp(p),patient:{...p,labs},plans,intakes:store.state.intakes.filter(i=>i.patientId===p.id).map(({beforeBase64,afterBase64,...i})=>({...i,hasBefore:!!beforeBase64,hasAfter:!!afterBase64})),catalog:a.role==='clinician'?store.state.foods.filter(f=>f.doctorId===a.id):[],audit:a.role==='clinician'?store.state.audit.filter(e=>e.subjectId===p.id||store.state.plans.some(v=>v.patientId===p.id&&v.id===e.subjectId)||store.state.intakes.some(v=>v.patientId===p.id&&v.id===e.subjectId)).slice(-100):[]};
 }
 return async function(req,res,path){
  const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
  try{
   if(path==='/api/care/auth-config'&&req.method==='GET')return send(200,{success:true,data:identity.config});
   const bearer=(req.headers.authorization||'').replace(/^Bearer /,'');
   need(bearer,'Sign in to your care account.',401);
   const legacy=store.actor(bearer);need(legacy||bearer.split('.').length===3,'Sign-in expired or invalid.',401);
   const actor=legacy||await identity.actor(bearer);
   let b={};if(['POST','PUT','PATCH'].includes(req.method)){
    need(String(req.headers['content-type']).startsWith('application/json'),'JSON required',415);let size=0;const chunks=[];
    for await(const c of req){size+=c.length;need(size<=18*1024*1024,'Request too large',413);chunks.push(c);}
    try{b=JSON.parse(Buffer.concat(chunks).toString());}catch{need(false,'Invalid JSON');}
    need(b&&typeof b==='object'&&!Array.isArray(b),'Invalid request');
   }
   if(req.method==='POST'&&/\/(generate|analyze|drug-analysis)$/.test(path)){const minute=Math.floor(Date.now()/60000);for(const [k,v] of requests)if(v.minute!==minute)requests.delete(k);const count=requests.get(actor.id)||{minute,count:0};need(count.count<20,'Analysis request limit reached. Try again in a minute.',429);count.count++;requests.set(actor.id,count);}
   const route=path.replace(/^\/api\/care\/?/,'').split('/').filter(Boolean),[kind,resource,action]=route;let result;
   if(req.method==='GET'&&kind==='session')result={account:publicAccount(actor),aiConfigured:provider.ready,model:provider.model,aiProvider:provider.provider,aiTestOnly:!!provider.testOnly};
   else if(kind==='patients'&&!resource&&req.method==='POST'){clinician(actor);const email=String(b.email||'').trim().toLowerCase();if(email){need(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),'Enter a valid patient email.');need(!store.state.accounts.some(a=>a.email===email),'This email already has an account.',409);}result=store.provision(D.str(b.name,'Patient name',120),'patient',actor.id);if(email){store.update(s=>{const a=s.accounts.find(v=>v.id===result.id);a.email=email;delete a.tokenHash;});result={id:result.id,name:result.name,email};}}
   else if(kind==='dashboard'&&req.method==='GET'){
    clinician(actor);const queue=store.state.patients.filter(p=>p.doctorId===actor.id).map(p=>patientSummary(store.state,p));
    result={patients:queue.length,pendingPlans:queue.reduce((n,p)=>n+p.plans,0),heldPlans:queue.reduce((n,p)=>n+p.held,0),activePlans:queue.reduce((n,p)=>n+p.active,0),mealReviews:queue.reduce((n,p)=>n+p.meals,0),labReviews:queue.reduce((n,p)=>n+p.labs,0),foods:store.state.foods.filter(f=>f.doctorId===actor.id).length,queue};
   }
   else if(kind==='foods'&&req.method==='GET'){clinician(actor);result=store.state.foods.filter(f=>f.doctorId===actor.id);}
   else if(kind==='patients'&&!resource&&req.method==='GET')result=store.state.patients.filter(p=>actor.role==='clinician'?p.doctorId===actor.id:p.id===actor.id).map(p=>actor.role==='clinician'?patientSummary(store.state,p):{id:p.id,name:p.name,revision:p.revision,updatedAt:p.updatedAt});
   else if(kind==='patients'&&resource){
    const p=patient(actor,resource);
    if(req.method==='GET'&&!action)result=view(actor,p);
    else if(req.method==='GET'&&action==='updates')result={syncVersion:stamp(p)};
    else if(action==='access'&&req.method==='POST'){clinician(actor);const crypto=require('node:crypto'),{hash}=require('./care-store.cjs');const token=crypto.randomBytes(32).toString('base64url');store.update(s=>{s.accounts.find(a=>a.id===p.id).tokenHash=hash(token);audit(s,actor.id,'patient.access_rotated',p.id);});result={token};}
    else if(action==='profile'&&req.method==='PUT'){need(p.revision===b.revision,'Records changed. Refresh and retry.',409);const next=D.profile(b.profile);result=JSON.stringify(next)===JSON.stringify(D.profile(p.profile))?structuredClone(p):change(actor,p.id,b.revision,v=>{v.profile=next;},'profile.updated');}
    else if(action==='dietary-history'&&req.method==='PUT'){
     need(Array.isArray(b.entries)&&b.entries.length<=100,'Import up to 100 diary entries.');
     result=change(actor,p.id,b.revision,v=>{v.dietaryEntries=b.entries.map(row=>({id:D.str(row.id,'Diary ID',200),name:D.str(row.name,'Food name',200),date:D.str(row.date,'Date',40),mealType:String(row.mealType||''),nutrients:Object.fromEntries(D.nutrients.map(k=>[k,D.num(row.nutrients?.[k],k,0,50000)]))}));},'dietary_history.imported');
    }
    else if(action==='medications'&&req.method==='PUT'){need(p.revision===b.revision,'Records changed. Refresh and retry.',409);const next=D.medications(b.medications);result=JSON.stringify(next)===JSON.stringify(D.medications(p.medications))?structuredClone(p):change(actor,p.id,b.revision,v=>{v.medications=next;v.drugAnalysis=null;},'medications.updated');}
    else if(action==='drug-analysis'&&req.method==='POST'){
     need(p.medications.length,'Enter medications before analysis');const revision=p.revision;
     result=await busy(p.id,async()=>{
      try{const data=await provider.analyze('drugs',{medications:p.medications,profile:p.profile,language:b.language});return change(actor,p.id,revision,v=>{v.drugAnalysis={status:'complete',data,analyzedAt:D.now()};},'medications.analyzed');}
      catch(e){if(store.state.patients.find(v=>v.id===p.id).revision===revision)change(actor,p.id,revision,v=>{v.drugAnalysis={status:'failed',error:e.status?e.message:'Analysis failed',analyzedAt:D.now()};},'medications.analysis_failed');throw e;}
     });
    }
    else if(action==='labs'&&req.method==='POST'){
     imageUrl(b.imageBase64);const date=D.str(b.date,'Lab test date',10);need(/^\d{4}-\d{2}-\d{2}$/.test(date)&&!Number.isNaN(Date.parse(date)),'Use YYYY-MM-DD for test date');
     result=change(actor,p.id,b.revision,v=>v.labs.push({id:D.id(),title:D.str(b.title,'Report title',200),date,notes:String(b.notes||'').slice(0,2000),imageBase64:b.imageBase64,status:'pending',createdAt:D.now()}),'lab.uploaded');
    }
    else if(action==='drafts'&&req.method==='POST'){
     clinician(actor);need(p.revision===b.revision,'Patient records changed',409);
     result=store.update(s=>{const v=D.draft(s,p,b,actor.id,{source:'clinician',at:D.now()});s.plans.push(v);audit(s,actor.id,'plan.drafted',v.id);return v;});
    }
    else if(action==='offers'&&req.method==='POST'){
     need(p.revision===b.revision,'Patient records changed',409);
     const offers=await require('./nearby.cjs').findWeeklyOffers(b,p.profile);offers.area=String(b.area||'').trim().slice(0,200);
     result=change(actor,p.id,b.revision,v=>{v.nearbyOffers=offers;},'offers.updated',false);
    }
    else if(action==='generate'&&req.method==='POST'){
     need(b.revision===p.revision,'Patient records changed',409);const revision=p.revision;
     let catalog=store.state.foods.filter(f=>f.doctorId===p.doctorId);
     const missing=require('./reference-foods.json').filter(f=>!catalog.some(existing=>existing.id===f.id));
     if(missing.length){store.update(s=>{for(const food of missing)s.foods.push({...food,doctorId:p.doctorId});});catalog=store.state.foods.filter(f=>f.doctorId===p.doctorId);}
     const duration=D.num(b.duration??1,'duration',1,7);need(Number.isInteger(duration),'Whole days only');
     const context=structuredClone(p);
     const diary=context.dietaryEntries||[];
     context.intakeSummary={source:'patient-imported food diary',entries:diary.length,totals:Object.fromEntries(D.nutrients.map(k=>[k,diary.reduce((sum,row)=>sum+row.nutrients[k],0)])),clinicianReviewedMeals:store.state.intakes.filter(i=>i.patientId===p.id&&i.review).map(i=>({date:i.date,nutrients:i.review.nutrients}))};
     context.labs=context.labs.map(({imageBase64,...l})=>l);
     if(context.nearbyOffers){
      const mode=p.profile.mealMode||'cook';
      context.nearbyOffers.items=context.nearbyOffers.items.filter(o=>mode==='ready'?o.source==='food':mode==='cook'?o.source==='market'&&o.packageGrams&&o.stock>0:true);
      if(mode==='cook'){
       context.nearbyOffers.items=context.nearbyOffers.items.map(o=>({...o,allowedFoodIds:require('./shopping.cjs').allowedFoods(o,catalog)})).filter(o=>o.allowedFoodIds.length);
       const allowed=new Set(context.nearbyOffers.items.flatMap(o=>o.allowedFoodIds));catalog=catalog.filter(f=>allowed.has(f.id));
      }
     }
     if(context.nearbyOffers)need(context.nearbyOffers.items.length,'No priced items nearby. Change the delivery area or search term.',409);
     if(context.nearbyOffers && Date.now()-Date.parse(context.nearbyOffers.checkedAt)>30*60000)throw new (require('./care-store.cjs').CareError)('Refresh nearby offers before planning; prices are older than 30 minutes.',409);
     result=await busy(p.id,async()=>{
      const {allocatePlanProducts,shoppingForPlan,StockError}=require('./shopping.cjs');
      const excluded=new Set(),deadline=Date.now()+70000;let output,v;
      for(let attempt=0;attempt<3;attempt++){
       need(store.state.patients.find(v=>v.id===p.id).revision===revision,'Patient data changed during generation; regenerate.',409);
       const attemptContext=structuredClone(context),attemptCatalog=catalog.filter(f=>!excluded.has(f.id));
       if(attemptContext.nearbyOffers&&excluded.size){
        attemptContext.nearbyOffers.items=attemptContext.nearbyOffers.items.map(o=>({...o,...(o.allowedFoodIds?{allowedFoodIds:o.allowedFoodIds.filter(id=>!excluded.has(id))}:{})})).filter(o=>!o.allowedFoodIds||o.allowedFoodIds.length);
       }
       output=await provider.analyze('plan',{patientContext:attemptContext,catalog:attemptCatalog,duration,language:b.language,timeoutMs:Math.max(1000,deadline-Date.now()),...(excluded.size?{inventoryFeedback:{unavailableFoodIds:[...excluded],instruction:'Previous recipes exceeded total available stock even after compatible product substitutions. Compose different complete recipes using only the remaining products. Do not shrink prescribed portions or drop meals to hide a shortage. Preserve all clinical restrictions.'}}:{})});
       need(output.duration===duration,'AI returned the wrong plan duration',502);
       if(context.nearbyOffers)for(let day=1;day<=duration;day++)need(output.meals.filter(m=>m.day===day).length===3,'The menu must contain a separate breakfast, lunch and dinner for each day. Regenerate.',502);
       try{
        if(context.nearbyOffers?.items.length)output=allocatePlanProducts(output,attemptContext.nearbyOffers);
        v=D.draft(store.state,p,output,actor.id,output.provenance);
        if(context.nearbyOffers?.items.length){
         const budget=p.profile.weeklyBudgetToman??(p.profile.currency==='IRR'&&p.profile.dailyBudget!=null?p.profile.dailyBudget*duration/10:null);
         Object.assign(v,shoppingForPlan(v,output,attemptContext.nearbyOffers,budget));
         v.stockSubstitutions=output.stockSubstitutions;
         for(const day of v.daily){
          const ingredients=v.meals.filter(m=>m.day===day.day).flatMap(m=>m.items);
          const priced=ingredients.every(item=>context.nearbyOffers.items.find(o=>o.id===item.offerId)?.packageGrams);
          if(priced){
           day.cost=Math.round(ingredients.reduce((sum,item)=>{const offer=context.nearbyOffers.items.find(o=>o.id===item.offerId);return sum+item.purchaseGrams/offer.packageGrams*offer.priceToman;},0));day.currency='تومان';
           v.warnings=v.warnings.filter(w=>!w.startsWith(`Day ${day.day}: budget cannot be checked`));
          }
         }
         if(v.shopping.some(o=>!o.quantityVerified))v.warnings.push('Some package weights or stock counts are unconfirmed. Verify these listings before purchase.');
        }
        if(attempt)v.warnings.push('Recipes were automatically regenerated after insufficient nearby stock. Review the revised ingredients and clinical suitability.');
        break;
       }catch(error){
        if(!(error instanceof StockError)||attempt===2||deadline-Date.now()<10000)throw error;
        for(const id of error.foodIds)excluded.add(id);
        if(!catalog.some(f=>!excluded.has(f.id)))throw error;
       }
      }
      return store.update(s=>{need(s.patients.find(v=>v.id===p.id).revision===revision,'Patient data changed during generation; regenerate.',409);s.plans.push(v);audit(s,actor.id,'plan.generated',v.id);return actor.role==='clinician'?v:{id:v.id,status:v.status,version:v.version};});
     });
    }else need(false,'Route not found',404);
   }
   else if(kind==='foods'&&req.method==='POST'){clinician(actor);result=store.update(s=>{const f=D.food(b,actor.id);s.foods.push(f);audit(s,actor.id,'food.created',f.id);return f;});}
   else if(kind==='labs'&&resource){
    const p=store.state.patients.find(p=>p.labs.some(l=>l.id===resource));owner(actor,p);const lab=p.labs.find(l=>l.id===resource);
    if(req.method==='GET')result={imageBase64:lab.imageBase64};
    else if(action==='analyze'&&req.method==='POST'){
     const revision=p.revision;
     result=await busy(p.id,async()=>{
      try{const data=await provider.analyze('lab',{imageBase64:lab.imageBase64,testType:lab.title,notes:lab.notes,profile:p.profile,language:b.language});return change(actor,p.id,revision,v=>Object.assign(v.labs.find(l=>l.id===lab.id),{status:'review_required',analysis:data,error:null}),'lab.analyzed');}
      catch(e){if(store.state.patients.find(v=>v.id===p.id).revision===revision)change(actor,p.id,revision,v=>Object.assign(v.labs.find(l=>l.id===lab.id),{status:'failed',error:e.status?e.message:'Analysis failed'}),'lab.analysis_failed');throw e;}
     });
    }
    else if(action==='review'&&req.method==='POST'){clinician(actor);result=change(actor,p.id,b.revision,v=>Object.assign(v.labs.find(l=>l.id===lab.id),{status:'reviewed',review:{note:D.str(b.note,'Verified values, units and corrections'),reviewerId:actor.id,at:D.now()}}),'lab.reviewed');}
    else need(false,'Route not found',404);
   }
   else if(kind==='plans'&&resource){
    clinician(actor);const v=plan(actor,resource),p=patient(actor,v.patientId);
    if(action==='revise'&&req.method==='POST'){
     result=store.update(s=>{need(p.revision===b.revision,'Patient records changed',409);const edited=D.draft(s,p,b,actor.id,{source:'clinician-revision',parentPlanId:v.id,at:D.now()});s.plans.push(edited);audit(s,actor.id,'plan.revised',edited.id,{parentPlanId:v.id});return edited;});
    }
    else if(action==='review'&&req.method==='POST'){
     need(['approve','hold'].includes(b.decision),'Invalid review decision');
     result=store.update(s=>{const current=s.plans.find(x=>x.id===v.id);need(['pending','held'].includes(current.status),'This plan was already reviewed; create a revision.',409);need(current.version===b.version,'Plan version changed',409);
      if(b.decision==='approve'){
       need((current.contextClinicalRevision??current.contextRevision)===D.clinicalRevision(p),'Patient records changed. Generate or revise the draft before approval.',409);
       need(b.sourcesReviewed===true,'Confirm review of patient inputs, food data, budget and warnings');
       for(const old of s.plans)if(old.patientId===p.id&&old.status==='approved')old.status='superseded';
       current.status='approved';current.approvedAt=D.now();current.reviewer={id:actor.id,name:actor.name};
      }else current.status='held';
      current.reviewNote=D.str(b.note,'Review note');audit(s,actor.id,'plan.'+current.status,v.id,{version:v.version,note:current.reviewNote});return current;
     });
    }else need(false,'Route not found',404);
   }
   else if(kind==='intakes'&&!resource&&req.method==='POST'){
    need(actor.role==='patient','Only the patient records their meal',403);const v=plan(actor,b.planId);need(v.status==='approved','This plan is not currently approved',409);const meal=v.meals.find(m=>m.id===b.mealId);need(meal,'Meal not found',404);
    const date=D.str(b.date,'Meal date',10);need(/^\d{4}-\d{2}-\d{2}$/.test(date)&&!Number.isNaN(Date.parse(date)),'Invalid meal date');
    imageUrl(b.beforeBase64);
    result=store.update(s=>{const existing=s.intakes.find(i=>i.patientId===actor.id&&i.planId===v.id&&i.meal.id===meal.id&&i.date===date);if(existing)return {id:existing.id};
     const record={id:D.id(),patientId:actor.id,doctorId:v.doctorId,planId:v.id,planVersion:v.version,meal:structuredClone(meal),date,beforeBase64:b.beforeBase64,afterBase64:null,status:'awaiting_after',revision:1,notes:String(b.notes||'').slice(0,2000),createdAt:D.now()};s.intakes.push(record);audit(s,actor.id,'intake.before_saved',record.id);return {id:record.id};});
   }
   else if(kind==='intakes'&&resource){
    const v=intake(actor,resource);
    if(req.method==='GET'&&action==='photos')result={beforeBase64:v.beforeBase64,afterBase64:v.afterBase64};
    else if(req.method==='PUT'&&action==='after'){
     need(actor.role==='patient','Only the patient uploads meal photos',403);imageUrl(b.afterBase64);
     result=store.update(s=>{const current=s.intakes.find(i=>i.id===v.id);need(current.revision===b.revision&&!current.afterBase64,'Photo already saved or record changed',409);current.afterBase64=b.afterBase64;current.afterSavedAt=D.now();current.status='ready';current.revision++;current.notes=String(b.notes||current.notes).slice(0,2000);audit(s,actor.id,'intake.after_saved',v.id);return {id:v.id};});
    }
    else if(req.method==='POST'&&action==='analyze'){
     need(v.beforeBase64&&v.afterBase64,'Both meal photos must be saved first');need(v.status!=='reviewed','Reviewed measurements are locked; a clinician can correct them.',409);
     const revision=v.revision;
     result=await busy(v.id,async()=>{
      try{
       const output=await provider.analyze('paired',{beforeBase64:v.beforeBase64,afterBase64:v.afterBase64,prescribedMeal:v.meal,corrections:{notes:v.notes},language:b.language});
       need(output.items.every(i=>i.confidence>=0.3),'Image interpretation is too uncertain. The clinician can review the saved photographs and enter measured amounts.',422);
       const computed=D.intakeResult(v,output.items);
       return store.update(s=>{const current=s.intakes.find(i=>i.id===v.id);need(current.revision===revision,'Meal changed during analysis',409);current.analysis={...computed,limitations:output.limitations,provenance:output.provenance};current.status='review_required';current.error=null;current.revision++;audit(s,actor.id,'intake.analyzed',v.id);return {id:v.id};});
      }catch(e){store.update(s=>{const c=s.intakes.find(i=>i.id===v.id);if(c.revision===revision){c.status='failed';c.error=e.status?e.message:'Analysis failed; photographs remain available.';c.revision++;audit(s,actor.id,'intake.analysis_failed',v.id);}return null;});throw e;}
     });
    }
    else if(req.method==='POST'&&action==='review'){
     clinician(actor);need(v.afterBase64,'Wait for the after-meal photo');const computed=D.intakeResult(v,b.items);
     result=store.update(s=>{const current=s.intakes.find(i=>i.id===v.id);need(current.revision===b.revision,'Meal was changed; refresh first',409);current.review={...computed,reviewer:publicAccount(actor),note:D.str(b.note,'Review note and measurement source'),at:D.now()};current.status='reviewed';current.revision++;audit(s,actor.id,'intake.reviewed',v.id);return {id:v.id};});
    }else need(false,'Route not found',404);
   }else need(false,'Route not found',404);
   send(200,{success:true,data:result});
  }catch(e){send(e.status||500,{success:false,message:e.status?e.message:'Unable to complete the request. Saved records are retained.'});}
 };
}
module.exports={createCareApi};
