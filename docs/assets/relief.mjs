// Terrain sightlines from a single viewpoint. All distances and camera heights in metres.
// No photographic textures. Colour, shadows and atmosphere are illustrative.
const rad = Math.PI/180, side = 321, levels = [30,90,200];
const clamp=(v,lo=0,hi=1)=>Math.max(lo,Math.min(hi,v));
const mix=(a,b,u)=>a+(b-a)*u;
const wrap=d=>((d%360)+360)%360;
let resume;
function terrain(data) {
  if(data.length!==side*side*3) throw new Error('Grid size');
  function height(e,n,k) {
    const x=160+e/levels[k], y=160-n/levels[k], i=x|0, j=y|0;
    const p=(k*side+j)*side+i;
    return mix(mix(data[p],data[p+1],x-i), mix(data[p+side],data[p+side+1],x-i),y-j);
  }
  return function landscape(high) {
    const origin=height(0,0,0)+(high?1050:42);
    const width=3600, h=1230, horizon=440, scale=width/(2*Math.PI);
    const buffer=document.createElement('canvas');
    buffer.width=width; buffer.height=h;
    const ctx=buffer.getContext('2d'), area=ctx.createImageData(width,h), rgba=area.data;
    // Render a cylinder once per eye level. Pointer moves only change the camera.
    for(let col=0;col<width;col++) {
      const a=col/scale, east=Math.sin(a), north=Math.cos(a);
      const sun=Math.max(0,Math.cos(a-1.77));
      let floor=h;
      for(let r=16;r<=30000;r+=r<1200?7:r<4500?16:r<13000?42:90) {
        const k=r<4480?0:r<13300?1:2;
        const e=r*east, n=r*north;
        let z=height(e,n,k);
        if(k===0 && r>4000)z=mix(z,height(e,n,1),(r-4000)/480);
        if(k===1 && r>11900)z=mix(z,height(e,n,2),(r-11900)/1400);
        const top=Math.max(0,Math.round(horizon+(origin-z+r*r/12742000)*scale/r));
        if(top>=floor)continue;
        const d=levels[k]*.72;
        const dx=(height(e+d,n,k)-height(e-d,n,k))/(2*d);
        const dy=(height(e,n+d,k)-height(e,n-d,k))/(2*d);
        const slope=Math.hypot(dx,dy);
        const light=clamp((.39-dx*.88+dy*.27)/Math.sqrt(1+slope*slope));
        const ridge=clamp((z-1470)/1500+slope*.48);
        const snow=clamp((z-2780)/380-slope*.44);
        const haze=1-Math.exp(-r*(.000073+.000036*sun));
        const glow=clamp((light-.43)*2);
        const red=mix(mix(25+44*ridge+light*141+glow*28,204+light*47,snow),212+42*sun,haze);
        const green=mix(mix(57+17*ridge+light*106+glow*13,208+light*41,snow),211+13*sun,haze);
        const blue=mix(mix(62+15*ridge+light*42,215+light*32,snow),201-7*sun,haze);
        for(let y=top;y<floor;y++){
          const p=4*(y*width+col);
          rgba[p]=red; rgba[p+1]=green; rgba[p+2]=blue; rgba[p+3]=255;
        }
        floor=top;
      }
      for(let y=0;y<floor;y++){
        const q=clamp(y/horizon), p=4*(y*width+col), glow=Math.pow(sun,10)*q;
        rgba[p]=mix(62,247,q)+glow*45; rgba[p+1]=mix(128,226,q)+glow*10;
        rgba[p+2]=mix(157,197,q)-glow*15; rgba[p+3]=255;
      }
    }
    ctx.putImageData(area,0,0);
    return buffer;
  };
}

