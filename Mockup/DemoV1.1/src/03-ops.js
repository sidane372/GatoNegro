/* =====================================================================
   Capa 3: módulos operativos — mozo, cocina, caja, historial y
   comprobantes. Todos leen el MISMO pedido (mismo identificador).
   ===================================================================== */

/* ---------- Mozo: mesas, catálogo y carrito ---------- */
const cartOf=()=>U.carts[U.mesaId]?.items||[];
const lineaCart=id=>cartOf().find(l=>l.id===id);
function fichaProducto(p,bloqueado){
  const precios=Q.presentaciones(p).map(v=>v.precio);
  const disponible=p.disponible&&(!p.usaPresentaciones||precios.length>0);
  const precio=p.usaPresentaciones?(precios.length?'Desde '+money(Math.min(...precios)):''):money(p.precio);
  const accion=!p.disponible?'Agotado':!disponible?'Sin presentaciones activas':p.usaPresentaciones?'Elegir presentación':'+ Agregar';
  return `<div class="prod ${disponible?'':'off'}"><div class="ph">${p.imagen?`<img src="${p.imagen}" alt="">`:esc(p.nombre[0].toUpperCase())}</div>
    <div class="in"><span class="nm">${esc(p.nombre)}</span><span class="sm mut">${esc(Q.cat(p.categoriaId).nombre)}${p.descripcion?' · '+esc(p.descripcion):''}</span><span class="pr">${precio}</span>
    <button class="btn s ${disponible?'':'sec'}" data-act="add" data-id="${p.id}" ${disponible&&!bloqueado?'':'disabled'}>${accion}</button></div></div>`;
}

function presentacionModal(p,onSubmit){
  const opciones=Q.presentaciones(p);
  openModal({title:p.nombre,submit:'Agregar al pedido',onSubmit,body:`
    <fieldset class="presentaciones"><legend>Presentación</legend>
      ${opciones.map(v=>`<label class="opcion-presentacion row"><input type="radio" name="presentacionId" value="${esc(v.id)}" data-precio-opcion="${v.precio}">
        <span>${esc(v.nombre)}</span><b class="sp">${money(v.precio)}</b></label>`).join('')}
    </fieldset>
    ${fld('Cantidad','cant',1,'type="number" min="1" max="99" step="1" id="cantidadPresentacion"')}
    <div class="tot"><span>Subtotal</span><span id="subtotalPresentacion">—</span></div>`});
}

