import { named, countryName, loadCities, matchPlaces, norm } from './destinations.mjs';
import { createMap } from './atlas-map.mjs';
import { isDagestanDestination } from './tourvisor-adapter.mjs';
import { mountTourvisor } from './tv-widget.mjs';

const $=q=>document.querySelector(q);
const base=window.DJAMI.base;
const mode=document.body.dataset.variant;
const atlas=$('#atlas'), choice=$('.choice'), finder=$('#finder'), calendar=$('#period');
const destination=$('#destination'), origin=$('#origin'), locator=$('#locator'), date=$('#from-date');
const inquiry=$('#inquiry'), results=$('#results'), widget=$('#widget'), messenger=$('#to-messenger');
const directLink=messenger?.href, offer=$('#inquiry [name=offer]'), comment=$('#inquiry [name=comment]');
const guided=finder.classList.contains('guide-finder');
const ui={place:null, nights:7, expanded:false, unmount:null};
const actions={};
const hint=$('.search-hint');
const groups={china:['hainan','beijing','shanghai'],turkey:['istanbul','antalya'],oae:['dubai'],egypt:['sharm']};
const world=createMap(atlas,select);
const local=()=>isDagestanDestination(ui.place||{});
const bText=txt=>$('.find span').textContent=txt;
const now=new Date();
if(date)date.min=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);
const showDate=()=>date.value?new Date(date.value+'T12:00:00').toLocaleDateString('ru-RU',{day:'numeric',month:'short'}):'';
const nights=()=>ui.nights+' '+(ui.nights===1||ui.nights===21?'ночь':(ui.nights>=2&&ui.nights<=4)||(ui.nights>=22&&ui.nights<=24)?'ночи':'ночей');
function dateText(){
  $('#night-count').textContent=ui.nights;
  $('#when').textContent=date.value?showDate()+' · '+nights():'Любые даты';
}
function setCalendar(open){
  if(!calendar)return;
  calendar.hidden=!open;
  $('[data-act=calendar]').setAttribute('aria-expanded',String(open));dateText();
}
function closeLists(){
  for(const p of document.querySelectorAll('.pick input')){
    p.setAttribute('aria-expanded','false');p.removeAttribute('aria-activedescendant');
    $('#'+p.id+'-hits').hidden=true;
  }
}
function clearWidget(){ui.unmount?.();ui.unmount=null;widget.replaceChildren();}
function clearPlace(){
  clearWidget();ui.place=null;choice.hidden=true;hint.hidden=true;
  bText('Найти туры');world.show(null);
}
function putChoice(onMap){
  if(!ui.place)return;
  const holder=$(onMap?'#map-details':'#short-details');
  holder.append(choice);choice.hidden=false;
}
function link(path,label){
  const a=document.createElement('a');a.href=base+path;a.textContent=label;return a;
}
function select(item,onMap=false){
  clearWidget();ui.place=item;
  destination.value=item.name;locator.value=item.name;
  closeLists();hint.hidden=true;setCalendar(false);bText(local()?'К программам':'Найти туры');
  const name=$('.choice-title');
  name.textContent=item.name;
  if(item.path){name.href=base+item.path;name.textContent+=' ↗';}
  else name.removeAttribute('href');
  $('.choice-info').textContent=item.tip||(local()?'Программы «Джами» с гидом и поездки по вашему маршруту.':
    [item.kind==='city'?countryName(item.country):'', 'Пакетные туры и индивидуальный подбор'].filter(Boolean).join(' · '));
  const target=$('.choice-next');target.replaceChildren();
  if(local()){
    for(const n of [3,4,5,7])target.append(link('/tury-po-dagestanu/#route-'+n,n+(n<5?' дня':' дней')));
  }else{
    for(const id of groups[item.id]||[])target.append(link(named[id].path,named[id].name));
    if(item.path&&!groups[item.id])target.append(link(item.path,'О направлении'));
  }
  $('[data-act=tours]').textContent=local()?'Смотреть маршруты':guided?'Все туры':'Найти туры';
  putChoice(onMap||ui.expanded||mode==='atlas');
  if(onMap||ui.expanded||mode==='atlas'){world.tab(false);world.show(item);}
  if(!onMap&&!ui.expanded){
    requestAnimationFrame(()=>{
      const r=choice.getBoundingClientRect();
      if(r.bottom>innerHeight||r.top<0)choice.scrollIntoView({block:'nearest',behavior:'instant'});
    });
  }
}
function suggestions(input){
  const list=$('#'+input.id+'-hits');
  const start=input===origin;
  let active=-1,hits=[],timer;
  function accept(item){
    input.value=item.name;
    closeLists();input.blur();
    if(start){if(!destination.value)destination.focus();return;}
    select(item,input===locator);
  }
  function render(){
    if(document.activeElement!==input)return;
    active=-1;
    hits=matchPlaces(input.value,start);
    list.replaceChildren();
    for (const [i,item] of hits.entries()){
      const option=document.createElement('button');
      option.type='button';option.id=input.id+'-opt-'+i;option.setAttribute('role','option');
      const name=document.createElement('span'); name.textContent=item.name;
      const hint=document.createElement('small');
      hint.textContent=start?'Россия':item.kind==='dagestan'?'Туры «Джами»':item.kind==='country'?'Страна':countryName(item.country);
      option.append(name,hint);option.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')e.preventDefault();});
      option.addEventListener('click',()=>accept(item));list.append(option);
    }
    if(!hits.length){
      const msg=document.createElement('p');
      msg.textContent=start?'Можно оставить свой город вылета.':'Поискать это направление у туроператоров';
      if(!start&&input.value.trim()){
        const b=document.createElement('button');b.type='button';b.textContent=msg.textContent;
        b.onclick=()=>accept({id:'manual',name:input.value.trim(),kind:'manual'});list.append(b);
      }else list.append(msg);
    }
    list.hidden=false;input.setAttribute('aria-expanded','true');
    if(input!==locator&&list.getBoundingClientRect().bottom>innerHeight&&input.getBoundingClientRect().top>260)list.classList.add('above');
    else list.classList.remove('above');
  }
  input.addEventListener('focus',()=>{
    closeLists();setCalendar(false);render();
    if(input.value)input.select();
    loadCities(base).then(ok=>{if(ok&&!list.hidden&&active<0)render();});
  });
  input.addEventListener('input',()=>{
    if(!start){clearPlace();if(input===locator)destination.value='';else locator.value='';}
    clearTimeout(timer);timer=setTimeout(render,95);
  });
  input.addEventListener('keydown',e=>{
    if(e.key==='Escape'){e.stopPropagation();closeLists();return;}
    if(e.key==='Tab'){closeLists();return;}
    if(e.key==='Enter'&&(input===locator||input===origin||!list.hidden)){
      e.preventDefault();clearTimeout(timer);
      const target=active>=0?hits[active]:matchPlaces(input.value,start)[0];
      if(target)accept(target);
      else if(input.value.trim())accept({id:'manual',kind:'manual',name:input.value.trim()});
    }
    if(!['ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();if(list.hidden)render();if(!hits.length)return;
    active=(active+(e.key==='ArrowDown'?1:-1)+hits.length)%hits.length;
    for(const [i,el] of [...list.children].entries())el.setAttribute('aria-selected',String(i===active));
    input.setAttribute('aria-activedescendant',list.children[active].id);list.children[active].scrollIntoView({block:'nearest'});
  });
}
for(const field of [origin,destination,locator].filter(Boolean))suggestions(field);
const trip=()=>[origin.value.trim()?'Город вылета — '+origin.value.trim():'',date.value?showDate()+' · '+nights():''].filter(Boolean).join(' · ');
function request(){
  const place=ui.place?.name||destination.value.trim();
  if(place!==offer.dataset.place){
    offer.value=place;
    offer.dataset.place=place;
    offer.dispatchEvent(new Event('input',{bubbles:true}));
  }
  if(guided){
    if(!inquiry.open)inquiry.showModal();
    return;
  }
  if(!comment.value||comment.value===comment.dataset.generated){
    comment.value=trip();
    comment.dataset.generated=comment.value;
  }
  const target=new URL(directLink);
  target.searchParams.set('text',['Здравствуйте! Прошу подобрать поездку',place?'— '+place:'',trip()].filter(Boolean).join(' '));
  messenger.href=target.href;
  if(!inquiry.open)inquiry.showModal();
}
function tours(){
  closeLists();setCalendar(false);
  if(date?.value&&!date.validity.valid){setCalendar(true);date.reportValidity();return;}
  if(local()){
    clearWidget();
    const u=new URL(base+'/tury-po-dagestanu/',location.href);
    if(date?.value)u.searchParams.set('date',date.value);
    if(origin?.value.trim())u.searchParams.set('from',origin.value.trim());
    location.assign(u);return;
  }
  const place=ui.place||{};
  clearWidget();
  $('#tour-heading').textContent='Поиск туров';
  if(!results.open)results.showModal();
  results.scrollTop=0;
  ui.unmount=mountTourvisor(widget,{...place,countryName:countryName(place.country),
    origin:origin?.value.trim(),from:date?.value,nights:date?.value?ui.nights:null,
    onStatus:({mode,state,countryMatched})=>{
      results.dataset.mode=mode;
      $('#tour-heading').textContent=state==='ready'&&countryMatched&&place.kind==='country'
        ?'Туры · '+place.name:'Поиск туров';
    }});
}
results.addEventListener('close',clearWidget);
for(const d of document.querySelectorAll('dialog')){
  d.addEventListener('click',e=>{
    if(e.target!==d)return;
    const r=d.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close();
  });
}
finder.addEventListener('submit',async e=>{
  e.preventDefault();closeLists();
  let q=destination.value.trim();
  if(q&&norm(q)!==norm(ui.place?.name)){
    let first=matchPlaces(q)[0];
    if(!first){await loadCities(base);if(q!==destination.value.trim())return;first=matchPlaces(q)[0];}
    select(first||{id:'manual',kind:'manual',name:q});
  }
  tours();
});
const mapDialog=document.createElement('dialog');
mapDialog.className='map-dialog';mapDialog.setAttribute('aria-label','Карта путешествий');
document.body.append(mapDialog);
const marker=document.createComment('atlas');
atlas.before(marker);
function expand(){
  ui.expanded=true;mapDialog.append(atlas);atlas.classList.add('expanded');
  mapDialog.showModal();world.tab(false);putChoice(true);world.resize();
  if(ui.place)world.show(ui.place);
}
mapDialog.addEventListener('close',()=>{
  ui.expanded=false;marker.after(atlas);atlas.classList.remove('expanded');
  putChoice(mode==='atlas');world.tab(false);world.resize();
});
Object.assign(actions,{
  menu:()=>$('#mob-menu').showModal(),
  dismiss:b=>b.closest('dialog').close(),
  request,tours, map:expand,expand,'exit-map':()=>mapDialog.close(),
  calendar:()=>setCalendar(calendar.hidden), apply:()=>date.reportValidity()&&setCalendar(false),
  less:()=>{ui.nights=Math.max(1,ui.nights-1);dateText();},
  more:()=>{ui.nights=Math.min(28,ui.nights+1);dateText();},
  anytime:()=>{date.value='';ui.nights=7;setCalendar(false);},
  clear:()=>{clearPlace();world.home();destination.value=locator.value='';},
  edit:()=>{results.close();if(mapDialog.open)mapDialog.close();requestAnimationFrame(()=>destination.focus());}
});
date?.addEventListener('input',dateText);
document.addEventListener('click',e=>{
  if(e.target.closest('#mob-menu a'))$('#mob-menu').close();
  if(!e.target.closest('.pick'))closeLists();
  if(!e.target.closest('.timing'))setCalendar(false);
  const b=e.target.closest('[data-act]');
  if(!b)return;
  const act=b.dataset.act;if(actions[act])actions[act](b);else world.action(act);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){setCalendar(false);closeLists();}});
if(mode==='search'){
  const target=new URLSearchParams(location.search).get('to');
  if(Object.hasOwn(named,target)){select(named[target]);tours();}
}
if(location.hash==='#map')expand();
