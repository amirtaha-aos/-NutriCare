const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const ts=require('typescript');const filename=path.resolve('src/services/careReport.ts');const m=new Module(filename,module);m.filename=filename;m.paths=Module._nodeModulePaths(path.dirname(filename));m._compile(ts.transpileModule(fs.readFileSync(filename,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText,filename);
const {careReportHtml}=m.exports,{presentPlan,formatNutrition}=require('../gateway/nutrition.cjs');
test('report and mobile use identical calculated calories and macros, including decimal values',()=>{
 const food={name:'Fixture',nutrients:{calories:123.45,protein:10.1,carbs:20.2,fats:3.3}};
 const source={id:'qa',status:'approved',version:1,title:'Fixture',duration:1,provenance:{provider:'fixture'},rationale:'This menu supplies 2000 kcal daily.',meals:[{day:1,name:'Lunch',instructions:'Serve 150 g rice.',items:[{food,grams:150}],nutrients:{calories:9000}}],daily:[{day:1,nutrients:{calories:9000,protein:9000}}],warnings:[]};
 const patient={name:'QA only',profile:{},medications:[],labs:[],revision:1};const p=presentPlan(source),html=careReportHtml(source,patient);
 assert.ok(html.includes(p.nutritionSummary));assert.ok(html.includes(formatNutrition(p.daily[0].nutrients)));assert.ok(html.includes('185.18 kcal'));
 assert.ok(!html.includes('2000'));assert.ok(!html.includes('9000'));assert.ok(html.includes('Serve 150 g rice.'));
 const noPlan=careReportHtml(undefined,patient);assert.ok(!noPlan.includes('0 kcal'));assert.ok(!noPlan.includes('APPROVED CARE PLAN'));
});