VIEWS.mozo=()=>{
  const mesas=db.mesas.filter(m=>m.activa).sort((a,b)=>a.numero-b.numero);
  if(!mesas.length)return empty('No hay mesas habilitadas','<p>El administrador debe registrar las mesas del salón.</p>');
  const cats=db.categorias.filter(c=>c.activa);
  if(U.cat!=='Todos'&&!cats.some(c=>String(c.id)===String(U.cat)))U.cat='Todos';
  const prods=db.productos.filter(p=>{const c=Q.cat(p.categoriaId);return p.activo&&c&&c.activa&&(U.cat==='Todos'||String(p.categoriaId)===String(U.cat))&&(!U.f.mq||p.nombre.toLowerCase().includes(U.f.mq.toLowerCase()))});
  const mesa=mesas.find(m=>m.id===U.mesaId),estado=mesa?Q.mesaEstado(mesa):null;
  const ped=mesa?Q.ocupacion(mesa):null,cart=mesa?cartOf():[];
  const lineas=cart.map(l=>{const p=Q.prod(l.pid);const opcion=p&&p.activo&&p.disponible&&Q.cat(p.categoriaId)?.activa&&Q.opcionVenta(p,l.presentacionId);return {l,p,opcion}});
  const tot=r2(lineas.reduce((a,{l,opcion})=>a+(opcion?opcion.precio*l.cant:0),0));
  const pagado=ped&&Q.esPagado(ped),ocupadaCerrada=estado==='ocupada'&&(!ped||ped.estado!=='abierto');
  const bloqueo=estado==='limpieza'?'La mesa está en limpieza. Habilítala cuando termine la limpieza.'
    :ocupadaCerrada?'La mesa sigue ocupada. Inicia la limpieza cuando los clientes se retiren.'
    :pagado&&!ped.adicionAutorizada?'El pedido ya está pagado. Para un consumo adicional el administrador debe autorizarlo.':'';
  const cambioOcupacion=cart.length>0&&U.carts[mesa.id].pedidoId!==(ped?.id??null);
  return `<div class="mozo"><div>
    ${mesaLeyenda()}
    <div class="mesas" role="group" aria-label="Mesas">${mesas.map(m=>{const e=Q.mesaEstado(m),o=Q.ocupacion(m);
      return `<button class="mesa mesa-${e}" aria-pressed="${mesa?.id===m.id}" data-act="mesa" data-id="${m.id}"><b>${m.numero}</b><small>${ESTADOS_MESA[e][0]}</small>${o&&Q.esPagado(o)?'<span class="sm mut">Pagado</span>':''}</button>`}).join('')}</div>
    ${!mesa?`<div class="note" style="margin:0 0 14px">Selecciona una mesa para registrar un pedido. Si la mesa está ocupada, los productos se agregan a su pedido abierto.</div>`:''}
    <div class="row"><div class="tabs"><button class="tab" aria-pressed="${U.cat==='Todos'}" data-act="cat" data-id="Todos">Todos</button>${cats.map(c=>`<button class="tab" aria-pressed="${String(U.cat)===String(c.id)}" data-act="cat" data-id="${c.id}">${esc(c.nombre)}</button>`).join('')}</div>
      <input class="inp sp" style="max-width:200px" id="mq" data-m="mq" placeholder="Buscar producto" value="${esc(U.f.mq||'')}"></div>
    ${prods.length?`<div class="prods">${prods.map(p=>fichaProducto(p,bloqueo||cambioOcupacion)).join('')}</div>`
      :`<div style="margin-top:14px">${empty(db.productos.length?'Sin productos en esta categoría':'El catálogo está vacío',db.productos.length?'':'<p>El administrador aún no registró productos.</p>')}</div>`}
  </div>
  <aside class="panel">
    <h3>${mesa?mesaTxt(mesa.id):'Sin mesa'}</h3>
    ${mesa?`<div class="mb">${mesaEstadoBadge(mesa)}</div>`:''}
    ${ped?`<div class="mb"><div class="row"><b>${ped.codigo}</b>${payBadge(ped)}${prepBadge(ped)}</div>
      ${Q.det(ped.id).map(d=>`<div class="row sm" style="justify-content:space-between;flex-wrap:nowrap;padding:3px 0"><span>${d.cant}× ${esc(nombreDetalle(d))}${d.adicion?`<span class="add">ADICIÓN ${d.adicion}</span>`:''}<br><span class="mut">${money(d.precio*d.cant)}</span></span>${estBadge(d.est)}</div>`).join('')}
      <div class="row sm mut" style="justify-content:space-between;margin-top:6px"><span>Total del pedido</span><b class="gold">${money(Q.total(ped))}</b></div></div>`:''}
    ${bloqueo?`<div class="note" style="margin-top:0">${bloqueo}</div>`
    :cambioOcupacion?`<div class="note" style="margin-top:0">La ocupación cambió y el borrador corresponde a la atención anterior.</div><button class="btn sec w mt" data-act="cartclear">Descartar borrador</button>`
    :lineas.length?lineas.map(({l,p,opcion})=>{const nombre=nombreDetalle({nombre:p?.nombre||l.nombre,presentacionNombre:l.presentacionId?(opcion?.nombre||l.presentacionNombre):null});return `<div class="ln"><div><b>${esc(nombre)}</b><div class="sm mut">${opcion?money(opcion.precio)+' c/u':'Ya no disponible'}</div></div>
      <div><div class="q"><button data-act="qty" data-id="${l.id}" data-d="-1" aria-label="Disminuir">−</button><b>${l.cant}</b><button data-act="qty" data-id="${l.id}" data-d="1" aria-label="Aumentar">+</button><button data-act="rm" data-id="${l.id}" aria-label="Quitar" title="Quitar">×</button></div><div class="sm r mut">${opcion?money(opcion.precio*l.cant):'—'}</div></div>
      <input class="inp" id="obs-${l.id}" data-obs="${l.id}" placeholder="Observación para cocina (opcional)" value="${esc(l.obs||'')}" maxlength="120" aria-label="Observación de ${esc(nombre)}"></div>`}).join('')
    :`<div class="empty" style="padding:22px 10px">${mesa?'Agrega productos desde el catálogo.':'Selecciona una mesa para comenzar.'}</div>`}
    ${estado==='ocupada'&&pagado?`<button class="btn sec w mt" data-act="limpiarMesa" data-id="${mesa.id}">Iniciar limpieza</button>`:''}
    ${estado==='limpieza'?`<button class="btn ok w mt" data-act="liberarMesa" data-id="${mesa.id}">Habilitar mesa</button>`:''}
    ${!bloqueo&&!cambioOcupacion?`<div class="tot"><span>${ped?'Adición':'Total'}</span><span>${money(tot)}</span></div>
    <button class="btn l w" data-act="send" ${!lineas.length||lineas.some(l=>!l.opcion)?'disabled':''}>${ped?'Enviar adición a cocina':'Enviar pedido'}</button>
    <p class="sm mut" style="margin:8px 0 0">El importe se valida con los precios vigentes del catálogo al enviar.</p>`:''}
  </aside></div>`;
};
VIEWS.mispedidos=()=>{
  const me=Api.me(),L=db.pedidos.filter(p=>p.usuarioId===me.id).slice().reverse();
  return L.length?pedidoTable(L):empty('Todavía no registraste pedidos','<p>Los pedidos que envíes desde «Mesas y pedidos» aparecerán aquí.</p>');
};

