const {need}=require('./care-store.cjs');
const {packageGrams,allowedFoods}=require('./shopping.cjs');
const referenceFoods=require('./reference-foods.json');
async function findOffers({latitude,longitude,query},fetchImpl=fetch){
 need(Number.isFinite(latitude)&&Math.abs(latitude)<=90&&Number.isFinite(longitude)&&Math.abs(longitude)<=180,'Choose your delivery area first.');
 need(typeof query==='string'&&query.trim().length>0&&query.length<=70,'Enter a short food or ingredient name.');
 const params=new URLSearchParams({lat:latitude.toFixed(3),long:longitude.toFixed(3),query:query.trim(),keyword:query.trim(),search:query.trim(),page:'0',page_size:'5'});
 const sources=[['market','svc.snapp.market'],['food','snappfood.ir']];
 const results=await Promise.all(sources.map(async([source,host])=>{
  try{
   const r=await fetchImpl('https://'+host+'/mobile/v3/search?'+params,{signal:AbortSignal.timeout(10000),headers:{Accept:'application/json'}});
   if(!r.ok)throw Error();const data=await r.json();const vendors=data?.data?.vendor_product_variations?.items;
   if(!Array.isArray(vendors))throw Error();
   const items=[];
   for(const v of vendors){
    if(v.out_of_area===true || !v.is_open || v.does_deliver===false || v.deliver===false)continue;
    for(const product of (v.products||[]).slice(0,4)){
     if(!product.id||!product.title||!(Number(product.price)>0)||(source==='market'&&!(Number(product.stock)>0)))continue;
     items.push({id:source+'-'+v.id+'-'+product.id,source,searchTerm:query,vendor:String(v.title).slice(0,120),title:String(product.title).slice(0,200),priceToman:Number(product.price),packageGrams:packageGrams(product.title),url:v.code?(source==='market'?'https://snapp.market/supermarket/'+encodeURIComponent(String(v.title).replace(/\s+/g,'-'))+'/'+encodeURIComponent(v.code)+'/search/result?query='+encodeURIComponent(product.title):'https://snappfood.ir/restaurant/menu/'+encodeURIComponent(String(v.title).replace(/\s+/g,'_'))+'-r-'+encodeURIComponent(v.code)):null,stock:source==='market'?Number(product.stock):null,availability:source==='market'?'in stock':'listed on open menu'});
    }
   }
   return {source,ok:true,items:items.slice(0,12)};
  }catch{return {source,ok:false,items:[]};}
 }));
 need(results.some(r=>r.ok),'Nearby stores could not be reached. Retry before using local prices.',503);
 return {latitude:Number(latitude.toFixed(3)),longitude:Number(longitude.toFixed(3)),query,checkedAt:new Date().toISOString(),sources:results.map(({source,ok})=>({source,ok})),items:results.flatMap(r=>r.items)};
}
async function findWeeklyOffers(input,profile,fetchImpl=fetch){
 if(input.query?.trim())return findOffers(input,fetchImpl);
 const diet=[profile.preferences,profile.restrictions].join(' ').toLowerCase();
 const plant=/vegan|vegetarian|plant.based|گیاه/.test(diet);
 const terms=['خیار','گوجه','عدس',plant?'لوبیا':'سینه مرغ تازه','برنج','نان پیتا',plant?'گردو':'ماست ساده کم چرب','سیب درختی'];
 const batches=await Promise.allSettled(terms.map(query=>findOffers({...input,query},fetchImpl)));
 const good=batches.flatMap(b=>b.status==='fulfilled'?[b.value]:[]);
 need(good.length,'Nearby stores could not be reached.',503);
 const byId=new Map();
 for(const group of good)for(const source of ['market','food'])for(const item of group.items.filter(i=>i.source===source&&(source!=='market'||i.packageGrams&&allowedFoods(i,referenceFoods).length)).sort((a,b)=>Number(!!b.packageGrams)-Number(!!a.packageGrams)).slice(0,2))byId.set(item.id,item);
 return {latitude:Number(input.latitude.toFixed(3)),longitude:Number(input.longitude.toFixed(3)),query:terms.join('، '),checkedAt:new Date().toISOString(),items:[...byId.values()],sources:['market','food'].map(source=>({source,ok:good.some(g=>g.sources.some(s=>s.source===source&&s.ok))}))};
}
module.exports={findOffers,findWeeklyOffers};
