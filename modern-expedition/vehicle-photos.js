/* Garage vehicle photos: resized and kept in the local FIELDKIT record. */
window.fkVehiclePhoto=async function(input,id){
 const file=input.files&&input.files[0];if(!file)return;
 if(!file.type.startsWith('image/')){alert('Choose an image file.');input.value='';return}
 if(file.size>20*1024*1024){alert('Please select a photo under 20 MB.');input.value='';return}
 const vehicle=state.vehicles.find(v=>v.id===id);if(!vehicle)return;
 const previous=vehicle.photoDataUrl;
 try{
  const bitmap=await createImageBitmap(file);
  const max=1100,scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(bitmap.width*scale));
  canvas.height=Math.max(1,Math.round(bitmap.height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
  bitmap.close();
  let data=canvas.toDataURL('image/jpeg',0.75);
  if(data.length>700000){
   const smaller=document.createElement('canvas');const factor=Math.sqrt(600000/data.length);
   smaller.width=Math.max(1,Math.round(canvas.width*factor));smaller.height=Math.max(1,Math.round(canvas.height*factor));
   smaller.getContext('2d').drawImage(canvas,0,0,smaller.width,smaller.height);
   data=smaller.toDataURL('image/jpeg',0.65);
  }
  if(data.length>750000)throw Error('Image is still too large after compression.');
  vehicle.photoDataUrl=data;
  render();
 }catch(err){
  vehicle.photoDataUrl=previous;
  alert('Could not process this photo. Try a JPEG or PNG instead. '+err.message);
  input.value='';
 }
};
window.fkRemoveVehiclePhoto=function(id){
 const vehicle=state.vehicles.find(v=>v.id===id);
 if(!vehicle||!vehicle.photoDataUrl||!confirm('Remove this vehicle photo?'))return;
 delete vehicle.photoDataUrl;render();
};
window.fkToggleVehiclePhotoDisplay=function(id){
 const vehicle=state.vehicles.find(v=>v.id===id);
 if(!vehicle||!vehicle.photoDataUrl)return;
 // Preserve edits to the vehicle specification fields before rebuilding the card.
 for(const [key,prefix] of [['tank','tank'],['gvm','gvm'],['kerb','kerb'],['consumption','econ'],['weighbridgeMass','weigh']]){
  const input=document.getElementById(prefix+id);
  if(input){const raw=input.value;vehicle[key]=raw===''?null:Math.max(0,Number(raw)||0)}
 }
 vehicle.photoDisplay=vehicle.photoDisplay==='background'?'thumbnail':'background';
 render();
};
