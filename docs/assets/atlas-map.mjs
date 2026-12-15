import { named, popular, countryName } from './destinations.mjs';
const coord=({lon,lat})=>[64+(lon-14)*12.75,46+(49-lat)*10.6];
const box=[-2430,-410,4725,1960];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export function createMap(root,choose) {
  const canvas=root.querySelector('#canvas'), pins=canvas.querySelector('#pins'), land=canvas.querySelector('img');
  const list=root.querySelector('#map-list'), nav=root.querySelector('.atlas-nav');
  let w=0,h=0,x=0,y=0,k=1, selected=null, moved=false, gesture=false, frame=0;
  const fingers=new Map(), nodes=new Map();
  
  const update=()=>{if(!frame) frame=requestAnimationFrame(paint);};
  function home(world=false) {
    const center=coord(world?{lon:0,lat:18}:{lon:w<570?79:66,lat:27});
    k=world?Math.min(w/box[2],h/box[3]):Math.min(w/(w<570?1590:1740),h/940);
    x=w/2-center[0]*k; y=h/2-center[1]*k+(world?0:15);
    update();
  }
  function resize(){
    const tw=canvas.clientWidth, th=canvas.clientHeight;
    if(!tw||!th)return;
    const initial=!w||!h;
    x+=(tw-w)/2; y+=(th-h)/2;w=tw;h=th;
    if(initial||(!moved&&!selected))home();else if(selected)show(selected);else update();
  }
  function zoom(factor,px=w/2,py=h/2) {
    const next=clamp(k*factor,Math.min(w/box[2],h/box[3]),9);
    x=px-(px-x)*next/k;y=py-(py-y)*next/k;k=next;moved=true;update();
  }
  function show(item) {
    selected=item;
    if(!item||!w){update();return;}
    const [cx,cy]=coord(item);
    if(!Number.isFinite(cx)||!Number.isFinite(cy))return;
    const width=w>940?w-370:w;
    k=clamp(Math.min(width/1200,h/730),.27,1.8);
    x=width*.52-k*cx;
    y=h*(w>940 ? .48 : .37)-k*cy;
    moved=true;update();
  }
  function itemButton(item,isPin){
    const b=document.createElement('button');b.type='button'; b.className=isPin?'pin':'map-row';
    b.dataset.place=item.id; b.setAttribute('aria-label',item.name);
    const span=document.createElement('span');span.textContent=item.name;b.append(span);
    if(isPin){
      b.dataset.main=String(['china','dagestan'].includes(item.id));
      b.addEventListener('click',e=>{if(!gesture||e.detail===0)choose(item,true);});
    }else{
      const small=document.createElement('small');small.textContent=item.kind==='dagestan'?'Туры «Джами»':item.kind==='city'?countryName(item.country):'Найти туры';b.append(small);
      b.addEventListener('click',()=>{tab(false);choose(item,true);});
    }
    return b;
  }
  const listItems=[...popular.slice(0,6),...Object.values(named).filter(p=>p.kind==='city'),...popular.slice(6)];
  list.querySelector('div').append(...listItems.map(i=>itemButton(i,false)));
  function paint(){
    frame=0;
    if(!w||!h)return;
    x=clamp(x,w*.26-(box[0]+box[2])*k,w*.74-box[0]*k);
    y=clamp(y,h*.26-(box[1]+box[3])*k,h*.74-box[1]*k);
    land.style.transform=`translate3d(${x+box[0]*k}px,${y+box[1]*k}px,0) scale(${k})`;
    const items=selected?[selected,...(selected.country==='CN'?[named.hainan,named.beijing,named.shanghai]:[]),...popular]:popular;
    const taken=[],seen=new Set();
    const controls=[...root.querySelectorAll('.atlas-nav>*,.map-buttons,#map-search,.choice:not([hidden])')];
    const bounds=canvas.getBoundingClientRect();
    for(const c of controls){
      const r=c.getBoundingClientRect();if(r.width&&r.height)taken.push([r.left-bounds.left-5,r.top-bounds.top-5,r.right-bounds.left+5,r.bottom-bounds.top+5]);
    }
    for (const item of items){
      if(seen.has(item.id))continue;
      seen.add(item.id);
      let b=nodes.get(item.id);
      if(!b){ b=itemButton(item,true);pins.append(b);nodes.set(item.id,b); }
      const [cx,cy]=coord(item),px=x+k*cx,py=y+k*cy;
      b.hidden=false;
      b.setAttribute('aria-pressed',String(item.id===selected?.id));
      const sw=b.firstChild.offsetWidth;
      const gap=11;
      const fit=(a,t,z,e)=>a>4&&t>3&&z<w-4&&e<h-3&&!taken.some(r=>r[2]>a&&r[0]<z&&r[3]>t&&r[1]<e);
      const options=[[gap,-15],[-sw-gap,-15],[-sw/2,-42],[-sw/2,13]];
      if(['dagestan','turkey','china'].includes(item.id))options.unshift([-sw/2,-42]);
      const canFit=([dx,dy])=>[Math.min(px-19,px+dx-3),Math.min(py-19,py+dy),Math.max(px+19,px+dx+sw+3),Math.max(py+19,py+dy+30)];
      const off=options.find(o=>fit(...canFit(o)));
      if(!off){b.hidden=true;continue;}
      taken.push(canFit(off));
      b.style.left=px+'px';b.style.top=py+'px';
      b.firstChild.style.left=off[0]+22+'px';b.firstChild.style.top=off[1]+22+'px';
    }
    for(const [id,b] of nodes)if(!seen.has(id))b.hidden=true;
  }
  function tab(isList) {
    list.hidden=!isList;root.classList.toggle('listing',isList);
    canvas.inert=isList;
    for(const t of ['pins','list'])nav.querySelector(`[data-act="${t}"]`).setAttribute('aria-pressed',String((t==='list')===isList));
    if(!isList)resize();
  }
  function action(a){
    if(a==='in'||a==='out')zoom(a==='in'?1.6:.625);
    if(a==='world'){moved=true;home(true);}
    if(a==='pins'||a==='list')tab(a==='list');
  }
  function point(e){const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];}
  const snapshot=()=>{
    const [a,b]=[...fingers.values()];
    if(!b)return [...a,0];
    return [(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])];
  };
  let start;
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    if(!fingers.size){gesture=false;start=point(e);}
    fingers.set(e.pointerId,point(e));
    if(!e.target.closest('.pin'))canvas.setPointerCapture(e.pointerId);
    if(fingers.size>1)gesture=true;
  });
  canvas.addEventListener('pointermove',e=>{
    if(!fingers.has(e.pointerId))return;
    const [ox,oy,oldD]=snapshot(),p=point(e);
    if(!gesture&&Math.hypot(p[0]-start[0],p[1]-start[1])<6)return;
    gesture=true;moved=true;
    if(!canvas.hasPointerCapture(e.pointerId))canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,p);
    const [px,py,d]=snapshot();if(oldD&&d)zoom(d/oldD,ox,oy);
    x+=px-ox;y+=py-oy;update();
  });
  for(const e of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(e,ev=>fingers.delete(ev.pointerId));
  canvas.addEventListener('wheel',e=>{
    if(!root.classList.contains('expanded')&&!e.ctrlKey&&!e.metaKey)return;
    e.preventDefault();zoom(Math.exp(-e.deltaY*.002),...point(e));
  },{passive:false});
  canvas.addEventListener('keydown',e=>{
    if(e.key==='+'||e.key==='-'){e.preventDefault();zoom(e.key==='+'?1.5:1/1.5);return;}
    const move=({ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]})[e.key];
    if(!move)return;e.preventDefault();x+=move[0];y+=move[1];moved=true;update();
  });
  new ResizeObserver(resize).observe(canvas);
  document.fonts.ready.then(update);resize();
  return {show,action,resize,tab,home};
}
