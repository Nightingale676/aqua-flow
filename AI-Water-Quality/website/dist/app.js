'use strict';
const $=id=>document.getElementById(id);
let demo=false,paused=matchMedia('(prefers-reduced-motion: reduce)').matches,tick=0;
const names={overview:'Readings',calibration:'Calibrate',system:'Hardware connections',learning:'AI training',setup:'Help'};
function navigate(){const name=Object.hasOwn(names,location.hash.slice(1))?location.hash.slice(1):'overview';document.querySelectorAll('.view').forEach(el=>el.hidden=el.id!==name);document.querySelectorAll('[data-view]').forEach(el=>{el.classList.toggle('active',el.dataset.view===name);if(el.dataset.view===name)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');});$('breadcrumb').textContent=names[name];}
addEventListener('hashchange',navigate);navigate();
function reading(id,value,unit,precision){const el=$(id);el.replaceChildren(document.createTextNode(Number.isFinite(value)?value.toFixed(precision)+' ':'— '));const small=document.createElement('small');small.textContent=unit;el.append(small);}
function chart(before,after,label){const series=[before,after];const valid=series.flat().filter(Number.isFinite);if(!valid.length){$('chart').textContent='No valid calibrated NTU readings available.';return;}const max=Math.max(1,...valid)*1.15,w=600,h=185,left=35,right=585,top=10,bottom=155;const n=Math.max(...series.map(x=>x.length));const point=(v,i)=>`${left+i/Math.max(1,n-1)*(right-left)},${bottom-v/max*(bottom-top)}`;let svg=`<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" aria-label="${label}" role="img">`;for(let i=0;i<4;i++){const y=top+i/3*(bottom-top);svg+=`<line x1="${left}" x2="${right}" y1="${y}" y2="${y}" stroke="#eaf0eb" stroke-dasharray="3 4"/><text x="23" y="${y+4}" text-anchor="end" fill="#8b9b8e" font-size="11">${Math.round(max*(1-i/3))}</text>`;}series.forEach((values,index)=>{let segment=[];function flush(){if(segment.length)svg+=`<polyline points="${segment.join(' ')}" fill="none" stroke="${index?'#297e5f':'#adbfa4'}" stroke-width="${index?3:2}" stroke-linejoin="round" stroke-linecap="round"/>`;segment=[];}values.forEach((v,i)=>{if(Number.isFinite(v))segment.push(point(v,i));else flush();});flush();});svg+=`<text x="${left}" y="180" fill="#899c8c" font-size="11">First sample</text><text x="${right}" y="180" text-anchor="end" fill="#899c8c" font-size="11">Latest sample</text></svg>`;$('chart').innerHTML=svg;}
function renderDemo(){const before=42+Math.sin(tick*.6)*2,after=6+Math.sin(tick*.5)*.5;reading('ph',7.2+Math.sin(tick*.3)*.03,'pH',2);reading('tds',320+Math.sin(tick*.4)*4,'ppm est.',0);reading('turb',after,'NTU',1);reading('before-flow',before,'NTU',1);reading('after-flow',after,'NTU',1);$('reduction').textContent=`${((before-after)/before*100).toFixed(1)}% turbidity reduction`;chart(Array.from({length:20},(_,i)=>42+Math.sin(i*.5+tick*.1)*3),Array.from({length:20},(_,i)=>9-i*.16+Math.sin(i*.6+tick*.1)*.6),'Illustrative before and after turbidity');}
function pauseLabel(){$('pause').textContent=paused?'Resume animation':'Pause animation';$('pause').setAttribute('aria-pressed',String(paused));}
$('pause').addEventListener('click',()=>{paused=!paused;pauseLabel();});pauseLabel();setInterval(()=>{if(demo&&!paused){tick++;renderDemo();}},2200);
// Handles quoted CSV fields, including commas/newlines. No uploaded value is inserted as HTML.
function parseCSV(text){const rows=[];let row=[],field='',quoted=false;for(let i=0;i<text.length;i++){const ch=text[i];if(ch==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}else if(ch===','&&!quoted){row.push(field);field='';}else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(field);if(row.some(x=>x.trim()))rows.push(row);row=[];field='';}else field+=ch;}if(quoted)throw Error('Unclosed quote in CSV.');row.push(field);if(row.some(x=>x.trim()))rows.push(row);if(rows.length<2)throw Error('The file needs a header and at least one reading.');const headers=rows.shift().map(x=>x.replace(/^\uFEFF/,'').trim());if(new Set(headers).size!==headers.length)throw Error('Duplicate CSV columns.');return rows.map(values=>{if(values.length!==headers.length)throw Error('A CSV row has the wrong number of columns.');return Object.fromEntries(headers.map((key,i)=>[key,values[i].trim()]));});}
function number(value){if(value===undefined||value.trim()==='')return NaN;const v=Number(value);return Number.isFinite(v)?v:NaN;}
$('csv-file').addEventListener('change',async event=>{const file=event.target.files[0];if(!file)return;if(liveLocked()){ $('import-status').textContent='Disconnect Arduino before importing a file.';event.target.value='';return;}try{if(file.size>2*1024*1024)throw Error('Choose a CSV smaller than 2 MB.');const text=await file.text();if(liveLocked())throw Error('Disconnect Arduino before importing a file.');const records=parseCSV(text);const required=['sample_id','group_id','received_utc','v_before','v_after','ph','tds_est_ppm','after_ntu','sensor_fault','ph_calibrated','tds_calibrated','turb_calibrated'];if(required.some(key=>!(key in records[0])))throw Error('Use a CSV produced by collect_samples.py.');if(records.length>10000)throw Error('Choose a session with at most 10,000 readings.');const identities=new Set(records.map(r=>r.sample_id));if(identities.size!==1)throw Error('Import one sample session at a time.');const last=records.at(-1),fault=last.sensor_fault!=='0',ntu=!fault&&last.turb_calibrated==='1'?number(last.after_ntu):NaN;document.dispatchEvent(new CustomEvent('aqua-live-state',{detail:'imported'}));demo=false;liveView=false;$('outlet-title').textContent='Outlet turbidity';$('turb-hint').textContent='Requires NTU calibration';document.querySelectorAll('.metric.invalid').forEach(el=>el.classList.remove('invalid'));$('pump-value').textContent='Not reported';$('pump-hint').textContent='NOT IN THIS CSV';$('raw-readings').hidden=true;$('live-checks').hidden=true;$('pause').hidden=true;$('data-label').textContent='Imported sample · '+last.sample_id;$('data-detail').textContent='Recorded data · not a live connection';$('sample-time').textContent=last.received_utc;reading('ph',fault?NaN:number(last.ph),last.ph_calibrated==='1'?'pH':'pH est.',2);reading('tds',fault?NaN:number(last.tds_est_ppm),'ppm est.',0);reading('turb',ntu,'NTU',1);reading('before-flow',number(last.v_before),'V',3);reading('after-flow',Number.isFinite(ntu)?ntu:number(last.v_after),Number.isFinite(ntu)?'NTU':'V',Number.isFinite(ntu)?1:3);$('reduction').textContent='Reduction unavailable in this CSV';$('chart-caption').textContent='Imported calibrated outlet NTU · gaps indicate faults or missing data';document.querySelector('.before-key').hidden=true;$('chart').setAttribute('aria-label','Imported outlet turbidity');chart([],records.map(r=>r.sensor_fault==='0'&&r.turb_calibrated==='1'?number(r.after_ntu):NaN),'Imported outlet turbidity');$('import-status').textContent=`Loaded ${records.length} readings. Latest sensor fault: ${fault?'yes':'no'}. Pump state is not included in this CSV. No ML prediction generated.`;}catch(error){$('import-status').textContent=error.message;}finally{event.target.value='';}});
$('reset-demo').addEventListener('click',()=>{if(liveLocked())return;document.dispatchEvent(new CustomEvent('aqua-live-state',{detail:'demo'}));liveView=false;$('raw-readings').hidden=true;$('live-checks').hidden=true;$('pump-value').textContent='Disabled';$('pump-hint').textContent='COMMISSIONING REQUIRED';$('outlet-title').textContent='Outlet turbidity';$('turb-hint').textContent='Requires NTU calibration';document.querySelectorAll('.metric.invalid').forEach(el=>el.classList.remove('invalid'));$('sensor-guidance').hidden=true;demo=true;tick=0;$('pause').hidden=false;$('data-label').textContent='Demonstration mode';$('data-detail').textContent='Illustrative readings · no hardware connected';$('sample-time').textContent='Illustrative sample';$('chart-caption').textContent='Illustrative turbidity trend · not experimental results';document.querySelector('.before-key').hidden=false;$('chart').setAttribute('aria-label','Illustrative before and after turbidity trend');$('import-status').textContent='No sample file selected.';renderDemo();});
$('copy-command').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('command').textContent);$('copy-command').textContent='Copied';}catch{$('copy-command').textContent='Select the command above to copy';}setTimeout(()=>$('copy-command').textContent='Copy command',2500);});


