/* =====================================================================
   Capa 2: estado de interfaz, componentes reutilizables y vistas de
   administración (panel, catálogo, mesas, usuarios, configuración).
   ===================================================================== */
const U={view:null,nav:false,boot:true,f:{},carts:{},mesaId:null,cat:'Todos',sending:false,tok:{},sel:null,hf:{},khf:{},modalOk:null,auditQ:''};
const LOGO=`<svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true"><path d="M5 4l7 5h8l7-5v13c0 6-5 11-11 11S5 23 5 17z" fill="#1d1d20" stroke="#c9a45c" stroke-width="1.4" stroke-linejoin="round"/><ellipse cx="11.5" cy="16" rx="2.2" ry="3" fill="#c9a45c"/><ellipse cx="20.5" cy="16" rx="2.2" ry="3" fill="#c9a45c"/><path d="M16 20v2M14 23c1 1 3 1 4 0" stroke="#c9a45c" stroke-width="1.2" fill="none" stroke-linecap="round"/></svg>`;

/* ---------- componentes ---------- */
const badge=(t,c)=>`<span class="badge ${c}"><i></i>${t}</span>`;
const payBadge=p=>Q.esPagado(p)?badge('Pagado','green'):badge(Q.pagado(p)>0?'Pendiente '+money(Q.saldo(p)):'Pendiente de pago','red');
const prepBadge=p=>({pendiente:badge('Pendiente','gray'),preparacion:badge('En preparación','amber'),listo:badge('Listo','green')})[Q.prep(p)];
const estBadge=e=>({pendiente:badge('Pendiente','gray'),preparacion:badge('En preparación','amber'),listo:badge('Listo','green')})[e];
const empty=(t,s)=>`<div class="empty"><b>${t}</b>${s||''}</div>`;
const fld=(l,n,v='',a='')=>`<label class="fld"><span>${l}</span><input name="${n}" value="${esc(v)}" ${a}></label>`;
const sel=(l,n,opts,v,a='')=>`<label class="fld"><span>${l}</span><select name="${n}" ${a}>${opts.map(([k,t])=>`<option value="${esc(k)}" ${String(k)===String(v)?'selected':''}>${esc(t)}</option>`).join('')}</select></label>`;
const chk=(l,n,v)=>`<label class="chk"><input type="checkbox" name="${n}" ${v?'checked':''}> ${l}</label>`;
const sw=(on,act,id,lbl)=>`<button class="sw" role="switch" aria-checked="${!!on}" aria-label="${esc(lbl)}" data-act="${act}" data-id="${id}"></button>`;
const thumb=p=>p.imagen?`<img class="thumb" src="${p.imagen}" alt="">`:`<span class="thumb">${esc(p.nombre[0]||'?').toUpperCase()}</span>`;
const mesaTxt=id=>{const m=Q.mesa(id);return m?'Mesa '+m.numero:'—'};
const ESTADOS_MESA={disponible:['Disponible','green'],ocupada:['Ocupada','red'],limpieza:['En limpieza','amber']};
const mesaEstadoBadge=m=>m?badge(...ESTADOS_MESA[Q.mesaEstado(m)]):'';
const mesaLeyenda=()=>`<div class="row sm mesa-leyenda mb" aria-label="Estados de las mesas">${Object.entries(ESTADOS_MESA).map(([k,[t]])=>`<span class="mesa-${k}"><i></i>${t}</span>`).join('')}</div>`;
const val=k=>U.f[k]??'';

