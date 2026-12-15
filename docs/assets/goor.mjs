// A perspective camera inside the sphere. The forward-facing plane is the
// unmodified archive photograph. Off-axis views use the disclosed AI panorama.
// All textures and rendering stay in the visitor's browser.
const here=document.querySelector('.sphere');
const image=here.querySelector('.g-photo img');
const screen=here.querySelector('canvas');
const caption=here.querySelector('.g-label');
const hint=document.querySelector('.g-hint span');
const tools=here.querySelector('.g-buttons');
const nav=here.querySelector('.g-nav');
const button=op=>here.querySelector('[data-op='+op+']');
const deg=Math.PI/180;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
let yaw=0,pitch=0,zoom=1,width,height,scale,frame=0,view,photo=false;
const pointers=new Map();
function resize(){
  width=here.clientWidth;height=here.clientHeight;
  render();
}
function home(){
  yaw=width<780?-19:-3;
  pitch=width<720?2:0;
  zoom=1;
}
function render(){
  if(!frame)frame=requestAnimationFrame(()=>{
    frame=0;
    if(!view||photo)return;
    const density=Math.min(window.devicePixelRatio||1,2400/width,1650/height);
    if(screen.width!==Math.round(width*density))screen.width=Math.round(width*density);
    if(screen.height!==Math.round(height*density))screen.height=Math.round(height*density);
    // Keep a natural standing view on wide and tall displays.
    scale=Math.max(width/1.75,height/1.23)*zoom;
    view(yaw*deg,pitch*deg,width/scale,height/scale);
    button('out').disabled=zoom<=.77;
    button('zoom').disabled=zoom>=2.4;
  });
}
function change(x,y,factor=1){
  yaw=(yaw+x+540)%360-180;pitch=clamp(pitch+y,-85,86);
  zoom=clamp(zoom*factor,.77,2.4);render();
}
function label(el,t){el.setAttribute('aria-label',t);el.title=t;}
function showPhoto(){
  screen.hidden=photo;nav.hidden=photo;
  here.classList.toggle('original',photo);
  caption.textContent=photo?'Фото «Джами»':'360° · ИИ-реконструкция';
  const switcher=button('photo');
  switcher.querySelector('span').textContent=photo?'360°':'Фото';
  label(switcher,photo?'Вернуться к панораме':'Показать исходный снимок');
  hint.textContent=photo?'Фото из архива «Джами» · 27 апреля 2025 года':'Проведите по панораме, чтобы осмотреться. Кнопка «Фото» откроет исходный кадр.';
  render();
}
function full(){
  const expanded=here.classList.toggle('is-full');
  label(button('full'),expanded?'Свернуть':'Во весь экран');
  if(expanded){
    document.querySelectorAll('body > :not(main,script),main > :not(.g-tour),.g-tour > :not(.sphere)').forEach(el=>{
      if(!el.inert){el.inert=true;el.dataset.gMuted='';}
    });
  }else{
    document.querySelectorAll('[data-g-muted]').forEach(el=>{el.inert=false;delete el.dataset.gMuted;});
    here.scrollIntoView({block:'center'});
  }
  resize();
  (photo?button('full'):screen).focus({preventScroll:true});
}
const commands={left:()=>change(-27,0),right:()=>change(27,0),zoom:()=>change(0,0,1.24),
  out:()=>change(0,0,1/1.24),reset:()=>{home();render();},full,photo:()=>{photo=!photo;showPhoto();}};

function controls(){
  here.querySelectorAll('[data-op]').forEach(b=>{b.onclick=commands[b.dataset.op];});
  here.onkeydown=e=>{
    if(e.key==='Escape'&&here.classList.contains('is-full')){full();return;}
    if(photo||e.ctrlKey||e.metaKey||e.altKey)return;
    const fn={ArrowLeft:()=>change(-6,0),ArrowRight:()=>change(6,0),
      ArrowUp:()=>change(0,6),ArrowDown:()=>change(0,-6),
      Home:commands.reset,'+':commands.zoom,'=':commands.zoom,'-':commands.out}[e.key];
    if(fn){e.preventDefault();fn();}
  };
  function drag(){
    const [a,b]=pointers.values();
    return b?[(a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)]
      :[a.clientX,a.clientY,0];
  }
  screen.onpointerdown=e=>{
    if(e.button!==0)return;
    screen.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,e);
  };
  screen.onpointermove=e=>{
    if(!pointers.has(e.pointerId))return;
    const [x,y,d]=drag();
    pointers.set(e.pointerId,e);
    const [cx,cy,cd]=drag();
    change((x-cx)/scale/deg,(cy-y)/scale/deg,d&&cd?cd/d:1);
  };
  screen.onpointerup=screen.onpointercancel=screen.onlostpointercapture=e=>pointers.delete(e.pointerId);
  screen.onwheel=e=>{
    if(!here.classList.contains('is-full')||e.ctrlKey||e.metaKey)return;
    e.preventDefault();change(0,0,Math.exp(-clamp(e.deltaY,-100,100)*.0025));
  };
  screen.ondblclick=commands.reset;
  new ResizeObserver(resize).observe(here);
}

