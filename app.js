const $=id=>document.getElementById(id), F=['title','author','isbn','status','shelf','lent','notes','cover'];
let books=[], editing=null, cover='', scanner=null;
try{books=JSON.parse(localStorage.getItem('books'))||[]}catch(e){$('msg').textContent='Could not read saved books.'}
const say=t=>$('msg').textContent=t;
function save(){try{localStorage.setItem('books',JSON.stringify(books));return true}catch(e){alert('Could not save. Check that you are not in Private Browsing.');return false}}
// ISBN-10 is converted to ISBN-13 so both forms of one edition match
function norm(s){s=(s||'').toUpperCase().replace(/[^0-9X]/g,'');if(s.length===10){const b='978'+s.slice(0,9);let t=0;for(let i=0;i<12;i++)t+=b[i]*(i%2?3:1);s=b+(10-t%10)%10}return s}
const key=s=>(s||'').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,'');
function dupe(b){const i=norm(b.isbn),t=key(b.title),a=key(b.author);
 return books.find(x=>x!==editing&&((i&&norm(x.isbn)===i)||(t&&key(x.title)===t&&(!a||!key(x.author)||key(x.author)===a))))}
function el(tag,text){const e=document.createElement(tag);if(text)e.textContent=text;return e}
function render(){const q=$('q').value.toLowerCase(),f=$('filter').value,qi=norm($('q').value);
 const shown=books.filter(b=>(!q||[b.title,b.author,b.isbn,b.shelf,b.lent].join(' ').toLowerCase().includes(q)||(qi.length===13&&norm(b.isbn)===qi))&&(!f||(f==='lent'?b.lent:b.status===f))).sort((a,b)=>a.title.localeCompare(b.title));
 $('count').textContent=books.length+' books';$('list').textContent='';
 for(const b of shown){const d=el('div');d.className='book';
  if(/^https:/.test(b.cover)){const i=el('img');i.src=b.cover;i.alt='';i.onerror=()=>i.remove();d.append(i)}
  const t=el('div');t.append(el('strong',b.title),el('br'),el('small',[b.author,b.status,b.shelf,b.lent&&'Lent to '+b.lent].filter(Boolean).join(' · ')));
  d.append(t);d.onclick=()=>open(b,b);$('list').append(d)}
 if(!shown.length)$('list').append(el('p',books.length?'No match. You may not own this one.':'No books yet.'));
 let l;try{l=localStorage.getItem('backup')}catch(e){}$('last').textContent='Last backup: '+(l||'never')}
function open(data,existing){editing=existing||null;cover=data.cover||'';const f=$('form');
 for(const k of F)if(k!=='cover')f.elements[k].value=data[k]||(k==='status'?'Unread':'');
 $('del').hidden=!existing;$('warn').textContent='';check();$('dlg').showModal()}
function check(){const f=$('form'),d=!editing&&dupe({title:f.elements.title.value,author:f.elements.author.value,isbn:f.elements.isbn.value});
 $('warn').textContent=d?'⚠️ Already owned: '+d.title+(d.shelf?' (shelf: '+d.shelf+')':''):''}
$('form').oninput=check;
$('form').onsubmit=e=>{const b={cover};for(const k of F)if(k!=='cover')b[k]=$('form').elements[k].value.trim();
 if(!b.title){e.preventDefault();return}
 if(!editing&&dupe(b)&&!confirm('You already have this. Add a second copy?')){e.preventDefault();return}
 if(editing)Object.assign(editing,b);else books.push(b);save();say('Saved: '+b.title);render()};
$('cancel').onclick=()=>$('dlg').close();
$('del').onclick=()=>{if(confirm('Delete this book?')){books=books.filter(x=>x!==editing);save();$('dlg').close();render()}};
async function json(u){const r=await fetch(u,{signal:AbortSignal.timeout(8000)});if(!r.ok)throw 0;return r.json()}
async function lookup(raw){const isbn=norm(raw);if(isbn.length!==13){say('That is not a valid ISBN.');return}
 const own=books.find(b=>norm(b.isbn)===isbn);if(own){say('⚠️ Already owned: '+own.title);open(own,own);return}
 say('Looking up '+isbn+'…');let b=null;
 try{const v=(await json('https://www.googleapis.com/books/v1/volumes?q=isbn:'+isbn)).items?.[0]?.volumeInfo;
  if(v)b={title:v.title,author:(v.authors||[]).join(', '),cover:(v.imageLinks?.thumbnail||'').replace('http:','https:')}}catch(e){}
 if(!b)try{const v=(await json('https://openlibrary.org/api/books?format=json&jscmd=data&bibkeys=ISBN:'+isbn))['ISBN:'+isbn];
  if(v)b={title:v.title,author:(v.authors||[]).map(a=>a.name).join(', '),cover:v.cover?.medium||''}}catch(e){}
 say(b?'':'Details not found (or offline). Type them in.');open({...b,isbn})}
async function stop(){const s=scanner;scanner=null;$('scanBox').hidden=true;if(s){try{await s.stop();s.clear()}catch(e){}}}
$('scanBtn').onclick=async()=>{if(scanner)return;$('scanBox').hidden=false;say('Point at the barcode on the back cover.');
 try{scanner=new Html5Qrcode('reader',{formatsToSupport:[Html5QrcodeSupportedFormats.EAN_13],verbose:false});
  await scanner.start({facingMode:'environment'},{fps:10,qrbox:{width:260,height:130}},async code=>{if(!scanner||!/^97[89]/.test(code))return;await stop();lookup(code)})}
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
  localStorage.setItem('backup',new Date().toLocaleDateString());render()}catch(e){}};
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
render();
