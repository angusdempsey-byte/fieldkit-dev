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
 if(state.page==='Trips'){
  const t=state.trips.find(x=>x.id===state.tripId);if(!t)return;
  const l=life(t),a=archive(t);
  const signature=JSON.stringify([t.vehicleId,t.start,t.end,t.checks,t.loadout,state.equipment.map(e=>[e.id,e.condition])]);
  const review=t.departureReview;
  const panel=document.createElement('section');panel.className='card';
  panel.innerHTML='<h2>Expedition management</h2><p><strong>'+safe(l.state.toUpperCase())+'</strong> · '+(a.isArchived?'Archived':'Active')+'</p>'+
  '<p class="muted">Actual start: '+safe(l.actualStartAt||'Not started')+' · Actual completion: '+safe(l.actualEndAt||'Not completed')+'</p>'+
  (l.state==='planning'?btn('Start trip','start'):'')+(l.state==='underway'?btn('Complete trip','complete'):'')+
  (l.state==='completed'?btn('Reopen for editing','reopen'):'')+(l.state!=='planning'?btn('Return to planning','planning'):'')+
  btn(a.isArchived?'Unarchive':'Archive','archive')+
  '<hr><h3>Departure review</h3><p class="muted">'+(!review?'Not reviewed':review.signature===signature?'Current · '+safe(review.at):'Outdated — trip details changed')+'</p>'+
  btn('Run departure review','review')+
  '<p class="muted">Advisory only. This does not certify vehicle, equipment or trip safety.</p>';
  main.prepend(panel);
  const archived=state.trips.filter(x=>archive(x).isArchived);
  if(archived.length){const list=document.createElement('section');list.className='card';list.innerHTML='<h3>Archived trips</h3>'+archived.map(x=>'<p>'+safe(x.name)+' · '+safe(life(x).state)+' '+btn('Open','open:'+safe(x.id))+'</p>').join('');main.append(list)}
 }
 if(state.page==='Equipment'){
  const panel=document.createElement('section');panel.className='card';
  panel.innerHTML='<h2>Inventory condition and placement</h2><p class="muted">Condition is manually assessed; unassessed equipment is Not Checked. Placement distinguishes installed and packable equipment.</p>'+
  state.equipment.map(e=>'<div class="item"><strong>'+safe(e.name)+'</strong><div class="grid two"><label>Condition<select data-condition="'+safe(e.id)+'">'+conditions.map(c=>'<option '+((e.condition||'Not Checked')===c?'selected':'')+'>'+c+'</option>').join('')+'</select></label><label>Placement<select data-placement="'+safe(e.id)+'">'+['Packable','Installed in vehicle','Stored at home'].map(c=>'<option '+((e.placementType||'Packable')===c?'selected':'')+'>'+c+'</option>').join('')+'</select></label></div></div>').join('');
  main.prepend(panel);
 }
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
 else if(act==='review'){const flags=[];if(!t.vehicleId)flags.push('Vehicle not selected');if(!t.start||!t.end)flags.push('Trip dates incomplete');const missing=baseTasks(t).filter(x=>!t.checks[x[0]]);if(missing.length)flags.push(missing.length+' checklist tasks incomplete');const bad=state.equipment.filter(e=>(e.condition||'Not Checked')!=='Ready');if(bad.length)flags.push(bad.length+' inventory items not assessed Ready');t.departureReview={at:now,flags,signature:JSON.stringify([t.vehicleId,t.start,t.end,t.checks,t.loadout,state.equipment.map(e=>[e.id,e.condition])])};alert(flags.length?'Departure review notes:\n- '+flags.join('\n- '):'No issues identified by these limited checks. Not a safety guarantee.')}
 render();
});
document.addEventListener('change',function(ev){const e=ev.target;if(e.dataset.condition){const item=state.equipment.find(x=>x.id===e.dataset.condition);if(item)item.condition=e.value;render()}if(e.dataset.placement){const item=state.equipment.find(x=>x.id===e.dataset.placement);if(!item)return;if(e.value==='Installed in vehicle'){alert('Assign installed equipment through My Inventory or My Garage, where you can select the vehicle.');render();return}item.placementType=e.value;item.vehicleId=null;render()}});
setTimeout(mount,1000);
})();