/* ---------- Cocina ---------- */
VIEWS.cocina=()=>{
  const act=db.pedidos.filter(p=>p.estado==='abierto'||Q.prep(p)!=='listo').sort((a,b)=>a.t-b.t);
  const cols=[['pendiente','Pedidos nuevos'],['preparacion','En preparación'],['listo','Listos para servir']];
  const card=p=>{
    const det=Q.det(p.id),st=Q.prep(p),nuevo=st==='pendiente'&&Date.now()-p.t<90000,late=st!=='listo'&&Date.now()-p.t>20*60000;
    const ult=Math.max(...det.map(d=>d.adicion));
    return `<div class="tk ${nuevo?'new':''}"><div class="hd"><div><span class="big">${mesaTxt(p.mesaId)}</span> <span class="mut">· ${p.codigo}</span>
      <div class="sm mut">${esc(p.usuarioNombre)} · recibido ${fT(p.t)} · <span class="timer ${late?'late':''}" data-since="${p.t}">${since(p.t)}</span></div></div>${payBadge(p)}</div>
      <div class="mb">${mesaEstadoBadge(Q.mesa(p.mesaId))}</div>
      ${det.map(d=>`<div class="li ${d.est==='listo'?'done':''}"><div><b>${d.cant}×</b> ${esc(nombreDetalle(d))}${d.adicion?`<span class="add">ADICIÓN ${d.adicion}</span>`:''}</div>
        ${d.est==='pendiente'?`<button class="btn sec s" data-act="citem" data-id="${d.id}" data-e="preparacion">Iniciar</button>`:d.est==='preparacion'?`<button class="btn s" data-act="citem" data-id="${d.id}" data-e="listo">Listo</button>`:badge('Listo','green')}
        ${d.obs?`<div class="o">Obs: ${esc(d.obs)}</div>`:''}</div>`).join('')}
      ${st==='pendiente'?`<button class="btn s w" style="margin-top:8px" data-act="cped" data-id="${p.id}" data-e="preparacion">Pasar todo a preparación</button>`:st==='preparacion'?`<button class="btn ok s w" style="margin-top:8px" data-act="cped" data-id="${p.id}" data-e="listo">Marcar pedido listo</button>`:''}
      ${ult>0&&st!=='listo'?`<div class="sm mut" style="margin-top:6px">Incluye ${ult} adición(es) al pedido original.</div>`:''}</div>`};
  if(!act.length)return empty('Sin pedidos por preparar','<p>Los pedidos enviados por los mozos aparecerán aquí al instante.</p>');
  return `<div class="kan">${cols.map(([k,t])=>{const L=act.filter(p=>Q.prep(p)===k);return `<div class="col"><h3>${t}<span class="cnt">${L.length}</span></h3>${L.map(card).join('')||'<div class="empty" style="padding:20px">Sin pedidos</div>'}</div>`}).join('')}</div>`;
};

/* ---------- Historial de cocina ---------- */
const detalleProducto=d=>`${esc(nombreDetalle(d))}${d.adicion?`<span class="add">ADICIÓN ${d.adicion}</span>`:''}${d.obs?`<div class="sm mut">${esc(d.obs)}</div>`:''}`;
const estadoPedido=p=>badge(p.estado==='abierto'?'Abierto':'Cerrado',p.estado==='abierto'?'amber':'gray');
const tiempoPrep=(p,t)=>fechaConocida(p.t)&&fechaConocida(t)&&t>=p.t?duracion(t-p.t):'—';
const fechaHist=t=>fechaConocida(t)?fDT(t):'—';

