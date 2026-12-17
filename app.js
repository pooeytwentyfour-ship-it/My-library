const $=id=>document.getElementById(id), F=['title','author','isbn','status','shelf','lent','lentOn','notes','cover'];
let books=[], editing=null, cover='', scanner=null;
const say=t=>$('msg').textContent=t;
const today=()=>{const d=new Date();return new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10)};
function bump(n){try{localStorage.setItem('unsaved',n?(+localStorage.getItem('unsaved')||0)+n:0)}catch(e){}}
// IndexedDB holds far more than localStorage, which matters once cover photos are stored
const db=new Promise((ok,no)=>{const r=indexedDB.open('library',1);r.onupgradeneeded=()=>r.result.createObjectStore('s');r.onsuccess=()=>ok(r.result);r.onerror=no});
async function load(){try{const d=await db;const v=await new Promise((ok,no)=>{const r=d.transaction('s').objectStore('s').get('books');r.onsuccess=()=>ok(r.result);r.onerror=no});
 books=v||JSON.parse(localStorage.getItem('books'))||[];render()}catch(e){say('Could not read saved books. Do not add any; close and reopen.')}}
async function save(){const fail=()=>alert('Could not save. Back up now.');try{const t=(await db).transaction('s','readwrite');t.objectStore('s').put(books,'books');t.onabort=fail}catch(e){fail()}}
// ISBN-10 is converted to ISBN-13 so both forms of one edition match
function norm(s){s=(s||'').toUpperCase().replace(/[^0-9X]/g,'');if(s.length===10){const b='978'+s.slice(0,9);let t=0;for(let i=0;i<12;i++)t+=b[i]*(i%2?3:1);s=b+(10-t%10)%10}return s}
const key=s=>(s||'').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,'');
function dupe(b){const i=norm(b.isbn),t=key(b.title),a=key(b.author);
 return books.find(x=>x!==editing&&((i&&norm(x.isbn)===i)||(t&&key(x.title)===t&&(!a||!key(x.author)||key(x.author)===a))))}
function el(tag,text){const e=document.createElement(tag);if(text)e.textContent=text;return e}
let view='covers';try{view=localStorage.getItem('view')||view}catch(e){}
const colours=['#2f5d50','#7a3b3b','#34507a','#8a6a2f','#5b4274','#355f6b','#9a4f2c'];
const hash=s=>[...s].reduce((n,c)=>(n*31+c.codePointAt(0))>>>0,7);
function pic(b){const i=el('img');i.alt='';i.loading='lazy';i.onload=()=>{if(i.naturalWidth<10)i.remove()};i.onerror=()=>i.remove();i.src=b.cover;return i}
const hasPic=b=>/^(https:|data:image)/.test(b.cover);
function item(b){const h=hash(b.title),col=colours[h%colours.length];let d;
 if(view==='list'){d=el('div');d.className='book';if(hasPic(b))d.append(pic(b));
  const t=el('div');t.append(el('strong',b.title),el('br'),el('small',[b.author,b.status,b.shelf,b.lent&&'Lent to '+b.lent+(b.lentOn?' since '+b.lentOn:'')].filter(Boolean).join(' · ')));d.append(t)}
 else{d=el('div');d.className='slot';const k=el('div',b.title);k.style.background=col;
  if(view==='spines'){k.className='spine';k.style.width=28+h%14+'px';k.style.height=140+(h>>4)%40+'px';k.style.lineHeight=k.style.width}
  else{k.className='front';if(hasPic(b))k.append(pic(b))}
  d.append(k)}
 if(b.status==='Wishlist')d.classList.add('wish');d.title=b.title;d.setAttribute('role','button');d.setAttribute('aria-label',b.title);d.tabIndex=0;d.onclick=()=>open(b,b);return d}
function render(){const q=$('q').value.toLowerCase(),f=$('filter').value,qi=norm($('q').value);
 const shown=books.filter(b=>(f||q||b.status!=='Wishlist')&&(!q||[b.title,b.author,b.isbn,b.shelf,b.lent].join(' ').toLowerCase().includes(q)||(qi.length===13&&norm(b.isbn)===qi))&&(!f||(f==='lent'?b.lent:b.status===f))).sort((a,b)=>a.title.localeCompare(b.title));
 $('count').textContent=books.filter(b=>b.status!=='Wishlist').length+' books';
 $('shelves').textContent='';for(const n of [...new Set(books.map(b=>b.shelf).filter(Boolean))].sort()){const o=el('option');o.value=n;$('shelves').append(o)}
 let u=0;try{u=+localStorage.getItem('unsaved')}catch(e){}$('remind').hidden=!(u>=10);$('list').textContent='';$('list').className=view;
 for(const v of $('views').children)v.setAttribute('aria-pressed',v.dataset.v===view);
 if(view==='list')for(const b of shown)$('list').append(item(b));
 else{const g={};for(const b of shown)(g[b.shelf||'Unsorted']??=[]).push(b);
  for(const name of Object.keys(g).sort()){const s=el('div');s.className='shelf';for(const b of g[name])s.append(item(b));$('list').append(el('h2',name),s)}}
 if(!shown.length)$('list').append(el('p',books.length?'No match. You may not own this one.':'No books yet.'));
 let l;try{l=localStorage.getItem('backup')}catch(e){}$('last').textContent='Last backup: '+(l||'never')}
