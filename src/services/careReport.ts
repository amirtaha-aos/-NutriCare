const {presentPlan,formatNumber,formatNutrition}=require('../../gateway/nutrition.cjs');
type Row = Record<string, any>;
const escape = (value: any) => String(value ?? '—').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
const text = (value: any) => escape(value || 'Not recorded');
const money = (value: number) => Number(value || 0).toLocaleString('en-US');
const safeLink = (url: string) => /^https:\/\/(?:www\.)?(?:snappfood\.ir|snapp\.market)\//.test(url || '') ? escape(url) : '';

export function careReportHtml(plan: Row | undefined, patient: Row, exerciseHistory: Row[] = []) {
  if(plan?.meals?.length)plan=presentPlan(plan);
  const hasPlan=!!plan?.meals?.length;
  plan=plan||{id:'Health record',version:patient.revision,status:'health-record',title:'Health report',duration:0,meals:[],warnings:[]};
  const context = plan.context || patient;
  const profile = context.profile || {};
  const draft = plan.status !== 'approved';
  const facts = (pairs: any[][]) => `<dl>${pairs.map(([label, value]) => `<div><dt>${escape(label)}</dt><dd dir="auto">${text(value)}</dd></div>`).join('')}</dl>`;
  const table = (headers: string[], rows: string[][]) => `<table><thead><tr>${headers.map(h=>`<th>${escape(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(row=>`<tr>${row.map(cell=>`<td dir="auto">${cell}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const page = (title: string, subtitle: string, content: string) => `<section><header><span>NutriCare</span><small>${!hasPlan?'PERSONAL HEALTH REPORT':draft?'DRAFT · CLINICIAN REVIEW REQUIRED':'APPROVED CARE PLAN'} · ${hasPlan?'V'+plan.version:'REVISION '+patient.revision}</small></header><h1>${title}</h1><p class="lead">${subtitle}</p>${content}<footer>${escape(patient.name)} · ${hasPlan?'Plan '+escape(plan.id)+' · Version '+plan.version:'Health record revision '+patient.revision}</footer></section>`;
  const medications = (context.medications || []).map((m: Row)=>[text(m.name),text(m.dosage),text(m.frequency),text(m.notes)]);
  const drugAnalysis = context.drugAnalysis?.data;
  const labs = context.labs || [];
  const labRows = labs.flatMap((lab: Row)=>(lab.analysis?.extractedValues || []).map((v: Row)=>[text(lab.date),text(v.parameter),`${text(v.value)} ${text(v.unit)}`,text(v.normalRange),text(v.status)]));
  const shortFood=(name:string)=>{
    const parts=String(name).replace(/\([^)]*\)/g,'').split(',').map(p=>p.trim());
    const base=parts.slice(0,2).join(', ');
    const prep=/cooked|boiled|roasted/i.test(name)?'cooked':/raw/i.test(name)?'raw':'';
    return (base.length<32?base:parts[0])+(prep&&!base.includes(prep)?` (${prep})`:'');
  };
  const mealColumns=Math.max(3, ...Array.from({length:plan.duration},(_,i)=>plan.meals.filter((m:Row)=>m.day===i+1).length));
  const days = Array.from({length: plan.duration}, (_,i)=>{
    const meals = plan.meals.filter((m: Row)=>m.day === i+1);
    const daily = plan.daily?.find((d: Row)=>d.day === i+1);
    return [String(i+1), ...Array.from({length:mealColumns},(_,j)=>{const m=meals[j];return m?`<div class="meal"><b>${text(m.name.replace(/^(Breakfast|Lunch|Dinner):\s*/i,''))}</b><p>${m.items.map((item: Row)=>`${text(shortFood(item.food.name))} ${item.grams} g`).join(' · ')}</p><small>${formatNumber(m.nutrients.calories)} kcal</small></div>`:'—';}), daily ? escape(formatNutrition(daily.nutrients)) : '—'];
  });
  const basket = (plan.shopping || []).map((o: Row)=>[
    `<b>${text(o.title)}</b><br><small>${text(o.vendor)}</small>`,
    `${o.quantity} packages<br><small>${o.packageGrams || '?'} g each · ${o.stock ?? '?'} in stock</small>`,
    `${Math.round(o.requiredGrams || 0)} g<br><small>${o.remainingGrams == null?'Weight unconfirmed':`${Math.round(o.remainingGrams)} g left`}</small>`,
    `${money(o.priceToman * o.quantity)}<br>${safeLink(o.url)?`<a href="${safeLink(o.url)}">Open store</a>`:'Link unavailable'}`
  ]);
  const movement = exerciseHistory.slice(0,5).map((e: Row)=>`<li><b>${text(e.name)}</b> · ${Number(e.duration).toFixed(1)} min · ${text(e.date?.slice(0,10))}<br>${text(e.notes)}</li>`).join('');
  const pages = [
    page(hasPlan?'Your personal care plan':'Your health record', 'Personal information, medical history and planning choices',
      `<div class="hero"><h2 dir="auto">${text(patient.name)}</h2><p>${hasPlan?plan.duration+'-day plan · '+text(plan.title):'Shared care record'}</p><p>${!hasPlan?'Health information snapshot':draft?'Awaiting review':`Approved by ${text(plan.reviewer?.name)} · ${text(plan.approvedAt?.slice(0,10))}`}</p></div>` +
      facts([['Age',profile.age],['Sex',profile.gender],['Height',profile.height?`${profile.height} cm`:''],['Weight',profile.weight?`${profile.weight} kg`:''],['Activity',profile.activity],['Goals',profile.goals],['Allergies',profile.allergies],['Medical history',profile.conditions],['Dietary history',profile.dietaryHistory],['Preferences',profile.preferences],['Restrictions',profile.restrictions],['Weekly budget',profile.weeklyBudgetToman?`${money(profile.weeklyBudgetToman)} تومان`:''],['Preparation',profile.mealMode || 'cook'],['Delivery area',context.nearbyOffers?.area||(context.nearbyOffers?.latitude!=null?`${context.nearbyOffers.latitude}, ${context.nearbyOffers.longitude}`:profile.location)]])+
      (hasPlan?`<h2>Calculated nutrition</h2><p>${text(plan.nutritionSummary)}</p><h2>Plan rationale</h2><p dir="auto">${text(plan.rationale)}</p><p class="note">This report preserves the patient information used for this plan version. New information requires a new review.</p>`:'<p class="note">Snapshot of your saved health information. Your meal plan is available after clinician approval.</p>')),
    page('Medication review', 'The recorded medication list and interaction findings',
      medications.length?table(['Medication','Dose','Frequency','Notes'],medications):'<p>No medications recorded for this version.</p>'),
    page('Laboratory results', 'Values read from report images, with source dates and printed ranges',
      table(['Date','Parameter','Value / unit','Printed range','Status'],labRows) +
      labs.map((lab: Row)=>`<article><h2 dir="auto">${text(lab.title)} · ${text(lab.date)}</h2><p>${text(lab.status)}${lab.review?` · ${text(lab.review.note)}`:''}</p><p dir="auto">${text(lab.analysis?.overallAssessment?.summary || lab.error)}</p></article>`).join('')+
      '<p class="note">Extracted values require comparison with the original report. Missing or unreadable results are unknown.</p>'),
    page('Your weekly menu', 'Named meals and prescribed portions for each day',(hasPlan?table(['Day',...Array.from({length:mealColumns},(_,i)=>`Meal ${i+1}`),'Daily nutrition'],days).replace('<table>','<table class="weekly">'):'<p>Your weekly menu will appear after clinician approval.</p>')+(hasPlan?`<p class="note">${text(plan.provenance?.provider)} · ${text(plan.provenance?.model)} · ${text(plan.createdAt?.slice(0,10))}</p>`:'')),
    page('Shopping and movement', 'Whole package quantities, store links and exercise follow-up',
      (basket.length?table(['Product / store','Buy / availability','Use / remainder','Total تومان'],basket)+
      `<p class="total">Shopping basket · ${money(plan.shoppingTotalToman)} تومان</p><p class="note">Prices checked ${text(plan.pricesCheckedAt)}. Delivery fees are additional. Links open the named store or its product search. Confirm availability before payment.</p>`:'<p>A shopping list and prices will be included with a reviewed plan that has verified product listings.</p>')+
      `<h2>Exercise and activity</h2>${(plan.activityPlan||[]).map((a:Row)=>`<p><b>Day ${a.day} · ${text(a.name)} · ${a.durationMinutes} min</b><br>${text(a.instructions)}</p>`).join('')}${movement?`<ul>${movement}</ul>`:'<p>No completed exercise sessions included in this report.</p>'}<p>Continue the recorded activity level and any exercise instructions agreed with your clinician. Individual exercise prescriptions are supplied by the care team.</p>`+
      `<h2>Review notes</h2><p dir="auto">${text(plan.reviewNote)}</p><ul>${(plan.warnings||[]).map((w: string)=>`<li dir="auto">${escape(w)}</li>`).join('')}</ul>`)
  ];
  // Insert clinical findings inside the medication page, before its footer.
  const medicationFindings = drugAnalysis ? `<h2>Potential interactions</h2><p dir="auto">${text(drugAnalysis.summary)}</p>${(drugAnalysis.interactions||[]).map((x: Row)=>`<article><b>${text(x.medications?.join(' + '))} · ${text(x.severity)}</b><p dir="auto">${text(x.description)}</p><p dir="auto">${text(x.recommendation)}</p></article>`).join('')}<ul>${(drugAnalysis.limitations||[]).map((x: string)=>`<li>${escape(x)}</li>`).join('')}</ul>` : '<p class="note">Medication interaction analysis has not been completed for this version.</p>';
  pages[1] = pages[1].replace('<footer>', `${medicationFindings}<footer>`);
  // Full recipe instructions are retained as an appendix when a weekly menu needs more room.
  const references=hasPlan?[...new Map<string,Row>(plan.meals.flatMap((m:Row)=>m.items.map((i:Row)=>[i.food.id||i.food.name,i.food]))).values()]:[];
  const referenceHtml=references.length?'<h2>Food reference data</h2>'+table(['Food / preparation','Per 100 g','Recorded source'],references.map((f:Row)=>[text(f.name),escape(formatNutrition(f.nutrients)),text(f.source)])):'';
  const recipes = plan.meals.filter((m: Row)=>m.instructions).map((m: Row)=>`<article><h2>Day ${m.day} · ${text(m.name)}</h2><p dir="auto">${text(m.instructions)}</p><p class="note">${escape(formatNutrition(m.nutrients))}</p></article>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
@page{size:A4;margin:14mm}*{box-sizing:border-box}body{margin:0;color:#173b35;font:11px/1.48 Arial,sans-serif;background:white}section{break-before:page;position:relative}section:first-child{break-before:auto}header{border-bottom:2px solid #289682;padding:0 0 12px;display:flex;justify-content:space-between;align-items:center}header span{font-size:23px;font-weight:bold}header small{font-size:9px;color:#52766c}h1{font-size:28px;line-height:1.15;margin:25px 0 6px}h2{font-size:15px;margin:17px 0 7px}.lead{color:#60796f;font-size:12px;margin:0 0 22px}.hero{padding:18px;background:#e8f4ee;border-radius:12px;margin-bottom:18px}.hero h2{font-size:24px;margin:0}dl{display:grid;grid-template-columns:1fr 1fr;gap:8px 20px}dl div{border-bottom:1px solid #dfe9e4;padding-bottom:7px;break-inside:avoid}dt{font-size:9px;color:#60796f;text-transform:uppercase}dd{margin:3px 0;font-size:12px}table{width:100%;border-collapse:collapse;table-layout:auto;font-size:10px}th{text-align:left;background:#e8f4ee;font-size:9px;text-transform:uppercase;padding:8px}td{padding:8px;border-bottom:1px solid #dfe9e4;vertical-align:top}tr{break-inside:avoid}thead{display:table-header-group}p{margin:5px 0 9px}small,.note{font-size:9px;color:#60796f}.note{padding:10px;background:#f0f5f2;border-left:3px solid #289682}.total{font-size:16px;font-weight:bold;margin-top:12px}a{color:#087d70;text-decoration:underline}footer{margin-top:24px;padding-top:8px;border-top:1px solid #dfe9e4;font-size:8px;color:#60796f;overflow-wrap:anywhere}article{break-inside:avoid;margin-bottom:10px}.meal{margin-bottom:5px}.meal p{margin:2px 0;font-size:9px}.meal b{font-size:11px}li{margin-bottom:5px}.weekly{table-layout:fixed}.weekly th:first-child{width:5%}.weekly th:last-child{width:20%}.weekly td{padding:6px}.weekly .meal p{font-size:9px;line-height:1.35}.weekly .meal b{font-size:10px}
</style></head><body>${pages.join('')}${recipes?page('Recipe instructions','Preparation guidance for the prescribed portions',recipes+referenceHtml):''}</body></html>`;
}

export async function exportCareReport(plan: Row | undefined, patient: Row) {
  const {NativeModules, Alert,Platform,PermissionsAndroid} = require('react-native');
  if(Platform.OS==='android'&&Number(Platform.Version)<29){const permission=await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE);if(permission!==PermissionsAndroid.RESULTS.GRANTED)throw Error('Storage permission is required to save this PDF in Downloads.');}
  const api = require('./api.config').default;
  const care=require('./care.service');
  const snapshot=await care.careRequest(`patients/${patient.id}`);
  patient=snapshot.patient;
  if(plan){const current=snapshot.plans.find((item:Row)=>item.id===plan?.id&&item.version===plan?.version);if(!current?.meals)throw Error('This plan is awaiting a new clinician approval. Refresh your plan before exporting.');plan=current;}
  const account=await care.savedCareAccount();
  const history=account?.role==='patient'&&account.id===patient.id?(await api.get('/exercise/history')).data.data:[];
  const html = careReportHtml(plan, patient, history);
  const name = `NutriCare-v${plan?.version||patient.revision}-${Date.now()}.pdf`;
  const path = await NativeModules.NutriDevice.createCarePdf(html, name);
  Alert.alert('PDF saved', 'Your care report was saved in Downloads.', [
    {text:'Done'},
    {text:'Share PDF', onPress:()=>require('react-native-share').default.open({url:'file://'+path,type:'application/pdf',failOnCancel:false}).catch(()=>Alert.alert('Share unavailable','Open the PDF from Downloads to share it.'))}
  ]);
}