VIEWS.histCocina=()=>{
  const f=U.khf,mesas=db.mesas.slice().sort((a,b)=>a.numero-b.numero);
  const q=(f.q||'').trim().toLowerCase(),producto=(f.producto||'').trim().toLowerCase();
  const L=[];
  for(const p of db.pedidos){
    if(f.mesa&&String(p.mesaId)!==f.mesa)continue;
    if(q&&!p.codigo.toLowerCase().includes(q)&&String(p.id)!==q)continue;
    const fecha=fechaConocida(p.t)?dayKey(p.t):'';
    if((f.fecha&&fecha!==f.fecha)||(f.desde&&fecha<f.desde)||(f.hasta&&(!fecha||fecha>f.hasta)))continue;
    const det=Q.det(p.id);
    if(producto&&!det.some(d=>d.nombre.toLowerCase().includes(producto)))continue;
    const listo=infoListo(p);
    if(listo)L.push({p,det,t:listo.t});
  }
  L.sort((a,b)=>(b.p.t||0)-(a.p.t||0)||b.p.id-a.p.id);
  return `<div class="card mb"><div class="grid g4">
    ${sel('Mesa','mesa',[['','Todas'],...mesas.map(m=>[m.id,'Mesa '+m.numero])],f.mesa||'','data-kh="mesa" id="khMesa"')}
    ${fld('Código o número de pedido','q',f.q||'','data-kh="q" id="khPedido" placeholder="PED-000001"')}
    ${fld('Producto','producto',f.producto||'','data-kh="producto" id="khProducto" placeholder="Buscar producto"')}
    ${fld('Fecha de registro','fecha',f.fecha||'','type="date" data-kh="fecha" id="khFecha"')}
    ${fld('Desde','desde',f.desde||'','type="date" data-kh="desde" id="khDesde"')}
    ${fld('Hasta','hasta',f.hasta||'','type="date" data-kh="hasta" id="khHasta"')}
    <div class="fld"><button class="btn sec" data-act="khclear">Limpiar filtros</button></div></div></div>
    <p class="mut sm">${L.length} pedido(s)</p>
    ${L.length?`<div class="tw"><table><thead><tr><th>Pedido</th><th>Mesa y mozo</th><th>Registrado</th><th>Primera vez listo</th><th>Productos</th><th>Estado actual</th><th>Acciones</th></tr></thead><tbody>
    ${L.map(({p,det,t})=>`<tr><td class="b">${esc(p.codigo)}</td><td>${mesaTxt(p.mesaId)}<div class="sm mut">${esc(p.usuarioNombre||'—')}</div></td><td>${fechaHist(p.t)}</td>
      <td>${fechaHist(t)}<div class="sm mut">${tiempoPrep(p,t)}</div></td>
      <td>${det.map(d=>`<div>${d.cant}× ${detalleProducto(d)}</div>`).join('')}</td><td><div class="row">${prepBadge(p)}${payBadge(p)}${estadoPedido(p)}</div></td>
      <td><button class="btn sec s" data-act="khdetalle" data-id="${p.id}">Ver detalle</button></td></tr>`).join('')}</tbody></table></div>`
    :empty('No se encontraron pedidos para los filtros seleccionados.')}`;
};

function historialCocinaModal(id){
  if(Api.role()!=='cocina')return;
  const p=Q.ped(+id),listo=p&&infoListo(p);
  if(!listo)return;
  openModal({title:p.codigo,wide:true,hideCancel:true,body:`
    <div class="row mb">${prepBadge(p)}${payBadge(p)}${estadoPedido(p)}</div>
    <div class="grid g2 mb sm">
      <div><b>${mesaTxt(p.mesaId)}</b><div>Mozo: ${esc(p.usuarioNombre||'—')}</div></div>
      <div>Registrado: ${fechaHist(p.t)}<br>Primera vez listo: ${fechaHist(listo.t)}<br>Tiempo de preparación: ${tiempoPrep(p,listo.t)}</div>
    </div>
    <div class="tw"><table><thead><tr><th>Producto y observaciones</th><th class="r">Cant.</th><th>Preparación</th></tr></thead><tbody>
    ${Q.det(p.id).map(d=>`<tr><td>${detalleProducto(d)}</td><td class="r">${d.cant}</td><td>${estBadge(d.est)}</td></tr>`).join('')}</tbody></table></div>`});
}

