/* PACKHORSE: standalone food workspace and local, versioned data exchange. */
const fkFoodKey=(name,unit)=>String(name||'').trim().toLowerCase()+'|'+String(unit||'').trim().toLowerCase();
const fkOwn=(obj,key)=>Object.prototype.hasOwnProperty.call(obj,key);
let fkFoodTab='Pantry',fkFoodTrip='',fkFoodEdit=null,fkShareType='trip',fkImportPreview=null,fkImportBusy=false;
function fkFoodNormalize(s){
  if(!s.pantry||typeof s.pantry!=='object'||Array.isArray(s.pantry))s.pantry={};
  if(!Array.isArray(s.recipes))s.recipes=[];
  if(!Array.isArray(s.pantryShopping))s.pantryShopping=[];
  for(const [key,stock] of Object.entries(s.pantry)){
    if(stock!==true)continue;
    let name,unit;
    if(key.startsWith('manual:')){
      const item=(s.trips||[]).flatMap(t=>t.menu?.manual||[]).find(x=>x.id===key.slice(7));
      if(!item)continue;({name,unit}=item);
    }else{const cut=key.lastIndexOf('|');if(cut<0)continue;name=key.slice(0,cut);unit=key.slice(cut+1)}
    const normalized=fkFoodKey(name,unit);
    if(normalized===key||!fkOwn(s.pantry,normalized))s.pantry[normalized]={name,unit,quantity:null};
    if(normalized!==key)delete s.pantry[key];
  }
}
function fkFoodStock(x){const stock=state.pantry?.[fkFoodKey(x.name,x.unit)];return stock&&typeof stock==='object'?stock:null}
function fkFoodAutomatic(x){const stock=fkFoodStock(x);return stock&&stock.quantity!==null&&stock.quantity>0&&(x.quantity<=0||stock.quantity>=x.quantity)?'have':'buy'}
function fkFoodAvailability(x){const s=fkFoodStock(x);return !s?'Not in pantry':s.quantity===null?'In pantry · quantity unconfirmed':fmt(s.quantity)+' '+s.unit+' on hand'+(x.quantity>0&&s.quantity<x.quantity?' · '+fmt(x.quantity-s.quantity)+' still needed':'')}
function fkFoodSwitch(tab){fkFoodTab=tab;fkFoodEdit=null;render()}
function fkFoodEditRow(index){fkFoodEdit=index;render()}
function fkFoodRows(){return Object.entries(state.pantry).filter(([,s])=>s&&typeof s==='object').sort((a,b)=>a[1].name.localeCompare(b[1].name))}
function fkFoodAmount(s){return s.quantity===null?'Quantity unknown':fmt(s.quantity)+' '+esc(s.unit)}
function fkFoodFields(item,kind){
  return '<div class="grid two">'+field('Item name','fk-fname',item?.name||'')+field('Quantity'+(kind==='Pantry'?' (blank = unknown)':''),'fk-fqty',item?.quantity??'','number','min="0" step="any"')+field('Unit (e.g. g, kg, each)','fk-funit',item?.unit||'')+'</div>';
}
function fkFoodRead(kind){
  const name=$('#fk-fname').value.trim(),unit=$('#fk-funit').value.trim(),raw=$('#fk-fqty').value,quantity=raw===''?null:Number(raw);
  if(!name||name.includes('|')||unit.includes('|')||quantity!==null&&(!Number.isFinite(quantity)||quantity<0)||kind!=='Pantry'&&!(quantity>0))throw Error('Enter a name, valid quantity and unit. Use a blank quantity only for unknown pantry stock.');
  return {name,unit,quantity};
}
function fkFoodSave(){
  try{
    const item=fkFoodRead(fkFoodTab);
    if(fkFoodTab==='Pantry'){
      const previous=fkFoodEdit===null?null:fkFoodRows()[fkFoodEdit]?.[0],key=fkFoodKey(item.name,item.unit);
      if(previous!==key&&fkOwn(state.pantry,key)&&!confirm('Replace the existing stock quantity for this ingredient and unit?'))return;
      if(previous!==null&&previous!==key)delete state.pantry[previous];
      state.pantry[key]=item;
    }else{
      const old=state.pantryShopping[fkFoodEdit];
      if(fkFoodEdit===null)state.pantryShopping.push({...item,id:uid(),purchased:false});
      else state.pantryShopping[fkFoodEdit]={...old,...item};
    }
    fkFoodEdit=null;render();
  }catch(e){alert(e.message)}
}
function fkFoodRemove(index){
  if(!confirm('Remove this item?'))return;
  if(fkFoodTab==='Pantry')delete state.pantry[fkFoodRows()[index][0]];
  else state.pantryShopping.splice(index,1);
  fkFoodEdit=null;render();
}
function fkFoodPurchased(index,on){state.pantryShopping[index].purchased=on;persist()}
function fkFoodStockPurchase(index){
  const x=state.pantryShopping[index];if(!x||!x.purchased)return;
  const key=fkFoodKey(x.name,x.unit),old=state.pantry[key];
  if(old?.quantity===null&&!confirm('Existing stock quantity is unknown. Set the pantry quantity to the purchased amount?'))return;
  if(!confirm('Add '+fmt(x.quantity)+' '+x.unit+' to pantry stock and remove this shopping entry?'))return;
  state.pantry[key]={name:x.name,unit:x.unit,quantity:(old?.quantity||0)+x.quantity};
  state.pantryShopping.splice(index,1);fkFoodEdit=null;render();
}
function fkFoodSaveRecipe(){
  try{
    const name=$('#fk-rname').value.trim(),servings=Number($('#fk-rserv').value),raw=$('#fk-ring').value.trim(),ingredients=parseIngredients(raw);
    if(!name||!Number.isFinite(servings)||servings<=0||ingredients.some(x=>!x.name||x.name.includes('|')||x.unit.includes('|')||!Number.isFinite(x.quantity)||x.quantity<=0))throw Error('Enter a recipe name, positive servings and valid ingredient quantities.');
    const r={id:fkFoodEdit===null?uid():state.recipes[fkFoodEdit].id,name,servings,ingredients};
    if(fkFoodEdit===null)state.recipes.push(r);else state.recipes[fkFoodEdit]=r;
    fkFoodEdit=null;render();
  }catch(e){alert(e.message)}
}
function fkFoodRemoveRecipe(i){if(confirm('Delete this saved recipe? Existing trip meals will not change.')){state.recipes.splice(i,1);fkFoodEdit=null;render()}}
function fkTripShopStatus(tid,index,status){
  const t=state.trips.find(x=>x.id===tid);if(!t||t.lifecycle?.state==='completed')return;
  const x=shoppingEntries(t)[index];if(!x)return;
  const shopping=ensureMenu(t).shopping;
  if(status==='auto')delete shopping[x.key];else if(['buy','have','purchased'].includes(status))shopping[x.key]=status;
  persist();
}
function fkTripManualRemove(tid,index){
  const t=state.trips.find(x=>x.id===tid);if(!t||t.lifecycle?.state==='completed')return;
  const x=shoppingEntries(t)[index];if(!x?.key.startsWith('manual:'))return;
  const m=ensureMenu(t);m.manual=(m.manual||[]).filter(i=>i.id!==x.key.slice(7));delete m.shopping[x.key];render();
}
function fkTripManualAdd(tid,prefix){
  const t=state.trips.find(x=>x.id===tid);if(!t||t.lifecycle?.state==='completed')return;
  const name=$('#'+prefix+'Name').value.trim(),unit=$('#'+prefix+'Unit').value.trim(),quantity=Number($('#'+prefix+'Qty').value);
  if(!name||!Number.isFinite(quantity)||quantity<=0)return alert('Enter a grocery name and positive quantity.');
  const m=ensureMenu(t);(m.manual||(m.manual=[])).push({id:uid(),name,unit,quantity});render();
}
function fkTripManualForm(t,prefix){return t.lifecycle?.state==='completed'?'':'<div class="grid two">'+field('Manual grocery',prefix+'Name','')+field('Quantity',prefix+'Qty',1,'number','min="0.01" step="any"')+field('Unit',prefix+'Unit','')+'</div>'+button('Add manual grocery',`fkTripManualAdd('${t.id}','${prefix}')`)}
function fkTripShoppingList(t){
  const m=ensureMenu(t),readOnly=t.lifecycle?.state==='completed';
  return shoppingEntries(t).map((x,i)=>{
    const status=m.shopping[x.key]||'auto',auto=fkFoodAutomatic(x),available=fkFoodAvailability(x);
    const label=auto==='have'?'From pantry · already have':'From pantry · need to buy';
    return `<div class="item"><div class="toolbar"><strong>${esc(x.name)}</strong><span>${fmt(x.quantity)} ${esc(x.unit)}</span>${!readOnly&&x.key.startsWith('manual:')?button('Remove',`fkTripManualRemove('${t.id}',${i})`,'secondary danger'):''}</div><p class="muted">${esc(available)}</p><div class="field"><label>Trip shopping status</label><select ${readOnly?'disabled':''} onchange="fkTripShopStatus('${t.id}',${i},this.value)">${[['auto',label],['buy','Need to buy'],['have','Already have'],['purchased','Purchased']].map(([v,l])=>`<option value="${v}" ${status===v?'selected':''}>${l}</option>`).join('')}</select></div></div>`;
  }).join('')||'<p class="muted">No groceries yet. Add meals in the trip menu or add manual groceries here.</p>';
}
function fkFoodWorkspace(){
  const tabs=['Pantry','Shopping','Recipes','Trip groceries'];
  let content='';
  if(fkFoodTab==='Pantry'){
    const rows=fkFoodRows(),item=fkFoodEdit===null?null:rows[fkFoodEdit]?.[1];
    content='<p class="muted">Your reusable food stock. Matching ingredient names and units are used in trip shopping. Quantities are not automatically deducted.</p><div class="card"><h3>'+(item?'Edit pantry item':'Add pantry item')+'</h3>'+fkFoodFields(item,'Pantry')+button(item?'Save changes':'Add to pantry','fkFoodSave()','')+(item?' '+button('Cancel','fkFoodEditRow(null)'):'')+'</div><h2>On hand</h2>'+ (rows.map(([,x],i)=>`<div class="item toolbar"><div><strong>${esc(x.name)}</strong><div class="muted">${fkFoodAmount(x)}</div></div><div class="row">${button('Edit',`fkFoodEditRow(${i})`)}${button('Remove',`fkFoodRemove(${i})`,'secondary danger')}</div></div>`).join('')||'<p>No pantry stock recorded.</p>');
  }else if(fkFoodTab==='Shopping'){
    const item=fkFoodEdit===null?null:state.pantryShopping[fkFoodEdit];
    content='<p class="muted">A shopping list independent of any trip. Purchased items can be added to your pantry.</p><div class="card"><h3>'+(item?'Edit grocery':'Add grocery')+'</h3>'+fkFoodFields(item,'Shopping')+button(item?'Save changes':'Add to shopping list','fkFoodSave()','')+(item?' '+button('Cancel','fkFoodEditRow(null)'):'')+'</div><h2>Shopping list</h2>'+ (state.pantryShopping.map((x,i)=>`<div class="item"><div class="toolbar"><label class="check"><input type="checkbox" ${x.purchased?'checked':''} onchange="fkFoodPurchased(${i},this.checked);render()"><span><strong>${esc(x.name)}</strong><br><small>${fkFoodAmount(x)} · ${x.purchased?'Purchased':'Need to buy'}</small></span></label><div class="row">${button('Edit',`fkFoodEditRow(${i})`)}${button('Remove',`fkFoodRemove(${i})`,'secondary danger')}</div></div>${x.purchased?button('Add purchased stock to pantry',`fkFoodStockPurchase(${i})`):''}</div>`).join('')||'<p>Nothing on your shopping list.</p>');
  }else if(fkFoodTab==='Recipes'){
    const r=fkFoodEdit===null?null:state.recipes[fkFoodEdit];
    content='<p class="muted">Recipes saved here are available in every trip menu.</p><div class="card"><h3>'+(r?'Edit recipe':'Create recipe')+'</h3>'+field('Recipe name','fk-rname',r?.name||'')+field('Servings','fk-rserv',r?.servings||1,'number','min="1" step="any"')+'<div class="field"><label for="fk-ring">Ingredients (name | quantity | unit, one per line)</label><textarea id="fk-ring" placeholder="Rice | 250 | g">'+esc((r?.ingredients||[]).map(i=>[i.name,i.quantity,i.unit].join(' | ')).join('\n'))+'</textarea></div>'+button(r?'Save recipe':'Add recipe','fkFoodSaveRecipe()','')+(r?' '+button('Cancel','fkFoodEditRow(null)'):'')+'</div><h2>Saved recipes</h2>'+ (state.recipes.map((x,i)=>`<div class="item toolbar"><div><strong>${esc(x.name)}</strong><div class="muted">${fmt(x.servings)} servings · ${x.ingredients.length} ingredients</div></div><div class="row">${button('Edit',`fkFoodEditRow(${i})`)}${button('Remove',`fkFoodRemoveRecipe(${i})`,'secondary danger')}</div></div>`).join('')||'<p>No saved recipes.</p>');
  }else{
    const t=state.trips.find(t=>t.id===fkFoodTrip)||current();
    content='<p class="muted">Manage the same trip shopping list without opening Loadout. Trip-specific purchase statuses do not change general pantry quantities.</p>'+(t?'<div class="field"><label for="fk-food-trip">Trip</label><select id="fk-food-trip" onchange="fkFoodTrip=this.value;render()">'+state.trips.map(x=>`<option value="${esc(x.id)}" ${x===t?'selected':''}>${esc(x.name)}</option>`).join('')+'</select></div>'+fkTripShoppingList(t)+fkTripManualForm(t,'fk-trip-grocery'):'<p>No trips yet. Your Pantry, Shopping and Recipes tabs are ready to use anyway.</p>');
  }
  return '<h1>Pantry &amp; Shopping</h1><div class="tabs" aria-label="Food workspace">'+tabs.map(t=>`<button class="${fkFoodTab===t?'active':''}" onclick="fkFoodSwitch('${t}')">${t}</button>`).join('')+'</div>'+content;
}

