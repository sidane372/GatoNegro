/* =====================================================================
   Capa 4: eventos, acciones de la interfaz, sincronización y arranque.
   ===================================================================== */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const toBool=f=>{const o={};new FormData(f).forEach((v,k)=>o[k]=v);$$('input[type=checkbox][name]',f).forEach(c=>o[c.name]=c.checked);return o};

function guardarProducto(d,f,mensaje){
  d.presentaciones=$$('[data-presentacion]',f).map(fila=>({
    id:fila.dataset.presentacion,nombre:$('[data-nombre]',fila).value,
    precio:$('[data-precio]',fila).value,activa:$('[data-activa]',fila).checked,
  }));
  Api.productoGuardar(d);
  toast(mensaje);
}

function agregarAlCarrito(mesaId,pid,presentacionId,cant,pedidoEsperado){
  refreshDB();
  const ped=validarPedidoEnMesa(Q.mesa(mesaId)),pedidoId=ped?.id??null;
  if(pedidoId!==pedidoEsperado)fail('La ocupación cambió. Revisa el pedido de la mesa.');
  const p=Q.prod(pid);
  if(!p||!p.activo||!p.disponible||!Q.cat(p.categoriaId)?.activa)fail('Producto no disponible.');
  const opcion=Q.opcionVenta(p,presentacionId);
  if(!opcion)fail('Selecciona una presentación disponible.');
  if(!Number.isInteger(cant)||cant<1||cant>99)fail('Ingresa una cantidad entre 1 y 99.');
  const c=U.carts[mesaId]||(U.carts[mesaId]={pedidoId,items:[]});
  if(c.pedidoId!==pedidoId)fail('Descarta el borrador de la atención anterior para continuar.');
  const linea=c.items.find(l=>l.pid===pid&&l.presentacionId===presentacionId);
  if(linea){
    if(linea.cant+cant>99)fail('La cantidad por línea no puede superar 99.');
    linea.cant+=cant;
  }else c.items.push({id:uid(),pid,presentacionId,nombre:p.nombre,presentacionNombre:presentacionId?opcion.nombre:null,cant,obs:''});
}

function actualizarSubtotalPresentacion(f){
  const opcion=$('[data-precio-opcion]:checked',f),cant=+$('#cantidadPresentacion',f).value;
  $('#subtotalPresentacion',f).textContent=opcion&&Number.isInteger(cant)&&cant>=1&&cant<=99?money(cant*+opcion.dataset.precioOpcion):'—';
}