/* ---------- Caja ---------- */
VIEWS.caja=()=>{
  const q=(U.f.cq||'').trim().toLowerCase(),flt=U.f.cflt||'pend';
  let L=db.pedidos.filter(p=>!q||p.codigo.toLowerCase().includes(q)||('mesa '+(Q.mesa(p.mesaId)||{}).numero).includes(q)||String((Q.mesa(p.mesaId)||{}).numero)===q);
  if(flt==='pend')L=L.filter(p=>!Q.esPagado(p));else if(flt==='pag')L=L.filter(p=>Q.esPagado(p));
  L=L.slice().sort((a,b)=>b.t-a.t);
  const p=U.sel?Q.ped(U.sel):null;
  return `<div class="cj"><div>
    <div class="row mb"><input class="inp" style="max-width:290px" id="cq" data-m="cq" placeholder="Buscar por n.º de pedido o de mesa" value="${esc(U.f.cq||'')}">
      <div class="tabs">${[['pend','Pendientes de pago'],['pag','Pagados'],['todos','Todos']].map(([k,t])=>`<button class="tab" aria-pressed="${flt===k}" data-act="cflt" data-id="${k}">${t}</button>`).join('')}</div></div>
    ${L.length?`<div class="tw"><table><thead><tr><th>Pedido</th><th>Mesa</th><th>Mozo</th><th>Hora</th><th class="r">Total</th><th>Pago</th><th>Cocina</th></tr></thead><tbody>
    ${L.map(x=>`<tr class="clk ${x.id===U.sel?'on':''}" data-act="cpick" data-id="${x.id}"><td class="b">${x.codigo}</td><td>${mesaTxt(x.mesaId)}<div>${mesaEstadoBadge(Q.mesa(x.mesaId))}</div></td><td>${esc(x.usuarioNombre)}</td><td>${fT(x.t)}</td><td class="r b">${money(Q.total(x))}</td><td>${payBadge(x)}</td><td>${prepBadge(x)}</td></tr>`).join('')}</tbody></table></div>`
    :empty(db.pedidos.length?'Ningún pedido coincide':'Aún no hay pedidos','<p>Los pedidos enviados por los mozos aparecerán aquí.</p>')}
  </div>
  <aside class="panel">${p?cajaPanel(p):'<div class="empty">Selecciona un pedido para ver su detalle y registrar el pago.</div>'}</aside></div>`;
};
function cajaPanel(p){
  const saldo=Q.saldo(p),pagado=Q.esPagado(p),tipo=U.f.tipo||'ticket',metodo=U.f.metodo&&db.config.metodos.includes(U.f.metodo)?U.f.metodo:db.config.metodos[0];
  const comps=db.comprobantes.filter(c=>c.pedidoId===p.id);
  return `<h3>${p.codigo} · ${mesaTxt(p.mesaId)}</h3>
  <div class="row sm mut mb" style="margin-top:-4px">${esc(p.usuarioNombre)} · ${fDT(p.t)}</div>
  <div class="row mb">${payBadge(p)}${prepBadge(p)}${mesaEstadoBadge(Q.mesa(p.mesaId))}</div>
  ${Q.det(p.id).map(d=>`<div class="ln" style="grid-template-columns:1fr auto"><div>${d.cant}× ${esc(nombreDetalle(d))}${d.adicion?`<span class="add">ADICIÓN ${d.adicion}</span>`:''}<div class="sm mut">${money(d.precio)} c/u${d.obs?' · '+esc(d.obs):''}</div></div><b>${money(d.cant*d.precio)}</b></div>`).join('')}
  <div class="tot"><span>Total</span><span>${money(Q.total(p))}</span></div>
  ${Q.pagado(p)>0?`<div class="row sm mut" style="justify-content:space-between"><span>Cobrado</span><b class="green">${money(Q.pagado(p))}</b></div>`:''}
  ${pagado?`<div class="note" style="margin-top:12px;border-color:rgba(76,195,138,.5);background:rgba(76,195,138,.08)">Pedido pagado por completo. No se puede cobrar de nuevo.</div>`
  :`<div class="row" style="justify-content:space-between;font-size:18px;margin:6px 0 14px"><b>Por cobrar</b><b class="red">${money(saldo)}</b></div>
    <label class="fld"><span>Método de pago</span><select data-m="metodo">${db.config.metodos.map(m=>`<option ${m===metodo?'selected':''}>${esc(m)}</option>`).join('')}</select></label>
    ${metodo==='Efectivo'?`<label class="fld"><span>Monto recibido</span><input id="rec" data-m="rec" inputmode="decimal" value="${esc(U.f.rec||'')}" placeholder="${saldo.toFixed(2)}"></label><div class="row sm" style="justify-content:space-between;margin:-4px 0 12px"><span class="mut">Vuelto</span><b id="vuelto" class="gold">—</b></div>`:''}
    <label class="fld"><span>Comprobante solicitado</span><select data-m="tipo"><option value="ticket" ${tipo==='ticket'?'selected':''}>Comprobante interno (ticket)</option><option value="boleta" ${tipo==='boleta'?'selected':''}>Boleta</option><option value="factura" ${tipo==='factura'?'selected':''}>Factura</option></select></label>
    ${tipo!=='ticket'?`${fld(tipo==='factura'?'RUC (11 dígitos)':'DNI (opcional, 8 dígitos)','doc',val('doc'),'data-m="doc" inputmode="numeric" maxlength="11" id="cdoc"')}${fld(tipo==='factura'?'Razón social':'Nombre (opcional)','cnom',val('cnom'),'data-m="cnom" maxlength="80" id="cnom"')}${tipo==='factura'?fld('Dirección fiscal (opcional)','cdir',val('cdir'),'data-m="cdir" maxlength="120" id="cdir"'):''}
      <p class="sm mut" style="margin:0 0 10px">Se guardan los datos para la emisión. La boleta o factura electrónica oficial requiere integración con SUNAT o un proveedor autorizado.</p>`:''}
    <button class="btn ok l w" data-act="pay" data-id="${p.id}" ${U.sending?'disabled':''}>${U.sending?'Registrando…':'Confirmar pago de '+money(saldo)}</button>`}
  ${comps.length?`<div class="mt"><div class="sm mut b" style="letter-spacing:.1em;text-transform:uppercase">Comprobantes</div>${comps.map(c=>`<div class="row" style="justify-content:space-between;padding:6px 0"><span>${c.numero} · ${tipoDoc(c.tipo)}</span><button class="btn sec s" data-act="ticket" data-id="${c.id}">Ver</button></div>`).join('')}</div>`:''}
  <div class="mt"><button class="btn sec s w" data-act="ped" data-id="${p.id}">Ver historial del pedido</button></div>`;
}
const tipoDoc=t=>({ticket:'Comprobante interno',boleta:'Solicitud de boleta',factura:'Solicitud de factura'})[t]||t;