/* ---------- toast, modales ---------- */
let toastT;
function toast(m,bad){const t=$('#toast');t.textContent=m;t.className='on'+(bad?' bad':'');clearTimeout(toastT);toastT=setTimeout(()=>t.className='',bad?4200:2600)}
function openModal({title,body,submit='Guardar',onSubmit,wide,hideCancel,danger}){
  U.modalOk=onSubmit||null;
  $('#modal').innerHTML=`<div class="modal" data-act="mclose"><form class="mbox ${wide?'wide':''}" data-submit="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}" novalidate>
    <h3>${esc(title)}</h3><div id="merr" class="err" role="alert" hidden></div>${body}
    <div class="mact">${hideCancel?'':'<button type="button" class="btn sec" data-act="mclose">Cancelar</button>'}${onSubmit?`<button class="btn ${danger?'danger':''}" type="submit" id="msub">${submit}</button>`:'<button type="button" class="btn sec" data-act="mclose">Cerrar</button>'}</div></form></div>`;
  const f=$('#modal input:not([type=hidden]):not([type=checkbox]),#modal select,#modal button');if(f)f.focus();
}
const closeModal=()=>{$('#modal').innerHTML='';U.modalOk=null};
function confirmBox(msg,onYes,ok='Confirmar',danger){openModal({title:'Confirmar',body:`<p style="margin:0">${msg}</p>`,submit:ok,danger,onSubmit:async()=>{await onYes()}})}

/* ejecuta una acción de negocio mostrando errores sin romper la interfaz */
async function run(fn,okMsg){
  try{const r=await fn();if(okMsg)toast(okMsg);return r}
  catch(e){if(e instanceof AppErr)toast(e.message,true);else{console.error(e);toast('Error inesperado: '+e.message,true)}return undefined}
  finally{render()}
}

/* ---------- navegación por rol ---------- */
const NAV={
  administrador:[['panel','Panel principal'],['pedidos','Pedidos'],['historial','Historial de ventas'],['_','Catálogo'],['categorias','Categorías'],['productos','Productos'],['mesas','Mesas'],['_','Administración'],['usuarios','Usuarios'],['config','Restaurante'],['auditoria','Auditoría']],
  mozo:[['mozo','Mesas y pedidos'],['mispedidos','Mis pedidos']],
  cocina:[['cocina','Cocina'],['histCocina','Historial de pedidos']],
  caja:[['caja','Cobros'],['historial','Historial de ventas']],
};
const HOME={administrador:'panel',mozo:'mozo',cocina:'cocina',caja:'caja'};
const TITLES={panel:'Panel principal',pedidos:'Pedidos',historial:'Historial de ventas',categorias:'Categorías',productos:'Productos',mesas:'Mesas',usuarios:'Usuarios',config:'Datos del restaurante',auditoria:'Auditoría',mozo:'Mesas y pedidos',mispedidos:'Mis pedidos',cocina:'Cocina',histCocina:'Historial de pedidos',caja:'Cobros'};
const VIEWS={};