const fkExchangeApp='PACKHORSE',fkExchangeVersion=1;
const fkShareKinds={trip:'Single trip',equipment:'Equipment inventory',garage:'Garage',food:'Pantry & shopping',recipes:'Recipes',custom:'Custom selection',full:'Complete device backup'};
const fkShareKeys=['trips','vehicles','equipment','pantry','pantryShopping','recipes','categories'];
function fkShareSelect(){
  const kind=$('#fk-share-kind').value;fkShareType=kind;render();
}
function fkShareBuild(kind,tripId,selected=[]){
  let data={};
  if(kind==='full')data=clone(state);
  else{
    if(kind==='trip'){
      const t=state.trips.find(x=>x.id===tripId);if(!t)throw Error('Choose a trip first.');
      data.trips=[clone(t)];
    }else{
      const keys=kind==='custom'?selected:({equipment:['equipment'],garage:['vehicles'],food:['pantry','pantryShopping'],recipes:['recipes']}[kind]||[]);
      for(const k of keys)if(fkShareKeys.includes(k))data[k]=clone(state[k]??(k==='pantry'?{}:[]));
    }
    // Include only the records needed by the chosen trips/gear; do not export unrelated inventory or preferences.
    const trips=data.trips||[],vehicleIds=new Set(trips.map(t=>t.vehicleId)),gearIds=new Set(trips.flatMap(t=>[...(t.gear||[]),...(t.loadout||[]).map(g=>g.inventoryItemId||(g.key?.startsWith('inventory:')?g.key.slice(10):null))]));
    if(kind==='garage')for(const v of data.vehicles)vehicleIds.add(v.id);
    const gear=data.equipment||state.equipment.filter(e=>gearIds.has(e.id)||vehicleIds.has(e.vehicleId)&&e.vehicleId);
    if(gear.length||data.equipment)data.equipment=clone(gear);
    for(const e of gear)vehicleIds.add(e.vehicleId);
    if(!data.vehicles&&vehicleIds.size)data.vehicles=clone(state.vehicles.filter(v=>vehicleIds.has(v.id)));
    for(const t of trips){
      // Historical snapshots can contain the sender's entire inventory. Keep actual trip details only.
      delete t.completionSnapshot;delete t.departureReview;
    }
    if(data.equipment&&!data.categories)data.categories=[...new Set(data.equipment.map(e=>e.category).filter(Boolean))];
    if(!Object.keys(data).length)throw Error('Select at least one data category.');
  }
  return {app:fkExchangeApp,schemaVersion:fkExchangeVersion,kind,packageId:uid()+uid(),createdAt:new Date().toISOString(),appVersion:FK_RELEASE,data};
}
function fkSharePackageFromForm(){return fkShareBuild(fkShareType,$('#fk-share-trip')?.value,[...document.querySelectorAll('[data-fk-share-key]:checked')].map(e=>e.value))}
async function fkShareExport(native){
  try{
    const pack=fkSharePackageFromForm(),name='packhorse-'+pack.kind+'-'+new Date().toISOString().slice(0,10)+'.fieldkit.json',json=JSON.stringify(pack,null,2),file=new File([json],name,{type:'application/json'});
    if(native){
      if(navigator.canShare?.({files:[file]})&&navigator.share){try{await navigator.share({files:[file],title:'PACKHORSE data'})}catch(e){if(e.name!=='AbortError')throw e}return}
      alert('File sharing is not supported here. Download the file and send it using your preferred app.');
    }
    const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
  }catch(e){alert('Export failed: '+e.message)}
}
function fkShareSummary(data){
  return [['Trips',data.trips?.length],['Vehicles',data.vehicles?.length],['Equipment',data.equipment?.length],['Pantry ingredients',data.pantry&&Object.keys(data.pantry).length],['Shopping items',data.pantryShopping?.length],['Recipes',data.recipes?.length],['Categories',data.categories?.length]].filter(x=>x[1]!=null).map(([label,n])=>`${n} ${label.toLowerCase()}`).join(' · ')||'No records';
}
const fkObj=x=>!!x&&typeof x==='object'&&!Array.isArray(x);
const fkSafeId=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(x);
function fkRequire(condition,message){if(!condition)throw Error(message)}
function fkValidateExchange(data,complete){
  fkRequire(fkObj(data),'Invalid data object');
  // Reject prototype mutations and unexpectedly deep structures before working with the data.
  function walk(x,depth=0){fkRequire(depth<45,'Data nesting is too deep');if(x&&typeof x==='object')for(const [k,v] of Object.entries(x)){fkRequire(!['__proto__','prototype','constructor'].includes(k),'Unsafe data key');walk(v,depth+1)}}
  walk(data);
  const array=(x,label)=>fkRequire(Array.isArray(x),label+' must be a list');
  const strings=(x,label)=>{array(x,label);fkRequire(x.every(y=>typeof y==='string'),label+' must contain text')};
  const objects=(x,label)=>{array(x,label);fkRequire(x.every(fkObj),label+' contains invalid records')};
  const ids=(x,label)=>{objects(x,label);fkRequire(x.every(i=>fkSafeId(i.id)&&typeof i.name==='string'),label+' contains invalid names or IDs');fkRequire(new Set(x.map(i=>i.id)).size===x.length,label+' contains duplicate IDs')};
  const ing=(x,label)=>{objects(x,label);fkRequire(x.every(i=>typeof i.name==='string'&&typeof i.unit==='string'&&typeof i.quantity==='number'&&Number.isFinite(i.quantity)&&i.quantity>=0),label+' contains invalid ingredients')};
  if(complete)for(const k of ['trips','vehicles','equipment'])array(data[k],k);
  for(const k of ['trips','vehicles','equipment','recipes','pantryShopping'])if(k in data)ids(data[k],k);
  if('categories' in data)strings(data.categories,'Categories');
  if('importedPackages' in data)strings(data.importedPackages,'Previously imported packages');
  if('pantry' in data){fkRequire(fkObj(data.pantry),'Invalid pantry');for(const [key,x] of Object.entries(data.pantry))fkRequire(typeof x==='boolean'||fkObj(x)&&typeof x.name==='string'&&typeof x.unit==='string'&&key===fkFoodKey(x.name,x.unit)&&(x.quantity===null||typeof x.quantity==='number'&&Number.isFinite(x.quantity)&&x.quantity>=0),'Invalid pantry ingredient')}
  if(data.pantryShopping)ing(data.pantryShopping,'Shopping list');
  for(const r of data.recipes||[]){fkRequire(Number.isFinite(r.servings)&&r.servings>0,'Invalid recipe servings');ing(r.ingredients,'Recipe ingredients')}
  for(const v of data.vehicles||[])if(v.photoDataUrl)fkRequire(typeof v.photoDataUrl==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v.photoDataUrl),'Invalid vehicle photo');
  const gear=x=>{objects(x,'Loadout');for(const g of x){fkRequire(typeof g.name==='string'&&typeof g.key==='string','Invalid loadout item');if(g.category!=null)fkRequire(typeof g.category==='string','Invalid loadout category');if(g.uom!=null)fkRequire(typeof g.uom==='string','Invalid equipment unit');if(g.subItems!=null)objects(g.subItems,'Kit contents')}};
  for(const e of data.equipment||[]){if(e.category!=null)fkRequire(typeof e.category==='string','Invalid equipment category');if(e.uom!=null)fkRequire(typeof e.uom==='string','Invalid equipment unit');if(e.subItems!=null)objects(e.subItems,'Kit contents');if(e.vehicleId)fkRequire(fkSafeId(e.vehicleId),'Invalid installed vehicle reference')}
  for(const t of data.trips||[]){
    for(const k of ['activities','terrain','customChecks','removedChecks','gear','dismissedGear'])if(t[k]!=null)strings(t[k],k);
    for(const k of ['start','end'])if(t[k])fkRequire(typeof t[k]==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(t[k]),'Invalid trip date');
    if(t.vehicleId)fkRequire(fkSafeId(t.vehicleId),'Invalid trip vehicle reference');
    if(t.loadout!=null)gear(t.loadout);
    if(t.segments!=null){objects(t.segments,'Route segments');fkRequire(t.segments.every(s=>typeof s.terrain==='string'),'Invalid route terrain')}
    if(t.checks!=null)fkRequire(fkObj(t.checks),'Invalid checklist');
    for(const k of ['tools','loadoutUI','lifecycle','archive','departureReview','completionSnapshot'])if(t[k]!=null)fkRequire(fkObj(t[k]),'Invalid '+k);
    if(t.departureReview?.flags!=null)strings(t.departureReview.flags,'Departure review flags');
    if(t.loadoutUI?.categoryOpen!=null)fkRequire(fkObj(t.loadoutUI.categoryOpen),'Invalid loadout preferences');
    if(t.menu!=null){
      fkRequire(fkObj(t.menu)&&fkObj(t.menu.days)&&fkObj(t.menu.shopping),'Invalid trip menu');
      for(const [day,slots] of Object.entries(t.menu.days)){
        fkRequire(/^\d{4}-\d{2}-\d{2}$/.test(day)&&fkObj(slots),'Invalid menu day');
        for(const meals of Object.values(slots)){objects(meals,'Meals');for(const meal of meals){fkRequire(typeof meal.name==='string','Invalid meal name');ing(meal.ingredients||[],'Meal ingredients')}}
      }
      if(t.menu.manual!=null){ids(t.menu.manual,'Trip groceries');ing(t.menu.manual,'Trip groceries')}
    }
  }
  if(complete){
    for(const k of ['fuel','water','battery','payload','appearance','equipmentUI'])if(k in data)fkRequire(fkObj(data[k]),'Invalid '+k+' preferences');
  }
}
function fkReadPackage(raw){
  const x=JSON.parse(raw);
  if(x?.app===fkExchangeApp){
    fkRequire(x.schemaVersion===fkExchangeVersion,'Unsupported file version. Update PACKHORSE first.');
    fkRequire(fkOwn(fkShareKinds,x.kind)&&fkSafeId(x.packageId),'Unrecognised data package');
    fkValidateExchange(x.data,x.kind==='full');return x;
  }
  fkValidateExchange(x,true);
  return {app:fkExchangeApp,schemaVersion:1,kind:'full',packageId:null,createdAt:null,data:x};
}
function fkNormalizeImported(s){
  fkFoodNormalize(s);
  for(const t of s.trips||[]){
    for(const k of ['gear','loadout','dismissedGear','customChecks','removedChecks','segments','activities','terrain'])t[k]=t[k]||[];
    t.checks=t.checks||{};t.tools=t.tools||{};t.loadoutView=t.loadoutView||'Suggested';t.massMethod=t.massMethod||'factory';
    if(t.menu){t.menu.days=t.menu.days||{};t.menu.shopping=t.menu.shopping||{}}
    for(const g of t.loadout){if(g.packed===undefined)g.packed=0;if(!g.placement)g.placement='pack'}
  }
  return s;
}
function fkCopyPlan(pack,local=state){
  const s=clone(local),d=fkNormalizeImported(clone(pack.data)),vehicleMap=new Map(),gearMap=new Map();
  fkFoodNormalize(s);
  const fresh=()=>uid()+uid();
  for(const v of d.vehicles||[]){const id=fresh();vehicleMap.set(v.id,id);s.vehicles.push({...v,id})}
  for(const e of d.equipment||[]){const id=fresh();gearMap.set(e.id,id);const vehicleId=vehicleMap.get(e.vehicleId)||null;s.equipment.push({...e,id,vehicleId,...(!vehicleId&&e.placementType==='Installed in vehicle'?{placementType:'Packable'}:{})})}
  for(const t of d.trips||[]){
    const copy={...t,id:fresh(),vehicleId:vehicleMap.get(t.vehicleId)||'',gear:t.gear.map(id=>gearMap.get(id)).filter(Boolean)};
    copy.loadout=copy.loadout.map(g=>{
      if(g.key.startsWith('inventory:')||g.inventoryItemId){
        const id=gearMap.get(g.inventoryItemId||g.key.slice(10));
        if(id)return {...g,key:'inventory:'+id,inventoryItemId:id};
        const standalone={...g,key:'custom:'+fresh(),source:'custom'};delete standalone.inventoryItemId;return standalone;
      }
      return g;
    });
    copy.dismissedGear=copy.dismissedGear.map(k=>k.startsWith('inventory:')?(gearMap.has(k.slice(10))?'inventory:'+gearMap.get(k.slice(10)):null):k).filter(Boolean);
    delete copy.loadoutUI;delete copy.departureReview;
    // Historical snapshots are archival data, not live inventory references.
    s.trips.push(copy);
  }
  for(const r of d.recipes||[])s.recipes.push({...r,id:fresh()});
  for(const x of d.pantryShopping||[])s.pantryShopping.push({...x,id:fresh()});
  let conflicts=[];
  for(const [key,value] of Object.entries(d.pantry||{})){
    if(fkOwn(s.pantry,key)){if(JSON.stringify(s.pantry[key])!==JSON.stringify(value))conflicts.push(value?.name||key)}
    else s.pantry[key]=value;
  }
  s.categories=[...new Set([...(s.categories||[]),...(d.categories||[]),...(d.equipment||[]).map(e=>e.category).filter(Boolean)])];
  if(pack.packageId)s.importedPackages=[...new Set([...(Array.isArray(s.importedPackages)?s.importedPackages:[]),pack.packageId])];
  return {state:s,conflicts};
}
function fkSharePage(){
  const preview=fkImportPreview;
  const exportCard='<div class="card"><h3>Export or share data</h3><p class="muted">Choose what to send. A trip includes linked vehicles and gear, not unrelated records or historical inventory snapshots. Files may contain personal details and trip locations.</p><div class="field"><label for="fk-share-kind">What to export</label><select id="fk-share-kind" onchange="fkShareSelect()">'+Object.entries(fkShareKinds).map(([k,v])=>`<option value="${k}" ${fkShareType===k?'selected':''}>${v}</option>`).join('')+'</select></div>'+
    (fkShareType==='trip'?'<div class="field"><label for="fk-share-trip">Trip to share</label><select id="fk-share-trip"><option value="">Choose a trip</option>'+state.trips.map(t=>`<option value="${esc(t.id)}" ${t===current()?'selected':''}>${esc(t.name)}</option>`).join('')+'</select></div>':fkShareType==='custom'?fkShareKeys.map(k=>`<label class="check"><input type="checkbox" data-fk-share-key value="${k}"><span>${({trips:'All trips',vehicles:'Garage',equipment:'Inventory',pantry:'Pantry',pantryShopping:'Shopping list',recipes:'Recipes',categories:'Custom categories'})[k]}</span></label>`).join(''):'')+
    '<div class="row">'+button('Download file','fkShareExport(false)','')+button('Share file','fkShareExport(true)')+'</div></div>';
  let importCard='<div class="card"><h3>Import data</h3><p>Open a PACKHORSE exchange file or an older FIELDKIT JSON backup. Review the contents before applying anything.</p>'+button('Choose file',"document.getElementById('import').click()",'')+'</div>';
  if(preview){
    const p=preview.pack,plan=fkCopyPlan(p),duplicate=p.packageId&&state.importedPackages?.includes(p.packageId);
    importCard+='<div class="card"><h3>Import preview</h3><p><strong>'+esc(preview.filename)+'</strong></p><p>'+esc(fkShareKinds[p.kind])+' · '+esc(fkShareSummary(p.data))+'</p>'+
      (p.createdAt?'<p class="muted">Created '+esc(new Date(p.createdAt).toLocaleString('en-AU'))+'</p>':'<p class="muted">Older backup format</p>')+
      (duplicate?'<p class="notice">This exact package has already been imported. Adding it again would create duplicates.</p>':'')+
      '<p>Adding copies preserves your local records; same-name trips, vehicles, gear and recipes may appear as separate copies. Pantry matches retain your local quantities.</p>'+
      (plan.conflicts.length?'<p class="notice">Pantry conflicts (keep local): '+esc(plan.conflicts.join(', '))+'</p>':'')+
      '<div class="row">'+button('Add as copies','fkApplyImport(false)','')+(p.kind==='full'?button('Restore entire backup','fkApplyImport(true)','secondary danger'):'')+button('Cancel','fkImportPreview=null;render()')+'</div></div>';
  }
  return '<h1>Data sharing &amp; backup</h1><p class="muted">Transfer files between devices or people. No account, cloud storage or live synchronisation.</p>'+exportCard+importCard;
}
async function fkPickImport(input){
  const file=input.files?.[0];input.value='';if(!file)return;
  try{
    fkRequire(file.size<=50*1024*1024,'File exceeds 50 MB');
    const pack=fkReadPackage(await file.text());fkImportPreview={pack,filename:file.name};go('Data sharing');
  }catch(e){fkImportPreview=null;alert('Import rejected. No data changed. '+e.message)}
}
async function fkApplyImport(restore){
  if(fkImportBusy||!fkImportPreview)return;
  const p=fkImportPreview.pack;
  if(restore&&p.kind!=='full')return;
  if(!restore&&p.packageId&&state.importedPackages?.includes(p.packageId)&&!confirm('Import the same file again as another copy?'))return;
  if(restore&&!confirm('Replace ALL current device data with this backup? A recovery snapshot will be saved first.'))return;
  if(restore&&prompt('Type RESTORE to confirm replacing all your data:')!=='RESTORE')return;
  fkImportBusy=true;
  const shell=document.querySelector('.shell');if(shell)shell.inert=true;
  try{
    if(!fkDb)throw Error('Local database unavailable. Reconnect/reopen the app before importing; current data is unchanged.');
    while(fkSaveRunning)await new Promise(r=>setTimeout(r,25));
    const original=JSON.stringify(state);
    const next=restore?fkNormalizeImported({...clone(defaults),...clone(p.data)}):fkCopyPlan(p).state;
    next.page='Data sharing';next.tripId=next.trips.some(t=>t.id===next.tripId)?next.tripId:next.trips[0]?.id||'';
    if(!['Overview','Route','Navigation','Checklist','Loadout'].includes(next.tripTab))next.tripTab='Overview';
    await fkSnapshot(state,'before '+(restore?'backup restore':'shared import'));
    if(original!==JSON.stringify(state))throw Error('Data changed during import; please retry.');
    // Prevent an old queued save from overwriting the imported database record.
    fkResetting=true;
    fkSavePending=null;
    await fkPut(fkDb,'current',next);
    fkResetting=false;state=next;fkImportPreview=null;fkFoodEdit=null;render();
    alert(restore?'Backup restored.':'Shared records imported. Existing records kept.');
  }catch(e){alert('Import could not complete: '+e.message)}
  finally{fkResetting=false;fkImportBusy=false;if(shell)shell.inert=false}
}