/* ---------- Historial / Pedidos ---------- */
function pedidoTable(L){
  return `<div class="tw"><table><thead><tr><th>Pedido</th><th>Mesa</th><th>Mozo</th><th>Fecha y hora</th><th class="r">Total</th><th>Preparación</th><th>Pago</th></tr></thead><tbody>
  ${L.map(p=>`<tr class="clk" data-act="ped" data-id="${p.id}"><td class="b">${p.codigo}${p.adiciones?`<span class="add">+${p.adiciones}</span>`:''}</td><td>${mesaTxt(p.mesaId)}</td><td>${esc(p.usuarioNombre)}</td><td>${fDT(p.t)}</td><td class="r b">${money(Q.total(p))}</td><td>${prepBadge(p)}</td><td>${payBadge(p)}</td></tr>`).join('')}</tbody></table></div>`;
}
function histList(onlyActive){
  const f=U.hf;
  return db.pedidos.filter(p=>{
    if(onlyActive&&p.estado!=='abierto')return false;
    if(f.q&&!p.codigo.toLowerCase().includes(f.q.trim().toLowerCase()))return false;
    if(f.mesa&&String(p.mesaId)!==f.mesa)return false;
    if(f.desde&&dayKey(p.t)<f.desde)return false;
    if(f.hasta&&dayKey(p.t)>f.hasta)return false;
    if(f.pago==='pagado'&&!Q.esPagado(p))return false;
    if(f.pago==='pend'&&Q.esPagado(p))return false;
    if(f.prep&&Q.prep(p)!==f.prep)return false;
    if(f.mozo&&String(p.usuarioId)!==f.mozo)return false;
    return true}).slice().reverse();
}
function histView(onlyActive){
  const f=U.hf,L=histList(onlyActive),totalV=r2(L.reduce((a,p)=>a+Q.pagado(p),0));
  const mozos=db.usuarios.filter(u=>db.pedidos.some(p=>p.usuarioId===u.id));
  return `<div class="card mb"><div class="grid g4" style="gap:10px">
    ${fld('Pedido','q',f.q||'','data-h="q" id="hq" placeholder="PED-000001"')}
    ${sel('Mesa','mesa',[['','Todas'],...db.mesas.slice().sort((a,b)=>a.numero-b.numero).map(m=>[m.id,'Mesa '+m.numero])],f.mesa||'','data-h="mesa"')}
    ${fld('Desde','desde',f.desde||'','type="date" data-h="desde"')}${fld('Hasta','hasta',f.hasta||'','type="date" data-h="hasta"')}
    ${sel('Pago','pago',[['','Todos'],['pagado','Pagados'],['pend','Pendientes']],f.pago||'','data-h="pago"')}
    ${sel('Preparación','prep',[['','Todas'],['pendiente','Pendiente'],['preparacion','En preparación'],['listo','Listo']],f.prep||'','data-h="prep"')}
    ${sel('Mozo','mozo',[['','Todos'],...mozos.map(u=>[u.id,u.nombre])],f.mozo||'','data-h="mozo"')}
    <div class="fld"><span>&nbsp;</span><button class="btn sec" data-act="hclear">Limpiar filtros</button></div></div></div>
  <div class="row mb"><span class="mut">${L.length} pedido(s)</span><span class="sp">Cobrado en esta selección: <b class="gold">${money(totalV)}</b></span></div>
  ${L.length?pedidoTable(L):empty(db.pedidos.length?'Ningún pedido coincide con los filtros':'Aún no hay pedidos','<p>El historial se llena con los pedidos reales registrados en el sistema.</p>')}`;
}
VIEWS.historial=()=>histView(false);
VIEWS.pedidos=()=>histView(true);

