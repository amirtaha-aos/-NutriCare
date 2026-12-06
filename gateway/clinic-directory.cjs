const categories=[['all','All patients'],['plans','Plan review'],['held','On hold'],['renew','Needs new plan'],['active','Active plans'],['labs','Lab review'],['meals','Meal review'],['new','No plan yet']];
function patientSummary(state,p){
 const plans=state.plans.filter(v=>v.patientId===p.id),latest=plans.reduce((a,b)=>!a||b.version>a.version?b:a,null);
 const meals=state.intakes.filter(i=>i.patientId===p.id&&i.afterBase64&&i.status!=='reviewed').length;
 const labs=p.labs.filter(l=>l.status!=='reviewed').length;
 const renew=!!latest&&(latest.status==='superseded'||(latest.contextClinicalRevision??latest.contextRevision)!==(p.clinicalRevision??p.revision));
 const dates=[p.updatedAt,latest?.createdAt,latest?.approvedAt,...p.labs.map(l=>l.createdAt),...state.intakes.filter(i=>i.patientId===p.id).map(i=>i.afterSavedAt||i.createdAt)].filter(Boolean).sort();
 return {id:p.id,name:p.name,revision:p.revision,updatedAt:p.updatedAt,lastActivity:dates[dates.length-1],email:state.accounts.find(a=>a.id===p.id)?.email||'',latestPlan:latest?{id:latest.id,version:latest.version,status:latest.status}:null,plans:latest?.status==='pending'&&!renew?1:0,held:latest?.status==='held'&&!renew?1:0,renew:renew?1:0,active:latest?.status==='approved'&&!renew?1:0,labs,meals};
}
const normalize=v=>String(v||'').toLowerCase().replace(/ي/g,'ی').replace(/ك/g,'ک').trim();
function matchesCategory(p,key){if(key==='all')return true;if(key==='new')return !p.latestPlan;return Boolean(p[key]);}
function selectPatients(rows,query='',category='all',sort='priority'){
 const q=normalize(query);
 return rows.filter(p=>matchesCategory(p,category)&&normalize([p.name,p.email,p.id].join(' ')).includes(q)).sort((a,b)=>{
  if(sort==='name')return a.name.localeCompare(b.name);
  if(sort==='priority'){const priority=p=>(p.plans||0)*4+(p.held||0)*3+(p.renew||0)*3+(p.labs||0)*2+(p.meals||0);const difference=priority(b)-priority(a);if(difference)return difference;}
  return String(b.lastActivity||b.updatedAt).localeCompare(String(a.lastActivity||a.updatedAt))||a.id.localeCompare(b.id);
 });
}
function nextSection(p,category){return category==='labs'?'records':category==='meals'?'intakes':p.plans||p.held||p.renew||category==='active'?'plans':p.labs?'records':p.meals?'intakes':'profile';}
module.exports={categories,patientSummary,matchesCategory,selectPatients,nextSection};