const A={
  nav(el){U.view=el.dataset.id;U.nav=false;if(U.view==='pedidos'||U.view==='historial')U.hf={};render();window.scrollTo(0,0)},
  menu(){U.nav=!U.nav;render()},
  viewas(el){run(()=>{Api.viewAs(el.dataset.id);U.view=null;U.nav=false;U.mesaId=null;U.sel=null})},
  logout(){run(()=>{Api.logout();U.view=null;U.nav=false})},
  rango(el){U.f.rango=el.dataset.id;render()},
  ejemplo(){run(()=>Api.cargarEjemplo(),'Catálogo y mesas de ejemplo cargados.')},
  quitarej(){confirmBox('Se quitarán los productos, categorías y mesas de ejemplo. Los que ya tengan pedidos se desactivan para conservar el historial.',()=>{Api.quitarEjemplo();toast('Datos de ejemplo quitados.')},'Quitar',true)},
  reset(){confirmBox('Se borrarán <b>todos</b> los datos: usuarios, catálogo, mesas, pedidos y pagos. Esta acción no se puede deshacer.',()=>{Api.reiniciar();U.view=null;U.carts={};U.mesaId=null;U.sel=null},'Borrar todo',true)},
  ped(el){pedidoModal(el.dataset.id)},
  autoriz(el){const id=el.dataset.id;openModal({title:'Autorizar consumo adicional',body:`<p class="mut" style="margin-top:0">Indica el motivo. Quedará registrado en el historial del pedido.</p>${fld('Motivo','motivo','','maxlength="120" required')}`,submit:'Autorizar',onSubmit:d=>{Api.autorizarAdicional(id,d.motivo);toast('Consumo adicional autorizado.')}})},
  mclose(){closeModal()},
  /* categorías */
  catnew(){openModal({title:'Nueva categoría',body:catForm(),onSubmit:d=>{Api.categoriaGuardar(d);toast('Categoría creada.')}})},
  catedit(el){const c=Q.cat(+el.dataset.id);openModal({title:'Editar categoría',body:catForm(c),onSubmit:d=>{Api.categoriaGuardar(d);toast('Categoría actualizada.')}})},
  cattog(el){run(()=>Api.categoriaToggle(el.dataset.id))},
  catdel(el){confirmBox('¿Eliminar esta categoría?',()=>{Api.categoriaEliminar(el.dataset.id);toast('Categoría eliminada.')},'Eliminar',true)},
  /* productos */
  prodnew(){if(!db.categorias.length){toast('Primero crea al menos una categoría.',true);return}openModal({title:'Nuevo producto',body:prodForm(),onSubmit:(d,f)=>guardarProducto(d,f,'Producto creado.')})},
  prodedit(el){const p=Q.prod(+el.dataset.id);openModal({title:'Editar producto',body:prodForm(p),onSubmit:(d,f)=>guardarProducto(d,f,'Producto actualizado.')})},
  presnew(){const filas=$('#filasPresentacion');filas.insertAdjacentHTML('beforeend',presentacionFila());$('[data-nombre]',filas.lastElementChild).focus()},
  presrm(el){el.closest('[data-presentacion]').remove()},
  prodisp(el){run(()=>Api.productoDisp(el.dataset.id))},
  prodtog(el){run(()=>Api.productoToggle(el.dataset.id))},
  proddel(el){confirmBox('¿Eliminar este producto? Si tiene pedidos históricos solo podrás desactivarlo.',()=>{Api.productoEliminar(el.dataset.id);toast('Producto eliminado.')},'Eliminar',true)},
  imgclear(){const v=$('#imgval'),p=$('#imgprev');if(v)v.value='';if(p){p.src='';p.style.display='none'};const f=$('#modal input[type=file]');if(f)f.value=''},
  /* mesas */
  mesnew(){openModal({title:'Nueva mesa',body:mesaForm(),onSubmit:d=>{Api.mesaGuardar(d);toast('Mesa creada.')}})},
  mesedit(el){const m=Q.mesa(+el.dataset.id);openModal({title:'Editar mesa',body:mesaForm(m),onSubmit:d=>{Api.mesaGuardar(d);toast('Mesa actualizada.')}})},
  meslote(){openModal({title:'Crear varias mesas',body:fld('¿Cuántas mesas nuevas?','n','8','inputmode="numeric" required')+'<p class="sm mut">Se numeran a continuación de la última mesa existente.</p>',submit:'Crear',onSubmit:d=>{Api.mesasLote(d.n);toast('Mesas creadas.')}})},
  mestog(el){run(()=>{const m=Q.mesa(+el.dataset.id);Api.mesaGuardar({id:m.id,numero:m.numero,capacidad:m.capacidad||'',activa:!m.activa})})},
  mesdel(el){confirmBox('¿Eliminar esta mesa?',()=>{Api.mesaEliminar(el.dataset.id);toast('Mesa eliminada.')},'Eliminar',true)},
  /* usuarios */
  usernew(){openModal({title:'Nueva cuenta',body:userForm(),onSubmit:async d=>{d.activo=true;await Api.usuarioGuardar(d);toast('Cuenta creada.')}})},
  useredit(el){const u=Q.user(+el.dataset.id);openModal({title:'Editar cuenta',body:userForm(u),onSubmit:async d=>{await Api.usuarioGuardar(d);toast('Cuenta actualizada.')}})},
  usertog(el){run(()=>Api.usuarioToggle(el.dataset.id))},
  /* mozo */
  mesa(el){U.mesaId=+el.dataset.id;render()},
  cat(el){U.cat=el.dataset.id;render()},
  add(el){
    const mesaId=U.mesaId,pid=+el.dataset.id;
    if(!mesaId){toast('Primero selecciona una mesa.',true);return}
    run(()=>{
      const ped=validarPedidoEnMesa(Q.mesa(mesaId)),pedidoId=ped?.id??null;
      const p=Q.prod(pid);
      if(!p||!p.disponible)fail('Producto no disponible.');
      if(!p.usaPresentaciones){agregarAlCarrito(mesaId,pid,null,1,pedidoId);return}
      if(!Q.presentaciones(p).length)fail('Este producto no tiene presentaciones activas.');
      presentacionModal(p,d=>agregarAlCarrito(mesaId,pid,d.presentacionId,+d.cant,pedidoId));
    });
  },
  qty(el){
    const l=lineaCart(el.dataset.id);
    if(!l)return;
    l.cant=Math.min(99,l.cant+Number(el.dataset.d));
    if(l.cant<1)A.rm(el);else render();
  },
  rm(el){
    const c=U.carts[U.mesaId];
    if(c)c.items=c.items.filter(l=>l.id!==el.dataset.id);
    if(!cartOf().length)delete U.carts[U.mesaId];
    render();
  },
  cartclear(){delete U.carts[U.mesaId];render()},
  limpiarMesa(el){
    const id=+el.dataset.id;
    run(()=>{Api.iniciarLimpieza(id);delete U.carts[id]},'Limpieza iniciada.');
  },
  liberarMesa(el){run(()=>Api.habilitarMesa(el.dataset.id),'Mesa habilitada correctamente.')},
  send(){
    const mesaId=U.mesaId,c=U.carts[mesaId];
    if(!c?.items.length)return;
    run(()=>{
      const key='s'+mesaId,token=U.tok[key]||(U.tok[key]=uid());
      const items=c.items.map(l=>({productoId:l.pid,presentacionId:l.presentacionId,cant:l.cant,obs:l.obs}));
      const r=Api.pedidoEnviar({mesaId,items,token,pedidoEsperado:c.pedidoId});
      delete U.tok[key];delete U.carts[mesaId];
      toast(r.duplicado?'Este pedido ya había sido enviado.':r.adicion?`Adición ${r.adicion} enviada a cocina (${r.pedido.codigo}).`:`${r.pedido.codigo} enviado a cocina y caja.`);
    });
  },
  /* cocina */
  citem(el){run(()=>Api.cocinaItem(el.dataset.id,el.dataset.e))},
  cped(el){run(()=>Api.cocinaPedido(el.dataset.id,el.dataset.e))},
  khclear(){U.khf={};render()},
  khdetalle(el){historialCocinaModal(el.dataset.id)},
  /* caja */
  cflt(el){U.f.cflt=el.dataset.id;render()},
  cpick(el){U.sel=+el.dataset.id;U.f.rec='';U.f.doc='';U.f.cnom='';U.f.cdir='';render()},
  async pay(el){
    if(U.sending)return;
    const id=+el.dataset.id;U.sending=true;render();
    try{
      await sleep(300);
      const metodo=U.f.metodo&&db.config.metodos.includes(U.f.metodo)?U.f.metodo:db.config.metodos[0];
      const tk=U.tok['p'+id]||(U.tok['p'+id]=uid());
      const r=Api.cobrar({pedidoId:id,metodo,recibido:U.f.rec,tipoDoc:U.f.tipo||'ticket',cliente:{doc:U.f.doc,nombre:U.f.cnom,direccion:U.f.cdir},token:tk});
      delete U.tok['p'+id];U.f.rec='';U.f.doc='';U.f.cnom='';U.f.cdir='';U.f.tipo='ticket';
      const m=Q.mesa(Q.ped(id).mesaId);
      toast(m&&Q.mesaEstado(m)==='ocupada'&&Q.ocupacion(m)?.id===id?'Pago registrado. La mesa continúa ocupada.':'Pago registrado.');
      U.sending=false;render();ticketModal(r.comp.id);return;
    }catch(e){if(e instanceof AppErr)toast(e.message,true);else{console.error(e);toast('Error inesperado: '+e.message,true)}}
    U.sending=false;render();
  },
  hclear(){U.hf={};render()},
  ticket(el){ticketModal(el.dataset.id)},
  print(el){$('#printroot').innerHTML=ticketHTML(el.dataset.id);toast('Enviando a impresión… si no se abre el diálogo, tu visor lo bloquea.');try{window.print()}catch(e){toast('La impresión está bloqueada en este visor.',true)}},
  async copyt(el){try{await navigator.clipboard.writeText(ticketText(el.dataset.id));toast('Comprobante copiado como texto.')}catch(e){toast('No se pudo copiar en este visor.',true)}},
};