for(const v of $('views').children)v.onclick=()=>{view=v.dataset.v;try{localStorage.setItem('view',view)}catch(e){}render()};
function open(data,existing){editing=existing||null;cover=data.cover||'';const f=$('form');
 for(const k of F)if(k!=='cover')f.elements[k].value=data[k]||(k==='status'?'Unread':'');
 $('coverFile').value='';$('del').hidden=!existing;$('warn').textContent='';check();$('dlg').showModal()}
function check(){const f=$('form'),d=!editing&&dupe({title:f.elements.title.value,author:f.elements.author.value,isbn:f.elements.isbn.value});
 $('warn').textContent=d?(d.status==='Wishlist'?'On your wishlist: ':'⚠️ Already owned: ')+d.title+(d.shelf?' (shelf: '+d.shelf+')':''):''}
$('form').oninput=check;
function canvas(img,sx,sy,sw,sh,w){const c=el('canvas');c.width=w;c.height=Math.round(w*sh/sw);c.getContext('2d').drawImage(img,sx,sy,sw,sh,0,0,c.width,c.height);return c}
$('coverFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const m=await createImageBitmap(f);cover=canvas(m,0,0,m.width,m.height,200).toDataURL('image/jpeg',.7)}catch(x){alert('Could not read that photo.')}};
// Try the whole photo, then central crops, at a few sizes
async function readPhoto(f){const m=await createImageBitmap(f),r=new Html5Qrcode('reader',{formatsToSupport:[Html5QrcodeSupportedFormats.EAN_13],verbose:false});
 for(const z of [1,.75,.5,.35])for(const w of [1200,800,500]){
  const c=canvas(m,m.width*(1-z)/2,m.height*(1-z)/2,m.width*z,m.height*z,w);
  const blob=await new Promise(ok=>c.toBlob(ok,'image/jpeg',.95));
  try{const code=await r.scanFile(new File([blob],'b.jpg',{type:'image/jpeg'}),false);if(/^97[89]/.test(code))return code}catch(e){}}
 return null}
$('photoBtn').onclick=async()=>{await stop();$('barFile').click()};
$('barFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;say('Reading photo…');$('scanBox').hidden=false;$('reader').style.display='none';
 let code=null;try{code=await readPhoto(f)}catch(x){}$('scanBox').hidden=true;$('reader').style.display='';$('reader').textContent='';
 if(code)lookup(code);else say('No barcode found. Retake it closer and flat, or type the ISBN.')};
$('form').onsubmit=e=>{const b={cover};for(const k of F)if(k!=='cover')b[k]=$('form').elements[k].value.trim();
 if(!b.title){e.preventDefault();return}
 b.lentOn=b.lent?b.lentOn||today():'';
 if(!editing&&dupe(b)&&!confirm('You already have this. Add a second copy?')){e.preventDefault();return}
 if(editing)Object.assign(editing,b);else{books.push(b);bump(1)}save();say('Saved: '+b.title);render()};
$('cancel').onclick=()=>$('dlg').close();
$('del').onclick=()=>{if(confirm('Delete this book?')){books=books.filter(x=>x!==editing);save();$('dlg').close();render()}};
async function json(u){const r=await fetch(u,{signal:AbortSignal.timeout(8000)});if(!r.ok)throw 0;return r.json()}
async function lookup(raw){const isbn=norm(raw);if(isbn.length!==13){say('That is not a valid ISBN.');return}
 const own=books.find(b=>norm(b.isbn)===isbn);if(own){say((own.status==='Wishlist'?'On your wishlist. Change status if bought: ':'⚠️ Already owned: ')+own.title);open(own,own);return}
 say('Looking up '+isbn+'…');const b=await details(isbn);
 say(b?'':'Details not found (or offline). Type them in.');open({...b,isbn})}
async function details(isbn){let b=null;

 try{const v=(await json('https://www.googleapis.com/books/v1/volumes?q=isbn:'+isbn)).items?.[0]?.volumeInfo;
  if(v)b={title:v.title,author:(v.authors||[]).join(', '),cover:(v.imageLinks?.thumbnail||'').replace('http:','https:')}}catch(e){}
 if(!b)try{const v=(await json('https://openlibrary.org/api/books?format=json&jscmd=data&bibkeys=ISBN:'+isbn))['ISBN:'+isbn];
  if(v)b={title:v.title,author:(v.authors||[]).map(a=>a.name).join(', '),cover:v.cover?.medium||''}}catch(e){}
 return b}
async function stop(){const s=scanner;scanner=null;$('scanBox').hidden=true;if(s){try{await s.stop();s.clear()}catch(e){}}}
// Handles one barcode in bulk mode; the camera stays on
const seen=new Set();let queue=Promise.resolve();
async function bulkAdd(raw){const isbn=norm(raw),shelf=$('bulkShelf').value.trim();
 const info=await details(isbn),b={title:'Details needed: '+isbn,author:'',cover:'',...info,isbn};
 const old=dupe(b);
 if(old&&old.status!=='Wishlist'){say('⚠️ Already owned: '+old.title);return}
 if(old){old.status='Unread';old.shelf=shelf||old.shelf;say('Moved from wishlist: '+old.title)}
 else{books.push({status:'Unread',shelf,lent:'',lentOn:'',notes:'',...b});say('Added: '+b.title)}
 bump(1);await save();navigator.vibrate?.(80);render()}
$('bulkBtn').onclick=()=>{seen.clear();startScan(true)};
$('scanBtn').onclick=()=>startScan(false);
async function startScan(bulk){if(scanner)return;$('scanBox').hidden=false;say(bulk?'Scan one book after another. Tap Stop camera when done.':'Point at the barcode on the back cover.');
 try{scanner=new Html5Qrcode('reader',{formatsToSupport:[Html5QrcodeSupportedFormats.EAN_13],verbose:false});
  await scanner.start({facingMode:'environment'},{fps:15,qrbox:(w,h)=>({width:Math.round(w*.9),height:Math.round(h*.5)}),videoConstraints:{facingMode:'environment',width:{ideal:1920},height:{ideal:1080}}},async code=>{if(!scanner||!/^97[89]/.test(code))return;if(bulk){if(!seen.has(code)){seen.add(code);say('Read '+code+'…');queue=queue.then(()=>bulkAdd(code)).catch(()=>say('Could not add '+code))}return}await stop();lookup(code)})}
 catch(e){await stop();say('Camera unavailable. Allow camera access, or type the ISBN.')}};
$('stopBtn').onclick=stop;
$('addBtn').onclick=()=>open({});
$('isbnBtn').onclick=()=>lookup($('isbnIn').value);
$('q').oninput=$('filter').onchange=render;
const esc=v=>'"'+String(v||'').replace(/"/g,'""')+'"';
$('expBtn').onclick=async()=>{const csv='\ufeff'+[F.join(','),...books.map(b=>F.map(k=>esc(b[k])).join(','))].join('\r\n');
 const file=new File([csv],'my-library-'+new Date().toISOString().slice(0,10)+'.csv',{type:'text/csv'});
 try{if(navigator.canShare?.({files:[file]}))await navigator.share({files:[file]});
  else{const a=el('a');a.href=URL.createObjectURL(file);a.download=file.name;a.click()}
  localStorage.setItem('backup',new Date().toLocaleDateString());bump(0);render()}catch(e){}};
function parse(t){const rows=[[]];let c='',q=false;t=t.replace(/^\ufeff/,'');
 for(let i=0;i<t.length;i++){const x=t[i];if(q){if(x==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=x}
  else if(x==='"')q=true;else if(x===','){rows.at(-1).push(c);c=''}else if(x==='\n'){rows.at(-1).push(c);c='';rows.push([])}else if(x!=='\r')c+=x}
 rows.at(-1).push(c);return rows}
$('impBtn').onclick=()=>$('file').click();
$('file').onchange=async e=>{const f=e.target.files[0];if(!f)return;const [head,...rows]=parse(await f.text());e.target.value='';
 const h=head.map(x=>x.trim().toLowerCase());if(!h.includes('title')){say('CSV needs a "title" column.');return}
 editing=null;let n=0,s=0;for(const r of rows){const b={};for(const k of F)b[k]=(r[h.indexOf(k)]||'').trim();
  if(!b.title)continue;b.status=b.status||'Unread';if(dupe(b)){s++;continue}books.push(b);n++}
 save();render();say('Added '+n+', skipped '+s+' duplicates.')};
navigator.storage?.persist?.();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
load();
