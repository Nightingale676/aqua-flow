/* Independent teaching illustration; never reads telemetry or modifies model inputs. */
(function(){
'use strict';
const $=id=>document.getElementById(id),scene=$('turbidity-scene'),preference=matchMedia('(prefers-reduced-motion: reduce)');
let playing=!preference.matches;
function motion(){scene.dataset.motion=playing?'playing':'paused';$('turbidity-pause').textContent=playing?'Pause example':'Play example';$('turbidity-pause').setAttribute('aria-pressed',String(playing));}
function sample(kind){scene.dataset.sample=kind;$('turbidity-cloudy').setAttribute('aria-pressed',String(kind==='cloudy'));$('turbidity-clear').setAttribute('aria-pressed',String(kind==='clear'));$('turbidity-demo-state').textContent=kind==='cloudy'?'Example: more particles, more scattering.':'Example: fewer particles, less scattering.';}
$('turbidity-cloudy').addEventListener('click',()=>sample('cloudy'));
$('turbidity-clear').addEventListener('click',()=>sample('clear'));
$('turbidity-pause').addEventListener('click',()=>{playing=!playing;motion();});
preference.addEventListener('change',event=>{if(event.matches){playing=false;motion();}});
sample('cloudy');motion();
})();
