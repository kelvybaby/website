places.sort((a,b)=>a.lon-b.lon);
const count=places.length,small=matchMedia('(max-width:740px)'),reduce=matchMedia('(prefers-reduced-motion:reduce)');
const turnSeconds=45, spinUpMs=2000, idleMs=3000;
let manualPause=false;
function delaySpin(ms=idleMs){waitUntil=performance.now()+ms}
const wheel=$('#wheel'),viewer=$('dialog'),play=$('#play');
const path=id=>'photos/'+id+'.webp';
const nameOf=p=>p.city===p.country?p.city:p.city+', '+p.country;
const button=(label,action)=>{
 const b=document.createElement('button');b.ariaLabel=label;b.onclick=action;return b;
};
const marks=[],rows=[];
const featured=button('Open photograph',()=>openAlbum(index));
featured.id='featured';featured.innerHTML='<img alt="">';
$('#stage').append(featured);
const ns='http://www.w3.org/2000/svg';
const frame=document.createElementNS(ns,'svg');
frame.id='frame';
frame.innerHTML='<defs><path id="orbit"/></defs>';
$('#stage').append(frame);
const labels=places.map((p,i)=>{
 const text=document.createElementNS(ns,'text'),link=document.createElementNS(ns,'textPath');
 link.setAttribute('href','#orbit');link.setAttribute('text-anchor','middle');
 link.textContent=p.city.toUpperCase();
 text.append(link);frame.append(text);
 text.onclick=()=>choose(i);
 return link;
});
let perimeter=0;
function fitFrame(){
 const w=frame.clientWidth,h=frame.clientHeight;
 if(!w||!h)return;
 const path=$('#orbit');
 path.setAttribute('d',`M${w/2} 10 H34 Q10 10 10 34 V${h-34} Q10 ${h-10} 34 ${h-10} H${w-34} Q${w-10} ${h-10} ${w-10} ${h-34} V34 Q${w-10} 10 ${w-34} 10 Z`);
 perimeter=path.getTotalLength();
}
new ResizeObserver(fitFrame).observe(frame);
let swipe=null;
frame.onpointerdown=e=>{
 const r=frame.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;
 swipe={x,y,r,base:index,dx:y>r.height/2?1:-1,dy:x>r.width/2?-1:1};
};
frame.onpointermove=e=>{
 if(!swipe)return;
 const d=(swipe.x+swipe.r.left-e.clientX)*swipe.dx+(swipe.y+swipe.r.top-e.clientY)*swipe.dy;
 if(Math.abs(d)<8)return;
 frame.setPointerCapture(e.pointerId);choose(swipe.base+Math.round(d/65));
};
frame.onpointercancel=frame.onpointerup=()=>swipe=null;
let index=Math.max(0,places.findIndex(p=>p.city===startCity)),lon=places[index].lon,lat=23;
let target=null,playing=!reduce.matches,drag=null,velocity=0,hover=-1,held=false,waitUntil=performance.now();
let row=index,photo=0,album=index,previous=-1,last=performance.now(),wheelDrag=null;
const rowGap=(a,b)=>mod(a-b+count/2,count)-count/2;
function nearest(){
 let best=0;
 for(let i=1;i<count;i++)if(Math.abs(wrap(places[i].lon-lon))<Math.abs(wrap(places[best].lon-lon)))best=i;
 return best;
}
function updatePlay(){
 play.classList.toggle('running',playing);
 play.textContent=playing?'Pause':'Spin';
}
function choose(i,linger=true){
 index=mod(i,count);target=index;velocity=0;
 if(linger)delaySpin()
}
function resume(){waitUntil=performance.now()+850;hover=-1;held=false}
play.onclick=()=>{
 playing=!playing;manualPause=!playing;
 target=null;velocity=0;resume();delaySpin(0);updatePlay();
};
reduce.onchange=()=>{
 playing=!reduce.matches&&!manualPause;
 velocity=0;delaySpin(0);updatePlay();
};
updatePlay();
function showPhoto(i){
 const p=places[album];photo=mod(i,p.photos.length);
 $('#large').src=path(p.photos[photo]);$('#large').alt=p.city+' photograph '+(photo+1);
 $('#label').textContent=nameOf(p);
 $('output').textContent=(photo+1)+' / '+p.photos.length;
 $('#pager').hidden=p.photos.length<2;
}
function openAlbum(i,j=0){
 album=i;choose(i,false);showPhoto(j);viewer.showModal();
}
$('#pager').firstElementChild.onclick=()=>showPhoto(photo-1);
$('#pager').lastElementChild.onclick=()=>showPhoto(photo+1);
$('#close').onclick=()=>viewer.close();
viewer.onclick=e=>{if(e.target===viewer)viewer.close()};
viewer.onclose=resume;
$('#title').onclick=$('#open').onclick=()=>openAlbum(index);
let swipeX;
$('#large').onpointerdown=e=>{swipeX=e.clientX;e.target.setPointerCapture(e.pointerId)};
$('#large').onpointerup=e=>{const shift=swipeX-e.clientX;if(Math.abs(shift)>30)showPhoto(photo+Math.sign(shift))};
places.forEach((p,i)=>{
 const h=document.createElement('h2');h.textContent=nameOf(p);
 const section=document.createElement('section');$('#gallery').append(h,section);
 p.photos.forEach((id,j)=>{
  const b=button('View '+p.city+' photo '+(j+1),()=>openAlbum(i,j));
  b.innerHTML='<img loading="lazy" alt="" src="'+path(id)+'">';section.append(b);
 });
 const el=document.createElement('div');el.className='marker';
 const dot=button(p.city,()=>openAlbum(i)),thumb=button('View '+p.city,()=>openAlbum(i)),line=document.createElement('div');
 dot.className='dot';thumb.className='thumb';line.className='line';
 thumb.innerHTML='<img alt="" draggable="false" src="'+path(p.photos[0])+'">';
 el.append(line,dot,thumb);$('#markers').append(el);
 for(const btn of [dot,thumb]){
  // A rotating photo passing under an idle cursor must not stop the globe.
  btn.onpointermove=e=>{
   if(e.pointerType==='mouse'&&!drag&&!held&&(e.movementX||e.movementY)){
    hover=i;velocity=0;
   }
  };
  btn.onpointerleave=()=>{if(hover===i){hover=-1;waitUntil=performance.now()+450}};
 }
 marks.push({el,dot,thumb,line});
 const b=button(p.city,()=>openAlbum(i));b.textContent=p.city;b.className='place';
 b.onpointermove=e=>{
  if(e.pointerType==='mouse'&&!wheelDrag&&!small.matches&&hover!==i&&performance.now()-lastScroll>250){
   held=true;hover=i;choose(i,false);
  }
 };
 b.onfocus=()=>{if(b.matches(':focus-visible'))choose(i)};
 wheel.append(b);rows.push(b);
});
if(sample)$('footer').textContent='Sample photographs · Unsplash';
function info(){
 if(previous===index)return;
 previous=index;const p=places[index];
 featured.firstChild.src=path(p.photos[0]);
 featured.ariaLabel='Open '+p.city+' album';
 $('#coordinates').textContent=Math.abs(p.lat).toFixed(2)+'°'+(p.lat<0?'S':'N')+'  '+Math.abs(p.lon).toFixed(2)+'°'+(p.lon<0?'W':'E');
 $('#title').textContent=nameOf(p);
 $('#open').textContent='View '+p.photos.length+' photo'+(p.photos.length===1?'':'s');
}
function drawRows(){
 rows.forEach((b,i)=>{
  const d=rowGap(i,row),a=Math.abs(d),mobile=small.matches;
  if(mobile){
   const distance=d*Math.min(perimeter/count,117);
   labels[i].setAttribute('startOffset',perimeter/2+distance);
   labels[i].parentNode.classList.toggle('active',i===index);
   labels[i].parentNode.style.opacity=clamp((perimeter/2-Math.abs(distance)-25)/60,0,1);
   return;
  }
  b.style.transform='translateY(calc(-50% + '+(151*Math.sin(d*.30))+'px)) scaleY('+Math.max(.12,Math.cos(d*.30))+')';
  b.style.opacity=clamp(1-Math.pow(a/5,2),0,1);
  b.classList.toggle('active',i===index);
 });
}
// Put previews outside their pins. The offsets remain stable as the globe turns.
const bearings={'Seoul':-2.1,'Tokyo':-.56,'Hong Kong':.32,'Singapore':1.58,'Bangkok':2.97,'Sydney':-.52,'Paris':-2.6,'Rome':-.1,'New York':-.65,'San Francisco':-2.25};
function drawPins(size){
 const radius=size/2;
 places.forEach((p,i)=>{
  const {el,thumb,line}=marks[i],[x,y,z]=project(p,lon,lat);
  el.hidden=z<0;if(el.hidden)return;
  const hot=hover===i||((held||!playing||small.matches||target!==null||performance.now()<waitUntil)&&index===i&&hover<0&&!drag);
  const angle=bearings[p.city]??(i*2.4);
  const width=clamp(size*.164,60,122),height=width*.67;
  const factor=hot?1.52:1;
  let dx=Math.cos(angle)*width*.86*factor,dy=Math.sin(angle)*height*.97*factor;
  if(hot&&hover===i&&!held){dx/=factor;dy/=factor}
  el.style.transform='translate('+radius*(1+x)+'px,'+radius*(1+y)+'px)';
  el.style.opacity=clamp(z*7,0,1);
  el.style.zIndex=hot?30:Math.round(z*20);
  el.classList.toggle('hot',hot);
  const show=!small.matches&&(hot||z>.13);
  thumb.hidden=line.hidden=!show;
  if(!show)return;
  const scale=hot?((hover===i&&!held)?1.48:1.85):1;
  thumb.style.width=width+'px';thumb.style.height=height+'px';
  thumb.style.left=dx-width/2+'px';thumb.style.top=dy-height/2+'px';
  thumb.style.scale=scale;
  line.style.width=Math.hypot(dx,dy)+'px';
  line.style.transform='rotate('+Math.atan2(dy,dx)+'rad)';
 });
}
let lastPaint;
function tick(now){
 const dt=Math.min(.05,(now-last)/1000);last=now;
 if(!viewer.open&&!$('#atlas').hidden){
  if(!drag&&!swipe&&!wheelDrag){
   if(target!==null){
    const d=wrap(places[target].lon-lon),m=reduce.matches?1:1-Math.exp(-dt*6);
    lon+=d*m;lat+=(23-lat)*m;
    if(Math.abs(d)<.08&&Math.abs(lat-23)<.08)target=null;
   }else if(Math.abs(velocity)>.4){
    lon+=velocity*dt;velocity*=Math.exp(-dt*5);
    if(Math.abs(velocity)<=.4&&small.matches)choose(nearest());
   }else if(playing&&!held&&hover<0&&now>waitUntil){
    const t=clamp((now-waitUntil)/spinUpMs,0,1);
    const ease=t*t*(3-2*t);
    lon+=dt*(360/turnSeconds)*ease;
    lat+=(23-lat)*(1-Math.exp(-dt*ease));
   }
  }
  if(target===null)index=hover>=0?hover:nearest();
  if(held){
   const delta=wheelOffset*(reduce.matches?1:1-Math.exp(-dt*15));
   row+=delta;wheelOffset-=delta;
  }else{
   wheelOffset=0;
   // Interpolate between consecutive meridians so the drum keeps moving
   // during wide ocean crossings and turns smoothly through the dateline.
   let goal=index;
   if(!small.matches&&target===null&&hover<0&&(playing||drag||Math.abs(velocity)>.4)){
    const east=places.findIndex(p=>p.lon>wrap(lon)),west=mod(east<0?count-1:east-1,count);
    const span=mod(places[mod(west+1,count)].lon-places[west].lon,360)||360;
    goal=west+mod(lon-places[west].lon,360)/span;
   }
   row+=rowGap(goal,row)*(reduce.matches?1:1-Math.exp(-dt*7));
  }
  const size=sphere.clientWidth;
  const key=[lon,lat,size,devicePixelRatio].join(',');
  if(!lastPaint||key!==lastPaint.key||lastPaint.paint!==paint){
   paint(lon,lat,size);lastPaint={key,paint};
  }
  drawPins(size);drawRows();info();
 }
 requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
sphere.onpointerdown=e=>{
 if(!e.isPrimary)return;
 sphere.setPointerCapture(e.pointerId);
 drag={x:e.clientX,y:e.clientY,t:performance.now()};target=null;velocity=0;
 resume();
};
sphere.onpointermove=e=>{
 if(!drag||!e.isPrimary)return;
 const k=132/sphere.clientWidth,dx=(drag.x-e.clientX)*k,now=performance.now();
 lon+=dx;lat=clamp(lat+(e.clientY-drag.y)*k,-85,85);
 velocity=clamp(dx*1000/Math.max(9,now-drag.t),-260,260);
 drag={x:e.clientX,y:e.clientY,t:now};
};
sphere.onlostpointercapture=()=>{
 if(!drag)return;
 if(performance.now()-drag.t>95||reduce.matches)velocity=0;
 drag=null;delaySpin();if(small.matches&&!velocity)choose(nearest());
};
wheel.onpointerleave=()=>{if(!wheelDrag)resume()};
let lastScroll=-Infinity,wheelOffset=0;
$('#atlas').onwheel=e=>{
 if(e.ctrlKey)return;e.preventDefault();
 const d=Math.abs(e.deltaY)>Math.abs(e.deltaX)?e.deltaY:e.deltaX;
 if(Math.abs(d)<2||performance.now()-lastScroll<150)return;
 lastScroll=performance.now();
 if(held){wheelOffset+=Math.sign(d);hover=mod(index+Math.sign(d),count);choose(hover,false)}
 else choose(index+Math.sign(d));
};
wheel.onpointerdown=e=>{wheelDrag={start:small.matches?e.clientX:e.clientY,base:index}};
wheel.onpointermove=e=>{
 if(!wheelDrag)return;
 const d=wheelDrag.start-(small.matches?e.clientX:e.clientY);
 if(Math.abs(d)<9&&!wheel.hasPointerCapture(e.pointerId))return;
 wheel.setPointerCapture(e.pointerId);hover=-1;held=false;
 choose(wheelDrag.base+Math.round(d/(small.matches?80:34)));
};
wheel.onpointerup=wheel.onpointercancel=()=>wheelDrag=null;
function mode(grid){
 $('#gallery').hidden=!grid;$('#atlas').hidden=grid;
 $('#globeTab').ariaPressed=String(!grid);$('#galleryTab').ariaPressed=String(grid);resume();
}
$('#globeTab').onclick=()=>mode(false);$('#galleryTab').onclick=()=>mode(true);
document.onkeydown=e=>{
 if(e.metaKey||e.ctrlKey||e.altKey)return;
 const d=({ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1})[e.key];if(!d)return;
 if(viewer.open)showPhoto(photo+d);
 else if(!$('#atlas').hidden){resume();choose(index+d)}
};
small.onchange=()=>{resume();choose(index,false)};