function render(){
  const ae=document.activeElement,fid=ae&&ae.id,ss=ae&&ae.selectionStart,se=ae&&ae.selectionEnd;
  const app=$('#app');
  if(U.boot){app.innerHTML=`<div class="splash"><div><div class="spin"></div><div class="mut">Cargando sistema…</div></div></div>`;return}
  if(!db.usuarios.length)app.innerHTML=viewSetup();
  else if(!Api.me()){if(sess.uid){sess={uid:null,viewAs:null};saveSess()}app.innerHTML=viewLogin()}
  else{
    const role=Api.role(),allowed=NAV[role].map(n=>n[0]);
    if(!U.view||!allowed.includes(U.view))U.view=HOME[role];
    app.innerHTML=shell(role);
  }
  if(fid){const n=document.getElementById(fid);if(n){n.focus();try{n.setSelectionRange(ss,se)}catch(e){}}}
}
function shell(role){
  const me=Api.me(),isAdm=me.rol==='administrador';
  const pend=db.pedidos.filter(p=>p.estado==='abierto'&&Q.prep(p)!=='listo').length;
  const porCobrar=db.pedidos.filter(p=>p.estado==='abierto'&&!Q.esPagado(p)).length;
  const items=NAV[role].map(([k,t])=>k==='_'?`<h5>${t}</h5>`:`<button class="nav" data-act="nav" data-id="${k}" ${U.view===k?'aria-current="page"':''}>${t}${k==='cocina'&&pend?`<span class="n">${pend}</span>`:''}${k==='caja'&&porCobrar?`<span class="n">${porCobrar}</span>`:''}</button>`).join('');
  const demo=isAdm?`<h5>Vista de demostración</h5>${['administrador','mozo','cocina','caja'].map(r=>`<button class="nav" data-act="viewas" data-id="${r}" ${role===r?'aria-current="page"':''}>${r==='administrador'?'Administrador':ROLES[r]}</button>`).join('')}`:'';
  return `<div class="shell"><aside class="side ${U.nav?'open':''}">
    <div class="logo">${LOGO}<span>${esc(db.config.nombre)}</span></div>${items}${demo}
    <div class="userbox"><div class="b">${esc(me.nombre)}</div><div class="sm mut mb">${ROLES[me.rol]} · @${esc(me.usuario)}</div><button class="btn sec s w" data-act="logout">Cerrar sesión</button></div></aside>
    <div class="main">${!persist?'<div class="warnbar">El navegador bloqueó el almacenamiento local: los datos se perderán al recargar la página.</div>':''}
    ${isAdm&&sess.viewAs?`<div class="viewas"><span><b>Vista de demostración:</b> estás viendo el sistema como ${ROLES[sess.viewAs]}. Las operaciones quedan registradas a nombre de ${esc(me.nombre)}.</span> <button class="btn sec s" data-act="viewas" data-id="administrador">Volver al administrador</button></div>`:''}
    <header class="top"><button class="btn sec s menu" data-act="menu" aria-label="Menú">☰</button><h2>${TITLES[U.view]}</h2>
      <div class="top-meta"><span class="top-restaurant">${esc(db.config.nombre)}</span><span class="sm mut">${tf(Date.now(),{weekday:'short',day:'2-digit',month:'short'})}</span></div>
      <div class="top-user"><span class="user-avatar" aria-hidden="true">${esc(me.nombre.trim().charAt(0).toUpperCase())}</span><div><b>${esc(me.nombre)}</b><span>${ROLES[role]}</span></div></div>
    </header>
    <main class="content">${VIEWS[U.view]()}</main></div></div>`;
}

/* ---------- acceso: configuración inicial y login ---------- */
function viewSetup(){return `<div class="auth"><form class="authcard" data-submit="setup" novalidate>
  <div class="logo">${LOGO}<span>El Gato Negro</span></div><h1>Configuración inicial</h1>
  <p class="mut" style="margin:0 0 18px">Crea la cuenta del administrador. Desde su panel podrás registrar categorías, productos, mesas y las cuentas de mozo, cocina y caja.</p>
  <div id="aerr" class="err" role="alert" hidden></div>
  ${fld('Nombre del restaurante','restaurante','El Gato Negro','maxlength="60" required')}
  ${fld('Tu nombre','nombre','','maxlength="60" autocomplete="name" required')}
  ${fld('Usuario','usuario','','maxlength="20" autocomplete="username" required')}
  <label class="fld"><span>Contraseña (mínimo 6 caracteres)</span><input type="password" name="clave" autocomplete="new-password" required></label>
  <button class="btn l w" type="submit">Crear administrador y entrar</button>
  <div class="note"><b>Versión de demostración.</b> Los datos se guardan solo en este navegador. No uses una contraseña real de otros servicios.</div></form></div>`}
function viewLogin(){return `<div class="auth"><form class="authcard" data-submit="login" novalidate>
  <div class="logo">${LOGO}<span>${esc(db.config.nombre)}</span></div><h1>Iniciar sesión</h1>
  <p class="mut" style="margin:0 0 18px">Sistema de gestión de pedidos y ventas.</p>
  <div id="aerr" class="err" role="alert" hidden></div>
  ${fld('Usuario','usuario','','autocomplete="username" required')}
  <label class="fld"><span>Contraseña</span><input type="password" name="clave" autocomplete="current-password" required></label>
  <button class="btn l w" type="submit">Entrar</button>
  <div class="note">Las cuentas de mozo, cocina y caja las crea el administrador. Para ver varios roles a la vez, abre esta página en otra pestaña e inicia sesión con otra cuenta: los cambios se sincronizan al instante.</div></form></div>`}

