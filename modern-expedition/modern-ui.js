/* FIELDKIT Modern Expedition - development-only additive interface */
(function(){
const oldRender=render;
const conditions=['Not Checked','Ready','Needs Attention','Out of Service'];
function life(t){return t.lifecycle||(t.lifecycle={state:'planning',actualStartAt:null,actualEndAt:null})}
function archive(t){return t.archive||(t.archive={isArchived:false,archivedAt:null})}
function safe(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function btn(label,action){return '<button class="btn secondary" data-modern="'+action+'">'+label+'</button>'}
function mount(){
 const main=document.getElementById('main');if(!main)return;
 document.querySelectorAll('#nav button').forEach(b=>{const a={'Dashboard':'Home','Equipment':'Gear','Settings':'More'};Object.keys(a).forEach(k=>{if(b.textContent.trim().endsWith(k))b.innerHTML=b.innerHTML.replace(k,a[k])})});


}
render=function(){oldRender();mount()};
document.addEventListener('click',function(ev){
 const b=ev.target.closest('[data-modern]');if(!b)return;const act=b.dataset.modern,t=state.trips.find(x=>x.id===state.tripId);if(!t)return;
 const l=life(t),a=archive(t),now=new Date().toISOString();
 if(act==='start'&&l.state==='planning'&&confirm('Start this trip?')){l.state='underway';l.actualStartAt=now}
 else if(act==='complete'&&l.state==='underway'&&confirm('Complete trip and record historical snapshot?')){l.state='completed';l.actualEndAt=now;t.completionSnapshot={at:now,vehicle:clone(state.vehicles.find(v=>v.id===t.vehicleId)||null),equipment:clone(state.equipment),loadout:clone(t.loadout||[]),checks:clone(t.checks||{}),tools:clone(t.tools||{})}}
 else if(act==='reopen'&&l.state==='completed'&&confirm('Reopen trip? Previous completion snapshot remains available.'))l.state='underway';
 else if(act==='planning'&&l.state!=='planning'&&confirm('Return trip to planning?')){l.state='planning';l.actualStartAt=null;l.actualEndAt=null}
 else if(act==='archive'){a.isArchived=!a.isArchived;a.archivedAt=a.isArchived?now:null}
 else if(act.startsWith('open:')){state.tripId=act.slice(5);state.page='Trips'}
 else if(act==='review'){const flags=[];if(!t.vehicleId)flags.push('Vehicle not selected');if(!t.start||!t.end)flags.push('Trip dates incomplete');const missing=baseTasks(t).filter(x=>!t.checks[x[0]]);if(missing.length)flags.push(missing.length+' checklist tasks incomplete');const bad=state.equipment.filter(e=>(e.condition||'Not Checked')!=='Ready');if(bad.length)flags.push(bad.length+' inventory items not assessed Ready');const unpacked=(t.loadout||[]).filter(g=>loadoutAccepted(g)&&!isFitted(g)&&Number(g.qty)>Number(g.packed||0));if(unpacked.length)flags.push('Unpacked equipment: '+unpacked.map(g=>g.name+' ('+Number(g.packed||0)+'/'+Number(g.qty)+' packed)').join(', '));t.departureReview={at:now,flags,signature:JSON.stringify([t.vehicleId,t.start,t.end,t.checks,t.loadout,state.equipment.map(e=>[e.id,e.condition])])};alert(flags.length?'Departure review notes:\n- '+flags.join('\n- '):'No issues identified by these limited checks. Not a safety guarantee.')}
 render();
});
document.addEventListener('change',function(ev){const e=ev.target;if(e.dataset.condition){const item=state.equipment.find(x=>x.id===e.dataset.condition);if(item)item.condition=e.value;render()}if(e.dataset.placement){const item=state.equipment.find(x=>x.id===e.dataset.placement);if(!item)return;if(e.value==='Installed in vehicle'){alert('Assign installed equipment through My Inventory or My Garage, where you can select the vehicle.');render();return}item.placementType=e.value;item.vehicleId=null;render()}});
setTimeout(mount,1000);
})();