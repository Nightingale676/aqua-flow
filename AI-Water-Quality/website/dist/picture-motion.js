/* Presentation only: this module has no serial or sensor dependencies. */
(function(){
'use strict';
const scene=document.getElementById('water-scene'),button=document.getElementById('picture-motion');
const preference=matchMedia('(prefers-reduced-motion: reduce)');
let playing=!preference.matches;
function render(){scene.dataset.motion=playing?'playing':'paused';button.textContent=playing?'Pause picture':'Play picture';button.setAttribute('aria-pressed',String(playing));}
button.addEventListener('click',()=>{playing=!playing;render();});
preference.addEventListener('change',event=>{if(event.matches){playing=false;render();}});
render();
})();