/* ---------- Panel principal (administrador) ---------- */
const RANGOS=[['hoy','Hoy'],['ayer','Ayer'],['7d','Últimos 7 días'],['todo','Todo']];
function enRango(t,r){const hoy=dayKey(Date.now());if(r==='todo')return true;if(r==='hoy')return dayKey(t)===hoy;if(r==='ayer')return dayKey(t)===dayKey(Date.now()-864e5);return t>=Date.now()-7*864e5}
VIEWS.panel=()=>{
  const r=U.f.rango||'hoy';
  const pagos=db.pagos.filter(x=>enRango(x.t,r)),peds=db.pedidos.filter(p=>enRango(p.t,r));
  const vend=r2(pagos.reduce((a,x)=>a+x.monto,0));
  const activos=db.pedidos.filter(p=>p.estado==='abierto');
  const porCobrar=r2(activos.reduce((a,p)=>a+Math.max(0,Q.saldo(p)),0));
  const mesasAct=db.mesas.filter(m=>m.activa),ocu=mesasAct.filter(m=>Q.mesaEstado(m)==='ocupada').length;
  const pagados=new Set(pagos.map(x=>x.pedidoId)).size;
  const porHora={};pagos.forEach(x=>{const h=hourOf(x.t);porHora[h]=(porHora[h]||0)+x.monto});
  const hs=Object.keys(porHora).map(Number);const h0=hs.length?Math.min(...hs,10):10,h1=hs.length?Math.max(...hs,21):21,max=Math.max(1,...Object.values(porHora));
  const bars=[];for(let h=h0;h<=h1;h++)bars.push(`<div title="${h}:00 · ${money(porHora[h]||0)}"><i style="height:${(porHora[h]||0)/max*100}%"></i>${h}</div>`);
  const met={};pagos.forEach(x=>met[x.metodo]=(met[x.metodo]||0)+x.monto);const mmax=Math.max(1,...Object.values(met));
  const top={};db.detalles.filter(d=>enRango(d.t,r)).forEach(d=>{const k=d.nombre;top[k]=top[k]||{c:0,m:0};top[k].c+=d.cant;top[k].m+=d.cant*d.precio});
  const tl=Object.entries(top).sort((a,b)=>b[1].c-a[1].c).slice(0,6);const tmax=Math.max(1,...tl.map(x=>x[1].c));
  const ej=db.productos.some(p=>p.ejemplo)||db.categorias.some(c=>c.ejemplo);
  return `<div class="row mb"><div class="tabs">${RANGOS.map(([k,t])=>`<button class="tab" aria-pressed="${r===k}" data-act="rango" data-id="${k}">${t}</button>`).join('')}</div></div>
  ${!db.productos.length?`<div class="card mb"><h3>Comienza por el catálogo</h3><p class="mut" style="margin:0 0 12px">Aún no hay productos. Registra categorías, productos y mesas, o carga un catálogo de ejemplo para recorrer el sistema.</p>
    <div class="row"><button class="btn" data-act="ejemplo">Cargar catálogo y mesas de ejemplo</button><button class="btn sec" data-act="nav" data-id="categorias">Crear categorías</button><button class="btn sec" data-act="nav" data-id="usuarios">Crear cuentas del personal</button></div></div>`:''}
  ${ej?`<div class="note mb" style="margin-top:0">Hay datos de ejemplo en el catálogo (demostración). <button class="btn sec s" data-act="quitarej">Quitar datos de ejemplo</button></div>`:''}
  <div class="grid g4 mb">
    <div class="card kpi"><b>${money(vend)}</b><span>Ventas cobradas</span></div>
    <div class="card kpi"><b>${peds.length}</b><span>Pedidos registrados</span></div>
    <div class="card kpi"><b class="red">${money(porCobrar)}</b><span>Por cobrar (pedidos abiertos)</span></div>
    <div class="card kpi"><b>${ocu}/${mesasAct.length}</b><span>Mesas ocupadas</span></div></div>
  <div class="grid g2 mb">
    <div class="card"><h3>Ventas por hora</h3>${pagos.length?`<div class="bars">${bars.join('')}</div>`:empty('Sin ventas en este periodo')}</div>
    <div class="card"><h3>Ventas por método de pago</h3>${pagos.length?Object.entries(met).map(([k,v])=>`<div class="hb"><span>${esc(k)}</span><div class="tr"><i style="width:${v/mmax*100}%"></i></div><b>${money(v)}</b></div>`).join('')+`<p class="sm mut" style="margin:10px 0 0">Pedidos cobrados: ${pagados} · Ticket promedio: ${money(pagados?vend/pagados:0)}</p>`:empty('Sin cobros en este periodo')}</div></div>
  <div class="grid g2">
    <div class="card"><h3>Productos más vendidos</h3>${tl.length?tl.map(([k,v])=>`<div class="hb"><span title="${esc(k)}" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(k)}</span><div class="tr"><i style="width:${v.c/tmax*100}%"></i></div><b>${v.c} u.</b></div>`).join(''):empty('Aún no hay pedidos en este periodo')}</div>
    <div class="card"><h3>Pedidos activos</h3>${activos.length?`<div class="tw" style="border:0"><table><tbody>${activos.slice().reverse().slice(0,8).map(p=>`<tr class="clk" data-act="ped" data-id="${p.id}"><td><b>${p.codigo}</b><div class="sm mut">${mesaTxt(p.mesaId)} · ${fT(p.t)}</div></td><td>${prepBadge(p)}</td><td>${payBadge(p)}</td><td class="r">${money(Q.total(p))}</td></tr>`).join('')}</tbody></table></div>`:empty('No hay pedidos activos')}</div></div>`;
};

