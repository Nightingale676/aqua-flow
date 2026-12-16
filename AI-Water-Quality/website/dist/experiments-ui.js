(function(){
'use strict';
const E=globalThis.AquaExperiments,$=id=>document.getElementById(id),recorder=new E.Recorder();
let connected=false,lastRecord=null,lastAt=0,downloaded=false,calibrationDownloaded=false,step=null,captures={};
const metadataIds=['experiment-sample','experiment-group','experiment-calibration','experiment-notes','experiment-label'];
const referenceIds=['calibration-step','calibration-reference-id','calibration-ppm','calibration-temp','calibration-ntu','calibration-confirm'];
function fresh(){return connected&&lastRecord&&Date.now()-lastAt<=12000;}
function status(text){$('experiment-status').textContent=text;}
function refresh(){
 metadataIds.forEach(id=>$(id).disabled=recorder.active);
 $('experiment-start').disabled=!fresh()||recorder.active||Boolean(step);$('experiment-stop').disabled=!recorder.active;$('experiment-download').disabled=recorder.active||!recorder.rows.length;
 referenceIds.forEach(id=>$(id).disabled=Boolean(step));
 $('calibration-begin').disabled=Boolean(step)||recorder.active;$('calibration-capture').disabled=!step;$('calibration-cancel').disabled=!step;$('calibration-download').disabled=!Object.keys(captures).length;
}
function download(text,type,name){const blob=new Blob([text],{type}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function cancelReference(reason){if(!step)return;step=null;document.dispatchEvent(new CustomEvent('aqua-calibration-state',{detail:false}));$('calibration-progress').textContent=reason;refresh();}
function candidateReport(){
 const values={},warnings=[];
 try{if(captures.ph7&&captures.ph4)Object.assign(values,E.phCandidate(captures.ph7,captures.ph4));}catch(error){warnings.push(error.message);}
 try{if(captures.tds){Object.assign(values,E.tdsCandidate(captures.tds));if(values.TDS_FACTOR<.5||values.TDS_FACTOR>2)warnings.push('TDS factor differs substantially from 1. Verify the module, standard units, temperature and wiring before applying.');}}catch(error){warnings.push(error.message);}
 try{if(captures.turbZero&&captures.turbRef)Object.assign(values,E.turbCandidate(captures.turbZero,captures.turbRef));}catch(error){warnings.push(error.message);}
 $('calibration-captures').replaceChildren();
 for(const [key,c] of Object.entries(captures)){const li=document.createElement('li');li.textContent=`${key} · reference ${c.referenceId} · ${Object.entries(c.channels).map(([channel,v])=>`${channel}: ${v.voltage.toFixed(4)} V (spread ${v.spread.toFixed(4)} V)`).join('; ')} · firmware fault records: ${c.firmwareFaultRecords}`;$('calibration-captures').append(li);}
 const lines=Object.entries(values).map(([key,v])=>`const float ${key} = ${v.toFixed(6)};`);
 $('calibration-output').textContent=(lines.length?'// Candidate replacements for matching constants in config.h.\n// Review, upload, and validate on independent standards before enabling flags.\n'+lines.join('\n'):'No complete candidate yet. pH needs both pH 7 and pH 4 steps; turbidity needs zero and a positive reference; TDS needs one labelled ppm standard and its temperature.')+'\n\n'+warnings.map(w=>'Review required: '+w).join('\n')+'\n\nCalibration flags remain unchanged. Stability is not proof of calibration accuracy.';
 return {version:1,captures,candidateValues:values,warnings,generatedAt:new Date().toISOString(),status:'Candidate only; independent validation pending. Firmware flags unchanged.'};
}
$('experiment-start').addEventListener('click',()=>{
 if(!fresh()){status('Connect Arduino and wait for fresh USB records first.');return;}
 if(step){status('Finish the reference step before recording a sample.');return;}
 if(recorder.rows.length&&!downloaded&&!confirm('Start a new recording and replace the current in-memory rows? Download the current CSV first if you need it.'))return;
 try{recorder.start({sample_id:$('experiment-sample').value.trim().replace(/\s+/g,'_'),group_id:$('experiment-group').value.trim(),calibration_id:$('experiment-calibration').value.trim(),notes:$('experiment-notes').value,expected_pattern:$('experiment-label').value});downloaded=false;refresh();status('Recording actual USB data. Faults and uncalibrated readings will be retained and labelled.');}catch(error){status(error.message);}
});
$('experiment-stop').addEventListener('click',()=>{recorder.stop();refresh();status(`Stopped · ${recorder.rows.length} readings retained. Download CSV before leaving.`);});
$('experiment-download').addEventListener('click',()=>{if(recorder.active||!recorder.rows.length)return;download(E.csv(recorder.rows),'text/csv;charset=utf-8',recorder.meta.sample_id+'_'+new Date().toISOString().replace(/[:.]/g,'-')+'.csv');downloaded=true;status(`CSV download requested · ${recorder.rows.length} readings. Check your browser’s downloads.`);});
$('calibration-begin').addEventListener('click',()=>{
 if(!fresh()){$('calibration-progress').textContent='Connect Arduino and wait for fresh readings.';return;}
 if(recorder.active){$('calibration-progress').textContent='Stop sample recording before changing to a reference standard.';return;}
 if(!$('calibration-confirm').checked){$('calibration-progress').textContent='Place the sensing parts in the selected real reference standard, then check the confirmation.';return;}
 const referenceId=$('calibration-reference-id').value.trim(),kind=$('calibration-step').value;
 if(!E.validId(referenceId)){$('calibration-progress').textContent='Enter a bottle/lot ID using letters, numbers, underscore, dot or dash.';return;}
 const knownPpm=Number($('calibration-ppm').value),temperature=Number($('calibration-temp').value),knownNtu=Number($('calibration-ntu').value);
 if(kind==='tds'&&(!$('calibration-ppm').value.trim()||!$('calibration-temp').value.trim()||!Number.isFinite(knownPpm)||knownPpm<=0||!Number.isFinite(temperature)||temperature<0||temperature>50)){$('calibration-progress').textContent='Enter the standard’s actual positive ppm value and measured temperature (0–50 C). Do not enter a conductivity value as ppm.';return;}
 if(kind==='turbRef'&&(!Number.isFinite(knownNtu)||knownNtu<=0)){$('calibration-progress').textContent='Enter the certified positive reference turbidity in NTU.';return;}
 step={kind,referenceId,knownPpm,temperature,knownNtu,records:[]};
 document.dispatchEvent(new CustomEvent('aqua-calibration-state',{detail:true}));refresh();$('calibration-progress').textContent='Reference step started. Collecting only new readings; wait at least 20 seconds for a stable window.';
});
$('calibration-cancel').addEventListener('click',()=>cancelReference('Reference step cancelled. Earlier captures kept.'));
$('calibration-capture').addEventListener('click',()=>{
 if(!step)return;
 if(!fresh()){cancelReference('Connection is stale. Begin the reference step again after fresh data arrives.');return;}
 const channels=step.kind.startsWith('ph')?['v_ph']:step.kind==='tds'?['v_tds']:['v_before','v_after'];
 try{
  const capture={...E.summarize(step.records,channels),referenceId:step.referenceId,knownPpm:step.kind==='tds'?step.knownPpm:undefined,temperature:step.kind==='tds'?step.temperature:undefined,knownNtu:step.kind==='turbRef'?step.knownNtu:undefined,records:step.records.map(r=>({...r}))};
  captures[step.kind]=capture;calibrationDownloaded=false;const kind=step.kind;cancelReference(`Captured ${kind}. Candidate settings require review and independent validation.`);$('calibration-confirm').checked=false;candidateReport();refresh();
 }catch(error){$('calibration-progress').textContent=error.message;}
});
$('calibration-download').addEventListener('click',()=>{download(JSON.stringify(candidateReport(),null,2),'application/json','aqua-flow-calibration-record.json');calibrationDownloaded=true;});
document.addEventListener('aqua-live-record',event=>{
 const record=event.detail,now=Date.now();
 const reset=lastRecord&&record.device_ms<lastRecord.device_ms,gap=lastAt&&now-lastAt>12000;
 if(reset||gap){if(recorder.active){recorder.stop();status('Recording stopped after a device restart or gap. Download retained rows and start a new session.');}cancelReference('Reference capture interrupted. Begin again with fresh readings.');}
 connected=true;lastRecord=record;lastAt=now;
 if(recorder.active){const added=recorder.add(record,now),faults=recorder.rows.filter(r=>r.sensor_fault===1).length;status(`${recorder.active?'Recording':'Stopped'} · ${recorder.rows.length} readings · ${faults} flagged fault records. ${!recorder.active?'Download retained rows.':'No validity labels changed.'}`);if(!added&&!recorder.active)status('Recording interrupted. Download retained rows.');refresh();}
 if(step){
  const previous=step.records.at(-1);
  if(!previous||record.device_ms>previous.device_ms){step.records.push(record);if(step.records.length>12)step.records.shift();}
  const count=step.records.length,span=count?(step.records.at(-1).device_ms-step.records[0].device_ms)/1000:0;
  $('calibration-progress').textContent=`Reference ${step.kind}: ${count} fresh readings, ${span.toFixed(1)} seconds in window. Capture after at least 20 seconds; stability and rail checks run on capture.`;
 }
 refresh();
});
document.addEventListener('aqua-live-state',()=>{connected=false;lastRecord=null;lastAt=0;if(recorder.active){recorder.stop();status(`Source changed or disconnected. ${recorder.rows.length} recorded readings retained; download them before leaving.`);}cancelReference('Reference step interrupted by a source or connection change. Begin again after reconnecting.');refresh();});
addEventListener('beforeunload',event=>{if((recorder.rows.length&&!downloaded)||step||(Object.keys(captures).length&&!calibrationDownloaded)){event.preventDefault();event.returnValue='';}});
refresh();
})();