export async function openView(container) {
  if(resume)return resume();
  const canvas=container.querySelector('canvas'), ctx=canvas.getContext('2d');
  const panel=container.querySelector('.view-tools'), poster=container.querySelector('.poster');
  const status=panel.querySelector('output'), highBtn=panel.querySelector('[data-do="high"]');
  const response=await fetch(container.dataset.grid);
  if(!response.ok||!ctx)throw new Error('Terrain not available');
  const landscape=terrain(new Uint16Array(await response.arrayBuffer()));
  const cache=[landscape(false)];
  let yaw=87, high=0, zoom=1, tilt=0, pending=0, fov=85;
  const points=new Map();
  // Draw one vertical strip per screen column with rectilinear perspective.
  function draw(){
    pending=0;
    if(canvas.hidden)return;
    const image=cache[high];
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const density=Math.min(window.devicePixelRatio||1,1760/w,1200/h);
    const W=Math.round(w*density),H=Math.round(h*density);
    if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H;}
    fov=clamp(Math.min(72*w/h,2*Math.atan(.98*w/h)/rad),25,105)/zoom;
    const focal=W/(2*Math.tan(fov*rad/2)), center=H*(high?.24:.47)+tilt*H;
    const origin=clamp(center,Math.max(H-788*focal/573,-H),438*focal/573);
    for(let x=0;x<W;x++){
      const bearing=Math.atan((x-W/2)/focal), step=573*Math.cos(bearing)/focal;
      const sx=wrap(yaw+bearing/rad)*10;
      ctx.drawImage(image,Math.min(3599,sx),clamp(440-origin*step,0,1229),1,Math.min(H*step,1229),x,0,1,H);
    }
    const heading=wrap(Math.round(yaw));
    status.textContent=['С','СВ','В','ЮВ','Ю','ЮЗ','З','СЗ'][Math.round(heading/45)%8]+'  '+heading+'°';
  }
  function schedule(){if(!pending)pending=requestAnimationFrame(draw);}
  function toggleFull(state){
    container.classList.toggle('view-full',state);
    const action=panel.querySelector('[data-do="full"]');
    action.setAttribute('aria-label',state?'Свернуть':'Развернуть на весь экран');
    action.textContent=state?'↙':'⤢'; schedule();
  }
  const actions={
    left:()=>yaw-=22.5, right:()=>yaw+=22.5, in:()=>zoom=clamp(zoom*1.3,1,3.5),
    out:()=>zoom=clamp(zoom/1.3,1,3.5),up:()=>tilt=clamp(tilt+.11,-.53,.36),
    down:()=>tilt=clamp(tilt-.11,-.53,.36),
    high:()=>{high=1-high;tilt=0;cache[high]??=landscape(true);highBtn.textContent=high?'К склону':'Вид сверху';},
    full:()=>toggleFull(!container.classList.contains('view-full')),
    close:()=>{toggleFull(false);panel.hidden=canvas.hidden=true;poster.hidden=false;poster.querySelector('button').focus({preventScroll:true});}
  };
  panel.querySelectorAll('button:not([data-do=compare])').forEach(b=>b.onclick=()=>{actions[b.dataset.do]();schedule();});
  container.addEventListener('keydown',e=>{
    const key={ArrowLeft:'left',ArrowRight:'right',ArrowDown:'down',ArrowUp:'up','+':'in','=':'in','-':'out',Escape:container.classList.contains('view-full')?'full':'close'}[e.key];
    if(key&&!canvas.hidden){e.preventDefault();actions[key]();schedule();}
    if(e.key==='Tab'&&container.classList.contains('view-full')){
      const end=panel.querySelector('[data-do="in"]');
      if(e.shiftKey&&e.target===canvas){e.preventDefault();end.focus();}
      if(!e.shiftKey&&e.target===end){e.preventDefault();canvas.focus();}
    }
  });
  const distance=()=>{const [a,b]=points.values();return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);};
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);points.set(e.pointerId,e);};
  canvas.onpointermove=e=>{
    const prev=points.get(e.pointerId);
    if(!prev)return;
    const before=points.size===2?distance():0;
    points.set(e.pointerId,e);
    if(before)zoom=clamp(zoom*distance()/before,1,3.5);
    else{
      yaw-=(e.clientX-prev.clientX)*fov/canvas.clientWidth;
      tilt=clamp(tilt+(e.clientY-prev.clientY)/canvas.clientHeight,-.53,.36);
    }
    schedule();
  };
  canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=e=>points.delete(e.pointerId);
  new ResizeObserver(schedule).observe(canvas);
  resume=()=>{poster.hidden=true;panel.hidden=canvas.hidden=false;draw();
    canvas.focus({preventScroll:true});
    const rect=canvas.getBoundingClientRect();
    if(rect.top<0||rect.bottom>innerHeight)canvas.scrollIntoView({block:'center'});};
  resume();
}
