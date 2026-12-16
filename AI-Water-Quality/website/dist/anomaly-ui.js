/* UI workflow: explicit real-data collection, browser-local fitting, and evidence-only evaluation. */
(function(){
'use strict';
const A=globalThis.AquaAnomaly,$=id=>document.getElementById(id),KEY='aquasense-normal-runs-v1';
let sessions=[],model=null,capture=null,lastRecord=null,lastAt=0,connected=false,streak=0,calibrating=false;
const panel=document.querySelector('.anomaly-panel');
function message(text){$('baseline-progress').textContent=text;}
function result(title,text,state='insufficient'){
  $('anomaly-badge').textContent=title;$('anomaly-result').textContent=text;panel.dataset.result=state;
  if(state==='insufficient'||state==='fault')$('anomaly-score').textContent='';
}
function refresh(){
  $('baseline-list').replaceChildren();
  for(const s of sessions){const li=document.createElement('li');li.textContent=`${s.id}: ${s.records.length} valid readings, ${Math.round((s.records.at(-1).device_ms-s.records[0].device_ms)/1000)} seconds`;$('baseline-list').append(li);}
  $('baseline-stop').disabled=!capture;$('baseline-discard').disabled=!capture;
  $('baseline-start').disabled=calibrating||Boolean(capture)||sessions.length>=A.MAX_SESSIONS;
  $('baseline-train').disabled=Boolean(capture)||sessions.length<3;
  $('baseline-file').disabled=Boolean(capture);$('baseline-export').disabled=Boolean(capture)||!sessions.length;
  $('baseline-clear').disabled=Boolean(capture)||!sessions.length;$('anomaly-evaluation').disabled=!model||Boolean(capture);
  $('baseline-model').textContent=model?`${model.algorithm}. Fit: ${model.summary.fitRecords} records from ${model.fitSessions.join(', ')}. Threshold calibration: ${model.calibrationSession} (${model.summary.calibrationRecords} records). k=${model.k}; threshold=${model.threshold.toFixed(3)}. ${model.summary.evaluation}`:`${sessions.length}/3 minimum normal runs saved. No model trained. Accuracy unknown.`;
}
function persist(){try{localStorage.setItem(KEY,JSON.stringify({version:1,sessions}));return true;}catch{message('Browser storage unavailable or full. Data remains in memory; download a baseline backup.');return false;}}
function invalidate(){model=null;streak=0;$('anomaly-evaluation-report').textContent='Baseline changed. Train and evaluate again; no accuracy results claimed.';}
function discard(reason){capture=null;streak=0;refresh();message(reason);}
function save(){
  if(!capture)return;
  try{A.validateSession(capture);sessions.push(capture);capture=null;$('baseline-id').value='run_'+new Date().toISOString().replace(/[^0-9]/g,'').slice(0,14);invalidate();refresh();if(persist())message('Normal run saved. Collect separate runs before training.');}
  catch(error){message(error.message+' Keep recording, or discard this run.');}
}
function onRecord(record){
 const now=Date.now(),previous=lastRecord;
 if(previous&&record.device_ms<previous.device_ms){streak=0;if(capture)discard('Board restarted. Recording discarded; start a fresh normal run.');}
 if(capture&&lastAt&&now-lastAt>12000)discard('Recording interrupted by a data gap. Start a fresh normal run.');
 lastRecord=record;lastAt=now;connected=true;
 const prediction=A.predict(record,model);
 if(capture){
   if(prediction.status==='fault'){capture.skipped++;message(`Recording ${capture.id}: ${capture.records.length}/30 valid readings; skipped ${capture.skipped} fault records. Correct the problem; do not teach faults as normal.`);}
   else{
     const prior=capture.records.at(-1);
     if(!prior||record.device_ms-prior.device_ms>=1000){
       capture.records.push(Object.fromEntries(['device_ms','sensor_fault',...A.features].map(key=>[key,record[key]])));
       const span=capture.records.at(-1).device_ms-capture.records[0].device_ms;
       message(`Recording ${capture.id}: ${capture.records.length}/30 minimum readings, ${Math.round(span/1000)}/60 minimum seconds. Save when the normal run is complete.`);
       if(capture.records.length===A.MAX_ROWS)save();
     }
   }
 }
 if(prediction.status==='fault'){streak=0;result('Sensor fault',prediction.reason+' Anomaly inference abstains.','fault');return;}
 if(!model){result('Insufficient data','Record at least 3 confirmed normal runs, then train the baseline model.');return;}
 streak=prediction.status==='unusual'?streak+1:0;
 $('anomaly-score').textContent=`Novelty distance ${prediction.score.toFixed(3)} · learned threshold ${prediction.threshold.toFixed(3)}. This score is not a probability.`;
 if(streak>=3)result('Unusual pattern','Three consecutive readings differ from the learned equipment baseline. Inspect the setup; this does not identify a contaminant.','unusual');
 else if(streak)result('Checking change',`Unusual reading ${streak}/3. Waiting for persistence before flagging a pattern.`,'candidate');
 else result('Usual pattern','This voltage pattern resembles the recorded baseline. It does not establish sensor accuracy or water safety.','usual');
}
$('baseline-start').addEventListener('click',()=>{
 if(calibrating){message('Finish the calibration reference step before recording a normal baseline.');return;}
 if(!connected||!lastRecord||Date.now()-lastAt>12000){message('Connect Arduino and wait for fresh readings first.');return;}
 if(!$('baseline-confirm').checked){message('Check the normal-operation confirmation only after checking probes, wiring and equipment.');return;}
 const id=$('baseline-id').value.trim();if(!id||id.length>80||sessions.some(s=>s.id===id)){message('Enter a new, unique run/batch ID (maximum 80 characters).');return;}
 try{A.vector(lastRecord);}catch(error){message(error.message+' Fix this before recording a baseline.');return;}
 if(sessions.length>=A.MAX_SESSIONS){message('Six sessions already saved. Export them before clearing and starting a new baseline.');return;}
 capture={id,confirmedNormal:true,createdAt:new Date().toISOString(),records:[],skipped:0};$('baseline-confirm').checked=false;refresh();message('Recording started. Keep conditions representative of normal equipment operation.');
});
$('baseline-stop').addEventListener('click',save);
$('baseline-discard').addEventListener('click',()=>discard('Recording discarded. Saved runs were kept.'));
$('baseline-train').addEventListener('click',()=>{try{model=A.train(sessions);streak=0;refresh();message('Baseline trained from your saved runs. The final run calibrated its threshold; separate evaluation is still pending.');result('Awaiting reading','Baseline trained. Connect Arduino for fresh predictions.');}catch(error){message(error.message);}});
$('baseline-export').addEventListener('click',()=>{
 const blob=new Blob([JSON.stringify({version:1,sessions},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='aqua-flow-normal-baseline.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
});
$('baseline-file').addEventListener('change',async event=>{
 const file=event.target.files[0];if(!file)return;
 try{if(capture)throw Error('Save or discard the current run first.');if(file.size>2*1024*1024)throw Error('Baseline backup must be smaller than 2 MB.');const data=JSON.parse(await file.text());if(capture)throw Error('A recording started; finish it before importing.');if(data.version!==1)throw Error('Unsupported baseline format.');A.validateSessions(data.sessions);if(sessions.length&&!confirm('Replace the saved normal runs with this backup?'))return;sessions=data.sessions;invalidate();refresh();if(persist())message('Real-data baseline backup loaded. Train the model before use.');result('Insufficient data','Baseline loaded; train it before prediction.');}catch(error){message(error.message);}finally{event.target.value='';}
});
$('baseline-clear').addEventListener('click',()=>{if(!confirm('Clear the saved normal baseline in this browser? Download a backup first if you need it.'))return;sessions=[];invalidate();refresh();if(persist())message('Baseline cleared.');result('Insufficient data','No baseline trained. Record confirmed normal runs.');});
$('anomaly-evaluation').addEventListener('change',async event=>{
 const file=event.target.files[0];if(!file)return;
 try{if(capture)throw Error('Finish the normal-run recording first.');if(file.size>2*1024*1024)throw Error('Evaluation CSV must be smaller than 2 MB.');const records=globalThis.parseCSV(await file.text());const report=A.evaluate(records,model);$('anomaly-evaluation-report').textContent=JSON.stringify(report,null,2);}catch(error){$('anomaly-evaluation-report').textContent='Evaluation not completed: '+error.message;}finally{event.target.value='';}
});
document.addEventListener('aqua-calibration-state',event=>{calibrating=event.detail===true;if(calibrating&&capture)discard('Normal baseline recording discarded before changing to calibration standards.');if(calibrating){streak=0;result('Calibration in progress','Anomaly predictions paused during reference testing.');}refresh();});
document.addEventListener('aqua-live-record',event=>{if(!calibrating)onRecord(event.detail);});
document.addEventListener('aqua-live-state',event=>{
 connected=false;streak=0;lastRecord=null;lastAt=0;
 if(capture)discard('Recording ended because the data source changed or disconnected. Unsaved readings were discarded.');
 result('Insufficient data',event.detail==='waiting'?'Waiting for fresh Arduino data.':'No fresh live Arduino data. Predictions paused.');
});
try{const saved=localStorage.getItem(KEY);if(saved){const data=JSON.parse(saved);if(data.version!==1)throw Error('Unsupported baseline version');A.validateSessions(data.sessions);sessions=data.sessions;message('Saved runs restored. Review them and train before use.');}}catch{message('Could not restore saved baseline. Collect new runs or load a downloaded backup.');}
refresh();
})();