/* ---------- Categorías ---------- */
VIEWS.categorias=()=>{
  return `<div class="row mb"><p class="mut" style="margin:0">Agrupa los productos que ve el mozo en el catálogo.</p><button class="btn sp" data-act="catnew">+ Nueva categoría</button></div>
  ${db.categorias.length?`<div class="tw"><table><thead><tr><th>Categoría</th><th>Productos</th><th>Activa</th><th class="r">Acciones</th></tr></thead><tbody>
  ${db.categorias.map(c=>`<tr><td class="b">${esc(c.nombre)}${c.ejemplo?' <span class="badge gray">ejemplo</span>':''}</td><td>${db.productos.filter(p=>p.categoriaId===c.id).length}</td><td>${sw(c.activa,'cattog',c.id,'Activa '+c.nombre)}</td>
  <td class="r"><button class="btn sec s" data-act="catedit" data-id="${c.id}">Editar</button> <button class="btn danger s" data-act="catdel" data-id="${c.id}">Eliminar</button></td></tr>`).join('')}</tbody></table></div>`
  :empty('Aún no hay categorías','<p>Crea la primera, por ejemplo: Comidas, Bebidas o Postres.</p>')}`;
};
const catForm=c=>`<input type="hidden" name="id" value="${c?c.id:''}">${fld('Nombre','nombre',c?c.nombre:'','maxlength="40" required')}${c?chk('Categoría activa','activa',c.activa):''}`;

