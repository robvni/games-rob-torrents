(() => {
 const $=id=>document.getElementById(id);
 const configured=window.SUPABASE_URL&&!window.SUPABASE_URL.includes("COLE_AQUI")&&window.SUPABASE_ANON_KEY&&!window.SUPABASE_ANON_KEY.includes("COLE_AQUI");
 if(!configured||!window.supabase){$("catalog").innerHTML='<div class="empty">Configure o Supabase conforme o arquivo LEIA-ME.md para ativar o catálogo.</div>';return;}
 const db=window.supabase.createClient(window.SUPABASE_URL,window.SUPABASE_ANON_KEY);window.robStatsClient=db;let user=null,items=[],admin=false,page=1,editing=null,selected=null,returnY=0;
 let drafts=[], saving=false;
 let globalOrder="popular", views={}, orderReady=false;
 const normalize=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 async function ranking(){const {data,error}=await db.rpc("rob_catalog318");if(!error&&data){globalOrder=data.sort;views=data.views||{};orderReady=true;}else{orderReady=false;}$("sort").value=globalOrder;$("sort").disabled=!orderReady;}
 const esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 let approval='pending';
 const approvalPanel=document.createElement('section');approvalPanel.className='panel hidden';approvalPanel.style.cssText='margin:16px 0;padding:16px;border:1px solid #29435a;border-radius:12px';$('upload-panel').before(approvalPanel);
 async function approvals(){approvalPanel.classList.toggle('hidden',!admin);if(!admin){approvalPanel.replaceChildren();return;}const {data,error}=await db.rpc('rob_approval_list320');approvalPanel.replaceChildren();const h=document.createElement('h3');h.textContent='Aprovação de usuários • '+(data||[]).filter(x=>x.status==='pending').length+' pendentes';approvalPanel.append(h);if(error){approvalPanel.append(error.message);return;}for(const x of data||[]){const row=document.createElement('div');row.style.cssText='display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:10px 0';const label=document.createElement('span');label.textContent=x.email+' • '+(x.status==='pending'?'Aguardando aprovação':'Recusado');row.append(label);for(const [status,title] of [['approved','Aprovar'],['rejected','Recusar']]){if(x.status===status)continue;const b=document.createElement('button');b.className='btn ghost';b.textContent=title;b.onclick=async()=>{if(!confirm(title+' '+x.email+'?'))return;b.disabled=true;const r=await db.rpc('rob_approval_set320',{p_user:x.user_id,p_status:status});if(r.error){alert(r.error.message);b.disabled=false;}else await approvals();};row.append(b);}approvalPanel.append(row);}}
 async function refreshUser(){const {data:{user:u}}=await db.auth.getUser();user=u;admin=false;if(u){const r=await db.rpc("is_admin");admin=r.data===true;const a=await db.rpc("rob_approval_status320");approval=admin?"approved":a.data||"pending";}else approval="pending";$("sort").hidden=!admin;$("sort").style.display=admin?"":"none";$("upload-panel").classList.toggle("hidden",!admin);$("user-label").textContent=u?u.email+(approval==="approved"?"":approval==="rejected"?" • Cadastro recusado":" • Aguardando aprovação"):"Visitante";$("login-btn").classList.toggle("hidden",!!u);$("logout-btn").classList.toggle("hidden",!u);}
 async function load(){if(user&&!admin){const a=await db.rpc("rob_approval_status320");approval=a.data||"pending";}await approvals();if(!admin){draftPanel.classList.add("hidden");draftPanel.replaceChildren();drafts=[];editing=null;}if(user&&approval!=="approved"){items=[];releaseCoverVisual26();if(selected)closeDetail();quota.textContent="Downloads bloqueados até aprovação do ADMIN.";$("catalog").innerHTML=`<div class="empty">${approval==="rejected"?"Cadastro recusado. Entre em contato com o administrador.":"Cadastro aguardando aprovação do administrador. Volte em breve."}</div>`;return;}await refreshQuota();await ranking();const {data,error}=await db.from("torrents").select(user?"*":"id,title,category,platform,details,description,cover_path,cover_url,created_at,downloads,wallpaper_url").eq("is_draft",false).order("created_at",{ascending:false});if(error){releaseCoverVisual26();$("catalog").innerHTML='<div class="empty">Erro ao carregar catálogo. Verifique a configuração do banco.</div>';return;}items=data||[];render();await loadDrafts();}
 // Padroniza apenas a área visível do PNG no catálogo.
 // Pixels opacos ou parcialmente transparentes (inclusive molduras) nunca são descartados.
 function visibleCoverBounds26(data,w,h){
  let l=w,t=h,r=-1,b=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   if(data[(y*w+x)*4+3]===0)continue;
   if(x<l)l=x;if(x>r)r=x;if(y<t)t=y;if(y>b)b=y;
  }
  if(r<l||b<t)return null;
  return {x:l,y:t,width:r-l+1,height:b-t+1};
 }
 const coverVisualCache26=new Map();
 function coverVisual26(src){
  if(coverVisualCache26.has(src))return coverVisualCache26.get(src);
  const task=new Promise(resolve=>{
   const probe=new Image();probe.crossOrigin='anonymous';
   probe.onerror=()=>resolve(null);
   probe.onload=async()=>{
    try{
     const w=probe.naturalWidth,h=probe.naturalHeight;
     if(!w||!h||w*h>12000000){resolve(null);return;}
     const c=document.createElement('canvas');c.width=w;c.height=h;
     const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(probe,0,0);
     const rect=visibleCoverBounds26(ctx.getImageData(0,0,w,h).data,w,h);
     if(!rect||(rect.width===w&&rect.height===h)){resolve(null);return;}
     // URL temporária de uma cópia para a vitrine; o original fica no Supabase.
     const out=document.createElement('canvas');out.width=rect.width;out.height=rect.height;
     out.getContext('2d').drawImage(probe,rect.x,rect.y,rect.width,rect.height,0,0,rect.width,rect.height);
     const blob=await new Promise(done=>out.toBlob(done,'image/png'));resolve(blob||null);
    }catch{resolve(null);}
   };
   probe.src=src;
  });
  coverVisualCache26.set(src,task);
  if(coverVisualCache26.size>36)coverVisualCache26.delete(coverVisualCache26.keys().next().value);
  return task;
 }
 function releaseCoverVisual26(){
  $('catalog').querySelectorAll('img[data-visual26]').forEach(img=>URL.revokeObjectURL(img.dataset.visual26));
 }
 async function fitCoverVisual26(img){
  const src=img.getAttribute('src');if(!src)return;
  const copy=await coverVisual26(src);
  if(!copy||!img.isConnected||img.getAttribute('src')!==src)return;
  const url=URL.createObjectURL(copy);
  img.dataset.visual26=url;img.src=url;
 }
 function render(){releaseCoverVisual26();if(selected){renderDetail();}const q=normalize($("search").value),p=$("platform-filter").value;let list=items.filter(x=>(!p||x.platform===p)&&normalize(x.title).startsWith(q));const recent=(a,b)=>new Date(b.created_at)-new Date(a.created_at)||a.title.localeCompare(b.title,"pt-BR");list.sort((a,b)=>globalOrder==="az"?a.title.localeCompare(b.title,"pt-BR")||recent(a,b):globalOrder==="old"?-recent(a,b):globalOrder==="new"?recent(a,b):globalOrder==="downloads"?(Number(b.downloads)||0)-(Number(a.downloads)||0)||recent(a,b):(views[b.id]||0)-(views[a.id]||0)||(Number(b.downloads)||0)-(Number(a.downloads)||0)||recent(a,b));const total=list.length;page=Math.max(1,Math.min(page,Math.ceil(total/12)));$("page").textContent=`${page} / ${Math.max(1,Math.ceil(total/12))}`;$("prev").disabled=page===1;$("next").disabled=page*12>=total;$("count").textContent=`${list.length} ${list.length===1?"jogo":"jogos"}`;if(!list.length){$("catalog").innerHTML='<div class="empty">Nenhum jogo encontrado nesta plataforma.</div>';return;}
 list=list.slice((page-1)*12,page*12);$("catalog").innerHTML=list.map(x=>`<article class="torrent-card" data-game="${esc(x.id)}" data-created-at="${esc(x.created_at)}" data-wallpaper="${esc(x.wallpaper_url)}">${x.cover_path?`<img class="cover" src="${esc(x.cover_url||"")}" data-cover="${esc(x.cover_path)}" alt="Capa de ${esc(x.title)}">`:x.cover_url?`<img class="cover" src="${esc(x.cover_url)}" alt="Capa de ${esc(x.title)}">`:`<div class="cover-placeholder">${esc(x.platform)}</div>`}<div class="card-content"><div class="card-top"><span class="tag">${esc(x.platform)}</span><span class="tag">${x.torrent_path?".TORRENT":""}${x.torrent_path&&hasMagnet(x)?" + ":""}${hasMagnet(x)?"MAGNET":""}</span></div><h3><button type="button" class="game-open35" data-open="${esc(x.id)}">${esc(x.title)}</button></h3>${x.created_at?`<small class="catalog-date3233">Publicado em ${esc(new Date(x.created_at).toLocaleDateString("pt-BR"))}</small>`:""}<div class="actions"><button class="btn ghost" data-open="${esc(x.id)}">Ver detalhes</button>${x.torrent_path?`<button class="btn primary" data-file="${esc(x.torrent_path)}" data-id="${esc(x.id)}">Baixar .torrent</button>`:""}${!user?`<button class="btn ghost" data-login>Entre para baixar</button>`:""}${admin?`<button class="btn ghost" data-edit="${esc(x.id)}">Editar</button><button class="btn ghost" data-delete="${esc(x.id)}">Excluir</button>`:""}</div><small>${x.downloads||0} acessos ao download</small></div></article>`).join("");
 document.querySelectorAll("#catalog [data-open]").forEach(b=>b.onclick=()=>openDetail(b.dataset.open));document.querySelectorAll("#catalog .cover,#catalog .cover-placeholder").forEach(b=>{b.onclick=()=>openDetail(b.closest("[data-game]").dataset.game);});
 document.querySelectorAll("#catalog img[data-cover]").forEach(img=>{img.src=db.storage.from("game-covers").getPublicUrl(img.dataset.cover).data.publicUrl;});
 document.querySelectorAll("#catalog img.cover").forEach(fitCoverVisual26);
 document.querySelectorAll("#catalog [data-login]").forEach(b=>b.onclick=()=>$("auth-dialog").showModal());document.querySelectorAll("#catalog [data-edit]").forEach(b=>b.onclick=()=>{editGame(items.find(x=>x.id===b.dataset.edit));});document.querySelectorAll("#catalog [data-delete]").forEach(b=>b.onclick=async()=>{if(!admin||!confirm("Excluir este cadastro?"))return;const {error}=await db.from("torrents").delete().eq("id",b.dataset.delete);if(error)alert(error.message);else await load();});document.querySelectorAll("#catalog [data-file]").forEach(b=>b.onclick=()=>downloadFile(b.dataset.file,b.dataset.id));document.querySelectorAll("#catalog [data-magnet-open]").forEach(b=>b.onclick=()=>openMagnet(b.dataset.magnetOpen,Number(b.dataset.slot)));document.querySelectorAll("#catalog [data-magnet]").forEach(b=>b.onclick=()=>copyMagnet(b.dataset.magnet,Number(b.dataset.slot)));}

 const detail=$('game-detail35'); window.robUltimateOpen=openDetail;
 function openDetail(id){if(!items.some(x=>x.id===id))return;returnY=window.scrollY;selected=id;db.rpc("rob_view318",{p_game:id}).then(async r=>{if(!r.error){await ranking();if(!selected)render();}});document.querySelector('main').classList.add('detail-mode35');detail.hidden=false;renderDetail();window.scrollTo(0,0);detail.querySelector('[data-back]').focus({preventScroll:true});}
 function closeDetail(){selected=null;detail.hidden=true;detail.replaceChildren();document.querySelector('main').classList.remove('detail-mode35');window.scrollTo(0,returnY);}
 function renderDetail(){const x=items.find(i=>i.id===selected);if(!x){closeDetail();return;}const cover=x.cover_path?db.storage.from('game-covers').getPublicUrl(x.cover_path).data.publicUrl:x.cover_url;detail.innerHTML=`<button class="btn ghost" data-back>← Voltar à biblioteca</button><div class="detail-hero35"><div class="detail-art35">${cover?`<img src="${esc(cover)}" alt="Capa de ${esc(x.title)}">`:`<div class="cover-placeholder">${esc(x.platform)}</div>`}</div><div class="detail-info35"><div class="eyebrow">GAMES ROB • DETALHES DO JOGO</div><h1>${esc(x.title)}</h1><span class="tag">${esc(x.platform)}</span><p class="detail-meta35">${Number(x.downloads)||0} acessos ao download ${x.created_at?' • Publicado em '+new Date(x.created_at).toLocaleDateString('pt-BR'):''}</p><h2>Sobre o jogo</h2><p class="detail-text35">${esc(x.description||'Sem descrição.')}</p><details class="additional-info3222"><summary>Informações adicionais <span class="info-open3222">Abrir ▾</span><span class="info-close3222">Fechar ▴</span></summary><p class="detail-text35" style="white-space:pre-wrap;overflow-wrap:anywhere">${renderInfo3221(x.details)}</p></details><div class="actions">${!user?'<button class="btn primary" data-detail-login>Entre para baixar</button>':`${x.torrent_path?'<button class="btn primary" data-detail-file>Baixar .torrent</button>':''}${magnetButtons(x)}`}</div></div></div>`;if(x.wallpaper_url){const img=document.createElement('img');img.className='detail-wall35';img.alt='';img.src=x.wallpaper_url;img.onerror=()=>img.remove();detail.querySelector('.detail-hero35').prepend(img);}detail.querySelector('[data-back]').onclick=closeDetail;detail.querySelector('[data-detail-login]')?.addEventListener('click',()=>$('auth-dialog').showModal());detail.querySelector('[data-detail-file]')?.addEventListener('click',()=>downloadFile(x.torrent_path,x.id));detail.querySelectorAll('[data-magnet-open]').forEach(b=>b.onclick=()=>openMagnet(x.id,Number(b.dataset.slot)));detail.querySelectorAll('[data-magnet]').forEach(b=>b.onclick=()=>copyMagnet(x.id,Number(b.dataset.slot)));window.dispatchEvent(new CustomEvent("rob-detail36",{detail:{id:x.id}}));}
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&selected&&!document.querySelector('dialog[open]'))closeDetail();});
 document.addEventListener('click',e=>{if(selected&&e.target.closest('button')?.textContent.trim()==='Gerenciar catálogo')closeDetail();},true);
 let downloadBusy=false;
 const quota=document.createElement('div');quota.style.cssText='margin:10px 0;color:#54d6ec;font-size:14px';quota.setAttribute('aria-live','polite');$('catalog').before(quota);
 function showQuota(q){quota.textContent=q.unlimited?'ADMIN • Downloads ilimitados':`Downloads disponíveis hoje: ${q.remaining}/10 • Renova à meia-noite (Brasília)`;}
 async function refreshQuota(){if(!user){quota.textContent='';return;}const {data,error}=await db.rpc('rob_download_status319');if(!error&&data)showQuota(data);else quota.textContent='Limite diário indisponível.';}
 async function authorize(id,method,action){if(!user){$('auth-dialog').showModal();return;}if(approval!=="approved"){alert("Seu cadastro precisa ser aprovado pelo ADMIN.");return;}if(downloadBusy)return;downloadBusy=true;try{const {data,error}=await db.rpc('rob_download319',{p_game:id,p_method:method});if(error||!data)throw new Error(error?.message||'Não foi possível verificar o limite.');showQuota(data);if(!data.allowed){alert('Você atingiu o limite de 10 downloads de hoje. Volte após a meia-noite (horário de Brasília).');return;}await action();await load();window.dispatchEvent(new Event('rob-stats-refresh'));}catch(e){alert('Download: '+e.message);}finally{downloadBusy=false;}}
 async function downloadFile(path,id){await authorize(id,'file',async()=>{const {data,error}=await db.storage.from('torrent-files').download(path);if(error)throw error;const u=URL.createObjectURL(data),a=document.createElement('a');a.href=u;a.download=path.split('/').pop();a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);});}
 function validMagnet(x){return x&&typeof x.magnet_link==='string'&&/^magnet:\?xt=urn:btih:(?:[a-f0-9]{40}|[a-z2-7]{32})(?:&|$)/i.test(x.magnet_link);}
 const magnetSlots=[['magnet_link','magnet_name'],['magnet_link2','magnet_name2'],['magnet_link3','magnet_name3']];
 function hasMagnet(x){return magnetSlots.some(([k])=>!!x[k]);}
 function magnetButtons(x){return magnetSlots.map(([k,n],i)=>x[k]?`<div style="display:flex;flex-direction:column;gap:6px;width:100%;margin:6px 0"><strong style="overflow-wrap:anywhere">${esc(x[n]||x.title)}</strong><div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn primary" data-magnet-open="${esc(x.id)}" data-slot="${i}">🧲 Baixar via Magnet</button><button class="btn ghost" data-magnet="${esc(x.id)}" data-slot="${i}">Copiar magnet</button></div></div>`:'').join('');}
 function getMagnet(id,slot){const x=items.find(i=>i.id===id);return x&&magnetSlots[slot]?x[magnetSlots[slot][0]]:null;}
 async function openMagnet(id,slot=0){const link=getMagnet(id,slot);if(!validMagnet({magnet_link:link})){alert('Link magnet inválido ou indisponível.');return;}await authorize(id,'magnet',async()=>{const a=document.createElement('a');a.href=link;document.body.appendChild(a);a.click();a.remove();});}
 async function copyMagnet(id,slot=0){const link=getMagnet(id,slot);if(!validMagnet({magnet_link:link}))return;await authorize(id,'magnet',async()=>{try{await navigator.clipboard.writeText(link);alert('Magnet copiado!');}catch{prompt('Copie o magnet:',link);}});}


 $("login-btn").onclick=()=>$("auth-dialog").showModal();$("logout-btn").onclick=async()=>{await db.auth.signOut();await refreshUser();await load();};
 $("auth-form").onsubmit=async e=>{e.preventDefault();$("auth-status").textContent="Entrando...";const {error}=await db.auth.signInWithPassword({email:$("email").value,password:$("password").value});$("auth-status").textContent=error?error.message:"Login realizado.";if(!error){$("auth-dialog").close();await refreshUser();await load();}};
 $("signup").onclick=async()=>{const {data,error}=await db.auth.signUp({email:$("email").value,password:$("password").value});$("auth-status").textContent=error?error.message:(data.session?"Cadastro enviado. Aguarde aprovação do ADMIN.":"Cadastro enviado. Confirme seu e-mail se solicitado e aguarde aprovação do ADMIN.");await refreshUser();await load();};

 const form321=$("upload-form"), publish321=$("publish321") || form321.querySelector('button[type="submit"]');

 const switchInfo3221 = "Baixe os arquivos do link acima e, se precisar descompactar arquivos em formatos como .7z, .zip ou .rar, use um programa de descompactação como o 7-Zip.\n\nVocê pode abrir ou instalar arquivos de jogos usando o emulador compatível com o Nintendo Switch.\n\nEmuladores recomendados:\n- Éden\n- Ryubing\n\nUtilize o arquivo prod.keys e o firmware compatível, extraídos do seu próprio console e obtidos de forma autorizada. Versão de referência: 20.5.0.\nPara o Eden, coloque o arquivo prod.keys na pasta keys dentro do diretório de configuração do emulador.\nPara o Ryubing, coloque o arquivo prod.keys na pasta system dentro do diretório de configuração do emulador.\nSe a instalação do firmware for necessária:\n- Para o Eden: Copie os arquivos de firmware para nand\\system\\Contents\\registered no diretório de configuração do emulador.\n- Para Ryubing: Use a opção de menu Ferramentas > Instalar Firmware.";
 const info3221=$('details'), platform3221=$('platform');
 const template3221=()=>platform3221.value==='Nintendo Switch'?switchInfo3221:'';
 let auto3221=template3221(), custom3221=false;
 info3221.addEventListener('input',()=>{custom3221=true;});
 platform3221.addEventListener('change',()=>{const next=template3221();if(!custom3221 && !editing && info3221.value===auto3221)info3221.value=next;auto3221=next;});
 $('restore-info3221').onclick=()=>{if(info3221.value && info3221.value!==template3221()&&!confirm('Substituir as informações atuais pelo texto padrão da plataforma?'))return;info3221.value=template3221();auto3221=info3221.value;custom3221=false;};
 function resetInfo3221(){auto3221=template3221();custom3221=false;info3221.value=auto3221;}

 async function png324(url,w,h,name){const {data:{session}}=await db.auth.getSession();if(!session)throw Error('Sessão expirada');const r=await fetch('https://kejsfrupceybpgzdmkjn.supabase.co/functions/v1/games-rob-auto-post',{method:'POST',headers:{Authorization:`Bearer ${session.access_token}`,'Content-Type':'application/json'},body:JSON.stringify({image:url})});if(!r.ok)throw Error('Imagem indisponível ('+r.status+')');const source=await r.blob();if(name==='capa')return coverPNG244(source,name);const img=await createImageBitmap(source);const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');const scale=Math.min(w/img.width,h/img.height);ctx.drawImage(img,(w-img.width*scale)/2,(h-img.height*scale)/2,img.width*scale,img.height*scale);img.close();const blob=await new Promise(resolve=>c.toBlob(resolve,'image/png'));if(!blob||blob.size>5*1024*1024)throw Error('PNG excede 5 MB');return new File([blob],name+'.png',{type:'image/png'});}
 const autoButton=$('auto-search324'), autoStatus=$('auto-status324'), autoResults=$('auto-results324');
 let autoSeq=0;
 function preview243(source,wide,trigger){
 const dialog=document.createElement('dialog');dialog.className='auto-preview243'+(wide?' wide':'');dialog.setAttribute('aria-label',wide?'Prévia do banner':'Prévia da capa');
 const head=document.createElement('div');head.className='preview-head243';const title=document.createElement('strong');title.textContent=wide?'Prévia do banner':'Prévia da capa';const close=document.createElement('button');close.type='button';close.textContent='Fechar ×';head.append(title,close);
 const image=document.createElement('img');image.alt=source.alt;image.referrerPolicy='no-referrer';image.src=source.currentSrc||source.src;
 const resolution=document.createElement('p');resolution.textContent='Resolução original: '+source.naturalWidth+' × '+source.naturalHeight+' px';
 const hint=document.createElement('p');hint.textContent='Imagem selecionada. Feche para continuar.';
 dialog.append(head,image,resolution,hint);document.body.append(dialog);close.onclick=()=>dialog.close();dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});dialog.addEventListener('close',()=>{dialog.remove();if(trigger.isConnected)trigger.focus({preventScroll:true});},{once:true});dialog.showModal();close.focus();
 }

 // Capas preservam todos os pixels e a proporção da imagem original.
 // O recorte só ocorre quando solicitado explicitamente no ajuste manual.
 async function coverPNG244(blob,name='capa',manual=null){
  if(name==='capa'&&!manual&&blob.type==='image/png'&&blob.size<=5*1024*1024){
   // PNG já pronto: manter o arquivo intacto.
   return new File([blob],name+'.png',{type:'image/png'});
  }
  const img=await createImageBitmap(blob);
  try{
   const c=document.createElement('canvas');
   const scale=name==='capa'?1:Math.min(1,2400/Math.max(img.width,img.height));
   const width=Math.max(1,Math.round(img.width*scale)),height=Math.max(1,Math.round(img.height*scale));
   const [l,t,r,b]=name==='capa'&&manual?manual.map((v,i)=>Math.round(Math.max(0,Math.min(20,Number(v)||0))*(i%2?height:width)/100)):[0,0,0,0];
   c.width=Math.max(1,width-l-r);c.height=Math.max(1,height-t-b);
   const ctx=c.getContext('2d');if(!ctx)throw Error('Não foi possível preparar a imagem.');
   if(name==='capa')ctx.drawImage(img,l,t,c.width,c.height,0,0,c.width,c.height);
   else ctx.drawImage(img,0,0,c.width,c.height);
   const png=await new Promise(resolve=>c.toBlob(resolve,'image/png'));
   if(!png||png.size>5*1024*1024)throw Error('PNG excede 5 MB. Escolha uma imagem menor; a capa não será recortada automaticamente.');
   return new File([png],name+'.png',{type:'image/png'});
  }finally{img.close();}
 }
 // Remove somente regiões de cor semelhante conectadas à borda da imagem.
 // Não recorta, redimensiona nem tenta adivinhar o contorno da embalagem.
 function backgroundMask25(data,w,h,tolerance,sample=null){
  const n=w*h,mask=new Uint8Array(n),queue=new Int32Array(n);
  const corners=[0,w-1,(h-1)*w,n-1];
  const colour=i=>[data[i*4],data[i*4+1],data[i*4+2]];
  const distance=(a,b)=>Math.max(Math.abs(a[0]-b[0]),Math.abs(a[1]-b[1]),Math.abs(a[2]-b[2]));
  // Uma cor precisa estar em pelo menos três cantos para a detecção automática.
  const samples=corners.filter(i=>data[4*i+3]>0).map(colour);
  const base=sample||samples.find(c=>samples.filter(s=>distance(s,c)<=tolerance).length>=3);
  if(!base)return {mask,count:0,detected:false};
  let head=0,tail=0,count=0;
  function visit(i){
   if(mask[i])return;
   const p=i*4;
   if(data[p+3]!==0&&(Math.abs(data[p]-base[0])>tolerance||Math.abs(data[p+1]-base[1])>tolerance||Math.abs(data[p+2]-base[2])>tolerance))return;
   mask[i]=1;queue[tail++]=i;if(data[p+3]>0)count++;
  }
  for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x);}
  for(let y=1;y<h-1;y++){visit(y*w);visit(y*w+w-1);}
  while(head<tail){const i=queue[head++],x=i%w;if(x>0)visit(i-1);if(x<w-1)visit(i+1);if(i>=w)visit(i-w);if(i<n-w)visit(i+w);}
  return {mask,count,detected:true};
 }
 async function removeBackground25(source,current,onApply,trigger){
  const bitmap=await createImageBitmap(source);
  const w=bitmap.width,h=bitmap.height;
  if(w*h>12000000){bitmap.close();throw Error('Imagem muito grande para edição de fundo. Escolha uma capa de até 12 megapixels.');}
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0);bitmap.close();
  const base=ctx.getImageData(0,0,w,h),pixels=ctx.createImageData(w,h);pixels.data.set(base.data);
  if(current&&current!==source){
   const bmp=await createImageBitmap(current);
   if(bmp.width===w&&bmp.height===h){ctx.clearRect(0,0,w,h);ctx.drawImage(bmp,0,0);pixels.data.set(ctx.getImageData(0,0,w,h).data);}
   bmp.close();
  }
  ctx.putImageData(pixels,0,0);
  const dialog=document.createElement('dialog');dialog.className='bg-editor25';dialog.setAttribute('aria-label','Remover fundo da capa');
  const make=(tag,text,parent=dialog)=>{const el=document.createElement(tag);if(text)el.textContent=text;parent.append(el);return el;};
  const head=make('div','');head.className='bg-head25';make('strong','Remover fundo da capa',head);
  const btn=(label,parent=dialog)=>{const b=make('button',label,parent);b.type='button';return b;};
  const close=btn('Fechar ×',head);close.onclick=()=>dialog.close();
  make('p','Remova somente o fundo externo. Confira se a moldura, os logotipos e os cantos permanecem intactos antes de aplicar.');
  const controls=make('div','');controls.className='bg-controls25';
  const toleranceLabel=make('label','Sensibilidade: ',controls),tol=make('input','',toleranceLabel);tol.type='range';tol.min='0';tol.max='60';tol.value='8';tol.step='1';const value=make('span','8',toleranceLabel);tol.oninput=()=>{value.textContent=tol.value;};
  const auto=btn('Detectar fundo',controls),pick=btn('Selecionar cor',controls),erase=btn('Apagar',controls),restore=btn('Restaurar',controls);
  const reset=btn('Voltar à original',controls),undo=btn('Desfazer',controls);undo.disabled=true;
  const brushLabel=make('label','Pincel: ',controls),brush=make('input','',brushLabel);brush.type='range';brush.min='1';brush.max='80';brush.value='15';brush.setAttribute('aria-label','Tamanho do pincel');
  const stage=make('div','');stage.className='bg-stage25';canvas.setAttribute('aria-label','Prévia editável da capa');stage.append(canvas);
  const status=make('p','Detecte o fundo ou selecione uma cor externa. Use Restaurar para recuperar detalhes.');status.setAttribute('role','status');
  const actions=make('div','');actions.className='bg-actions25';const before=btn('Mostrar original',actions),apply=btn('Aplicar fundo transparente',actions);apply.className='bg-primary25';
  let mode='',sample=null,previous=null,pressed=false,last=null,showingOriginal=false,busy=false;
  function remember(){previous=new Uint8ClampedArray(pixels.data);undo.disabled=false;}
  function render(){ctx.putImageData(showingOriginal?base:pixels,0,0);}
  function setMode(v){mode=v;for(const [el,key] of [[pick,'pick'],[erase,'erase'],[restore,'restore']])el.setAttribute('aria-pressed',String(v===key));canvas.style.cursor=v?'crosshair':'default';}
  function editable(){if(showingOriginal){showingOriginal=false;before.textContent='Mostrar original';render();}}
  function detect(colour){
   editable();const result=backgroundMask25(base.data,w,h,Number(tol.value),colour);
   if(!result.detected||!result.count){status.textContent='Nenhum fundo uniforme encontrado. Selecione uma cor externa ou use Apagar.';return;}
   remember();pixels.data.set(base.data);
   for(let i=0;i<result.mask.length;i++)if(result.mask[i])pixels.data[i*4+3]=0;
   render();status.textContent='Fundo detectado. Confira a moldura; use Restaurar se alguma parte dela desaparecer.';
  }
  auto.onclick=()=>{setMode('');sample=null;detect(null);};
  pick.onclick=()=>{editable();setMode('pick');status.textContent='Clique em uma região do fundo externo da capa.';};
  erase.onclick=()=>{editable();setMode('erase');status.textContent='Arraste o pincel para apagar pequenas áreas.';};
  restore.onclick=()=>{editable();setMode('restore');status.textContent='Arraste o pincel sobre a moldura para restaurá-la.';};
  reset.onclick=()=>{editable();remember();pixels.data.set(base.data);render();setMode('');status.textContent='Imagem original restaurada.';};
  undo.onclick=()=>{if(!previous)return;editable();pixels.data.set(previous);previous=null;undo.disabled=true;render();};
  before.onclick=()=>{showingOriginal=!showingOriginal;before.textContent=showingOriginal?'Mostrar resultado':'Mostrar original';render();};
  function point(e){const b=canvas.getBoundingClientRect();return [Math.max(0,Math.min(w-1,Math.floor((e.clientX-b.left)*w/b.width))),Math.max(0,Math.min(h-1,Math.floor((e.clientY-b.top)*h/b.height)))];}
  function dab(x,y){
   const b=canvas.getBoundingClientRect(),radius=Math.max(1,Number(brush.value)*w/b.width/2),rr=radius*radius;
   for(let yy=Math.max(0,Math.floor(y-radius));yy<=Math.min(h-1,Math.ceil(y+radius));yy++)for(let xx=Math.max(0,Math.floor(x-radius));xx<=Math.min(w-1,Math.ceil(x+radius));xx++){
    if((xx-x)**2+(yy-y)**2>rr)continue;const p=(yy*w+xx)*4;if(mode==='erase')pixels.data[p+3]=0;else pixels.data.set(base.data.subarray(p,p+4),p);
   }
  }
  canvas.onpointerdown=e=>{
   if(!mode||busy)return;e.preventDefault();editable();const p=point(e);
   if(mode==='pick'){const i=(p[1]*w+p[0])*4;sample=Array.from(base.data.subarray(i,i+3));setMode('');detect(sample);return;}
   remember();pressed=true;last=p;canvas.setPointerCapture(e.pointerId);dab(...p);render();
  };
  canvas.onpointermove=e=>{if(!pressed)return;const p=point(e),steps=Math.max(1,Math.ceil(Math.hypot(p[0]-last[0],p[1]-last[1])/2));for(let i=1;i<=steps;i++)dab(last[0]+(p[0]-last[0])*i/steps,last[1]+(p[1]-last[1])*i/steps);last=p;render();};
  canvas.onpointerup=canvas.onpointercancel=()=>{pressed=false;last=null;};
  apply.onclick=async()=>{
   if(busy)return;busy=true;apply.disabled=true;editable();
   try{const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));if(!blob||blob.size>5*1024*1024)throw Error('PNG excede 5 MB. Use uma imagem menor.');
    const ok=await onApply(new File([blob],'capa.png',{type:'image/png'}));if(ok)dialog.close();else throw Error('Não foi possível aplicar. Tente novamente.');
   }catch(e){status.textContent=e.message;}finally{busy=false;apply.disabled=false;}
  };
  dialog.addEventListener('close',()=>{dialog.remove();if(trigger.isConnected)trigger.focus({preventScroll:true});},{once:true});
  document.body.append(dialog);dialog.showModal();close.focus();
 }
 function google244(wide){const name=$('title').value.trim();if(!name){autoStatus.textContent='Digite o nome do jogo primeiro.';return;}const q=name+' '+$('platform').value+(wide?' wallpaper 1920x1080':' box cover');window.open('https://www.google.com/search?tbm=isch&q='+encodeURIComponent(q),'_blank','noopener,noreferrer');}
 $('google-cover244').onclick=()=>google244(false);$('google-wall244').onclick=()=>google244(true);
 for(const target of ['cover','wallpaper']){
 let url='',seq=0,original=null,processed=null;
 const status=$('paste-status-'+target),preview=$('paste-preview-'+target),zone=$('paste-zone-'+target),button=$('paste-button-'+target);
 async function pasteImage(blob,manual=null){if(!admin||saving)return;const current=++seq;try{status.textContent='Convertendo para PNG...';const file=await coverPNG244(blob,target==='cover'?'capa':'wallpaper',manual);if(current!==seq)return;const dt=new DataTransfer();dt.items.add(file);$(target+'-file').files=dt.files;original=blob;processed=$(target+'-file').files[0];$(target+'-url').value='';if(target==='wallpaper')$('wallpaper-remove').checked=false;if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(file);preview.src=url;preview.hidden=false;preview.onclick=()=>preview243(preview,target==='wallpaper',button);status.textContent='Imagem PNG pronta para publicar.';}catch(e){status.textContent=e.message;}}
 if(target==='cover')$('remove-bg25').onclick=async()=>{
  if(!admin||saving)return;
  const trigger=$('remove-bg25'),selectedFile=$('cover-file').files[0],revision=seq;
  trigger.disabled=true;
  try{
   let current=selectedFile;
   if(!current){
    const remote=$('cover-url').value.trim()||(editing?.cover_path?db.storage.from('game-covers').getPublicUrl(editing.cover_path).data.publicUrl:editing?.cover_url);
    if(!remote)throw Error('Cole ou escolha uma capa primeiro.');
    const response=await fetch(remote,{credentials:'omit'});if(!response.ok)throw Error('Não foi possível carregar a capa. Envie o arquivo original.');
    current=await response.blob();
   }
   if(revision!==seq||!admin)return;
   const source=selectedFile&&selectedFile===processed&&original?original:current;
   await removeBackground25(source,current,async file=>{
    if(revision!==seq||!admin||saving)return false;
    const dt=new DataTransfer();dt.items.add(file);$('cover-file').files=dt.files;original=source;processed=$('cover-file').files[0];$('cover-url').value='';seq++;
    if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(file);preview.src=url;preview.hidden=false;preview.onclick=()=>preview243(preview,false,button);
    status.textContent='PNG com fundo transparente pronto para salvar. A capa mantém suas dimensões originais.';return true;
   },trigger);
  }catch(e){status.textContent=e.message||'Não foi possível abrir a imagem. Envie o arquivo original.';}finally{trigger.disabled=false;}
 };
 $(target+'-file').addEventListener('change',()=>{
  seq++;original=null;processed=null;if(url)URL.revokeObjectURL(url);url='';
  const file=$(target+'-file').files[0];preview.hidden=!file;
  if(file){url=URL.createObjectURL(file);preview.src=url;preview.onclick=()=>preview243(preview,target==='wallpaper',button);status.textContent=target==='cover'?'Capa selecionada: imagem inteira, sem recorte automático.':'Banner selecionado.';}
  else{preview.removeAttribute('src');status.textContent='';}
 });
 zone.addEventListener('paste',e=>{const item=[...e.clipboardData.items].find(i=>i.kind==='file'&&i.type.startsWith('image/'));if(item){e.preventDefault();pasteImage(item.getAsFile());}else status.textContent='Copie a imagem, não o endereço.';});
 button.onclick=async()=>{try{const items=await navigator.clipboard.read();for(const item of items){const type=item.types.find(t=>t.startsWith('image/'));if(type){await pasteImage(await item.getType(type));return;}}throw Error('Sem imagem');}catch{zone.focus();status.textContent='Pressione Ctrl + V aqui para colar a imagem.';}};
 form321.addEventListener('reset',()=>{seq++;original=null;processed=null;if(url)URL.revokeObjectURL(url);url='';preview.hidden=true;preview.removeAttribute('src');status.textContent='';});
 }
 const clearAuto=()=>{autoSeq++;autoResults.replaceChildren();autoStatus.textContent='';autoButton.disabled=false;};
 form321.addEventListener('reset',clearAuto);$('title').addEventListener('input',clearAuto);$('platform').addEventListener('change',clearAuto);
 const https324=v=>{try{const u=new URL(typeof v==='string'?v.startsWith('//')?'https:'+v:v:'');return u.protocol==='https:'?u.href:'';}catch{return '';}};
 const image324=(v,size)=>https324(v?.url||v?.image_url||v)|| (v?.image_id&&/^[a-z0-9]+$/i.test(v.image_id)?`https://images.igdb.com/igdb/image/upload/t_${size}/${v.image_id}.jpg`:'');
 const list324=v=>Array.isArray(v)?v:Array.isArray(v?.data)?v.data:[];
 function platformName324(p){const n=normalize(typeof p==='string'?p:p?.abbreviation||p?.name);return ({'ps2':'PS2','playstation 2':'PS2','ps3':'PS3','playstation 3':'PS3','ps4':'PS4','playstation 4':'PS4','ps5':'PS5','playstation 5':'PS5','switch':'Nintendo Switch','nintendo switch':'Nintendo Switch','switch 2':'Nintendo Switch 2','nintendo switch 2':'Nintendo Switch 2','xbox360':'Xbox 360','xbox 360':'Xbox 360'})[n];}
 autoButton.onclick=async()=>{
 if(!admin)return;const name=$('title').value.trim();if(!name){autoStatus.textContent='Digite o nome do jogo primeiro.';return;}
 const seq=++autoSeq;autoButton.disabled=true;autoResults.replaceChildren();autoStatus.textContent='Consultando IGDB e SteamGridDB...';
 try{const {data:{session}}=await db.auth.getSession();if(!session)throw Error('Entre novamente na conta ADMIN.');
 const {data,error}=await db.functions.invoke('games-rob-auto-post',{body:{name,platform:$('platform').value},headers:{Authorization:`Bearer ${session.access_token}`}});
 if(seq!==autoSeq||!admin)return;if(error)throw Error('Falha na consulta: '+error.message);if(data?.error)throw Error(String(data.error));
 const games=list324(data?.games), grids=list324(data?.grids), heroes=list324(data?.heroes), imageGames=list324(data?.imageGames);
 if(!games.length&&!grids.length&&!heroes.length)throw Error('Nenhum resultado encontrado. Confira o nome do jogo.');
 const add=(tag,txt,parent=autoResults)=>{const el=document.createElement(tag);el.textContent=txt;parent.append(el);return el;};
 const gameSelect=add('select','');gameSelect.setAttribute('aria-label','Jogo encontrado');
 for(const [i,g] of games.entries()){const opt=add('option',g.name||g.title||'Resultado '+(i+1),gameSelect);opt.value=String(i);}
 if(!games.length)gameSelect.hidden=true;
 const panel=add('div','');let revision=0;
 const show=()=>{const rev=++revision;panel.replaceChildren();const g=games[Number(gameSelect.value)]||{};
 const active=()=>seq===autoSeq&&rev===revision&&admin;
 const platforms=(Array.isArray(g.platforms)?g.platforms:[]).map(platformName324).filter(Boolean);
 let desc=String(g.description_pt||g.summary_pt||g.description||g.summary||'');
 const coverChoices=[image324(g.cover,'cover_big')];const bannerChoices=[...list324(g.artworks).map(x=>image324(x,'1080p'))];
 const match=normalize(g.name||g.title||name);const imageMatch=imageGames.length===1&&normalize(imageGames[0]?.name)===match;
 if(imageMatch){coverChoices.push(...grids.map(x=>image324(x,'cover_big')));bannerChoices.push(...heroes.map(x=>image324(x,'1080p')));}
 const pick=(label,urls,wide)=>{add('p',label,panel);const grid=add('div','',panel);grid.className='auto-grid242 '+(wide?'wide':'');const state={value:'',pending:0};const buttons=[];let manual=false;
 const choose=(button,url)=>{state.value=url;for(const b of buttons)b.setAttribute('aria-pressed',String(b===button));};
 const keep=add('button','Manter atual',grid);keep.type='button';buttons.push(keep);keep.onclick=()=>{manual=true;choose(keep,'');};choose(keep,'');
 const candidates=[...new Set(urls.filter(Boolean))];const valid=new Map();
 for(const [i,url] of candidates.entries()){const button=add('button','',grid);button.type='button';button.hidden=true;buttons.push(button);button.setAttribute('aria-pressed','false');const img=add('img','',button);img.alt=label+' '+(i+1);img.referrerPolicy='no-referrer';const cap=add('span',i===0&&!wide&&g.cover?'IGDB • capa principal':'Imagem '+(i+1),button);state.pending++;
 img.onload=()=>{state.pending--;if(!active())return;const ratio=img.naturalWidth/img.naturalHeight;if(wide?ratio<1.5:ratio>0.85||ratio<0.45){button.remove();return;}button.hidden=false;cap.textContent+=' • '+img.naturalWidth+'×'+img.naturalHeight;valid.set(i,button);if(!manual){const first=Math.min(...valid.keys());choose(valid.get(first),candidates[first]);}};img.onerror=()=>{state.pending--;button.remove();};button.onclick=()=>{manual=true;choose(button,url);preview243(img,wide,button);};img.src=url;}
 return state;};
 const cover=pick('Capas verticais — escolha uma',coverChoices,false),banner=pick('Banners horizontais — escolha um',bannerChoices,true);
 const descBox=add('textarea','',panel);descBox.value=desc;descBox.rows=5;descBox.maxLength=600;descBox.setAttribute('aria-label','Descrição editável');const translation=add('p','',panel);let translating=false;let edited=false;descBox.oninput=()=>{edited=true;};
 if(platforms.length)add('p','Plataformas encontradas: '+platforms.join(', '),panel);
 const apply=add('button','Aplicar informações selecionadas',panel);apply.type='button';apply.className='btn primary';
 const translate=async()=>{if(translating||!active())return;translating=true;apply.disabled=true;translation.textContent='Traduzindo automaticamente…';let t;try{if(!globalThis.Translator)throw Error('Navegador sem tradução local');t=await Translator.create({sourceLanguage:'en',targetLanguage:'pt'});let result=await t.translate(desc);if(active()&&!edited){result=result.replace(/\bvolumétrica aventura 3D\b/gi,'aventura 3D pelo mundo').replace(/\baumentar o dirigível\b/gi,'abastecer a nave');descBox.value=result;translation.textContent='Traduzido para português. Revise antes de publicar.';}}catch(e){if(active())translation.textContent='Tradução automática indisponível. Edite o texto ou tente novamente.';}finally{t?.destroy();translating=false;if(active())apply.disabled=false;}};
 if(desc&&!g.description_pt&&!g.summary_pt){const retry=add('button','Tentar tradução novamente',panel);retry.type='button';retry.className='btn ghost';retry.onclick=()=>{edited=false;translate();};translate();}
 apply.onclick=async()=>{if(!active()||translating)return;if(cover.pending||banner.pending){autoStatus.textContent='Aguarde o carregamento das miniaturas.';return;}if(!confirm('Preencher os campos selecionados? Nenhum jogo será publicado.'))return;
 apply.disabled=true;autoStatus.textContent='Convertendo imagens para PNG...';try{const files=await Promise.all([cover.value?png324(cover.value,600,900,'capa'):null,banner.value?png324(banner.value,1920,1080,'banner'):null]);if(!active())return;for(const [i,id,url] of [[0,'cover-file','cover-url'],[1,'wallpaper-file','wallpaper-url']]){if(files[i]){const dt=new DataTransfer();dt.items.add(files[i]);$(id).files=dt.files;$(url).value='';$(id).dispatchEvent(new Event('change'));}}if(files[1])$('wallpaper-remove').checked=false;if(descBox.value)$('description').value=descBox.value.slice(0,600);if(platforms.length===1){$('platform').value=platforms[0];$('platform').dispatchEvent(new Event('change'));}autoStatus.textContent='Informações preenchidas. Confira antes de publicar.';}catch(e){if(active())autoStatus.textContent='Não foi possível converter: '+e.message;}finally{apply.disabled=false;}};};
 gameSelect.onchange=show;show();autoStatus.textContent='Consulta concluída. Escolha o jogo e as miniaturas.';
 }catch(e){if(seq===autoSeq)autoStatus.textContent=e.message||'Erro na consulta.';}finally{if(seq===autoSeq)autoButton.disabled=false;}
 };

 function cleanInfo3222(value){return String(value||'').replace(/\[([^\]\n]+)\]\((?:https?:\/\/|www\.)[^\s)]+\)/gi,'$1').replace(/\s*\((?:https?:\/\/|www\.)[^\s)]+\)/gi,'').replace(/(?:https?:\/\/|www\.)[^\s<>]+/gi,'').replace(/[ \t]+(?=\n|$)/g,'').replace(/:[ \t]*(?=\n|$)/g,':').replace(/(^[ \t]*- [^\n:]+):(?=\n|$)/gm,'$1').trim();}
 function renderInfo3221(value){return esc(cleanInfo3222(value)||'Não informadas.');}
 publish321.textContent="Publicar jogo";
 const draft321=$("save-draft321") || document.createElement('button');draft321.type='submit';draft321.className='btn ghost';draft321.textContent='Salvar rascunho';draft321.formNoValidate=true;if(!draft321.isConnected)publish321.before(draft321);draft321.disabled=false;
 const draftPanel=document.createElement('section');draftPanel.className='panel hidden';draftPanel.style.cssText='margin:16px 0;padding:16px;border:1px solid #29435a;border-radius:12px';$('upload-panel').after(draftPanel);
 function editGame(x){if(!admin||!x)return;editing=x;form321.reset();for(const [id,k] of Object.entries({title:'title',platform:'platform',details:'details',description:'description',magnet:'magnet_link','magnet-name':'magnet_name','magnet2':'magnet_link2','magnet-name2':'magnet_name2','magnet3':'magnet_link3','magnet-name3':'magnet_name3','cover-url':'cover_url','wallpaper-url':'wallpaper_url'}))$(id).value=k==='details'?cleanInfo3222(x[k]):x[k]||'';custom3221=true;auto3221=template3221();$('upload-status').textContent=x.is_draft?'Editando rascunho: '+x.title:'Editando jogo: '+x.title;publish321.textContent=x.is_draft?'Publicar jogo':'Salvar e publicar';$('upload-panel').scrollIntoView();}
 let draftLoadVersion=0;
 async function loadDrafts(){const version=++draftLoadVersion;draftPanel.classList.toggle('hidden',!admin);draftPanel.replaceChildren();drafts=[];if(!admin)return;const {data,error}=await db.from('torrents').select('*').eq('is_draft',true).order('created_at',{ascending:false});if(version!==draftLoadVersion||!admin)return;draftPanel.replaceChildren();const h=document.createElement('h3');h.textContent='Meus rascunhos ('+(data||[]).length+')';draftPanel.append(h);if(error){draftPanel.append(error.message);return;}drafts=data||[];for(const x of drafts){const row=document.createElement('div');row.style.cssText='display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:12px 0';const label=document.createElement('span');label.textContent=x.title+' • '+(x.torrent_path||hasMagnet(x)?'Download cadastrado':'Aguardando download');row.append(label);for(const [name,fn] of [['Editar',()=>editGame(x)],['Excluir',async()=>{if(!confirm('Excluir rascunho '+x.title+'?'))return;const {error}=await db.from('torrents').delete().eq('id',x.id).eq('is_draft',true);if(error)alert(error.message);else{if(editing?.id===x.id){editing=null;form321.reset();resetInfo3221();}await loadDrafts();}}]]){const b=document.createElement('button');b.type='button';b.className='btn ghost';b.textContent=name;b.onclick=fn;row.append(b);}draftPanel.append(row);}}
 $("upload-form").onsubmit=async e=>{e.preventDefault();$("upload-status").textContent="";if(!admin){$("upload-status").textContent="Entre na sua conta para publicar.";return;}
 const isDraft=e.submitter===draft321;if(saving)return;if(!$("title").value.trim()||!$("platform").value){$("upload-status").textContent="Informe título e plataforma.";return;}if(!isDraft&&!$("rights").checked){$("upload-status").textContent="Confirme a autorização para compartilhar.";return;}if(isDraft&&editing&&!editing.is_draft&&!confirm("Retirar este jogo do catálogo e salvar como rascunho?"))return;
 const tf=$("torrent-file").files[0],cf=$("cover-file").files[0],magnet=$("magnet").value.trim(),magnet2=$("magnet2").value.trim(),magnet3=$("magnet3").value.trim(),coverUrl=$("cover-url").value.trim();if(!isDraft&&!tf&&!magnet&&!magnet2&&!magnet3&&!editing?.torrent_path){$("upload-status").textContent="Envie um .torrent ou informe um magnet.";return;}if([magnet,magnet2,magnet3].some(m=>m&&!validMagnet({magnet_link:m}))){$("upload-status").textContent="Link magnet inválido.";return;}if(tf&&(!tf.name.toLowerCase().endsWith(".torrent")||tf.size>10*1024*1024)){$("upload-status").textContent="O .torrent deve ter até 10 MB.";return;}if(cf&&(!/^image\/(jpeg|png|webp)$/.test(cf.type)||cf.size>5*1024*1024)){$("upload-status").textContent="A capa deve ser JPG, PNG ou WEBP de até 5 MB.";return;}if(coverUrl&&!/^https:\/\/.+/i.test(coverUrl)){$("upload-status").textContent="Use uma URL HTTPS válida para a capa.";return;}
 const wf=$("wallpaper-file").files[0],wu=$("wallpaper-url").value.trim(),removeWallpaper=$("wallpaper-remove").checked;
 if(wf&&(!/^image\/(jpeg|png|webp)$/.test(wf.type)||wf.size>5*1024*1024)){ $("upload-status").textContent="Wallpaper deve ser JPG, PNG ou WEBP de até 5 MB.";return;}
 if(wu&&!/^https:\/\/.+/i.test(wu)){ $("upload-status").textContent="Use URL HTTPS para o wallpaper.";return;}
 if(removeWallpaper&&wf){$("upload-status").textContent="Desmarque remover para enviar outro wallpaper.";return;}
 saving=true;draft321.disabled=publish321.disabled=true;try{$("upload-status").textContent="Enviando...";let torrentPath=editing?.torrent_path||null,coverPath=editing?.cover_path||null;
 let pngCover=null;if(cf){pngCover=cf.name==='capa.png'&&cf.type==='image/png'?cf:await coverPNG244(cf);}else if(coverUrl&&coverUrl!==editing?.cover_url){try{const response=await fetch(coverUrl,{credentials:'omit',referrerPolicy:'no-referrer'});if(!response.ok)throw Error('Imagem indisponível');pngCover=await coverPNG244(await response.blob());}catch{throw Error('Não foi possível converter a URL da capa. Copie a imagem e cole no painel ou envie o arquivo.');}}
 if(tf){torrentPath=`${user.id}/${Date.now()}-${tf.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;const {error}=await db.storage.from("torrent-files").upload(torrentPath,tf,{contentType:"application/x-bittorrent"});if(error){$("upload-status").textContent="Erro no torrent: "+error.message;return;}}
 if(pngCover){coverPath=`${user.id}/${crypto.randomUUID()}-capa.png`;const {error}=await db.storage.from("game-covers").upload(coverPath,pngCover,{contentType:"image/png"});if(error){$("upload-status").textContent="Erro na capa: "+error.message;return;}}
 let wallpaperUrl=removeWallpaper?null:(wu||null);
 if(wf){const path=`${user.id}/wallpapers/${crypto.randomUUID()}-${wf.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`;const {error}=await db.storage.from("game-covers").upload(path,wf,{contentType:wf.type});if(error){$("upload-status").textContent="Erro no wallpaper: "+error.message;return;}wallpaperUrl=db.storage.from("game-covers").getPublicUrl(path).data.publicUrl;}
 const row={is_draft:isDraft,wallpaper_url:wallpaperUrl,title:$("title").value.trim(),platform:$("platform").value,details:cleanInfo3222($("details").value),description:$("description").value.trim(),magnet_link:magnet||null,magnet_link2:magnet2||null,magnet_link3:magnet3||null,magnet_name:magnet?$("magnet-name").value.trim()||null:null,magnet_name2:magnet2?$("magnet-name2").value.trim()||null:null,magnet_name3:magnet3?$("magnet-name3").value.trim()||null:null,torrent_path:torrentPath,cover_path:coverPath,cover_url:pngCover?null:(coverUrl||null),owner_id:editing?.owner_id||user.id};
 const occupied=magnetSlots.map(([k,n])=>[row[k],row[n]]).filter(([link])=>link);magnetSlots.forEach(([k,n],i)=>{row[k]=occupied[i]?.[0]||null;row[n]=occupied[i]?.[1]||null;});
 const {error}=await (editing?db.from("torrents").update(row).eq("id",editing.id):db.from("torrents").insert(row));if(error){$("upload-status").textContent="Erro ao publicar: "+error.message;return;}editing=null;$("upload-form").reset();resetInfo3221();publish321.textContent="Publicar jogo";$("upload-status").textContent=isDraft?"Rascunho salvo!":"Jogo publicado!";await load();}catch(err){$("upload-status").textContent=err.message;}finally{saving=false;draft321.disabled=publish321.disabled=false;}};
 $("cancel-edit").onclick=()=>{publish321.textContent="Publicar jogo";editing=null;$("upload-form").reset();resetInfo3221();};$("sort").onchange=async()=>{if(!admin||!orderReady)return;const choice=$("sort").value;$("sort").disabled=true;const {error}=await db.rpc("rob_sort318",{p_sort:choice});if(error)alert("Não foi possível salvar: "+error.message);await ranking();page=1;render();};$("prev").onclick=()=>{page--;render();};$("next").onclick=()=>{page++;render();};for(const p of ["", "PS2","PS3","PS4","PS5","Nintendo Switch","Nintendo Switch 2","Xbox 360"]){const b=document.createElement("button");b.textContent=p||"Todos";b.onclick=()=>{$("platform-filter").value=p;page=1;render();};$("consoles").append(b);}$("search").oninput=()=>{page=1;render();};$("platform-filter").onchange=()=>{page=1;render();};setInterval(async()=>{if(!document.hidden&&!selected&&!editing){await load();}},60000);db.auth.onAuthStateChange(()=>setTimeout(async()=>{await refreshUser();await load();},0));(async()=>{await refreshUser();await load();})();
})();