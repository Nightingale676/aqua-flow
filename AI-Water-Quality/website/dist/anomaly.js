/* Browser-local novelty model. Learns joint raw-voltage neighborhoods, not water safety. */
(function(root){
'use strict';
const features=['v_before','v_after','v_tds','v_ph'];
const MIN_ROWS=30,MIN_SPAN_MS=60000,MAX_ROWS=120,MAX_SESSIONS=6;
function vector(record){
  if(!record||![0,'0'].includes(record.sensor_fault))throw Error('Hardware fault: check probes and wiring first.');
  return features.map(key=>{const text=record[key];if(text===null||text===undefined||(typeof text==='string'&&!text.trim()))throw Error('Missing voltage');const value=Number(text);if(!Number.isFinite(value)||value<0||value>5)throw Error('Invalid voltage');return value;});
}
function quantile(values,q){const a=[...values].sort((a,b)=>a-b),p=(a.length-1)*q,lo=Math.floor(p);return a[lo]+(a[Math.min(lo+1,a.length-1)]-a[lo])*(p-lo);}
function validateSession(s){
 if(!s||typeof s.id!=='string'||!s.id.trim()||s.id.length>80||s.confirmedNormal!==true||!Array.isArray(s.records)||s.records.length<MIN_ROWS||s.records.length>MAX_ROWS)throw Error('Each confirmed normal session needs 30–120 valid records.');
 let previous=-Infinity;
 for(const r of s.records){vector(r);if(!Number.isFinite(r.device_ms)||r.device_ms<0||r.device_ms>4294967295||r.device_ms-previous<1000||(previous!==-Infinity&&r.device_ms-previous>12000))throw Error('Session must contain distinct ordered readings at least 1 second apart; restart after board reset.');previous=r.device_ms;}
 if(s.records.at(-1).device_ms-s.records[0].device_ms<MIN_SPAN_MS)throw Error('Each session must span at least 60 seconds.');
 return s;
}
function validateSessions(sessions,min=0){
 if(!Array.isArray(sessions)||sessions.length<min||sessions.length>MAX_SESSIONS)throw Error(`Use ${min}–${MAX_SESSIONS} normal sessions.`);
 const ids=new Set();for(const s of sessions){validateSession(s);if(ids.has(s.id.trim()))throw Error('Session IDs must be unique.');ids.add(s.id.trim());}
 return sessions;
}
function distance(x,model){
 const z=x.map((v,i)=>(v-model.center[i])/model.scale[i]);
 const d=model.points.map(point=>Math.sqrt(point.reduce((sum,v,i)=>sum+(v-z[i])**2,0)/features.length)).sort((a,b)=>a-b);
 return d[model.k-1];
}
function train(sessions){
 validateSessions(sessions,3);
 const fit=sessions.slice(0,-1),calibration=sessions.at(-1);
 const x=fit.flatMap(s=>s.records.map(vector));
 const center=features.map((_,i)=>quantile(x.map(v=>v[i]),.5));
 const scale=features.map((_,i)=>Math.max(.01,quantile(x.map(v=>v[i]),.75)-quantile(x.map(v=>v[i]),.25)));
 const model={version:1,algorithm:'robust-scaled k-nearest-neighbor novelty',features:[...features],center,scale,k:5,points:x.map(v=>v.map((n,i)=>(n-center[i])/scale[i])),fitSessions:fit.map(s=>s.id),calibrationSession:calibration.id,baselineSessions:sessions.map(s=>s.id),createdAt:new Date().toISOString()};
 const calibrationScores=calibration.records.map(r=>distance(vector(r),model));
 model.threshold=Math.max(.5,quantile(calibrationScores,.95));
 model.summary={fitRecords:x.length,calibrationRecords:calibration.records.length,threshold:model.threshold,calibrationExceedances:calibrationScores.filter(v=>v>model.threshold).length,evaluation:'Pending separate labelled evaluation; calibration is not a test set.'};
 return model;
}
function predict(record,model){
 let x;try{x=vector(record);}catch(error){return {status:'fault',reason:error.message};}
 if(!model)return {status:'insufficient',reason:'Collect and train a confirmed normal baseline.'};
 const score=distance(x,model);return {status:score>model.threshold?'unusual':'usual',score,threshold:model.threshold};
}
function evaluate(records,model){
 if(!model)throw Error('Train a baseline first.');
 if(!Array.isArray(records)||!records.length||records.length>10000)throw Error('Use 1–10,000 labelled observations.');
 let tp=0,tn=0,fp=0,fn=0,excluded=0;const groups=new Set(),labels=new Set();
 for(const r of records){
   if(!['usual','unusual'].includes(r.expected_pattern)||!r.group_id?.trim())throw Error('Every row needs group_id and expected_pattern (usual/unusual).');
   if(model.baselineSessions.includes(r.group_id.trim()))throw Error('Evaluation groups must be separate from baseline sessions.');
   const result=predict(r,model);if(result.status==='fault'){excluded++;continue;}
   groups.add(r.group_id.trim());labels.add(r.expected_pattern);
   if(result.status==='unusual'){if(r.expected_pattern==='unusual')tp++;else fp++;}
   else if(r.expected_pattern==='usual')tn++;else fn++;
 }
 if(labels.size!==2)throw Error('Need valid, independently labelled usual AND unusual records. Hardware-fault rows are excluded.');
 const total=tp+tn+fp+fn,precision=tp+fp?tp/(tp+fp):0,recall=tp+fn?tp/(tp+fn):0;
 return {records:total,groups:groups.size,hardwareFaultRowsExcluded:excluded,confusion:{trueUnusual:tp,trueUsual:tn,falseUnusual:fp,missedUnusual:fn},accuracy:(tp+tn)/total,precision,recall,f1:precision+recall?2*precision*recall/(precision+recall):0,note:'Per-record exploratory metrics; adjacent readings are correlated. This does not establish field validity.'};
}
const api={features,MIN_ROWS,MIN_SPAN_MS,MAX_ROWS,MAX_SESSIONS,vector,validateSession,validateSessions,train,predict,evaluate};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AquaAnomaly=api;
})(globalThis);
