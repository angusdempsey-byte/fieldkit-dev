/* Modern Expedition: workspace, inventory relationships and recovery preview. */
(function(){
 const oldRender=render;
 const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const life=t=>t.lifecycle||(t.lifecycle={state:'planning',actualStartAt:null,actualEndAt:null});
 const readonly=()=>life(current()).state==='completed';
 function bindInventory(t){
  let changed=false;
  for(const g of t.loadout||[]){
   if(g.source!=='inventory'&&!String(g.key||'').startsWith('inventory:'))continue;
   const id=g.inventoryItemId||String(g.key||'').slice(10);
   const e=state.equipment.find(x=>x.id===id);
   if(g.inventoryItemId!==id){g.inventoryItemId=id;changed=true}
   if(!e){if(!g.unresolvedInventory){g.unresolvedInventory=true;changed=true}continue}
   if(g.unresolvedInventory){delete g.unresolvedInventory;changed=true}
   if(g.name!==e.name||g.category!==e.category||g.weight!==e.weight){g.name=e.name;g.category=e.category;g.weight=e.weight;changed=true}
  }
  return changed;
 }
 function workspace(){
  if(state.page!=='Trips')return;
  const t=current();if(!t)return;
  bindInventory(t);
  const main=document.getElementById('main'),l=life(t),locked=l.state==='completed';
  const header=document.createElement('section');header.className='card modern-workspace';
  header.innerHTML='<div class="toolbar"><div><small>EXPEDITION WORKSPACE</small><h2>'+E(t.name)+'</h2><p class="muted">'+E(t.destination||'Destination not specified')+' · '+E(t.start||'Dates pending')+' → '+E(t.end||'Dates pending')+'</p></div><span class="pill">'+E(l.state.toUpperCase())+'</span></div>'+
   '<div class="field modern-trip-picker"><label for="modern-active-trip">Active trips</label><div class="row"><select id="modern-active-trip" aria-label="Select active trip" style="flex:1;min-width:180px">'+state.trips.filter(x=>!x.archive?.isArchived&&life(x).state!=='completed').map(x=>'<option value="'+E(x.id)+'" '+(x.id===t.id?'selected':'')+'>'+E(x.name)+(x.destination?' — '+E(x.destination):'')+'</option>').join('')+(state.trips.some(x=>x.id===t.id&&(x.archive?.isArchived||life(x).state==='completed'))?'<option value="'+E(t.id)+'" selected>'+E(t.name)+' (historical)</option>':'')+'</select><button class="btn secondary" id="modern-new-trip">+ New trip</button></div></div>'+
   '<div class="grid two"><div><strong>Trip preparation</strong><p class="muted">'+(t.checks?Object.values(t.checks).filter(Boolean).length:0)+' checklist items ticked</p></div><div><strong>Equipment linked</strong><p class="muted">'+(t.loadout||[]).filter(g=>g.inventoryItemId).length+' inventory records</p></div></div>'+
   '<div class="tabs">'+['Overview','Route','Navigation','Loadout','Checklist'].map(x=>'<button class="'+(state.tripTab===x?'active':'')+'" data-workspace-tab="'+x+'">'+x+'</button>').join('')+'</div>'+
   (locked?'<p class="muted"><strong>Completed trip:</strong> historical record locked. Reopen to edit. Navigation and trip selectors remain available.</p>':'');
  main.prepend(header);
  // Remove the legacy title, trip selector and duplicate tabs from this render.
  // The single workspace header owns trip selection and navigation.
  [...main.children].filter(el=>el!==header&&el.matches('.toolbar,.tabs')).forEach(el=>el.remove());
  [...main.children].filter(el=>el!==header&&el.matches('.field')&&el.querySelector('select[onchange*="state.tripId"]')).forEach(el=>el.remove());
  if(locked){
   const controls=main.querySelectorAll('input,select,textarea,button');
   controls.forEach(el=>{
    if(el.closest('.modern-workspace')||el.dataset.modern||el.dataset.workspaceTab||el.closest('#nav'))return;
    if(el.matches('input,textarea,select,button'))el.disabled=true;
   });
  }
  // Compact trip-management controls belong after the working content, not in the header.
  if(state.tripTab==='Checklist'||state.tripTab==='Loadout'){
   const a=t.archive||{isArchived:false};
   const reviewed=t.departureReview;
   const signature=JSON.stringify([t.vehicleId,t.start,t.end,t.checks,t.loadout,state.equipment.map(e=>[e.id,e.condition])]);
   const panel=document.createElement('section');
   panel.className='card modern-trip-actions';
   panel.innerHTML='<div class="toolbar"><div><h3>Trip management</h3><p class="muted">Status: <strong>'+E(l.state.toUpperCase())+'</strong> · '+(a.isArchived?'Archived':'Active')+'</p></div><div class="row">'+
    (l.state==='planning'?'<button class="btn secondary" data-modern="start">Start trip</button>':'')+
    (l.state==='underway'?'<button class="btn secondary" data-modern="complete">Complete trip</button>':'')+
    (l.state==='completed'?'<button class="btn secondary" data-modern="reopen">Reopen trip</button>':'')+
    (l.state!=='planning'?'<button class="btn secondary" data-modern="planning">Return to planning</button>':'')+
    '<button class="btn secondary" data-modern="archive">'+(a.isArchived?'Unarchive':'Archive')+'</button></div></div>'+
    '<div class="toolbar modern-review-row"><div><strong>Departure review</strong><p class="muted">'+
    (!reviewed?'Not yet completed':reviewed.signature!==signature?'Review outdated — trip details have changed':'Reviewed '+E(new Date(reviewed.at).toLocaleString('en-AU')))+
    '</p></div><button class="btn secondary" data-modern="review">Run review</button></div>';
   main.append(panel);
  }
  const broken=(t.loadout||[]).filter(g=>g.unresolvedInventory);
  if(broken.length){const warning=document.createElement('section');warning.className='card';warning.innerHTML='<h3>Inventory links need attention</h3><p class="muted">'+broken.length+' loadout items reference inventory records that no longer exist. Historical loadout values have been preserved; reconnect or remove them manually.</p>';main.prepend(warning)}
 }
 function gear(){
  if(state.page!=='Equipment')return;
  const main=document.getElementById('main');const box=document.createElement('section');box.className='card';
  const linked=new Map();state.trips.forEach(t=>(t.loadout||[]).forEach(g=>{if(g.inventoryItemId){const a=linked.get(g.inventoryItemId)||[];a.push(t.name);linked.set(g.inventoryItemId,a)}}));
  box.innerHTML='<h2>My Inventory — linked records</h2><p class="muted">Stable item IDs connect inventory to trip loadouts. Renaming or changing a weight updates the active planning reference. Completed trip snapshots retain their original values.</p>'+
   state.equipment.map(e=>'<div class="item"><strong>'+E(e.name)+'</strong><p class="muted">ID: '+E(e.id)+' · '+E(e.condition||'Not Checked')+' · '+E(e.placementType||'Packable')+' · Used by '+(linked.get(e.id)||[]).length+' trip(s)</p></div>').join('');
  main.prepend(box);
 }
 function recovery(){
  if(state.page!=='Settings')return;
  const main=document.getElementById('main'),box=document.createElement('section');box.className='card';
  box.innerHTML='<h2>Recovery & migration centre</h2><p class="muted">Preview a local snapshot before restoring. The current record is snapshotted before replacement. Restore is written to IndexedDB before the interface changes.</p>'+
  '<button class="btn secondary" id="me-preview-snapshots">Preview local snapshots</button> <button class="btn secondary" id="me-validate-data">Validate current data</button><div id="me-recovery-report" style="white-space:pre-wrap;margin-top:12px"></div>';
  main.prepend(box);
 }
 render=function(){oldRender();workspace();gear();recovery()};
 document.addEventListener('change',ev=>{if(ev.target.id==='modern-active-trip'){if(state.tripTab==='Overview'&&!readonly())captureTripOverview();state.tripId=ev.target.value;state.tripTab='Overview';render()}});
 document.addEventListener('click',async ev=>{
  if(ev.target.id==='modern-new-trip'){if(state.tripTab==='Overview'&&!readonly())captureTripOverview();addTrip();return}
  const tab=ev.target.closest('[data-workspace-tab]');
  if(tab){if(state.tripTab==='Overview'&&!readonly())captureTripOverview();state.tripTab=tab.dataset.workspaceTab;render();return}
  if(ev.target.id==='me-validate-data'){
   const problems=[];const ids=new Set();
   for(const t of state.trips){if(!t.id||ids.has(t.id))problems.push('Duplicate/missing trip ID: '+t.id);ids.add(t.id);for(const g of t.loadout||[])if(g.inventoryItemId&&!state.equipment.some(e=>e.id===g.inventoryItemId))problems.push('Unresolved inventory reference: '+t.name+' / '+g.name)}
   const el=document.getElementById('me-recovery-report');if(el)el.textContent=problems.length?problems.join('\n'):'Basic validation passed. This does not replace a complete migration audit.';return;
  }
  if(ev.target.id==='me-preview-snapshots'){
   const report=document.getElementById('me-recovery-report');
   if(!fkDb){report.textContent='IndexedDB unavailable; cannot safely restore snapshots.';return}
   try{
    const snaps=(await fkRequest(fkDb.transaction('snapshots','readonly').objectStore('snapshots').getAll())).sort((a,b)=>b.at.localeCompare(a.at));
    report.replaceChildren();
    if(!snaps.length){report.textContent='No local snapshots available.';return}
    snaps.forEach(s=>{
     const row=document.createElement('div');row.className='item';
     const valid=s.data&&Array.isArray(s.data.trips)&&Array.isArray(s.data.vehicles)&&Array.isArray(s.data.equipment);
     const summary=document.createElement('p');summary.textContent=new Date(s.at).toLocaleString('en-AU')+' · '+s.reason+' · '+(valid?s.data.trips.length+' trips, '+s.data.vehicles.length+' vehicles, '+s.data.equipment.length+' items':'INVALID DATA');
     const button=document.createElement('button');button.className='btn secondary';button.textContent='Preview / restore';button.disabled=!valid;
     button.addEventListener('click',async()=>{
      const data=JSON.parse(JSON.stringify(s.data));const ids=new Set();const errors=[];
      for(const t of data.trips){if(!t.id||ids.has(t.id))errors.push('Duplicate/missing trip ID');ids.add(t.id)}
      if(errors.length){alert('Restore blocked: '+errors.join(', '));return}
      const info='Snapshot: '+new Date(s.at).toLocaleString('en-AU')+'\nTrips: '+data.trips.length+'\nVehicles: '+data.vehicles.length+'\nInventory: '+data.equipment.length+'\nThis replaces the current development data after preserving a pre-restore snapshot.';
      if(!confirm(info+'\n\nContinue to final confirmation?'))return;
      if(!confirm('FINAL CONFIRMATION: restore this snapshot?'))return;
      try{
       await fkFlush();
       await fkSnapshot(state,'before confirmed restore');
       await fkPut(fkDb,'current',{...clone(defaults),...data});
       state={...clone(defaults),...data};render();alert('Restore completed and saved in IndexedDB.');
      }catch(err){alert('Restore failed. Existing in-memory state was not replaced unless the database write succeeded. '+err.message)}
     });
     row.append(summary,button);report.append(row);
    });
   }catch(err){report.textContent='Snapshot listing failed: '+err.message}
  }
 });
 setTimeout(()=>{if(state.page==='Trips'||state.page==='Equipment'||state.page==='Settings')render()},1400);
})();