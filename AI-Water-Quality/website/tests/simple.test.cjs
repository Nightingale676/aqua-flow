'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
test('guided forms supply blank IDs and show only the selected reference fields',()=>{
 const nodes=new Map();function el(id){if(!nodes.has(id))nodes.set(id,{value:'',listeners:{},label:{hidden:false},addEventListener(name,fn){this.listeners[name]=fn;},closest(){return this.label;}});return nodes.get(id);}
 el('calibration-step').value='ph7';const context={document:{getElementById:el}};vm.createContext(context);vm.runInContext(fs.readFileSync(require.resolve('../dist/simple-ui.js'),'utf8'),context);
 assert.match(el('experiment-sample').value,/^sample_\d+$/);assert.match(el('experiment-group').value,/^batch_\d{8}$/);assert.match(el('baseline-id').value,/^run_\d+$/);
 assert.equal(el('calibration-ppm').label.hidden,true);assert.equal(el('calibration-temp').label.hidden,true);assert.equal(el('calibration-ntu').label.hidden,true);
 el('calibration-step').value='tds';el('calibration-step').listeners.change();assert.equal(el('calibration-ppm').label.hidden,false);assert.equal(el('calibration-temp').label.hidden,false);assert.equal(el('calibration-ntu').label.hidden,true);
 el('calibration-step').value='turbRef';el('calibration-step').listeners.change();assert.equal(el('calibration-ntu').label.hidden,false);assert.equal(el('calibration-ppm').label.hidden,true);
});