document.addEventListener('click',e=>{
  const el=e.target.closest('[data-act]');if(!el)return;
  if(el.classList.contains('modal')&&e.target!==el)return;
  const f=A[el.dataset.act];if(f){e.preventDefault();f(el)}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#modal').innerHTML)closeModal()});

/* campos del modelo de interfaz */
const LIVE=new Set(['pq','mq','cq','aq']);
function updVuelto(){const n=$('#vuelto');if(!n)return;const p=U.sel&&Q.ped(U.sel);if(!p)return;const rec=Number(String(U.f.rec||'').replace(',','.'));n.textContent=isFinite(rec)&&rec>=Q.saldo(p)&&rec>0?money(rec-Q.saldo(p)):'—'}
document.addEventListener('input',e=>{
  const t=e.target;
  if(t.dataset.obs){const l=lineaCart(t.dataset.obs);if(l)l.obs=t.value;return}
  if(t.matches('[data-precio-opcion],#cantidadPresentacion')){actualizarSubtotalPresentacion(t.form);return}
  if(t.dataset.kh&&t.type==='text'){U.khf[t.dataset.kh]=t.value;render();return}
  if(t.dataset.h){U.hf[t.dataset.h]=t.value;render();return}
  if(t.dataset.m){const k=t.dataset.m;if(k==='auditQ')U.auditQ=t.value;else U.f[k]=t.value;
    if(t.id==='rec')updVuelto();else if(LIVE.has(t.id))render()}
});
document.addEventListener('change',e=>{
  const t=e.target;
  if(t.name==='usaPresentaciones'){const editor=$('#presentaciones',t.form);editor.hidden=!t.checked;return}
  if(t.dataset.kh){U.khf[t.dataset.kh]=t.value;render();return}
  if(t.dataset.h){U.hf[t.dataset.h]=t.value;render();return}
  if(t.dataset.m&&t.tagName==='SELECT'){U.f[t.dataset.m]=t.value;render();return}
  if(t.dataset.img&&t.files&&t.files[0])resizeImg(t.files[0]);
});
function resizeImg(file){
  if(!/^image\//.test(file.type)){toast('Selecciona un archivo de imagen.',true);return}
  const fr=new FileReader();
  fr.onload=()=>{const im=new Image();im.onload=()=>{
    const s=Math.min(1,360/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*s);c.height=Math.round(im.height*s);
    c.getContext('2d').drawImage(im,0,0,c.width,c.height);const d=c.toDataURL('image/jpeg',.72);
    $('#imgval').value=d;const p=$('#imgprev');p.src=d;p.style.display=''};
    im.onerror=()=>toast('No se pudo leer la imagen.',true);im.src=fr.result};
  fr.readAsDataURL(file);
}

/* formularios */
document.addEventListener('submit',async e=>{
  const f=e.target.closest('form[data-submit]');if(!f)return;e.preventDefault();
  const kind=f.dataset.submit,d=toBool(f);
  const showErr=(id,m)=>{const n=$('#'+id);if(n){n.textContent=m;n.hidden=false}};
  const btn=$('button[type=submit]',f);if(btn)btn.disabled=true;
  try{
    if(kind==='setup'){await Api.setup(d);U.view=null;render()}
    else if(kind==='login'){await Api.login(d.usuario,d.clave);U.view=null;render()}
    else if(kind==='config'){Api.configGuardar(d);toast('Datos guardados.');render()}
    else if(kind==='modal'){if(U.modalOk){const keep=await U.modalOk(d,f);if(keep!=='keep')closeModal();render()}}
  }catch(err){
    if(err instanceof AppErr)showErr(kind==='modal'?'merr':kind==='config'?'cerr':'aerr',err.message);
    else{console.error(err);showErr(kind==='modal'?'merr':kind==='config'?'cerr':'aerr','Error inesperado: '+err.message)}
  }finally{if(btn&&document.contains(btn))btn.disabled=false}
});

/* sincronización entre pestañas y temporizadores */
window.addEventListener('storage',e=>{if(e.key===KEY&&refreshDB())render()});
setInterval(()=>{if(U.boot)return;if(refreshDB())render();else if(U.view==='cocina'&&Api.me())render()},4000);
setInterval(()=>{$$('[data-since]').forEach(n=>{const t=+n.dataset.since;n.textContent=since(t);n.classList.toggle('late',Date.now()-t>20*60000)})},1000);

/* arranque */
function start(d){
  if(!persist&&d&&d.db)db=d.db;
  try{window.claude?.hot?.snapshot(()=>persist?{}:{db})}catch(e){}
  render();
  setTimeout(()=>{U.boot=false;render()},550);
}
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{});
