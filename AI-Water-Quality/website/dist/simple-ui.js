/* Small conveniences for the guided layout; no sensor values or labels are invented. */
(function(){
'use strict';
const $=id=>document.getElementById(id),stamp=()=>new Date().toISOString().replace(/[^0-9]/g,'').slice(0,14);
if(!$('experiment-sample').value)$('experiment-sample').value='sample_'+stamp();
if(!$('experiment-group').value)$('experiment-group').value='batch_'+new Date().toISOString().slice(0,10).replace(/-/g,'');
if(!$('baseline-id').value)$('baseline-id').value='run_'+stamp();
function referenceFields(){const kind=$('calibration-step').value;for(const id of ['calibration-ppm','calibration-temp'])$(id).closest('label').hidden=kind!=='tds';$('calibration-ntu').closest('label').hidden=kind!=='turbRef';}
$('calibration-step').addEventListener('change',referenceFields);referenceFields();
})();