/* ---------- Detalle de pedido (modal) ---------- */
function pedidoModal(id){
  const p=Q.ped(+id);if(!p)return;
  const pagos=Q.pagos(p.id),ev=db.eventos.filter(e=>e.pedidoId===p.id);
  const m=Q.mesa(p.mesaId),adm=Api.role()==='administrador'&&m&&Q.mesaEstado(m)==='ocupada'&&Q.ocupacion(m)===p;
  const body=`<div class="row mb">${payBadge(p)}${prepBadge(p)}${estadoPedido(p)}${p.adicionAutorizada?badge('Consumo adicional autorizado','blue'):''}</div>
  <div class="sm mut mb">${mesaTxt(p.mesaId)} · Mozo: ${esc(p.usuarioNombre)} · Registrado: ${fDT(p.t)}${p.tCierre?' · Cerrado: '+fDT(p.tCierre):''}</div>
  <div class="tw mb"><table><thead><tr><th>Producto</th><th class="r">Cant.</th><th class="r">P. unit.</th><th class="r">Subtotal</th><th>Estado</th></tr></thead><tbody>
  ${Q.det(p.id).map(d=>`<tr><td>${detalleProducto(d)}</td><td class="r">${d.cant}</td><td class="r">${money(d.precio)}</td><td class="r">${money(d.cant*d.precio)}</td><td>${estBadge(d.est)}</td></tr>`).join('')}
  <tr><td colspan="3" class="r b">Total</td><td class="r b gold">${money(Q.total(p))}</td><td></td></tr></tbody></table></div>
  <div class="sm mut b" style="letter-spacing:.1em;text-transform:uppercase;margin-bottom:6px">Pagos y comprobantes</div>
  ${pagos.length?pagos.map(x=>{const c=db.comprobantes.find(k=>k.id===x.comprobanteId);return `<div class="row" style="justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--line)"><span>${fDT(x.t)} · ${money(x.monto)} · ${esc(x.metodo)} · ${esc(x.usuarioNombre)}</span>${c?`<button type="button" class="btn sec s" data-act="ticket" data-id="${c.id}">${c.numero}</button>`:''}</div>`}).join(''):'<p class="mut" style="margin:0 0 6px">Sin pagos registrados.</p>'}
  <div class="sm mut b" style="letter-spacing:.1em;text-transform:uppercase;margin:14px 0 6px">Historial de modificaciones</div>
  ${ev.map(e=>`<div class="sm" style="padding:3px 0"><span class="mut">${fDT(e.t)}</span> · ${esc(e.usuario)} · ${esc(e.detalle)}</div>`).join('')}
  ${adm&&p.estado==='abierto'&&Q.esPagado(p)&&!p.adicionAutorizada?`<div class="note"><b>Consumo adicional.</b> El pedido está pagado: no se modifica en silencio. Puedes autorizar que el mozo agregue productos; los pagos anteriores no se alteran.<br><br><button type="button" class="btn sec s" data-act="autoriz" data-id="${p.id}">Autorizar consumo adicional</button></div>`:''}`;
  openModal({title:p.codigo,body,wide:true});
}