/* ---------- Productos ---------- */
VIEWS.productos=()=>{
  const q=(U.f.pq||'').toLowerCase(),cf=U.f.pcat||'';
  const L=db.productos.filter(p=>(!q||p.nombre.toLowerCase().includes(q))&&(!cf||String(p.categoriaId)===cf));
  return `<div class="row mb"><input class="inp" style="max-width:260px" id="pq" data-m="pq" placeholder="Buscar producto" value="${esc(U.f.pq||'')}">
    <select class="inp" style="max-width:200px" data-m="pcat" aria-label="Filtrar por categoría"><option value="">Todas las categorías</option>${db.categorias.map(c=>`<option value="${c.id}" ${cf==c.id?'selected':''}>${esc(c.nombre)}</option>`).join('')}</select>
    <button class="btn sp" data-act="prodnew">+ Nuevo producto</button></div>
  ${L.length?`<div class="tw"><table><thead><tr><th>Producto</th><th>Categoría</th><th class="r">Precio</th><th>Disponible</th><th>Activo</th><th class="r">Acciones</th></tr></thead><tbody>
  ${L.map(p=>{const c=Q.cat(p.categoriaId);return `<tr><td><div class="row" style="flex-wrap:nowrap">${thumb(p)}<div><div class="b">${esc(p.nombre)}${p.ejemplo?' <span class="badge gray">ejemplo</span>':''}</div><div class="sm mut">${esc(p.descripcion||'')}</div></div></div></td>
  <td>${c?esc(c.nombre):'—'}</td><td class="r b">${money(p.precio)}${p.usaPresentaciones?`<div class="sm mut">${Q.presentaciones(p).length} presentaciones activas</div>`:''}</td><td>${sw(p.disponible,'prodisp',p.id,'Disponible '+p.nombre)}<div class="sm mut">${p.disponible?'Disponible':'Agotado'}</div></td><td>${sw(p.activo,'prodtog',p.id,'Activo '+p.nombre)}</td>
  <td class="r"><button class="btn sec s" data-act="prodedit" data-id="${p.id}">Editar</button> <button class="btn danger s" data-act="proddel" data-id="${p.id}">Eliminar</button></td></tr>`}).join('')}</tbody></table></div>`
  :empty(db.productos.length?'Ningún producto coincide':'Aún no hay productos',db.productos.length?'':'<p>Registra productos con su precio y categoría para que el mozo pueda venderlos.</p>')}`;
};
const prodForm=p=>`<input type="hidden" name="id" value="${p?p.id:''}"><input type="hidden" name="imagen" id="imgval" value="${p?esc(p.imagen||''):''}">
  ${fld('Nombre','nombre',p?p.nombre:'','maxlength="60" required')}
  <label class="fld"><span>Descripción (opcional)</span><textarea name="descripcion" maxlength="200">${esc(p?p.descripcion||'':'')}</textarea></label>
  <div class="frow">${sel('Categoría','categoriaId',db.categorias.map(c=>[c.id,c.nombre+(c.activa?'':' (inactiva)')]),p?p.categoriaId:(db.categorias[0]||{}).id)}
  ${fld('Precio base (S/)','precio',p?p.precio:'','inputmode="decimal" required')}</div>
  ${chk('Usa presentaciones','usaPresentaciones',p?.usaPresentaciones)}
  <fieldset class="presentaciones" id="presentaciones" ${p?.usaPresentaciones?'':'hidden'}>
    <legend>Presentaciones</legend>
    <p class="sm mut">Cada presentación tiene su propio precio. Desactiva las que ya no se ofrecen.</p>
    <div id="filasPresentacion">${(p?.presentaciones||[]).map(presentacionFila).join('')}</div>
    <button type="button" class="btn sec s" data-act="presnew">+ Agregar presentación</button>
  </fieldset>
  <div class="fld"><span>Imagen (opcional)</span><div class="row" style="flex-wrap:nowrap"><img id="imgprev" class="thumb" style="${p&&p.imagen?'':'display:none'}" src="${p&&p.imagen?p.imagen:''}" alt=""><input type="file" accept="image/*" data-img="1" style="flex:1"><button type="button" class="btn sec s" data-act="imgclear">Quitar</button></div><span class="hint">Se reduce automáticamente para guardarla en el navegador.</span></div>
  ${chk('Disponible (desmarca si está agotado)','disponible',p?p.disponible:true)}${p?chk('Producto activo en el catálogo','activo',p.activo):''}`;

