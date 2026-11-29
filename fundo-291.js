(()=>{
 const catalog=document.getElementById('catalog');if(!catalog)return;
 const backdrop=document.createElement('div');backdrop.className='rob-game-backdrop';backdrop.setAttribute('aria-hidden','true');
 const layers=[new Image(),new Image()];layers.forEach(i=>{i.alt='';backdrop.append(i)});document.body.prepend(backdrop);
 let active=-1,token=0,current=null;
 function clear(){token++;current=null;layers.forEach(i=>i.classList.remove('active'));}
 function show(card){const cover=card?.querySelector('img.cover');if(!cover||!cover.getAttribute('src')){clear();return;}const url=cover.currentSrc||cover.src;if(current===url)return;current=url;const id=++token;const next=active===0?1:0;const probe=new Image();probe.onload=()=>{if(id!==token)return;layers[next].src=url;layers[next].classList.add('active');if(active>=0)layers[active].classList.remove('active');active=next;};probe.onerror=()=>{if(id===token)clear()};probe.src=url;}
 const cardOf=e=>e instanceof Element?e.closest('.torrent-card'):null;
 catalog.addEventListener('pointerover',e=>{if(e.pointerType==='touch')return;const card=cardOf(e.target);if(card&&card!==cardOf(e.relatedTarget))show(card)});
 catalog.addEventListener('pointerout',e=>{if(e.pointerType==='touch')return;const card=cardOf(e.target);if(card&&!cardOf(e.relatedTarget))clear()});
 catalog.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')clear()});
 catalog.addEventListener('pointerup',e=>{if(e.pointerType==='touch'&&e.target.closest('img.cover'))show(cardOf(e.target))});
 document.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'&&!cardOf(e.target))clear()});
 catalog.addEventListener('focusin',e=>{const card=cardOf(e.target);if(card)show(card)});
 catalog.addEventListener('focusout',e=>{if(!cardOf(e.relatedTarget))clear()});
 new MutationObserver(records=>{if(records.some(r=>r.target===catalog))clear()}).observe(catalog,{childList:true});
 window.addEventListener('blur',clear);
})();