// Live USB mode: keep demo, imported and live sources mutually exclusive.
let liveView=false, liveHistory=[], lastReceived=0, hasReceived=false, warningCount=0;
let connection=null;
function liveLocked(){return Boolean(connection&&(connection.busy||connection.port));}
function lockSource(locked){
  $('csv-file').disabled=locked;$('reset-demo').disabled=locked;
  document.querySelector('.upload').classList.toggle('disabled',locked);
  $('connect-serial').disabled=locked;$('disconnect-serial').disabled=!locked||Boolean(connection&&connection.busy);
}
function serialStatus(text,state){
  $('serial-status').textContent=text;
  document.querySelector('.serial-panel').dataset.state=state;
}
function prepareLive(){
  document.dispatchEvent(new CustomEvent("aqua-live-state",{detail:"waiting"}));
  demo=false;liveView=true;liveHistory=[];lastReceived=Date.now();hasReceived=false;warningCount=0;
  $('pause').hidden=true;$('data-label').textContent='USB connected · waiting';
  $('data-detail').textContent='Live mode · no demonstration values';$('sample-time').textContent='Waiting for first WQ1 record';
  for(const id of ['ph','tds','turb','before-flow','after-flow'])reading(id,NaN,'',1);
  $('pump-value').textContent='Not reported';$('pump-hint').textContent='NOT IN WQ1 TELEMETRY';
  $('reduction').textContent='Reduction unavailable in WQ1 records';
  $('chart').textContent='Waiting for sensor records…';$('chart-caption').textContent='Live sensor data · no data received yet';
  $('raw-readings').hidden=true;$('live-checks').hidden=false;$('sensor-guidance').hidden=true;
  $('live-checks').textContent='The Uno may reset when its USB port opens. Allow 5–10 seconds for settled measurements.';
}
function showLive(record){
  if(!liveView)return;
  document.dispatchEvent(new CustomEvent('aqua-live-record',{detail:record}));
  const previous=liveHistory.at(-1);
  if(previous&&record.device_ms<previous.device_ms)liveHistory=[]; // device restart or millis wrap
  liveHistory.push(record);if(liveHistory.length>60)liveHistory.shift();
  lastReceived=Date.now();hasReceived=true;
  $('sensor-guidance').hidden=record.sensor_fault!==1;
  const fault=record.sensor_fault===1,phValid=Number.isFinite(record.ph)&&record.ph>=0&&record.ph<=14;
  const tdsValid=Number.isFinite(record.tds_est_ppm)&&record.tds_est_ppm>=0;
  $('data-label').textContent='Live Arduino readings';$('data-detail').textContent='USB · 9600 baud · read only';
  $('sample-time').textContent='Received '+new Date(lastReceived).toLocaleTimeString();
  // Display estimates for diagnosis; never treat a voltage or uncalibrated estimate as validated concentration.
  reading('ph',record.ph,record.ph_calibrated?'pH':'pH est.',2);
  reading('tds',record.tds_est_ppm,'ppm est.',2);
  $('ph').closest('.metric').classList.toggle('invalid',fault||!phValid||!record.ph_calibrated);
  $('tds').closest('.metric').classList.toggle('invalid',fault||!tdsValid||!record.tds_calibrated);
  const calibrated=record.turb_calibrated===1;
  const ntu=calibrated&&!fault&&record.after_ntu>=0?record.after_ntu:NaN;
  reading('before-flow',record.v_before,'V',3);
  reading('after-flow',Number.isFinite(ntu)?ntu:record.v_after,Number.isFinite(ntu)?'NTU':'V',Number.isFinite(ntu)?2:3);
  reading('turb',Number.isFinite(ntu)?ntu:record.v_after,Number.isFinite(ntu)?'NTU':'V raw',Number.isFinite(ntu)?2:3);
  $('outlet-title').textContent=Number.isFinite(ntu)?'Outlet turbidity':'Outlet sensor voltage';
  $('turb-hint').textContent=calibrated?(fault?'Sensor fault · using raw volts':'Calibrated NTU'):'NTU calibration pending';
  $('turb').closest('.metric').classList.toggle('invalid',fault);
  for(const [id,key] of [['raw-before','v_before'],['raw-after','v_after'],['raw-tds','v_tds'],['raw-ph','v_ph']])$(id).textContent=record[key].toFixed(3)+' V';
  $('raw-readings').hidden=false;
  const pending=[];if(!record.ph_calibrated)pending.push('pH');if(!record.tds_calibrated)pending.push('TDS');if(!record.turb_calibrated)pending.push('turbidity');
  $('live-checks').textContent=`Sensor fault: ${fault?'YES':'no'}${!phValid?' · pH outside valid range':''}. Calibration pending: ${pending.join(', ')||'none flagged'}. TDS units verified: ${record.tds_units_verified?'yes':'no'}. RGB/clear: ${record.color_ok?`${record.r}, ${record.g}, ${record.b}, ${record.clear}`:'unavailable'}. Water-concern classifier remains untrained.`;
  if(calibrated){
    document.querySelector('.before-key').hidden=true;
    $('chart-caption').textContent='Live calibrated outlet turbidity · NTU · faults shown as gaps';
    chart([],liveHistory.map(r=>r.turb_calibrated===1&&r.sensor_fault===0&&r.after_ntu>=0?r.after_ntu:NaN),'Live outlet NTU');
  }else{
    document.querySelector('.before-key').hidden=false;
    $('chart-caption').textContent='Live raw turbidity sensor voltage · V · not NTU';
    chart(liveHistory.map(r=>r.v_before),liveHistory.map(r=>r.v_after),'Live before and after voltages');
  }
  serialStatus((fault?'Receiving · sensor fault detected':'Receiving Arduino data')+` · last record ${new Date(lastReceived).toLocaleTimeString()}`+(warningCount?` · skipped ${warningCount} malformed records`:''),fault?'fault':'live');
}
function connectionState(state,error){
  if(['error','disconnected'].includes(state))document.dispatchEvent(new CustomEvent('aqua-live-state',{detail:state}));
  if(state==='choosing'){lockSource(true);serialStatus('Choose your Arduino port in the browser dialog.','waiting');return;}
  if(state==='opening'){serialStatus('Opening serial port at 9600 baud…','waiting');return;}
  if(state==='waiting'){prepareLive();lockSource(true);$('disconnect-serial').disabled=false;serialStatus('Connected · waiting for WQ1 sensor data…','waiting');return;}
  lockSource(false);
  if(state==='cancelled'){serialStatus('Connection cancelled. Click Connect Arduino when ready.','idle');return;}
  if(liveView){$('data-label').textContent='Disconnected · last readings';$('data-detail').textContent='Not live · displayed values may be outdated';}
  if(state==='error')serialStatus('Connection failed or interrupted. Close Serial Monitor and any Python collector, check USB, then reconnect. '+(error?.message||''),'error');
  else serialStatus('Disconnected. Last readings retained; click Restore demonstration to return to example values.','idle');
}
if('serial' in navigator&&globalThis.isSecureContext){
  connection=new AquaSerial.Connection({serial:navigator.serial,onRecord:showLive,onState:connectionState,onWarning:()=>{warningCount++;}});
  $('connect-serial').addEventListener('click',()=>connection.connect());
  $('disconnect-serial').addEventListener('click',async()=>{$('disconnect-serial').disabled=true;await connection.disconnect();});
  setInterval(()=>{
    if(connection.active&&liveView&&Date.now()-lastReceived>12000){
      document.dispatchEvent(new CustomEvent('aqua-live-state',{detail:'stale'}));
      $('data-label').textContent=hasReceived?'USB connected · stale readings':'USB connected · no readings';
      $('data-detail').textContent='No WQ1 update for at least 12 seconds';
      serialStatus('No recent sensor data. Check the uploaded WaterQuality sketch, USB connection and serial output. Reconnect if needed.','stale');
    }
  },1000);
}else{
  $('connect-serial').disabled=true;
  serialStatus('Live USB requires desktop Chrome or Edge and a secure page. Open the published HTTPS website, or serve this folder at http://localhost:8000. CSV import remains available.','error');
}
