(function(root){
'use strict';
const artifact=root.AquaSimulation;
const titles=['Looks like the example baseline','Looks like a turbidity-sensor change','Looks like a TDS-sensor change','Looks like a pH-sensor change'];
const friendly=['Inlet','Outlet','TDS','pH'];
function evaluate(values){
 if(!Array.isArray(values)||values.length!==4||values.some(v=>!Number.isFinite(v)||v<0||v>5))throw Error('Choose four voltages between 0 and 5 V.');
 let node=artifact.model.model,steps=[];
 while(node.label===undefined){const v=values[node.index],left=v<=node.threshold;steps.push(`${friendly[node.index]}: ${v.toFixed(2)} V ${left?'≤':'>'} ${node.threshold.toFixed(3)} V`);node=left?node.left:node.right;}
 return {label:node.label,title:titles[node.label],steps};
}
root.AquaSimulationPredict=evaluate;
if(typeof document==='undefined')return;
const $=id=>document.getElementById(id),selector=$('simulation-example');
function update(){try{const values=Array.from({length:4},(_,i)=>{const raw=$('simulation-v'+i).value.trim();return raw===''?NaN:Number(raw);});const result=evaluate(values);values.forEach((v,i)=>{$('simulation-value'+i).textContent=v.toFixed(2)+' V';});const icons=['◉','≋','◇','◒'];$('simulation-result').textContent=icons[result.label]+'  Simulated prediction: '+result.title;$('simulation-path').textContent='Decision path: '+result.steps.join(' → ');}catch(error){$('simulation-result').textContent=error.message;$('simulation-path').textContent='';}}
function setExample(){if(selector.value==='custom')return;artifact.examples[Number(selector.value)].values.forEach((v,i)=>{$('simulation-v'+i).value=v.toFixed(2);});update();}
selector.addEventListener('change',setExample);for(let i=0;i<4;i++)$('simulation-v'+i).addEventListener('input',()=>{selector.value='custom';update();});
setExample();
})(globalThis);
