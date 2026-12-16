'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm');
const {parseRecord,LineBuffer,Connection}=require('../dist/serial.js');
const fixture='WQ1,245482,3.1408,3.0912,0.0196,0.0692,20.5042,8.333,nan,1,0,0,0,0,159,128,100,297,1';
const wait=()=>new Promise(resolve=>setImmediate(resolve));
test('matches uploaded WQ1 format and retains invalid pH for diagnostics',()=>{
  const r=parseRecord(fixture);assert.equal(r.ph,20.5042);assert.equal(r.sensor_fault,1);assert.equal(r.v_ph,.0692);assert(Number.isNaN(r.after_ntu));
  assert.equal(parseRecord('Estimated pH: 20.5'),null);
  assert.throws(()=>parseRecord('WQ1,1'));
  assert.throws(()=>parseRecord(fixture.replace(',297,1',',297,2')));
  assert.throws(()=>parseRecord(fixture.replace('3.1408','Infinity')));
});
test('handles partial lines, CRLF, multiple lines and overflow recovery',()=>{
  const lines=[];const buffer=new LineBuffer(x=>lines.push(x));
  buffer.push(fixture.slice(0,20));buffer.push(fixture.slice(20)+'\r\nPump: OFF\n');
  assert.deepEqual(lines,[fixture,'Pump: OFF']);
  buffer.push('X'.repeat(5000)+'\n'+fixture+'\n');assert.equal(lines.at(-1),fixture);assert.equal(lines.length,3);
});
function makePort(){let controller;const readable=new ReadableStream({start(c){controller=c;}});let closes=0;return {readable,get writable(){throw Error('Website must never acquire writer');},async open(options){assert.equal(options.baudRate,9600);},async close(){assert.equal(readable.locked,false);closes++;},push(text){controller.enqueue(new TextEncoder().encode(text));},fail(){controller.error(Error('USB unplugged'));},get closes(){return closes;}};}
test('reads fragmented USB chunks, skips malformed records and disconnects cleanly',async()=>{
  const port=makePort(),records=[],states=[];let warnings=0;
  const c=new Connection({serial:{requestPort:async()=>port},onRecord:r=>records.push(r),onState:s=>states.push(s),onWarning:()=>warnings++});
  await c.connect();port.push(fixture.slice(0,35));port.push(fixture.slice(35)+'\nWQ1,bad\n');await wait();
  assert.equal(records.length,1);assert.equal(warnings,1);assert.equal(c.active,true);
  await c.disconnect();assert.equal(c.port,null);assert.equal(port.closes,1);assert.equal(states.at(-1),'disconnected');
});
test('cancellation, port contention, and unplug permit later reconnection',async()=>{
  let port=makePort(),mode='cancel';const states=[];
  const c=new Connection({serial:{requestPort:async()=>{if(mode==='cancel')throw Object.assign(Error('cancelled'),{name:'NotFoundError'});if(mode==='busy')return {async open(){throw Error('Port busy');},async close(){}};return port;}},onRecord(){},onState:s=>states.push(s)});
  await c.connect();assert.equal(states.at(-1),'cancelled');assert.equal(c.busy,false);
  mode='busy';await c.connect();assert.equal(states.at(-1),'error');assert.equal(c.port,null);
  mode='ready';await c.connect();port.fail();await c.task;assert.equal(states.at(-1),'error');assert.equal(c.port,null);
  port=makePort();await c.connect();assert.equal(c.active,true);await c.disconnect();
});
function page(supported=true){
  const nodes=new Map(),intervals=[];
  function node(){return {textContent:'',innerHTML:'',hidden:false,disabled:false,dataset:{},listeners:{},classes:new Set(),setAttribute(){},removeAttribute(){},replaceChildren(...children){this.children=children;},append(child){this.children.push(child);},addEventListener(name,fn){this.listeners[name]=fn;},closest(){return this;},classList:{toggle(){},remove(){}}};}
  const el=id=>{if(!nodes.has(id))nodes.set(id,node());return nodes.get(id);};
  const context={CustomEvent:class {constructor(type,options){this.type=type;this.detail=options.detail;}},document:{dispatchEvent(){},getElementById:el,querySelector:el,querySelectorAll:()=>[],createTextNode:text=>({text}),createElement:()=>node()},location:{hash:'#overview'},matchMedia:()=>({matches:true}),addEventListener(){},setInterval(fn,ms){intervals.push({fn,ms});},setTimeout(){},navigator:supported?{serial:{}}:{},isSecureContext:true,AquaSerial:{Connection},console};
  vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../dist/app.js'),'utf8'),context);
  return {context,el,intervals};
}
test('live page separates raw voltage from calibrated NTU and marks stale/disconnected readings',()=>{
  const {context:c,el,intervals}=page();c.prepareLive();c.showLive(parseRecord(fixture));
  assert.equal(el('data-label').textContent,'Live Arduino readings');assert.equal(el('outlet-title').textContent,'Outlet sensor voltage');assert(el('live-checks').textContent.includes('pH outside valid range'));assert.equal(el('pump-value').textContent,'Not reported');assert(el('chart-caption').textContent.includes('not NTU'));
  const calibrated=parseRecord(fixture.replace('20.5042','7.2').replace(',nan,1,0,0,0,0,',',5.5,0,1,1,1,1,'));
  c.showLive(calibrated);assert.equal(el('outlet-title').textContent,'Outlet turbidity');assert(el('chart-caption').textContent.includes('NTU'));
  vm.runInContext('connection.active=true;lastReceived=Date.now()-13000',c);intervals.find(x=>x.ms===1000).fn();assert(el('data-label').textContent.includes('stale'));
  c.connectionState('disconnected');assert(el('data-detail').textContent.includes('Not live'));
});
test('CSV validation still works and unsupported browsers explain fallback',()=>{
  const {context:c,el}=page(false);assert.equal(el('connect-serial').disabled,true);assert(el('serial-status').textContent.includes('Chrome or Edge'));
  assert.equal(c.parseCSV('a,b\n"hello, world",2')[0].a,'hello, world');assert.throws(()=>c.parseCSV('a,a\n1,2'));
});

test('browser-recorded CSV round-trips through the existing import parser',()=>{
 const E=require('../dist/experiments.js'),{context:c}=page(false),r=new E.Recorder();
 r.start({sample_id:'S001',group_id:'G1',calibration_id:'uncalibrated',notes:'a, "quoted" note\nsecond line',expected_pattern:''});r.add(parseRecord(fixture),10000);r.stop();
 const rows=c.parseCSV(E.csv(r.rows));assert.equal(rows[0].sample_id,'S001');assert.equal(rows[0].sensor_fault,'1');assert.equal(rows[0].after_ntu,'nan');assert.equal(rows[0].notes,'a, "quoted" note\nsecond line');
});

test('initial page has no simulated readings and calibration navigation is available',()=>{
 const {context:c,el}=page(false);assert.equal(el('chart').innerHTML,'');assert.equal(el('ph').children,undefined);c.location.hash='#calibration';c.navigate();assert.equal(el('breadcrumb').textContent,'Calibrate');
});
