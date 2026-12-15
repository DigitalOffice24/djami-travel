(() => {
  const root = document.querySelector('.album');
  const grid = root.querySelector('.album-grid');
  const items = [...grid.children];
  const filters = root.querySelector('.albums');
  const dialog = root.querySelector('dialog');
  const image = dialog.querySelector('img');
  let visible = items;
  let active = 0;
  filters.hidden=false;
  const count = () => filters.querySelector('span').textContent = visible.length + ' из ' + items.length;
  count();
  filters.querySelectorAll('button').forEach((button,i) => button.onclick=()=>{
    filters.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
    visible=items.filter(f=>i===0 || f.dataset.tag===button.textContent);
    items.forEach(f=>f.hidden=!visible.includes(f));
    visible.forEach((f,j)=>f.dataset.large=String(j%5===0 || j%5===4));
    count();
  });
  let group;
  function show(i,set=visible) {
    group=set;
    active=(i+group.length)%group.length;
    const shot=group[active], target=shot.querySelector('figcaption a');
    const name=shot.querySelector('img').alt;
    image.alt=name;
    image.src=shot.querySelector('[data-shot]').href;
    dialog.querySelector('.zoom-head span').textContent=(active+1)+' / '+group.length;
    dialog.querySelector('strong').textContent=name;
    const link=dialog.querySelector('.zoom-foot a');
    link.href=target.href;
    link.textContent=target.textContent;
    if(!dialog.open)dialog.showModal();
  }
  if (dialog.showModal) items.forEach(f=>f.querySelector('a').onclick=e=>{
    if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    show(visible.indexOf(f));
  });
  dialog.querySelector('.zoom-head button').onclick=()=>dialog.close();
  dialog.querySelectorAll('[data-shift]').forEach(b=>b.onclick=()=>show(active+Number(b.dataset.shift),group));
  dialog.onkeydown=e=>{
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();
      show(active+(e.key==='ArrowRight'?1:-1),group);
    }
  };
  let origin;
  image.ontouchstart=e=>{ origin=e.touches.length===1 ? e.touches[0]:null; };
  image.ontouchend=e=>{
    if(!origin||e.touches.length)return;
    const dx=e.changedTouches[0].clientX-origin.clientX;
    const dy=e.changedTouches[0].clientY-origin.clientY;
    if(Math.abs(dx)>45 && Math.abs(dx)>1.4*Math.abs(dy)) show(active+(dx>0?-1:1),group);
    origin=null;
  };
  image.ontouchcancel=()=>{origin=null;};
  const start=document.getElementById('start-view');
  root.querySelector('.album-title a[href="#goor"]').addEventListener('click',e=>{
    if(!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!start.closest('[hidden]'))start.click();
  });
  root.querySelector('[data-do=compare]').addEventListener('click',()=>{
    show(0,items.filter(item=>item.id.startsWith('watchtower-dawn-')));
  });
  start.onclick=async()=>{
    start.disabled=true;
    const status=start.nextElementSibling;
    status.textContent='Загружаем рельеф…';
    try{
      const { openView } = await import('./relief.mjs');
      await openView(root.querySelector('.relief'));
      status.textContent='';
    }catch{
      status.textContent='Не удалось открыть рельеф. Проверьте подключение и попробуйте ещё раз.';
    }finally{ start.disabled=false; }
  };
})();
