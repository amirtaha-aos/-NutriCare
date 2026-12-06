const {test}=require('node:test');
const assert=require('node:assert/strict');
const {findOffers}=require('../gateway/nearby.cjs');
const sample={latitude:35.7042,longitude:51.4057,query:'عدس'};
test('nearby offers exclude closed stores and sold-out groceries and label restaurant menus',async()=>{
 const fetch=async url=>{
  assert.equal(new URL(url).searchParams.get('lat'),'35.704');
  const vendor={id:1,is_open:true,deliver:true,title:'Test vendor',products:[{id:2,price:200,title:'Test food',stock:0}]};
  return {ok:true,json:async()=>({data:{vendor_product_variations:{items:[vendor,{...vendor,id:3,is_open:false}]}}})};
 };
 const result=await findOffers(sample,fetch);assert.equal(result.items.length,1);assert.equal(result.items[0].source,'food');assert.equal(result.items[0].availability,'listed on open menu');
});
test('nearby lookup identifies partial or complete upstream failure',async()=>{
 const fetch=async url=>({ok:url.includes('svc.snapp.market'),json:async()=>({data:{vendor_product_variations:{items:[]}}})});
 const result=await findOffers(sample,fetch);assert.equal(result.sources.find(x=>x.source==='food').ok,false);
 await assert.rejects(findOffers(sample,async()=>({ok:false})),e=>e.status===503);
});

test('weekly selection searches compatible raw products before limiting alternatives',async()=>{
 const {findWeeklyOffers}=require('../gateway/nearby.cjs');
 const fetch=async()=>({ok:true,json:async()=>({data:{vendor_product_variations:{items:[{id:1,is_open:true,title:'Fixture',products:[{id:1,title:'شنیسل سینه مرغ 500 گرمی',price:100,stock:10},{id:2,title:'ماست بادمجان 500 گرمی',price:100,stock:10},{id:3,title:'سینه مرغ تازه 1 کیلوگرمی',price:100,stock:10},{id:4,title:'ماست ساده کم چرب 900 گرمی',price:100,stock:10}]}]}}})});
 const result=await findWeeklyOffers({...sample,query:''},{mealMode:'cook'},fetch);const items=result.items.filter(i=>i.source==='market');
 assert.equal(items.length,2);assert.ok(items.every(i=>!i.title.includes('شنیسل')&&!i.title.includes('بادمجان')));
});
