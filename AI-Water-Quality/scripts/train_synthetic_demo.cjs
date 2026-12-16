/* SIMULATION ONLY: scenario classifier trained on invented voltage changes.
   No inference in firmware or website; never use to control equipment. */
'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),input=path.join(root,'data/correct_readings.csv');
const source=fs.readFileSync(input,'utf8'),lines=source.replace(/^\uFEFF/,'').trim().split(/\r?\n/);
// Source was inspected: data fields contain no embedded commas or quoted newlines.
function parse(line){let cells=[],field='',quoted=false;for(let i=0;i<line.length;i++){let ch=line[i];if(ch==='"'){if(quoted&&line[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}else if(ch===','&&!quoted){cells.push(field);field='';}else field+=ch;}cells.push(field);return cells;}
const header=parse(lines.shift()),ix=Object.fromEntries(header.map((k,i)=>[k,i]));
const features=['v_before','v_after','v_tds','v_ph'];
const all=lines.map(parse).filter(r=>r[ix.sensor_fault]==='0').map(r=>features.map(k=>Number(r[ix[k]]))).filter(x=>x.every(n=>Number.isFinite(n)&&n>=0&&n<=5));
if(all.length<10)throw Error('Need at least 10 non-fault real readings for a simulation seed');
let state=123456789;function random(){state=(1664525*state+1013904223)>>>0;return state/4294967296;}
const scenarios=['synthetic_baseline_like','synthetic_turbidity_shift','synthetic_tds_shift','synthetic_ph_shift'];
const clamp=n=>Math.min(4.99,Math.max(.011,n));
function scenario(kind,run){const seed=all[Math.floor(random()*all.length)],x=seed.map(v=>clamp(v+(random()-.5)*.01));const delta=(.25+random()*.75)*(random()<.5?-1:1);if(kind===1){const channel=random()<.5?0:1;x[channel]=clamp(x[channel]+delta);}if(kind===2)x[2]=clamp(x[2]+.1+random()*.8);if(kind===3)x[3]=clamp(x[3]+delta);return {run,x,y:kind};}
// Hold out whole generated runs. All runs share one real session as seed; this is not an independent real test.
const rows=[];for(let run=0;run<80;run++)for(let kind=0;kind<4;kind++)for(let i=0;i<8;i++)rows.push(scenario(kind,run));
function gini(rows){let counts=Array(4).fill(0);for(const r of rows)counts[r.y]++;return 1-counts.reduce((a,b)=>a+(b/rows.length)**2,0);}
function tree(rows,depth=0){const counts=Array(4).fill(0);for(const r of rows)counts[r.y]++;const label=counts.indexOf(Math.max(...counts));if(depth>=5||rows.length<20||counts[label]===rows.length)return {label,counts};let best=null;for(let f=0;f<4;f++){const sorted=[...rows].sort((a,b)=>a.x[f]-b.x[f]);for(let i=10;i<sorted.length-10;i++){if(sorted[i-1].x[f]===sorted[i].x[f])continue;let t=(sorted[i-1].x[f]+sorted[i].x[f])/2,left=sorted.slice(0,i),right=sorted.slice(i),score=(left.length*gini(left)+right.length*gini(right))/sorted.length;if(!best||score<best.score)best={f,t,left,right,score};}}if(!best)return {label,counts};return {feature:features[best.f],index:best.f,threshold:best.t,left:tree(best.left,depth+1),right:tree(best.right,depth+1)};}
function predict(x,n){while(n.label===undefined)n=x[n.index]<=n.threshold?n.left:n.right;return n.label;}
const training=rows.filter(r=>r.run<60),test=rows.filter(r=>r.run>=60),model=tree(training),matrix=Array.from({length:4},()=>Array(4).fill(0));for(const r of test)matrix[r.y][predict(r.x,model)]++;
const report={status:'SIMULATED ONLY — NOT REAL-WORLD PERFORMANCE',source_sha256:crypto.createHash('sha256').update(source).digest('hex'),source_file:'data/correct_readings.csv',seed:'One real recording; 13 non-fault voltage rows; sensors uncalibrated. User confirmed file is intended as correct readings; no independent reference confirmation.',seed_rows_used:all.length,features,classes:scenarios,scenario_generation:'Baseline-like: small random voltage jitter. Turbidity-shift: arbitrary signed 0.25–1.0 V change on one turbidity input. TDS-shift: arbitrary positive 0.1–0.9 V change. pH-shift: arbitrary signed 0.25–1.0 V change. Values clipped to 0.011–4.99 V. These are invented changes, not validated faults or water-quality classes.',random_seed:123456789,train_simulated_runs:60,test_simulated_runs:20,training_rows:training.length,test_rows:test.length,confusion_matrix_rows_actual_columns_predicted:matrix,simulated_accuracy:matrix.reduce((a,r,i)=>a+r[i],0)/test.length,warning:'Synthetic train/test runs share seed observations from one real session. Results only measure this invented generator, NOT independent sensor accuracy. No real test or deployment.'};
report.per_class=Object.fromEntries(scenarios.map((name,i)=>{const tp=matrix[i][i],actual=matrix[i].reduce((a,b)=>a+b,0),predicted=matrix.reduce((a,row)=>a+row[i],0),precision=predicted?tp/predicted:0,recall=actual?tp/actual:0;return [name,{precision,recall,f1:precision+recall?2*precision*recall/(precision+recall):0,support:actual}];}));
const csv=['simulation_only,synthetic_run,split,label,'+features.join(','),...rows.map(r=>['true',r.run,r.run<60?'train':'test',scenarios[r.y],...r.x.map(n=>n.toFixed(5))].join(','))].join('\n')+'\n';
fs.writeFileSync(path.join(root,'data/synthetic_demo/scenarios_SIMULATED.csv'),csv);
fs.writeFileSync(path.join(root,'models/synthetic_demo/decision_tree_SIMULATED.json'),JSON.stringify({status:'SIMULATION ONLY - DO NOT DEPLOY',features,classes:scenarios,model},null,2));
fs.writeFileSync(path.join(root,'reports/synthetic_demo/evaluation_SIMULATED.json'),JSON.stringify(report,null,2));
console.log(JSON.stringify({seed_rows:all.length,training:training.length,test:test.length,simulated_accuracy:report.simulated_accuracy,confusion:matrix},null,2));
