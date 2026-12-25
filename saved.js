/* Saved posts (Dec 24 2026).  #thoughts-saved = admin only, inside My Thoughts (thoughts.js).
   Her screenshots, with their summaries, tags and her own notes, read from the private "Screenshot Reference Library" sheet
   and its picture sheets through apps-script/drop/Code.gs with the page key. Nothing from it goes in this public repo.
   A copy stays on this device (IndexedDB "mmmsaved") so it opens fast, and it's erased when the sheet is disconnected. */
(function(){
"use strict";
const $=(s,r)=>(r||document).querySelector(s),$$=(s,r)=>[...(r||document).querySelectorAll(s)];
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const IO=()=>window.YCH_DROP.io,ADMIN=()=>!!(window.YCH_EDIT&&window.YCH_EDIT.isAdmin&&window.YCH_EDIT.isAdmin());
const split=s=>String(s||"").split(/\s*,\s*/).filter(Boolean);
/* concept names never have commas in them, and neither do tags or projects */
const F=[["con","Idea"],["tags","Tag"],["area","Topic"],["type","Kind"],["proj","Project"]];

/* ---------- kept on this device ---------- */
let DBP;const db=()=>DBP||(DBP=new Promise((ok,no)=>{const r=indexedDB.open("mmmsaved",1);r.onupgradeneeded=()=>r.result.createObjectStore("k");r.onsuccess=()=>ok(r.result);r.onerror=()=>{DBP=null;no(r.error)}}));
const tx=(m,f)=>db().then(d=>new Promise((ok,no)=>{const t=d.transaction("k",m),q=f(t.objectStore("k"));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error)})).catch(()=>undefined);
const get=k=>tx("readonly",o=>o.get(k)),put=(k,v)=>tx("readwrite",o=>o.put(v,k));

let L=[],OPT={tags:[],con:[],proj:[]},SHEET="",PIC=new Map(),FULL=new Map(),STATE="",ERR="",Q="",FL={},MINE=false,OPEN="",EDIT="",ORDER=[],WAIT={},BOOT=null,LAST=0;
const parse=r=>({id:r[0],t:r[1],d:r[2],type:r[3],area:r[4],tags:split(r[5]),con:split(r[6]),proj:split(r[7]),w:r[8],from:r[9],img:(r[10].match(/IMG_\d{4}/g)||[]),my:r[11]||""});
const take=j=>{L=j.rows.map(parse);OPT={tags:j.tags,con:j.con,proj:j.proj};SHEET=j.sheet};
function wipe(){L=[];PIC.clear();FULL.clear();BOOT=null;STATE="";LAST=0;tx("readwrite",o=>o.clear())}

function start(){if(BOOT)return BOOT;return BOOT=(async()=>{WAIT=await get("wait")||{};const c=await get("lib");if(c){take(c);mine();redraw()}
 const p=await get("small");if(p){p.forEach(([k,v])=>PIC.set(k,v));paint()}await fresh();await pics()})()}
/* a note that hasn't reached the sheet yet still shows */
const mine=()=>L.forEach(x=>{const w=WAIT[x.id];if(w)x.my=w.v});
async function fresh(){STATE="load";bar();try{const j=await IO().call("lib");ERR="";LAST=Date.now();take(j);await put("lib",{rows:j.rows,tags:j.tags,con:j.con,proj:j.proj,sheet:j.sheet});mine();for(const id of Object.keys(WAIT))await push(id)}
 catch(e){ERR=/unknown action/i.test(e.message)?"Your Google script needs its update before this can load.":/fetch|JSON|load failed/i.test(e.message)?"Couldn't reach Google just now.":e.message}STATE="";redraw()}
let GETTING=false;async function pics(){if(GETTING||ERR)return;const want=new Set(L.flatMap(x=>x.img));if([...want].every(i=>PIC.has(i)))return;GETTING=true;
 try{for(let at=[0,2];at;){const j=await IO().call("lib_small",{at});j.pics.forEach(r=>PIC.set(r[0],{s:r[1],b:r[2]}));paint();bar();at=j.next}await put("small",[...PIC])}catch(e){}GETTING=false;bar()}
async function full(id){if(FULL.has(id))return FULL.get(id);let b=await get("f-"+id);if(!b){b=(await IO().call("lib_full",{id})).pic;if(b)put("f-"+id,b)}FULL.set(id,b);return b}

/* ---------- saving ---------- */
async function send(x,col,v,was){const j=await IO().call("lib_save",{id:x.id,col,v,was});return j}
async function push(id){const w=WAIT[id],x=L.find(y=>y.id===id);if(!w||!x)return;try{let v=w.v,j=await send(x,"my",v,w.was);
  if(j.changed){v=[j.now,w.v].filter(Boolean).join("\n\n");j=await send(x,"my",v,j.now)}
  if(WAIT[id]===w){delete WAIT[id];x.my=v;await put("wait",WAIT);keepCopy(x);note(id,"Saved")}else{WAIT[id].was=v;return push(id)}}
 catch(e){note(id,"Saved on this device. It will go to your sheet when it can.")}}
const note=(id,t)=>{const n=$("#sv-n");if(n&&OPEN===id)n.textContent=t};
async function keepCopy(x){const c=await get("lib");if(!c)return;const r=c.rows.find(r=>r[0]===x.id);if(r){r[5]=x.tags.join(", ");r[6]=x.con.join(", ");r[7]=x.proj.join(", ");r[11]=x.my;put("lib",c)}}
function write(x,v){if(v===x.my)return;const w=WAIT[x.id];const go=!w;WAIT[x.id]={v,was:w?w.was:x.my};x.my=v;put("wait",WAIT);note(x.id,"Saving...");if(go)push(x.id);else setTimeout(()=>push(x.id),1500)}
async function flip(x,col,o){const was=x[col].join(", "),old=x[col];x[col]=old.includes(o)?old.filter(s=>s!==o):old.concat(o);look();
 try{const j=await send(x,col,x[col].join(", "),was);if(j.changed){x[col]=split(j.now);IO().toast("This was changed in the sheet first, so here's that version.")}keepCopy(x)}catch(e){x[col]=old;IO().toast("That didn't save. Check your internet and try again.")}if(OPEN===x.id)look()}

/* ---------- the page ---------- */
const words=x=>[x.t,x.d,x.w,x.from,x.my,x.area,x.type,x.tags.join(" "),x.con.join(" "),x.proj.join(" ")].join(" ").toLowerCase();
const has=(x,k,v)=>Array.isArray(x[k])?x[k].includes(v):x[k]===v;
const hits=skip=>{const w=Q.toLowerCase().split(/\s+/).filter(Boolean);return L.filter(x=>F.every(([k])=>k===skip||!FL[k]||has(x,k,FL[k]))&&(!MINE||x.my)&&(!w.length||(t=>w.every(q=>t.includes(q)))(words(x))))};
const pic=(i,c)=>{const p=PIC.get(i);return `<span class="svp ${c||""}" data-p="${i}">${p?`<img src="data:image/webp;base64,${p.b}" alt="" loading="lazy" decoding="async">`:""}</span>`};
const tile=x=>`<button type="button" class="svt" data-z="open" data-id="${x.id}">${pic(x.img[0])}${x.img.length>1?`<i>${x.img.length} pictures</i>`:""}<b>${esc(x.t)}</b><small>${esc(x.my?"Has your thoughts":x.area)}</small></button>`;
function sel([k,t]){const n=new Map();hits(k).forEach(x=>[].concat(x[k]).forEach(v=>v&&n.set(v,(n.get(v)||0)+1)));if(FL[k]&&!n.has(FL[k]))n.set(FL[k],0);
 return `<label><span>${t}</span><select data-zf="${k}"><option value="">Any</option>${[...n].sort((a,b)=>a[0].localeCompare(b[0])).map(([v,c])=>`<option value="${esc(v)}"${FL[k]===v?" selected":""}>${esc(v)} (${c})</option>`).join("")}</select></label>`}
function draw(M){if(!IO().ON()){if(BOOT||L.length)wipe();else tx("readwrite",o=>o.clear());M.innerHTML='<div class="none"><p>Your saved posts are in your private sheet. Connect it once on this device to see them here.</p><button type="button" class="cb go" data-conn>Connect my sheet</button></div>';return}
 M.innerHTML=`<div id="sv"><input type="search" data-zq value="${esc(Q)}" placeholder="Search your saved posts" aria-label="Search your saved posts"><button type="button" class="cb svk" data-z="filters" aria-expanded="false">Filter</button><div class="svf"></div><p class="svn"></p><div class="svg"></div><p class="hint" id="sv-b" role="status"></p></div>`;list();start();if(LAST&&Date.now()-LAST>120000&&!STATE)fresh()}
function list(){const e=$("#sv");if(!e)return;const H=hits();ORDER=H.map(x=>x.id);const on=Q||MINE||F.some(([k])=>FL[k]);
 $(".svf",e).innerHTML=F.map(sel).join("")+`<label class="svm"><input type="checkbox" data-zm${MINE?" checked":""}> Only ones with my thoughts</label>`;
 $(".svn",e).innerHTML=L.length?`<b>${H.length===L.length?`${L.length} posts`:`${H.length} of ${L.length} posts`}</b>${on?' <button type="button" class="lk" data-z="clear">Clear</button>':""}`:"";
 $(".svg",e).innerHTML=H.length?H.map(tile).join(""):L.length?'<p class="none" style="grid-column:1/-1">Nothing matches.</p>':"";bar()}
function bar(){const b=$("#sv-b");if(!b)return;const want=new Set(L.flatMap(x=>x.img)).size;b.innerHTML=ERR?`${esc(ERR)} <button type="button" class="lk" data-z="again">Try again</button>`:!L.length?"Opening your saved posts...":GETTING&&PIC.size<want?`Loading pictures: ${PIC.size} of ${want}`:`Only you see this page.${SHEET?` <a href="${esc(SHEET)}" target="_blank" rel="noopener">Open the sheet</a>`:""}`;
 const c=$('#th-r a[href="#thoughts-saved"] b');if(c)c.textContent=L.length||""}
const redraw=()=>{const f=document.activeElement;if($("#sv")&&!(f&&f.matches("#sv select")))list();else bar()};
const paint=()=>$$(".svp:empty").forEach(s=>{const p=PIC.get(s.dataset.p);if(p)s.outerHTML=pic(s.dataset.p,s.className.replace("svp","").trim())});

/* ---------- one post, big ---------- */
function box(){let d=$("#sv-d");if(d)return d;d=document.createElement("dialog");d.id="sv-d";d.className="pe-free ct";document.body.appendChild(d);
 d.addEventListener("click",e=>{if(e.target===d){d.close();return}const g=e.target.closest(".svbig");if(g)g.classList.toggle("zoom")});
 d.addEventListener("focusout",e=>{if(e.target.dataset&&e.target.dataset.zn!==undefined){const x=L.find(y=>y.id===e.target.dataset.zn);if(x)write(x,e.target.innerText.replace(/\u00a0/g," ").trim())}});
 d.addEventListener("keydown",e=>{const t=e.target.isContentEditable;if(e.key==="Escape"&&t){e.preventDefault();e.stopPropagation();e.target.blur()}else if(!t&&e.key==="ArrowRight")step(1);else if(!t&&e.key==="ArrowLeft")step(-1)});
 d.addEventListener("close",()=>{OPEN="";EDIT="";d.innerHTML="";document.documentElement.style.overflow="";const y=scrollY;list();scrollTo(0,y)});return d}
const chip=(k,v)=>`<button type="button" class="svc" data-z="filter" data-k="${k}" data-v="${esc(v)}">${esc(v)}</button>`;
const group=(x,k,t)=>`<section><h3>${t}<button type="button" class="lk" data-z="edit" data-k="${k}" aria-expanded="${EDIT===k}">${EDIT===k?"Done":"Change"}</button></h3>${EDIT===k?`<div class="svo">${OPT[k].slice().sort((a,b)=>a.localeCompare(b)).map(o=>`<button type="button" class="svc" data-z="flip" data-k="${k}" data-v="${esc(o)}" aria-pressed="${x[k].includes(o)}">${esc(o)}</button>`).join("")}</div>`:`<div>${x[k].map(v=>chip(k,v)).join("")||'<span class="hint">None yet</span>'}</div>`}</section>`;
function look(){const x=L.find(y=>y.id===OPEN);if(!x)return;const d=box(),i=ORDER.indexOf(x.id),same=d.dataset.at===x.id&&d.open;
 const side=`<h2>${esc(x.t)}</h2><p>${esc(x.d)}</p><p class="hint">${esc([x.from,x.type,x.area].filter(Boolean).join(" \u00b7 "))}</p>
 <section><h3>My thoughts</h3><div class="svw" contenteditable="plaintext-only" spellcheck="true" role="textbox" aria-multiline="true" aria-label="My thoughts" data-zn="${x.id}" data-ph="What do you think?">${esc(x.my)}</div><small id="sv-n" class="hint" role="status">${WAIT[x.id]?"Saved on this device. It will go to your sheet when it can.":"Tap off and it saves"}</small></section>
 ${group(x,"con","Ideas")}${group(x,"tags","Tags")}${group(x,"proj","Projects it could feed")}<p class="hint">${x.id}, ${x.img.join(", ")}</p>`;
 if(same){const s=$(".svs",d),y=s.scrollTop,z=d.scrollTop;s.innerHTML=side;s.scrollTop=y;d.scrollTop=z;return}
 d.dataset.at=x.id;d.innerHTML=`<div class="svh"><button type="button" class="cb" data-z="prev"${i<=0?" disabled":""}>Previous</button><button type="button" class="cb" data-z="next"${i<0||i>=ORDER.length-1?" disabled":""}>Next</button><span>${i<0?"":`${i+1} of ${ORDER.length}`}</span><button type="button" class="cb" data-z="close">Close</button></div><div class="svl"><div class="svi">${x.img.map(p=>{const q=PIC.get(p),[w,h]=q?q.s.split("x"):[860,1864];return `<button type="button" class="svbig" data-b="${p}" aria-label="Screenshot, tap to make it bigger" style="--r:${w}/${h}">${q?`<img src="data:image/webp;base64,${q.b}" alt="">`:""}</button>`}).join("")}</div><div class="svs">${side}</div></div>`;
 if(!d.open){d.showModal();document.documentElement.style.overflow="hidden"}d.scrollTop=0;
 x.img.forEach(p=>full(p).then(b=>{const g=$(`#sv-d [data-b="${p}"]`);if(!g||!b)return;const m=new Image();m.alt="Screenshot of: "+x.t;m.src="data:image/webp;base64,"+b;g.replaceChildren(m)}).catch(()=>{const g=$(`#sv-d [data-b="${p}"]`);if(g&&!g.nextElementSibling?.matches(".svx"))g.insertAdjacentHTML("afterend",'<p class="hint svx">The full picture didn\'t load. Close this and open it again.</p>')}));
 const n=ORDER[i+1]&&L.find(y=>y.id===ORDER[i+1]);if(n)n.img.slice(0,1).forEach(p=>full(p).catch(()=>{}))}
function step(n){const a=document.activeElement;if(a&&a.isContentEditable)a.blur();const i=ORDER.indexOf(OPEN)+n;if(ORDER[i]){OPEN=ORDER[i];EDIT="";look()}}
document.addEventListener("click",e=>{const b=e.target.closest("[data-z]");if(!b||!b.closest("#sv,#sv-d"))return;const D=b.dataset,x=L.find(y=>y.id===OPEN);
 if(D.z==="open"){OPEN=D.id;EDIT="";look()}else if(D.z==="close")$("#sv-d").close();else if(D.z==="prev")step(-1);else if(D.z==="next")step(1);
 else if(D.z==="edit"){EDIT=EDIT===D.k?"":D.k;look()}else if(D.z==="flip")flip(x,D.k,D.v);
 else if(D.z==="filter"){Q="";FL={[D.k]:D.v};MINE=false;$("#sv-d").close();const q=$("#sv [data-zq]");if(q)q.value="";scrollTo(0,0)}
 else if(D.z==="clear"){Q="";FL={};MINE=false;$("#sv [data-zq]").value="";list()}else if(D.z==="filters"){const o=$("#sv").classList.toggle("fo");b.setAttribute("aria-expanded",o);b.textContent=o?"Hide filters":"Filter"}else if(D.z==="again")fresh().then(pics)});
let T;document.addEventListener("input",e=>{const t=e.target;if(!t.closest||!t.closest("#sv"))return;if(t.dataset.zq!==undefined){Q=t.value;clearTimeout(T);T=setTimeout(list,150)}});
document.addEventListener("change",e=>{const t=e.target;if(!t.closest||!t.closest("#sv"))return;if(t.dataset.zf){FL[t.dataset.zf]=t.value;list();const s=$(`#sv [data-zf="${t.dataset.zf}"]`);if(s)s.focus()}else if(t.dataset.zm!==undefined){MINE=t.checked;list()}});
addEventListener("hashchange",()=>{const d=$("#sv-d");if(d&&d.open)d.close()});
addEventListener("online",()=>Object.keys(WAIT).forEach(push));
window.MMM_SAVED={draw,count:()=>L.length||""};
const st=document.createElement("style");st.textContent=`
.svk{display:none}#sv [data-zq]{width:100%;font-size:17px;min-height:46px}.svf{display:flex;flex-wrap:wrap;gap:8px 12px;margin:10px 0 4px;align-items:end}.svf label{display:flex;flex-direction:column;flex:1 1 150px;max-width:260px;font-weight:700;margin:0}.svf label span{font-size:14px;color:var(--mute)}.svf select{width:100%}.svf .svm{flex:none;max-width:none;flex-direction:row;align-items:center;gap:7px;min-height:40px}.svm input{width:20px;height:20px;margin:0}.svn{min-height:36px;margin:6px 0;display:flex;gap:10px;align-items:center;font-size:17px}
.svg{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:16px 12px}.svt{position:relative;display:flex;flex-direction:column;justify-content:flex-start;border:0;background:none;padding:0;text-align:left;cursor:pointer;min-width:0;content-visibility:auto;contain-intrinsic-size:170px 370px}.svp{display:block;flex:none;aspect-ratio:9/16;border:1px solid var(--b1);border-radius:8px;overflow:hidden;background:light-dark(#e9efee,#22333a)}.svp img{width:100%;height:100%;object-fit:cover;display:block}.svt:hover .svp{outline:3px solid light-dark(#0a6fb0,#5db4ea)}.svt i{position:absolute;right:6px;top:6px;background:#13201fe0;color:#fff;font:800 12px/1 Nunito,sans-serif;padding:5px 7px;border-radius:5px}.svt b{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;line-height:1.25;margin-top:6px;overflow-wrap:anywhere}.svt small{color:var(--mute);font-size:14px}
#sv-d{border:1px solid var(--b1);border-radius:12px;background:var(--card);padding:0;width:min(1240px,calc(100vw - 24px));height:calc(100dvh - 24px);max-width:none;max-height:none;overflow:hidden;box-sizing:border-box}#sv-d[open]{display:flex;flex-direction:column}#sv-d::backdrop{background:#0a1414b8}.svh{display:flex;gap:8px;align-items:center;padding:10px 14px;border-bottom:1px solid var(--b1);background:var(--card);z-index:2}.svh span{flex:1;color:var(--mute)}.svh button:disabled{opacity:.4;cursor:default}
.svl{flex:1;min-height:0;display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr)}.svi{overflow:auto;padding:14px;background:light-dark(#eef2f2,#12191b);display:flex;flex-wrap:wrap;gap:14px;justify-content:center;align-content:flex-start}.svbig{border:0;background:none;padding:0;width:min(100%,460px);aspect-ratio:var(--r);cursor:zoom-in;flex:none}.svbig.zoom{width:100%;cursor:zoom-out}.svbig img{width:100%;height:100%;display:block;border-radius:8px}.svs{overflow:auto;padding:16px 20px 30px}.svs h2{font:800 23px/1.25 Nunito,sans-serif!important;margin:0 0 8px}.svs p{margin:0 0 8px;font-size:16px}.svs h3{font:800 16px Nunito,sans-serif!important;margin:14px 0 4px;display:flex;align-items:center;gap:10px}
.svw{border:1px solid light-dark(#0a6fb0,#5db4ea);border-radius:8px;padding:10px 12px;min-height:84px;white-space:pre-wrap;overflow-wrap:anywhere;cursor:text;font-size:17px}.svw:empty::before{content:attr(data-ph);color:var(--mute)}.svc{border:1px solid var(--b1);background:light-dark(#e9f0f0,#2a3c40);border-radius:7px;padding:5px 10px;margin:0 6px 6px 0;min-height:34px;font-weight:700;cursor:pointer;text-align:left}.svc:hover{text-decoration:underline}.svo{max-height:260px;overflow:auto;border:1px solid var(--b1);border-radius:8px;padding:8px 8px 2px}.svc[aria-pressed=true]{background:#0a6fb0!important;color:#fff!important;border-color:#0a6fb0}
@media(max-width:799px){.svk{display:inline-block;margin-top:8px}#sv:not(.fo) .svf{display:none}.svg{grid-template-columns:repeat(auto-fill,minmax(145px,1fr))}.svf label{flex:1 1 40%}#sv-d{width:100vw;height:100dvh;border:0;border-radius:0;margin:0}#sv-d[open]{display:block;overflow:auto}.svh{position:sticky;top:0;padding:8px 10px}.svl{display:block}.svi{overflow:visible;padding:10px}.svbig,.svbig.zoom{width:100%}.svbig.zoom{width:180vw}.svi:has(.zoom){overflow:auto;justify-content:flex-start}}`;
document.head.appendChild(st);
})();
