(function bootstrap(){
const defs=[
{id:'plain',name:'Original',desc:'Default app appearance, no image'},
{id:'high-country',name:'High Country Sunset',desc:'Original mountain silhouette',file:'high-country.webp'},
{id:'rocky-creek',name:'Rocky Creek',desc:'Original rocky stream silhouette',file:'rocky-creek.webp'},
{id:'misty-eucalypt',name:'Misty Eucalypt Forest',desc:'Original misty forest silhouette',file:'misty-eucalypt.webp'},
{id:'ghost-gum',name:'Ghost Gum Highlands',desc:'Original ghost gum silhouette',file:'ghost-gum.webp'},
{id:'deep-valley-trestle',name:'Deep Valley Trestle',desc:'Original timber trestle and fern forest',file:'deep-valley-trestle.webp'}
];
const options=defs.map(d=>({...d,src:d.file?'./'+d.file:null,lightSrc:d.file?'./FIELDKIT-light-mode-exact-recolours/'+d.file.replace('.webp','-light.webp'):null}));
function sceneSource(x){return x&&(state.dark?x.src:x.lightSrc)||null;}
function prefs(){state.appearance=state.appearance||{background:'plain',darkness:76};return state.appearance}
function apply(){const p=prefs(),chosen=options.find(x=>x.id===p.background)||options[0];document.body.classList.toggle('fk-landscape',!!chosen.src);document.body.style.setProperty('--fk-landscape-image',chosen.src?'url("'+new URL(sceneSource(chosen),document.baseURI).href+'")':'none');document.body.style.setProperty('--fk-landscape-shade',String(Math.min(.94,Math.max(.2,(Number(p.darkness)||76)/100))))}
function gallery(){const root=document.querySelector('#fk-appearance-gallery');if(!root)return;const p=prefs();root.innerHTML='<div class="fk-gallery-grid">'+options.map(x=>'<button type="button" class="fk-gallery-choice '+(p.background===x.id?'selected':'')+'" data-fk-scene="'+x.id+'" aria-pressed="'+(p.background===x.id)+'"><span class="fk-gallery-image" style="'+(x.src?'background-image:url(&quot;'+sceneSource(x)+'&quot;)':'')+'"></span><strong>'+x.name+'</strong><small>'+(x.id==='plain'?(state.dark?'Dark mode · charcoal background':'Light mode · light background'):x.desc)+'</small></button>').join('')+'</div><div class="field"><label for="fk-scene-shade">Background overlay: <strong id="fk-shade-number">'+p.darkness+'%</strong></label><input id="fk-scene-shade" type="range" min="35" max="95" step="5" value="'+p.darkness+'"></div><p class="muted">Light and dark artwork variants are paired automatically. Both are cached for offline use. Your selection and intensity are saved locally.</p>';root.querySelectorAll('[data-fk-scene]').forEach(el=>el.addEventListener('click',()=>{p.background=el.dataset.fkScene;render()}));root.querySelector('#fk-scene-shade').addEventListener('input',ev=>{p.darkness=Number(ev.target.value);root.querySelector('#fk-shade-number').textContent=p.darkness+'%';apply();persist()})}
const oldRender=render;render=function(){oldRender();apply();if(state.page==='Settings')gallery()};apply();
})();