// The camera casts one normalized ray per pixel, including overhead and underfoot.
// Calibrate the projected photo against the ridges and sun in this specific sphere.
const vertex=`attribute vec2 position;
varying vec2 screenPos;
void main(){ screenPos=position;gl_Position=vec4(position,0.,1.); }`;
const fragment=`precision highp float;
varying vec2 screenPos;
uniform vec2 size;
uniform vec2 rotation;
uniform sampler2D archive;
uniform sampler2D panorama;
const float deg=57.295779513;
vec3 worldRay(){
  vec3 d=normalize(vec3(screenPos*size*.5,1.));
  vec2 c=cos(rotation),s=sin(rotation);
  d.yz=mat2(c.y,-s.y,s.y,c.y)*d.yz;
  d.xz=mat2(c.x,-s.x,s.x,c.x)*d.xz;
  return d;
}
vec3 sphere(float x, float y){
  // Close the back meridian across a short stretch of empty hillside.
  float u=mod(x,1734.);
  float seam=1.-smoothstep(70.,86.,abs(y-443.)/4.93);
  float ridge=exp(-pow(abs(y-372.)/80.,2.));
  float edge=1.-smoothstep(0.,96.,min(u,1734.-u));
  float leftY=y+(u<867.?-9.:8.)*ridge*edge;
  vec3 a=texture2D(panorama,vec2(u/1774.,leftY/887.)).rgb;
  if(u<40.){
    vec3 b=texture2D(panorama,vec2((1734.+u)/1774.,(y+8.*ridge)/887.)).rgb;
    a=mix(b,a,smoothstep(0.,40.,u));
  }
  return mix(texture2D(panorama,vec2(.55,y<444.?.006:.994)).rgb,a,seam);
}
void main(){
  vec3 d=worldRay();
  float az=atan(d.x,d.z)*deg;
  float el=asin(clamp(d.y,-1.,1.))*deg;
  vec2 q=vec2(.5)+vec2(d.x/1.5652,-d.y/.8811)/max(.02,d.z);
  vec2 margin=min(q,vec2(1.)-q);
  float weight=step(.01,d.z)*smoothstep(.001,.052,margin.x)*smoothstep(.001,.082,margin.y);
  vec3 photo=texture2D(archive,q).rgb;
  if(weight>.9999){gl_FragColor=vec4(photo,1.);return;}
  // The two directions have slightly different focal lengths. The longitude
  // outside the source frame spans the rest of the physical 360 degree circle.
  float outer=(1734.-655.)/(360.-76.);
  float x=az<0.?650.+(az+38.)*outer:1305.+(az-38.)*outer;
  float nearX=650.+q.x*655.;
  float nearY=280.+336.*q.y+14.*q.x;
  float y=443.5-el*4.928;
  float horizontal=1.-smoothstep(36.,40.,abs(az));
  x=mix(x,nearX,horizontal);
  float pitchScale=1.+.47*smoothstep(0.,42.,abs(az));
  float surroundY=443.5-el*4.93*pitchScale;
  float closeY=mix(nearY,surroundY,smoothstep(36.,43.,abs(az)));
  y=mix(y,closeY,(1.-smoothstep(40.,65.,abs(az)))*(1.-smoothstep(20.,61.,abs(el))));
  vec3 far=sphere(x,y);
  float sunward=smoothstep(-30.,42.,az);
  float overhead=smoothstep(5.,24.,el);
  float local=1.-smoothstep(33.,74.,abs(az));
  far+=local*overhead*vec3(-.15,-.14,-.125)*(1.-sunward);
  far+=local*(1.-overhead)*vec3(.015,.035,.075)*(1.-sunward);
  gl_FragColor=vec4(mix(far,photo,weight),1.);
}`;

function shaderView(gl,pano){
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error('Sphere shader could not be linked');
  gl.useProgram(program);
  const pos=gl.getAttribLocation(program,'position');
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
  for(const [slot,key,source] of [[0,'archive',image],[1,'panorama',pano]]){
    gl.activeTexture(gl.TEXTURE0+slot);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
    gl.uniform1i(gl.getUniformLocation(program,key),slot);
  }
  const rotation=gl.getUniformLocation(program,'rotation'),size=gl.getUniformLocation(program,'size');
  return (y,p,w,h)=>{
    gl.viewport(0,0,screen.width,screen.height);
    gl.uniform2f(rotation,y,p);gl.uniform2f(size,w,h);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}

// Without WebGL the cylinder can still be rotated with the same controls.
function cylinderView(pano) {
  const ctx=screen.getContext('2d');
  return (az,el,w,h)=>{
    const f=screen.width/w;
    const center=Math.max(0,Math.min(pano.height-1,pano.height*.5+el*pano.width/(2*Math.PI)));
    const span=Math.min(pano.height,pano.height*h/Math.PI);
    const top=clamp(pano.height-center-span*.5,0,pano.height-span);
    for(let i=0;i<screen.width;i++){
      const bearing=az+Math.atan((i-screen.width/2)/f);
      const x=((.54+bearing/(2*Math.PI))%1+1)%1*(pano.width-40);
      ctx.drawImage(pano,x,top,1,span,i,0,1,screen.height);
    }
  };
}

async function start(){
  const pano=new Image();
  pano.src=here.dataset.sphere;
  await Promise.all([pano.decode(),image.decode()]);
  const gl=screen.getContext('webgl',{alpha:false,antialias:false,preserveDrawingBuffer:true});
  view=gl?shaderView(gl,pano):cylinderView(pano);
  screen.addEventListener('webglcontextlost',e=>{
    e.preventDefault();screen.hidden=true;tools.hidden=nav.hidden=true;
    caption.textContent='Фото «Джами»';
    hint.textContent='Восстанавливаем панораму…';
  });
  screen.addEventListener('webglcontextrestored',()=>{
    view=shaderView(gl,pano);tools.hidden=false;showPhoto();resize();
  });
  controls();resize();home();
  tools.hidden=false;showPhoto();
}
start().catch(()=>{
  screen.hidden=tools.hidden=nav.hidden=true;
  caption.textContent='Фото «Джами»';
  hint.textContent='Круговой обзор не загрузился. Здесь показана фотография из поездки.';
});
