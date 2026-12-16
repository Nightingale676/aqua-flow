'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const A=require('../dist/anomaly.js');
// Software fixtures only: never exported as training observations or real metrics.
function record(i,shift=0){return {device_ms:i*2200,sensor_fault:0,v_before:3+Math.sin(i*.6)*.02+shift,v_after:3.2+Math.cos(i*.4)*.02,v_tds:.8+Math.sin(i*.3)*.01,v_ph:2.5+Math.cos(i*.5)*.01};}
function session(id){return {id,confirmedNormal:true,records:Array.from({length:40},(_,i)=>record(i))};}
const sessions=()=>['day1','day2','day3'].map(session);
test('training requires distinct confirmed sessions, enough elapsed time and fault-free records',()=>{
 assert.throws(()=>A.train([session('one')]),/3/);
 assert.throws(()=>A.train([session('one'),session('one'),session('two')]),/unique/);
 const rows=sessions();rows[0].confirmedNormal=false;assert.throws(()=>A.train(rows),/confirmed/);
 const fault=sessions();fault[0].records[0].sensor_fault=1;assert.throws(()=>A.train(fault),/fault/);
 const sparse=session('gap');sparse.records[39].device_ms+=13000;assert.throws(()=>A.validateSession(sparse),/ordered/);
 const fast=session('fast');fast.records.forEach((r,i)=>r.device_ms=i*1000);fast.records=fast.records.slice(0,30);assert.throws(()=>A.validateSession(fast),/60 seconds/);
});
test('fits only earlier sessions; latest run calibrates threshold rather than leaking into fit',()=>{
 const input=sessions(),model=A.train(input);assert.equal(model.points.length,80);assert.deepEqual(model.fitSessions,['day1','day2']);assert.equal(model.calibrationSession,'day3');assert.equal(model.summary.calibrationRecords,40);
 const changed=sessions();changed[2].records.forEach(r=>r.v_before+=.3);const m2=A.train(changed);assert.deepEqual(model.center,m2.center);assert.deepEqual(model.points,m2.points);assert(m2.threshold>model.threshold);
});
test('detects a held-out voltage displacement without making a concentration or safety claim',()=>{
 const model=A.train(sessions());assert.equal(A.predict(record(5),model).status,'usual');assert.equal(A.predict(record(5,.6),model).status,'unusual');
 assert.equal(A.predict(record(5),null).status,'insufficient');assert.equal(A.predict({...record(5),sensor_fault:1},model).status,'fault');assert.equal(A.predict({...record(5),v_ph:NaN},model).status,'fault');assert.equal(A.predict({...record(5),sensor_fault:''},model).status,'fault');
});
test('constant baselines have a finite scale and threshold',()=>{
 const rows=sessions();rows.forEach(s=>s.records.forEach(r=>Object.assign(r,{v_before:3,v_after:3,v_tds:1,v_ph:2.5})));const model=A.train(rows);assert(model.scale.every(v=>v>=.01));assert(Number.isFinite(model.threshold));assert.equal(A.predict({...record(0),v_before:3,v_after:3,v_tds:1,v_ph:2.5},model).status,'usual');
});
test('evaluation requires labels and separate groups; fault flags do not count as model detections',()=>{
 const model=A.train(sessions());const records=[{...record(8),group_id:'new-normal',expected_pattern:'usual'},{...record(8,.8),group_id:'new-change',expected_pattern:'unusual'},{...record(8),sensor_fault:1,group_id:'fault-check',expected_pattern:'unusual'}];
 const report=A.evaluate(records,model);assert.equal(report.records,2);assert.equal(report.hardwareFaultRowsExcluded,1);assert.equal(report.confusion.trueUnusual,1);assert.equal(report.confusion.trueUsual,1);
 assert.throws(()=>A.evaluate([{...records[0],group_id:'day1'},records[1]],model),/separate/);assert.throws(()=>A.evaluate([records[0]],model),/AND/);
});
const fs=require('node:fs'),vm=require('node:vm');
test('UI collects only confirmed fresh runs, trains, persists, and pauses predictions on stale data',()=>{
 const nodes=new Map(),listeners=new Map(),storage=new Map();
 function node(){return {textContent:'',value:'',checked:false,disabled:false,dataset:{},listeners:{},children:[],replaceChildren(){this.children=[];},append(child){this.children.push(child);},addEventListener(name,fn){this.listeners[name]=fn;}};}
 function el(id){if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);}
 const context={AquaAnomaly:A,document:{getElementById:el,querySelector:el,createElement:node,addEventListener(name,fn){listeners.set(name,fn);}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},confirm:()=>true,console};
 vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../dist/anomaly-ui.js'),'utf8'),context);
 const click=id=>el(id).listeners.click(),emit=(name,detail)=>listeners.get(name)({detail});
 click('baseline-start');assert.match(el('baseline-progress').textContent,/Connect Arduino/);
 emit('aqua-live-record',{...record(0),sensor_fault:1});el('baseline-confirm').checked=true;el('baseline-id').value='fault';click('baseline-start');assert.match(el('baseline-progress').textContent,/Hardware fault/);
 for(let run=1;run<=3;run++){
  emit('aqua-live-record',record(0));el('baseline-confirm').checked=true;el('baseline-id').value='run'+run;click('baseline-start');
  for(let i=1;i<=40;i++)emit('aqua-live-record',record(i));click('baseline-stop');
 }
 assert.equal(el('baseline-list').children.length,3);assert.equal(el('baseline-train').disabled,false);assert.equal(JSON.parse([...storage.values()][0]).sessions.length,3);
 click('baseline-train');assert.match(el('baseline-model').textContent,/nearest-neighbor/);
 emit('aqua-live-record',record(41));assert.equal(el('anomaly-badge').textContent,'Usual pattern');
 emit('aqua-live-record',record(42,.8));emit('aqua-live-record',record(43,.8));emit('aqua-live-record',record(44,.8));assert.equal(el('anomaly-badge').textContent,'Unusual pattern');
 emit('aqua-live-state','stale');assert.equal(el('anomaly-badge').textContent,'Insufficient data');assert.equal(el('anomaly-score').textContent,'');
 emit('aqua-live-record',{...record(45),sensor_fault:1});assert.equal(el('anomaly-badge').textContent,'Sensor fault');
});
