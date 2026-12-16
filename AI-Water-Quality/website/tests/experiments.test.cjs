'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const E=require('../dist/experiments.js');
function row(i,v=2.5){return {device_ms:i*2200,sensor_fault:0,v_before:4.1,v_after:4.2,v_tds:1,v_ph:v,ph:7,tds_est_ppm:300,after_ntu:NaN,ph_calibrated:0,tds_calibrated:0,turb_calibrated:0,tds_units_verified:0,r:20,g:30,b:40,clear:100,color_ok:1};}
const meta={sample_id:'S001',group_id:'batch_1',calibration_id:'uncalibrated',notes:'test, quoted "note"\nsecond line',expected_pattern:''};
test('recorder preserves fault flags and missing values without converting them to training labels',()=>{
 const r=new E.Recorder();r.start(meta);r.add({...row(1),sensor_fault:1,ph:20},10000);r.add(row(2),12200);r.stop();assert.equal(r.rows.length,2);assert.equal(r.rows[0].sensor_fault,1);assert.equal(r.rows[0].expected_pattern,'');assert.equal(r.rows[0].ph_calibrated,0);assert.equal(r.rows[0].notes,meta.notes);
 const text=E.csv(r.rows);assert(text.startsWith('\uFEFFreceived_utc'));assert(text.includes('"nan"'));assert(text.includes('quoted ""note""'));assert.equal(E.csvCell('=SUM(A1:A2)'),"\"'=SUM(A1:A2)\"");assert.equal(E.csvCell(-3),'"-3"');
});
test('recorder refuses unsafe IDs and stops cleanly on gaps, resets, or size limit',()=>{
 const r=new E.Recorder();assert.throws(()=>r.start({...meta,sample_id:'=formula'}));r.start(meta);r.add(row(5),10000);assert.equal(r.add(row(1),12200),false);assert.equal(r.active,false);assert.equal(r.rows.length,1);
 r.start(meta);r.add(row(1),10000);assert.equal(r.add(row(2),23001),false);assert.equal(r.active,false);
 r.start(meta);for(let i=0;i<10002;i++)r.add(row(i),i*2200);assert.equal(r.rows.length,10000);assert.equal(r.active,false);
});
test('reference capture needs new settled values and rejects rails, noise and gaps',()=>{
 const stable=Array.from({length:12},(_,i)=>row(i));const s=E.summarize(stable,['v_ph']);assert.equal(s.channels.v_ph.voltage,2.5);assert.equal(s.channels.v_ph.readings,12);
 assert.throws(()=>E.summarize(stable.slice(0,9),['v_ph']),/10 fresh/);
 assert.throws(()=>E.summarize(stable.map(r=>({...r,v_ph:0})),['v_ph']),/rail/);
 assert.throws(()=>E.summarize(stable.map((r,i)=>({...r,v_ph:i%2?2.6:2.5})),['v_ph']),/stable/);
 const gap=stable.map(r=>({...r}));gap[11].device_ms+=6000;assert.throws(()=>E.summarize(gap,['v_ph']),/interrupted/);
});
test('pH/TDS/turbidity candidates match the existing sketch and reject degenerate references',()=>{
 const p=v=>({channels:{v_ph:{voltage:v}}});assert.deepEqual(E.phCandidate(p(2.5),p(3.04)),{PH7_VOLTAGE:2.5,PH4_VOLTAGE:3.04});assert.throws(()=>E.phCandidate(p(2.5),p(2.51)),/too close/);
 const tds=E.tdsCandidate({channels:{v_tds:{voltage:1}},knownPpm:367.475,temperature:25});assert(Math.abs(tds.TDS_FACTOR-1)<1e-12);assert.equal(tds.TEMPERATURE,25);
 assert.throws(()=>E.tdsCandidate({channels:{v_tds:{voltage:0}},knownPpm:707,temperature:25}),/Invalid/);
 const zero={channels:{v_before:{voltage:4.2},v_after:{voltage:4.1}}},ref={channels:{v_before:{voltage:2.5},v_after:{voltage:2.4}},knownNtu:100};assert.equal(E.turbCandidate(zero,ref).REFERENCE_NTU,100);assert.throws(()=>E.turbCandidate(zero,{...ref,knownNtu:0}));
});
function page(){
 const nodes=new Map(),events=new Map(),downloads=[];
 function node(){return {value:'',checked:false,disabled:false,textContent:'',listeners:{},children:[],addEventListener(key,fn){this.listeners[key]=fn;},replaceChildren(){this.children=[];},append(child){this.children.push(child);},click(){downloads.push(this);}};}
 const el=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);};
 const document={getElementById:el,createElement:node,addEventListener(name,fn){if(!events.has(name))events.set(name,[]);events.get(name).push(fn);},dispatchEvent(e){for(const fn of events.get(e.type)||[])fn(e);}};
 const context={AquaExperiments:E,document,CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}},confirm:()=>true,Blob,URL:{createObjectURL:()=>'/test',revokeObjectURL(){}},setTimeout(){},addEventListener(){},console};
 vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../dist/experiments-ui.js'),'utf8'),context);
 return {el,downloads,click:id=>el(id).listeners.click(),emit:(type,detail)=>document.dispatchEvent({type,detail})};
}
test('UI records real events, retains rows on disconnect, and requests CSV download',()=>{
 const p=page();p.click('experiment-start');assert.match(p.el('experiment-status').textContent,/Connect Arduino/);
 p.emit('aqua-live-record',row(0));for(const [id,v] of Object.entries({'experiment-sample':'S001','experiment-group':'G1','experiment-calibration':'uncalibrated','experiment-notes':'probe test','experiment-label':''}))p.el(id).value=v;
 p.click('experiment-start');p.emit('aqua-live-record',row(1));p.emit('aqua-live-record',{...row(2),sensor_fault:1});assert.match(p.el('experiment-status').textContent,/2 readings/);p.emit('aqua-live-state','disconnected');assert.equal(p.el('experiment-download').disabled,false);p.click('experiment-download');assert.match(p.downloads[0].download,/S001.*\.csv$/);
});
test('calibration UI captures only fresh reference windows, requires confirmation, and never enables flags',()=>{
 const p=page();p.emit('aqua-live-record',row(0));p.el('calibration-step').value='ph7';p.el('calibration-reference-id').value='buffer7_lot1';p.click('calibration-begin');assert.match(p.el('calibration-progress').textContent,/confirmation/);
 p.el('calibration-confirm').checked=true;p.click('calibration-begin');p.click('calibration-capture');assert.match(p.el('calibration-progress').textContent,/10 fresh/);
 for(let i=1;i<=12;i++)p.emit('aqua-live-record',row(i,2.5));p.click('calibration-capture');assert.equal(p.el('calibration-captures').children.length,1);
 p.el('calibration-step').value='ph4';p.el('calibration-reference-id').value='buffer4_lot1';p.el('calibration-confirm').checked=true;p.click('calibration-begin');
 for(let i=13;i<=24;i++)p.emit('aqua-live-record',row(i,3.04));p.click('calibration-capture');assert.match(p.el('calibration-output').textContent,/PH7_VOLTAGE = 2.500000/);assert.match(p.el('calibration-output').textContent,/PH4_VOLTAGE = 3.040000/);assert(!p.el('calibration-output').textContent.includes('PH_CALIBRATED = true'));
});