const presentacionFila=(v={})=>`<div class="presentacion" data-presentacion="${esc(v.id||'')}">
  <div class="frow">${fld('Nombre o capacidad','',v.nombre,'data-nombre maxlength="60" placeholder="Vaso, jarra o 500 ml"')}
    ${fld('Precio (S/)','',v.precio,'data-precio inputmode="decimal"')}</div>
  <div class="row"><label class="chk"><input type="checkbox" data-activa ${v.activa!==false?'checked':''}> Activa</label>
    ${v.id?'':'<button type="button" class="btn sec s sp" data-act="presrm">Quitar</button>'}</div></div>`;

/* ---------- Mesas ---------- */
VIEWS.mesas=()=>{
  const L=db.mesas.slice().sort((a,b)=>a.numero-b.numero);
  return `<div class="row mb"><p class="mut" style="margin:0">Administra las mesas y su estado operativo.</p><span class="sp row"><button class="btn sec" data-act="meslote">+ Crear varias</button><button class="btn" data-act="mesnew">+ Nueva mesa</button></span></div>
  ${mesaLeyenda()}
  ${L.length?`<div class="tw"><table><thead><tr><th>Mesa</th><th>Capacidad</th><th>Estado actual</th><th>Habilitada</th><th class="r">Acciones</th></tr></thead><tbody>
  ${L.map(m=>{const o=Q.ocupacion(m);return `<tr><td class="b">Mesa ${m.numero}${m.ejemplo?' <span class="badge gray">ejemplo</span>':''}</td><td>${m.capacidad?m.capacidad+' personas':'—'}</td><td>${mesaEstadoBadge(m)}${o?` <span class="sm mut">${esc(o.codigo)}</span>`:''}</td><td>${sw(m.activa,'mestog',m.id,'Habilitada mesa '+m.numero)}</td>
  <td class="r"><button class="btn sec s" data-act="mesedit" data-id="${m.id}">Editar</button> <button class="btn danger s" data-act="mesdel" data-id="${m.id}">Eliminar</button></td></tr>`}).join('')}</tbody></table></div>`
  :empty('Aún no hay mesas','<p>Crea las mesas del salón para que los mozos puedan registrar pedidos.</p>')}`;
};
const mesaForm=m=>`<input type="hidden" name="id" value="${m?m.id:''}"><div class="frow">${fld('Número de mesa','numero',m?m.numero:(db.mesas.reduce((a,x)=>Math.max(a,x.numero),0)+1),'inputmode="numeric" required')}${fld('Capacidad (opcional)','capacidad',m&&m.capacidad?m.capacidad:'','inputmode="numeric"')}</div>${m?chk('Mesa habilitada','activa',m.activa):''}`;

/* ---------- Usuarios ---------- */
VIEWS.usuarios=()=>`<div class="row mb"><p class="mut" style="margin:0">Cuentas del personal y sus roles. Cada rol solo accede a sus módulos.</p><button class="btn sp" data-act="usernew">+ Nueva cuenta</button></div>
  <div class="tw"><table><thead><tr><th>Nombre</th><th>Usuario</th><th>Rol</th><th>Activo</th><th class="r">Acciones</th></tr></thead><tbody>
  ${db.usuarios.map(u=>`<tr><td class="b">${esc(u.nombre)}${u.id===Api.me().id?' <span class="badge gold">tú</span>':''}</td><td>@${esc(u.usuario)}</td><td>${badge(ROLES[u.rol],u.rol==='administrador'?'blue':'gray')}</td><td>${sw(u.activo,'usertog',u.id,'Activo '+u.usuario)}</td><td class="r"><button class="btn sec s" data-act="useredit" data-id="${u.id}">Editar</button></td></tr>`).join('')}</tbody></table></div>
  <div class="note">No se crean cuentas de prueba automáticamente. Crea una cuenta por cada persona del personal y asígnale su rol.</div>`;