/* ---------- Comprobante ---------- */
function ticketData(cid){
  const c=db.comprobantes.find(x=>x.id===+cid);if(!c)return null;
  const p=Q.ped(c.pedidoId),pago=db.pagos.find(x=>x.id===c.pagoId);return{c,p,pago};
}
function ticketHTML(cid){
  const D=ticketData(cid);if(!D)return '';const{c,p,pago}=D,cfg=db.config;
  const head=cfg.ruc||cfg.direccion||cfg.telefono?`${cfg.ruc?'RUC '+esc(cfg.ruc)+'<br>':''}${esc(cfg.direccion)}${cfg.telefono?'<br>Tel. '+esc(cfg.telefono):''}`:'<span style="opacity:.6">Datos del restaurante: por configurar</span>';
  const titulo={ticket:'COMPROBANTE INTERNO DE ATENCIÓN',boleta:'COMPROBANTE INTERNO · SOLICITUD DE BOLETA',factura:'COMPROBANTE INTERNO · SOLICITUD DE FACTURA'}[c.tipo];
  return `<div class="ticket"><h5>${esc(cfg.nombre)}</h5><div class="c">${head}</div><hr>
  <div class="c"><b>${titulo}</b><br>N.º ${c.numero}<br>${p.codigo} · ${mesaTxt(p.mesaId)}<br>${fDT(c.t)}<br>Atendió: ${esc(p.usuarioNombre)}</div><hr>
  ${Q.det(p.id).map(d=>`<div class="rw"><span>${d.cant} x ${esc(nombreDetalle(d))}${d.adicion?' (ad.'+d.adicion+')':''}</span><span>${(d.cant*d.precio).toFixed(2)}</span></div><div style="opacity:.6;font-size:11px">   P.U. ${d.precio.toFixed(2)}</div>`).join('')}<hr>
  <div class="rw"><b>TOTAL</b><b>${money(Q.total(p))}</b></div>
  <div class="rw"><span>Este pago · ${esc(pago.metodo)}</span><span>${money(pago.monto)}</span></div>
  ${pago.recibido!=null?`<div class="rw"><span>Recibido</span><span>${money(pago.recibido)}</span></div><div class="rw"><span>Vuelto</span><span>${money(pago.vuelto)}</span></div>`:''}
  ${Q.saldo(p)>0?`<div class="rw"><span>Saldo pendiente</span><span>${money(Q.saldo(p))}</span></div>`:''}
  ${c.tipo!=='ticket'?`<hr><div>${c.tipo==='factura'?'RUC':'DNI'}: ${esc(c.cliente.doc||'—')}<br>${c.tipo==='factura'?'Razón social':'Cliente'}: ${esc(c.cliente.nombre||'—')}${c.cliente.direccion?'<br>'+esc(c.cliente.direccion):''}</div>`:''}
  <hr><div class="c">${esc(cfg.pie)}</div>
  <div class="warn">${c.tipo==='ticket'?'Documento interno sin validez tributaria.':'Datos registrados para la emisión. Este ticket NO es una boleta ni factura electrónica válida; la emisión oficial requiere integración con SUNAT o un proveedor autorizado.'}</div></div>`;
}
function ticketText(cid){
  const D=ticketData(cid);if(!D)return '';const{c,p,pago}=D;
  return [db.config.nombre,tipoDoc(c.tipo).toUpperCase()+' '+c.numero,p.codigo+' · '+mesaTxt(p.mesaId),fDT(c.t),'',
    ...Q.det(p.id).map(d=>d.cant+' x '+nombreDetalle(d)+'  '+(d.cant*d.precio).toFixed(2)),'','TOTAL '+money(Q.total(p)),'Pago ('+pago.metodo+'): '+money(pago.monto),
    c.tipo!=='ticket'?'Cliente: '+(c.cliente.nombre||'—')+' · '+(c.cliente.doc||'—'):'','','Documento interno. No es comprobante electrónico válido.'].filter(x=>x!==undefined).join('\n');
}
function ticketModal(cid){
  openModal({title:'Comprobante',wide:false,body:`${ticketHTML(cid)}<div class="row" style="margin-top:14px;justify-content:center"><button type="button" class="btn" data-act="print" data-id="${cid}">Imprimir</button><button type="button" class="btn sec" data-act="copyt" data-id="${cid}">Copiar texto</button></div>
    <p class="sm mut c" style="margin:10px 0 0">La impresión usa una plantilla propia de 80 mm, independiente de la interfaz. Algunos visores bloquean la impresión dentro de la vista previa.</p>`});
}
