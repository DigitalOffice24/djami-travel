// Общий справочник для ссылок, карты, заявок и строки подбора.
const places = [
  ['dagestan','Дагестан','RU',42.98,47.50,'/tury-po-dagestanu/','Четыре маршрута с гидами «Джами» на 3, 4, 5 и 7 дней.','dagestan|республика дагестан|даг'],
  ['china','Китай','CN',35.86,104.20,'kitay','Пляжи Хайнаня, дворцы Пекина и набережные Шанхая.','china|кнр'],
  ['turkey','Турция','TR',39,35,'turciya','На выходные в Стамбул или на побережье Антальи.','turkey|türkiye'],
  ['oae','ОАЭ','AE',24.45,54.37,'oae','Дубай, Абу-Даби и Шарджа на берегу Персидского залива.','оаэ|uae|объединенные арабские эмираты|эмираты'],
  ['egypt','Египет','EG',26.82,30.8,'egipet','Пляжи и коралловые рифы Красного моря.','egypt'],
  ['maldives','Мальдивы','MV',3.2,73.2,'maldivy','Выбирайте остров с учётом пляжа и трансфера от аэропорта.','maldives'],
  ['hainan','Хайнань','CN',18.25,109.51,'kitay/haynan','Бухты Саньи на юге острова.','хайнянь|hainan|sanya|санья'],
  ['beijing','Пекин','CN',39.9,116.41,'kitay/pekin','Императорские дворцы и прогулки по старым кварталам.','beijing'],
  ['shanghai','Шанхай','CN',31.22,121.46,'kitay/shanhay','Старый город и вечерний вид на Пудун.','shanghai'],
  ['dubai','Дубай','AE',25.2,55.27,'oae/dubay','Город у моря, от старых рынков до Дубай Марины.','dubai'],
  ['istanbul','Стамбул','TR',41.01,28.98,'turciya/stambul','Паром через Босфор и прогулки по обоим берегам.','istanbul'],
  ['antalya','Анталья','TR',36.9,30.7,'turciya/antalya','Пляжи Средиземного моря и улочки Калеичи.','antalya|анталия'],
  ['sharm','Шарм-эль-Шейх','EG',27.91,34.33,'egipet/sharm-el-sheyh','Курорт у рифов Красного моря.','sharm|шарм эль шейх|шарм'],
  ['makhachkala','Махачкала','RU',42.98,47.50,'/tury-po-dagestanu/','Выберите программу с гидом «Джами» или запросите свой маршрут.','makhachkala'],
  ['derbent','Дербент','RU',42.066,48.288,'/dagestan/derbent/','Прогулка по старому городу и крепости Нарын-Кала с местным гидом.','derbent'],
  ['sulak','Сулакский каньон','RU',43.01,46.83,'/dagestan/sulakskiy-kanon/','Входит в программы на 5 и 7 дней.','сулак|sulak'],
  ['gunib','Гуниб','RU',42.38,46.96,'/dagestan/gunib/','Горные маршруты с гидом «Джами».','gunib'],
  ['khunzakh','Хунзах','RU',42.54,46.71,'/dagestan/hunzah/','Водопады Тобот и Итлятляр.','khunzakh'],
].map(([id,name,country,lat,lon,path,tip,aliases],index)=>({
  id,name,country,lat,lon,tip,aliases:aliases.split('|'),kind:country==='RU'?'dagestan':index<6?'country':'city',
  path:path.startsWith('/')?path:`/tury-za-granicu/${path}/`
}));
export const named = Object.fromEntries(places.map(p=>[p.id,p]));
export const norm = str => String(str||'').trim().toLocaleLowerCase('ru').replace(/ё/g,'е').replace(/[—–-]/g,' ').replace(/\s+/g,' ');
const cn = new Intl.DisplayNames(['ru'], {type:'region'}), en = new Intl.DisplayNames(['en'],{type:'region'});
export const countryName = code => code==='ZA'?'ЮАР':code==='AE'?'ОАЭ':code==='TR'?'Турция':/^[A-Z]{2}$/.test(code)?cn.of(code):'';
const localized = (cc,lat,lon)=>({id:'country-'+cc,name:countryName(cc),country:cc,lat,lon,kind:'country',aliases:[cc,en.of(cc)]});
export const popular = [
  ...places.slice(0,6),localized('TH',14.5,101),localized('JP',36,138),localized('FR',46,2),
  localized('IN',20,78),localized('MA',31.8,-7),localized('ID',-6,115),localized('ZA',-28,25),
  localized('BR',-13,-51),localized('MX',22,-102),localized('US',39,-99),localized('AU',-26,134),
  localized('IT',42.8,12.5),localized('KE',0.4,37),localized('VN',14,108),localized('TJ',38.6,71),
];
const origins = 'Москва|Санкт-Петербург|Екатеринбург|Казань|Махачкала|Новосибирск|Сочи|Самара|Уфа|Краснодар|Минеральные Воды|Нижний Новгород|Владивосток|Тюмень|Пермь|Красноярск|Калининград|Сургут|Омск|Иркутск|Грозный'.split('|');
const aliases = new Map([['спб','Санкт-Петербург'],['питер','Санкт-Петербург'],['мск','Москва']]);
const common = [...places,...popular.slice(6)];
for(const item of common) if(item.kind==='country') item.aliases.push(item.country,en.of(item.country));
let rows=[], countries=[], loading;
export function loadCities(base){
  if (loading) return loading;
  loading = fetch(base+'/assets/city-catalog.bin').then(async r=>{
    if(!r.ok) throw new Error('catalog');
    const buffer=await r.arrayBuffer();
    const res = new Response(buffer);
    rows=await (new Uint8Array(buffer)[0]===31?new Response(res.body.pipeThrough(new DecompressionStream('gzip'))):res).json();
    const codes = new Set(common.filter(p=>p.kind==='country').map(p=>p.country));
    for (const [, ,lat,lon,cc] of rows){
      if(codes.has(cc)||!/^[A-Z]{2}$/.test(cc)) continue;
      codes.add(cc); countries.push(localized(cc,lat,lon));
    }
    return true;
  }).catch(()=>{loading=null; return false;});
  return loading;
}
export function matchPlaces(input,origin=false,limit=8){
  const q=norm(input), hits=[], seen=new Set();
  const add=item=>{
    const key=norm(item.name)+'-'+item.country;
    if(!seen.has(key)){seen.add(key); hits.push(item);}
  };
  if(!q) return origin?origins.slice(0,6).map(name=>({name,country:'RU'})):common.slice(0,6);
  if(origin){
    if(aliases.has(q)) add({name:aliases.get(q),country:'RU'});
    origins.filter(n=>norm(n).startsWith(q)).forEach(name=>add({name,country:'RU'}));
  }else{
    const list=common.concat(countries);
    const keys=item=>[item.name,...item.aliases].map(norm);
    list.filter(item=>keys(item).includes(q)).forEach(add);
    list.filter(item=>keys(item).some(k=>k.startsWith(q))).forEach(add);
  }
  if(q.length>=2 && hits.length<limit){
    for (const [eng,ru,lat,lon,cc,region,alt] of rows){
      if(origin&&cc!=='RU')continue;
      const match=[ru,eng,...(alt||[])].find(t=>t&&t.toLowerCase().replace(/ё/g,'е').replace(/-/g,' ').startsWith(q));
      if(!match)continue;
      const name=/[а-я]/i.test(match)?match:ru||eng;
      const local=cc==='RU'&&region==='17';
      const known=common.find(x=>x.country===cc&&(x.name===name||x.aliases.includes(norm(eng))));
      add(known||{name,country:cc,id:'city-'+cc+'-'+lat+'-'+lon,lat,lon,region,kind:local?'dagestan':'city',
        path:local?'/tury-po-dagestanu/':''});
      if(hits.length>=limit)break;
    }
  }
  return hits.slice(0,limit);
}