const userForm=u=>`<input type="hidden" name="id" value="${u?u.id:''}">${fld('Nombre completo','nombre',u?u.nombre:'','maxlength="60" required')}
  <div class="frow">${fld('Usuario','usuario',u?u.usuario:'','maxlength="20" autocomplete="off" required')}${sel('Rol','rol',Object.entries(ROLES),u?u.rol:'mozo')}</div>
  <label class="fld"><span>${u?'Nueva contraseña (déjala vacía para no cambiarla)':'Contraseña (mínimo 6 caracteres)'}</span><input type="password" name="clave" autocomplete="new-password"></label>
  ${u?chk('Cuenta activa','activo',u.activo):''}`;

/* ---------- Restaurante / configuración ---------- */
VIEWS.config=()=>{const c=db.config;return `<form class="card" style="max-width:720px" data-submit="config" novalidate>
  <h3>Datos del restaurante</h3><p class="mut" style="margin:0 0 14px">Aparecen en los comprobantes impresos. Déjalos en blanco si aún no se definen.</p><div id="cerr" class="err" role="alert" hidden></div>
  ${fld('Nombre comercial','nombre',c.nombre,'maxlength="60" required')}
  <div class="frow">${fld('RUC (opcional)','ruc',c.ruc,'inputmode="numeric" maxlength="11"')}${fld('Teléfono (opcional)','telefono',c.telefono,'maxlength="30"')}</div>
  ${fld('Dirección (opcional)','direccion',c.direccion,'maxlength="120"')}${fld('Mensaje al pie del comprobante','pie',c.pie,'maxlength="100"')}
  <label class="fld"><span>Métodos de pago (separados por coma)</span><input name="metodos" value="${esc(c.metodos.join(', '))}"><span class="hint">«Efectivo» calcula el vuelto automáticamente. Los demás solo registran el medio utilizado.</span></label>
  ${sel('Zona horaria','tz',[['America/Lima','Perú (Lima)'],['America/Bogota','Colombia (Bogotá)'],['America/Guayaquil','Ecuador (Guayaquil)'],['America/La_Paz','Bolivia (La Paz)'],['America/Santiago','Chile (Santiago)'],['America/Mexico_City','México (Ciudad de México)']],c.tz)}
  <button class="btn" type="submit">Guardar cambios</button></form>
  <div class="card mt" style="max-width:720px"><h3>Zona de riesgo</h3><p class="mut" style="margin:0 0 12px">Borra todos los datos del sistema (usuarios, catálogo, pedidos y pagos) y vuelve a la configuración inicial.</p><button class="btn danger" data-act="reset">Reiniciar todo el sistema</button></div>`};

/* ---------- Auditoría ---------- */
VIEWS.auditoria=()=>{
  const q=(U.auditQ||'').toLowerCase();
  const L=db.eventos.slice().reverse().filter(e=>!q||(e.accion+' '+e.detalle+' '+e.usuario).toLowerCase().includes(q)).slice(0,300);
  return `<div class="row mb"><input class="inp" style="max-width:300px" id="aq" data-m="auditQ" placeholder="Buscar en el registro" value="${esc(U.auditQ||'')}"><span class="sp mut sm">Mostrando ${L.length} de ${db.eventos.length} eventos</span></div>
  ${L.length?`<div class="tw"><table><thead><tr><th>Fecha y hora</th><th>Usuario</th><th>Rol</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>${L.map(e=>`<tr><td class="sm" style="white-space:nowrap">${fDT(e.t)}</td><td>${esc(e.usuario)}</td><td>${esc(ROLES[e.rol]||e.rol)}</td><td>${badge(esc(e.accion),'gray')}</td><td class="sm">${esc(e.detalle)}${e.pedidoId?` <span class="gold">${codigo(e.pedidoId)}</span>`:''}</td></tr>`).join('')}</tbody></table></div>`:empty('Sin eventos')}`;
};
