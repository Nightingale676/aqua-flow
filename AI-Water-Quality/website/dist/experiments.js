/* Experiment helpers: real USB capture, CSV export and review-only calibration candidates. */
(function(root){
'use strict';
const fields=['device_ms','v_before','v_after','v_tds','v_ph','ph','tds_est_ppm','after_ntu','sensor_fault','ph_calibrated','tds_calibrated','turb_calibrated','tds_units_verified','r','g','b','clear','color_ok'];
const metadata=['received_utc','sample_id','group_id','calibration_id','notes','expected_pattern'];
function validId(value){return typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(value);}
function csvCell(value){
 if(value===undefined||value===null)return '';
 let text=typeof value==='number'?(Number.isFinite(value)?String(value):'nan'):String(value);
 if(typeof value!=='number'&&/^\s*[=+@-]/.test(text))text="'"+text;
 return '"'+text.replace(/"/g,'""')+'"';
}
function csv(rows){const keys=[...metadata,...fields];return '\uFEFF'+[keys.join(','),...rows.map(row=>keys.map(k=>csvCell(row[k])).join(','))].join('\r\n')+'\r\n';}
class Recorder{
 constructor(){this.rows=[];this.active=false;this.meta=null;this.lastDevice=null;this.lastAt=0;}
 start(meta){
  for(const key of ['sample_id','group_id','calibration_id'])if(!validId(meta[key]))throw Error('Sample, batch and calibration IDs must start with a letter/number and use only letters, numbers, underscore, dot or dash (max 80).');
  if(!['','usual','unusual'].includes(meta.expected_pattern||''))throw Error('Invalid observed pattern label');
  if(typeof meta.notes!=='string'||meta.notes.length>2000)throw Error('Notes must be at most 2000 characters.');
  this.meta={...meta};this.rows=[];this.lastDevice=null;this.lastAt=0;this.active=true;
 }
 add(record,now=Date.now()){
  if(!this.active)return false;
  if(this.lastDevice!==null&&(record.device_ms<this.lastDevice||now-this.lastAt>12000)){this.active=false;return false;}
  if(this.lastDevice!==null&&record.device_ms===this.lastDevice)return false;
  const row={...this.meta,received_utc:new Date(now).toISOString()};for(const key of fields)row[key]=record[key];
  this.rows.push(row);this.lastDevice=record.device_ms;this.lastAt=now;
  if(this.rows.length>=10000)this.active=false;
  return true;
 }
 stop(){this.active=false;}
}
function summarize(records,channels){
 if(records.length<10)throw Error('Wait for at least 10 fresh readings over 20 seconds.');
 const times=records.map(r=>r.device_ms);
 if(times.some(t=>!Number.isFinite(t)||t<0))throw Error('Invalid device timestamps.');
 if(times.at(-1)-times[0]<20000)throw Error('Keep the probe in the reference solution for at least 20 seconds of readings.');
 for(let i=1;i<times.length;i++)if(times[i]<=times[i-1]||times[i]-times[i-1]>5000)throw Error('Reference readings were interrupted. Begin the step again.');
 const output={};
 for(const channel of channels){
  const values=records.map(r=>r[channel]);
  // Match Uno rail rejection at approximately two ADC counts on a 5 V reference.
  if(values.some(v=>!Number.isFinite(v)||v<=10/1023||v>=5-10/1023))throw Error('Reference signal is missing or near an ADC rail. Check the selected sensor.');
  const spread=Math.max(...values)-Math.min(...values);
  if(spread>.03)throw Error('Voltage is not stable within 0.03 V. Wait or restart after checking the setup.');
  const sorted=[...values].sort((a,b)=>a-b),m=(sorted.length-1)/2;
  output[channel]={voltage:(sorted[Math.floor(m)]+sorted[Math.ceil(m)])/2,spread,readings:values.length};
 }
 return {channels:output,firstDeviceMs:times[0],lastDeviceMs:times.at(-1),firmwareFaultRecords:records.filter(r=>r.sensor_fault!==0).length,capturedAt:new Date().toISOString()};
}
function phCandidate(seven,four){
 const a=seven.channels.v_ph.voltage,b=four.channels.v_ph.voltage;
 if(Math.abs(a-b)<.05)throw Error('pH 7 and pH 4 voltages are too close. Verify the probe, buffers and settling time.');
 return {PH7_VOLTAGE:a,PH4_VOLTAGE:b};
}
function tdsCandidate(reference){
 const v=reference.channels.v_tds.voltage,ppm=reference.knownPpm,t=reference.temperature;
 if(!Number.isFinite(ppm)||ppm<=0||!Number.isFinite(t)||t<0||t>50)throw Error('Enter a known positive TDS standard in ppm and measured temperature from 0–50 C.');
 const compensated=v/(1+.02*(t-25));
 const base=(133.42*compensated**3-255.86*compensated**2+857.39*compensated)*.5;
 if(!Number.isFinite(base)||base<=0)throw Error('Invalid TDS reference signal');
 return {TDS_FACTOR:ppm/base,TEMPERATURE:t};
}
function turbCandidate(zero,reference){
 if(!Number.isFinite(reference.knownNtu)||reference.knownNtu<=0)throw Error('Enter the certified positive turbidity standard value in NTU.');
 for(const key of ['v_before','v_after'])if(zero.channels[key].voltage-reference.channels[key].voltage<.05)throw Error('Expected lower voltage in the higher-NTU standard. Verify this sensor matches the firmware conversion and the reference standards.');
 return {TURB_IN_CLEAR:zero.channels.v_before.voltage,TURB_OUT_CLEAR:zero.channels.v_after.voltage,TURB_IN_REF:reference.channels.v_before.voltage,TURB_OUT_REF:reference.channels.v_after.voltage,REFERENCE_NTU:reference.knownNtu};
}
const api={fields,metadata,validId,csvCell,csv,Recorder,summarize,phCandidate,tdsCandidate,turbCandidate};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AquaExperiments=api;
})(globalThis);
