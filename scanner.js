(()=>{
const dialog=$('docScan'),stage=$('cropCanvas'),preview=$('scanPreview'),message=$('scanMessage'),modes=$('scanModes');
let source,points,base,selected,queue=[],replace=-1,drag=-1,originalSrc;
const full=()=>[{x:.01,y:.01},{x:.99,y:.01},{x:.99,y:.99},{x:.01,y:.99}];
function paint(){
 const w=stage.width,h=stage.height,g=stage.getContext('2d');g.drawImage(source,0,0,w,h);
 g.beginPath();g.rect(0,0,w,h);points.forEach((p,i)=>i?g.lineTo(p.x*w,p.y*h):g.moveTo(p.x*w,p.y*h));g.closePath();g.fillStyle='#27152788';g.fill('evenodd');
 g.beginPath();points.forEach((p,i)=>i?g.lineTo(p.x*w,p.y*h):g.moveTo(p.x*w,p.y*h));g.closePath();g.lineWidth=2.4;g.strokeStyle='#f6cc9d';g.stroke();
 points.forEach(p=>{g.beginPath();g.arc(p.x*w,p.y*h,8,0,Math.PI*2);g.fillStyle='#fff';g.fill();g.strokeStyle='#723851';g.stroke()})
}
function pos(e){const r=stage.getBoundingClientRect();return {x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))}}
stage.onpointerdown=e=>{let p=pos(e);drag=points.reduce((best,a,i)=>Math.hypot(a.x-p.x,a.y-p.y)<Math.hypot(points[best].x-p.x,points[best].y-p.y)?i:best,0);stage.setPointerCapture(e.pointerId);points[drag]=p;paint()}
stage.onpointermove=e=>{if(drag>=0){points[drag]=pos(e);paint()}}
stage.onpointerup=stage.onpointercancel=()=>drag=-1;
function cropStage(){stage.hidden=false;preview.hidden=true;modes.hidden=true;$('cropActions').hidden=false;$('previewActions').hidden=true;message.textContent='Drag the four corners to the page edges, then tap Crop & enhance.'}
async function next(){
 if(!queue.length){if(dialog.open)dialog.close();showImages();return}
 const src=queue.shift();source=new Image();source.src=src;originalSrc=src;
 try{await source.decode();if(!dialog.open)dialog.showModal();
 const k=Math.min(1,720/Math.max(source.width,source.height));stage.width=Math.round(source.width*k);stage.height=Math.round(source.height*k);
 const small=document.createElement('canvas'),s=Math.min(1,320/Math.max(source.width,source.height));small.width=Math.round(source.width*s);small.height=Math.round(source.height*s);let g=small.getContext('2d');g.drawImage(source,0,0,small.width,small.height);
 const found=ScanCore.detect(g.getImageData(0,0,small.width,small.height).data,small.width,small.height);points=found||full();cropStage();paint();
 message.textContent=found?'Page edges suggested. Check or drag the corners.':'Adjust the four corners around the page. Automatic detection was uncertain.'
 }catch{message.textContent='Could not open this photo.';next()}
}
window.reviewScans=(arr,i=-1)=>{queue=arr.slice();replace=i;next()}
$('resetCrop').onclick=()=>{points=full();paint()};
$('makeCrop').onclick=()=>{
 $('makeCrop').disabled=true;message.textContent='Correcting perspective…';
 setTimeout(()=>{try{let c=document.createElement('canvas');c.width=source.width;c.height=source.height;let g=c.getContext('2d');g.drawImage(source,0,0);base=ScanCore.rectify(g.getImageData(0,0,c.width,c.height).data,c.width,c.height,points);stage.hidden=true;preview.hidden=false;modes.hidden=false;$('cropActions').hidden=true;$('previewActions').hidden=false;selected='clean';apply();message.textContent='Choose the clearest result for your handwriting.'}catch(e){message.textContent=e.message}finally{$('makeCrop').disabled=false}},30)
}
function apply(){preview.width=base.width;preview.height=base.height;preview.getContext('2d').putImageData(new ImageData(ScanCore.tone(base.data,base.width,base.height,selected),base.width,base.height),0,0);modes.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===selected)))}
modes.onclick=e=>{if(e.target.dataset.mode){selected=e.target.dataset.mode;apply()}}
function finish(src){if(replace>=0){item.images[replace]=src;replace=-1}else item.images.push(src);showImages();statusBox.textContent='Page ready. Save your entry to keep it and back it up.';next()}
$('keepScan').onclick=()=>finish(preview.toDataURL('image/jpeg',.92))
$('keepOriginal').onclick=()=>finish(originalSrc)
$('backCrop').onclick=()=>{cropStage();paint()}
$('skipScan').onclick=()=>{replace=-1;next()}
dialog.oncancel=e=>{e.preventDefault();queue=[];dialog.close();replace=-1;showImages()}
})();
