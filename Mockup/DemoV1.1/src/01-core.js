'use strict';
/* =====================================================================
   EL GATO NEGRO · Sistema de gestión de pedidos y ventas (versión demo)
   Capa 1: utilidades, "base de datos" (localStorage) y API de negocio.
   La API valida permisos por rol y recalcula totales: la interfaz nunca
   decide precios ni importes (equivale al servidor Laravel).
   ===================================================================== */
const $=(s,r=document)=>r.querySelector(s);
const $$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const r2=n=>Math.round((+n+Number.EPSILON)*100)/100;
const money=n=>'S/ '+r2(n).toFixed(2);
const uid=()=>Math.random().toString(36).slice(2)+Date.now().toString(36);
class AppErr extends Error{}
const fail=m=>{throw new AppErr(m)};
const ROLES={administrador:'Administrador',mozo:'Mozo',cocina:'Cocina',caja:'Caja'};
const KEY='gatonegro_demo_v1';
let persist=true,memDB=null;
try{localStorage.setItem('_gn','1');localStorage.removeItem('_gn')}catch(e){persist=false}

function blank(){return{v:1,rev:0,
  config:{nombre:'El Gato Negro',ruc:'',direccion:'',telefono:'',pie:'Gracias por su visita',metodos:['Efectivo','Tarjeta','Billetera digital'],tz:'America/Lima'},
  usuarios:[],categorias:[],productos:[],mesas:[],pedidos:[],detalles:[],pagos:[],comprobantes:[],eventos:[],tokens:[],
  seq:{usuario:0,categoria:0,producto:0,mesa:0,pedido:0,detalle:0,pago:0,comprobante:0,evento:0}}}
function loadDB(){
  try{const r=localStorage.getItem(KEY);if(r)return JSON.parse(r)}catch(e){}
  return memDB||blank();
}
let db=loadDB();
function saveDB(){db.rev=(db.rev||0)+1;memDB=db;try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){persist=false;return false}return true}
function refreshDB(){ /* toma los cambios hechos desde otra pestaña */
  try{const r=localStorage.getItem(KEY);if(r){const d=JSON.parse(r);if((d.rev||0)>(db.rev||0)){db=d;return true}}}catch(e){}
  return false;
}
/* sesión por pestaña: cada pestaña puede iniciar con un usuario distinto */
let sess={uid:null,viewAs:null};
try{const s=sessionStorage.getItem('gn_sess');if(s)sess=JSON.parse(s)}catch(e){}
const saveSess=()=>{try{sessionStorage.setItem('gn_sess',JSON.stringify(sess))}catch(e){}};

/* ---------- fecha y hora (zona horaria configurable, por defecto Lima) ---------- */
const TZ=()=>db.config.tz||'America/Lima';
const tf=(t,o)=>new Date(t).toLocaleString('es-PE',{timeZone:TZ(),hour12:false,...o});
const fT=t=>tf(t,{hour:'2-digit',minute:'2-digit'});
const fD=t=>tf(t,{day:'2-digit',month:'2-digit',year:'numeric'});
const fDT=t=>fD(t)+' '+fT(t);
const dayKey=t=>new Date(t).toLocaleDateString('en-CA',{timeZone:TZ()});
const hourOf=t=>(+new Date(t).toLocaleTimeString('en-GB',{timeZone:TZ(),hour:'2-digit',hour12:false}).slice(0,2))%24;
const duracion=ms=>{const s=Math.max(0,Math.floor(ms/1000));if(s<60)return s+' s';const m=Math.floor(s/60);return m<60?m+' min':Math.floor(m/60)+' h '+(m%60)+' min'};
const since=t=>duracion(Date.now()-t);
const codigo=n=>'PED-'+String(n).padStart(6,'0');
const nombreDetalle=d=>d.presentacionNombre?d.nombre+' · '+d.presentacionNombre:d.nombre;
const fechaConocida=t=>Number.isFinite(t)&&t>0;

/* ---------- consultas ---------- */
const Q={
  user:id=>db.usuarios.find(u=>u.id===id),
  cat:id=>db.categorias.find(c=>c.id===id),
  prod:id=>db.productos.find(p=>p.id===id),
  mesa:id=>db.mesas.find(m=>m.id===id),
  ped:id=>db.pedidos.find(p=>p.id===id),
  det:pid=>db.detalles.filter(d=>d.pedidoId===pid),
  pagos:pid=>db.pagos.filter(x=>x.pedidoId===pid),
  total:p=>r2(Q.det(p.id).reduce((a,d)=>a+d.precio*d.cant,0)),
  pagado:p=>r2(Q.pagos(p.id).reduce((a,x)=>a+x.monto,0)),
  saldo:p=>r2(Q.total(p)-Q.pagado(p)),
  esPagado:p=>Q.total(p)>0&&Q.saldo(p)<=0,
  prep:p=>{const L=Q.det(p.id);if(!L.length)return'pendiente';return L.every(d=>d.est==='listo')?'listo':L.every(d=>d.est==='pendiente')?'pendiente':'preparacion'},
  ocupacion:m=>m.estadoFisico?Q.ped(m.pedidoOcupacionId):db.pedidos.find(p=>p.mesaId===m.id&&p.estado==='abierto'),
  mesaEstado:m=>m.estadoFisico||(Q.ocupacion(m)?'ocupada':'disponible'),
  presentaciones:p=>p.usaPresentaciones?(p.presentaciones||[]).filter(v=>v.activa):[],
  opcionVenta:(p,id)=>p.usaPresentaciones?Q.presentaciones(p).find(v=>v.id===id):id?null:p,
};

// Recupera evidencia de pedidos anteriores sin asignarles una hora nueva.
function infoListo(p){
  if(Object.hasOwn(p,'tListo'))return {t:p.tListo};
  const det=Q.det(p.id);
  const todoListo=det.length&&det.every(d=>d.est==='listo');
  const marcas=db.eventos.filter(e=>e.pedidoId===p.id&&e.accion==='cocina'&&e.detalle==='Pedido completo → listo para servir').map(e=>e.t).filter(fechaConocida);
  const primeraMarca=primeraMarcaDetalles(det);
  if(primeraMarca)marcas.push(primeraMarca);
  return marcas.length||todoListo?{t:marcas.length?Math.min(...marcas):null}:null;
}

function primeraMarcaDetalles(det){
  const lineas=det.slice().sort((a,b)=>(a.adicion||0)-(b.adicion||0)||a.id-b.id);
  let marca=null;
  for(const [i,d] of lineas.entries()){
    const ad=Number(d.adicion||0),anterior=Number(lineas[i-1]?.adicion||0);
    if(marca&&ad!==anterior&&fechaConocida(d.t)&&marca<d.t)return marca;
    if(d.est!=='listo'||!fechaConocida(d.tEst))return null;
    marca=Math.max(marca||0,d.tEst);
  }
  return marca;
}

function validarPedidoEnMesa(m){
  if(!m||!m.activa)fail('La mesa no está habilitada.');
  if(Q.mesaEstado(m)==='limpieza')fail('La mesa está en limpieza. Habilítala antes de registrar un pedido.');
  const p=Q.ocupacion(m);
  if(Q.mesaEstado(m)==='ocupada'&&(!p||p.estado!=='abierto'))fail('La mesa sigue ocupada. Inicia la limpieza cuando los clientes se retiren.');
  if(p&&Q.esPagado(p)&&!p.adicionAutorizada)fail('El pedido ya está pagado. Un consumo adicional requiere la autorización del administrador.');
  return p;
}

/* ---------- hash de contraseñas (demo) ---------- */
async function hash(s,salt){
  try{if(self.crypto&&crypto.subtle){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(salt+':'+s));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}}catch(e){}
  let h=5381;for(const c of salt+':'+s)h=((h<<5)+h+c.charCodeAt(0))|0;return'w'+h;
}

/* ---------- transacción: valida antes de mutar; si falla, revierte ---------- */
function tx(fn){
  refreshDB();
  const snap=JSON.stringify(db);
  try{const r=fn();saveDB();return r}
  catch(e){db=JSON.parse(snap);throw e}
}
const need=(...r)=>{const ro=Api.role();if(!ro)fail('Inicia sesión para continuar.');if(!r.includes(ro))fail('No tienes permiso para esta operación.')};
const logE=(accion,detalle,pedidoId)=>{const u=Api.me();db.eventos.push({id:++db.seq.evento,t:Date.now(),usuario:u?u.nombre:'Sistema',rol:Api.role()||'-',real:u?u.rol:'-',accion,detalle:detalle||'',pedidoId:pedidoId||null});if(db.eventos.length>2000)db.eventos.shift()};
const txt=(v,lbl,min=1,max=80)=>{v=String(v??'').trim();if(v.length<min)fail(lbl+' es obligatorio.');if(v.length>max)fail(lbl+' es demasiado largo.');return v};
const num=(v,lbl,min,max)=>{const n=Number(String(v).replace(',','.'));if(!isFinite(n)||n<min||n>max)fail(lbl+' no es válido.');return r2(n)};

const Api={
  me(){return db.usuarios.find(u=>u.id===sess.uid&&u.activo)||null},
  role(){const u=this.me();if(!u)return null;return u.rol==='administrador'&&sess.viewAs?sess.viewAs:u.rol},

  /* --- acceso --- */
  async setup({restaurante,nombre,usuario,clave}){
    refreshDB();
    if(db.usuarios.length)fail('El sistema ya fue configurado.');
    restaurante=txt(restaurante,'El nombre del restaurante',2,60);nombre=txt(nombre,'Tu nombre',2,60);
    usuario=txt(usuario,'El usuario',3,20).toLowerCase();
    if(!/^[a-z0-9._-]+$/.test(usuario))fail('El usuario solo admite letras, números, punto, guion y guion bajo.');
    if(String(clave).length<6)fail('La contraseña debe tener al menos 6 caracteres.');
    const salt=uid(),h=await hash(clave,salt);
    tx(()=>{db.config.nombre=restaurante;const id=++db.seq.usuario;db.usuarios.push({id,nombre,usuario,rol:'administrador',activo:true,salt,hash:h,creado:Date.now()});sess={uid:id,viewAs:null};saveSess();logE('setup','Configuración inicial y cuenta de administrador')});
  },
  async login(usuario,clave){
    refreshDB();
    const u=db.usuarios.find(x=>x.usuario===String(usuario).trim().toLowerCase());
    const h=u?await hash(clave,u.salt):'';
    if(!u||u.hash!==h)fail('Usuario o contraseña incorrectos.');
    if(!u.activo)fail('Esta cuenta está desactivada. Consulta al administrador.');
    sess={uid:u.id,viewAs:null};saveSess();
    tx(()=>logE('login','Inicio de sesión'));
  },
  logout(){tx(()=>logE('logout','Cierre de sesión'));sess={uid:null,viewAs:null};saveSess()},
  viewAs(r){const u=this.me();if(!u||u.rol!=='administrador')fail('No autorizado.');sess.viewAs=(r&&r!=='administrador')?r:null;saveSess()},

  /* --- usuarios --- */
  async usuarioGuardar(d){
    need('administrador');
    const nombre=txt(d.nombre,'El nombre',2,60),usuario=txt(d.usuario,'El usuario',3,20).toLowerCase();
    if(!/^[a-z0-9._-]+$/.test(usuario))fail('El usuario solo admite letras, números, punto, guion y guion bajo.');
    if(!ROLES[d.rol])fail('Rol inválido.');
    const id=d.id?+d.id:0,ex=id?Q.user(id):null;
    if(id&&!ex)fail('El usuario no existe.');
    if(db.usuarios.some(u=>u.usuario===usuario&&u.id!==id))fail('Ese nombre de usuario ya existe.');
    if(!id&&String(d.clave||'').length<6)fail('La contraseña debe tener al menos 6 caracteres.');
    if(id&&d.clave&&String(d.clave).length<6)fail('La contraseña debe tener al menos 6 caracteres.');
    const me=this.me();
    if(id===me.id&&(d.rol!=='administrador'||!d.activo))fail('No puedes quitarte el rol de administrador ni desactivarte.');
    if(ex&&ex.rol==='administrador'&&(d.rol!=='administrador'||!d.activo)&&db.usuarios.filter(u=>u.rol==='administrador'&&u.activo).length<2)fail('Debe existir al menos un administrador activo.');
    const salt=d.clave?uid():null,h=d.clave?await hash(d.clave,salt):null;
    tx(()=>{
      if(ex){ex.nombre=nombre;ex.usuario=usuario;ex.rol=d.rol;ex.activo=!!d.activo;if(h){ex.salt=salt;ex.hash=h}logE('usuario','Editó la cuenta «'+usuario+'» ('+ROLES[d.rol]+')')}
      else{db.usuarios.push({id:++db.seq.usuario,nombre,usuario,rol:d.rol,activo:!!d.activo,salt,hash:h,creado:Date.now()});logE('usuario','Creó la cuenta «'+usuario+'» ('+ROLES[d.rol]+')')}
    });
  },
  usuarioToggle(id){need('administrador');tx(()=>{const u=Q.user(+id);if(!u)fail('El usuario no existe.');if(u.id===this.me().id)fail('No puedes desactivar tu propia cuenta.');
    if(u.activo&&u.rol==='administrador'&&db.usuarios.filter(x=>x.rol==='administrador'&&x.activo).length<2)fail('Debe existir al menos un administrador activo.');
    u.activo=!u.activo;logE('usuario',(u.activo?'Activó':'Desactivó')+' la cuenta «'+u.usuario+'»')})},

  /* --- categorías --- */
  categoriaGuardar(d){need('administrador');tx(()=>{
    const nombre=txt(d.nombre,'El nombre',2,40),id=d.id?+d.id:0;
    if(db.categorias.some(c=>c.nombre.toLowerCase()===nombre.toLowerCase()&&c.id!==id))fail('Ya existe una categoría con ese nombre.');
    if(id){const c=Q.cat(id);if(!c)fail('La categoría no existe.');c.nombre=nombre;c.activa=!!d.activa;logE('catalogo','Editó la categoría «'+nombre+'»')}
    else{db.categorias.push({id:++db.seq.categoria,nombre,activa:true});logE('catalogo','Creó la categoría «'+nombre+'»')}})},
  categoriaToggle(id){need('administrador');tx(()=>{const c=Q.cat(+id);if(!c)fail('La categoría no existe.');c.activa=!c.activa;logE('catalogo',(c.activa?'Activó':'Desactivó')+' la categoría «'+c.nombre+'»')})},
  categoriaEliminar(id){need('administrador');tx(()=>{const c=Q.cat(+id);if(!c)fail('La categoría no existe.');
    if(db.productos.some(p=>p.categoriaId===c.id))fail('La categoría tiene productos. Desactívala en lugar de eliminarla.');
    db.categorias=db.categorias.filter(x=>x!==c);logE('catalogo','Eliminó la categoría «'+c.nombre+'»')})},

  /* --- productos --- */
  productoGuardar(d){need('administrador');tx(()=>{
    const nombre=txt(d.nombre,'El nombre',2,60),id=d.id?+d.id:0;
    const desc=String(d.descripcion||'').trim().slice(0,200);
    if(!Q.cat(+d.categoriaId))fail('Selecciona una categoría válida.');
    const precio=num(d.precio,'El precio',0.1,9999.99);
    if(String(d.imagen||'').length>120000)fail('La imagen es demasiado pesada.');
    if(db.productos.some(p=>p.nombre.toLowerCase()===nombre.toLowerCase()&&p.id!==id&&p.categoriaId===+d.categoriaId))fail('Ya existe ese producto en la categoría.');
    const p=id?Q.prod(id):null;
    if(id&&!p)fail('El producto no existe.');
    const presentaciones={};
    if(Object.hasOwn(d,'usaPresentaciones')){
      const variantes=new Map((p?.presentaciones||[]).map(v=>[v.id,v]));
      for(const v of d.presentaciones||[]){
        if(!d.usaPresentaciones&&!v.id&&!String(v.nombre??'').trim()&&!String(v.precio??'').trim())continue;
        const previa=variantes.get(v.id);
        if(v.id&&!previa)fail('La presentación ya no existe.');
        const vid=v.id||uid();
        variantes.set(vid,{...previa,id:vid,nombre:txt(v.nombre,'El nombre de la presentación',1,60),precio:num(v.precio,'El precio de la presentación',0.1,9999.99),activa:!!v.activa});
      }
      const todas=[...variantes.values()];
      if(d.usaPresentaciones&&!todas.length)fail('Agrega al menos una presentación.');
      if(new Set(todas.map(v=>v.nombre.toLowerCase())).size!==todas.length)fail('Cada presentación debe tener un nombre distinto.');
      Object.assign(presentaciones,{usaPresentaciones:!!d.usaPresentaciones,presentaciones:todas});
    }
    if(p){
      if(p.precio!==precio)logE('precio','«'+p.nombre+'»: '+money(p.precio)+' → '+money(precio));
      Object.assign(p,{nombre,descripcion:desc,categoriaId:+d.categoriaId,precio,imagen:d.imagen||'',disponible:!!d.disponible,activo:!!d.activo},presentaciones);logE('catalogo','Editó el producto «'+nombre+'»')}
    else{db.productos.push({id:++db.seq.producto,nombre,descripcion:desc,categoriaId:+d.categoriaId,precio,imagen:d.imagen||'',disponible:!!d.disponible,activo:true,creado:Date.now(),...presentaciones});logE('catalogo','Creó el producto «'+nombre+'» a '+money(precio))}})},
  productoDisp(id){need('administrador');tx(()=>{const p=Q.prod(+id);if(!p)fail('El producto no existe.');p.disponible=!p.disponible;logE('catalogo','«'+p.nombre+'» marcado como '+(p.disponible?'disponible':'agotado'))})},
  productoToggle(id){need('administrador');tx(()=>{const p=Q.prod(+id);if(!p)fail('El producto no existe.');p.activo=!p.activo;logE('catalogo',(p.activo?'Activó':'Desactivó')+' el producto «'+p.nombre+'»')})},
  productoEliminar(id){need('administrador');tx(()=>{const p=Q.prod(+id);if(!p)fail('El producto no existe.');
    if(db.detalles.some(d=>d.productoId===p.id))fail('El producto tiene pedidos históricos. Desactívalo para conservar el historial de ventas.');
    db.productos=db.productos.filter(x=>x!==p);logE('catalogo','Eliminó el producto «'+p.nombre+'»')})},

  /* --- mesas --- */
  mesaGuardar(d){need('administrador');tx(()=>{
    const numero=Math.round(num(d.numero,'El número de mesa',1,999)),id=d.id?+d.id:0;
    const cap=d.capacidad===''||d.capacidad==null?0:Math.round(num(d.capacidad,'La capacidad',1,50));
    if(db.mesas.some(m=>m.numero===numero&&m.id!==id))fail('Ya existe la mesa '+numero+'.');
    if(id){const m=Q.mesa(id);if(!m)fail('La mesa no existe.');
      if(m.activa&&!d.activa&&Q.mesaEstado(m)!=='disponible')fail('La mesa debe estar disponible para desactivarla.');
      Object.assign(m,{numero,capacidad:cap,activa:!!d.activa});logE('mesa','Editó la mesa '+numero)}
    else{db.mesas.push({id:++db.seq.mesa,numero,capacidad:cap,activa:true});logE('mesa','Creó la mesa '+numero)}})},
  mesaEliminar(id){need('administrador');tx(()=>{const m=Q.mesa(+id);if(!m)fail('La mesa no existe.');
    if(db.pedidos.some(p=>p.mesaId===m.id))fail('La mesa tiene pedidos históricos. Desactívala en lugar de eliminarla.');
    db.mesas=db.mesas.filter(x=>x!==m);logE('mesa','Eliminó la mesa '+m.numero)})},
  mesasLote(n){need('administrador');tx(()=>{n=Math.round(num(n,'La cantidad',1,60));let max=db.mesas.reduce((a,m)=>Math.max(a,m.numero),0);
    if(db.mesas.length+n>200)fail('Demasiadas mesas.');for(let i=0;i<n;i++)db.mesas.push({id:++db.seq.mesa,numero:++max,capacidad:0,activa:true});logE('mesa','Creó '+n+' mesas')})},
  iniciarLimpieza(id){need('mozo');tx(()=>{
    const m=Q.mesa(+id);
    if(!m||!m.activa||Q.mesaEstado(m)!=='ocupada')fail('La mesa debe estar ocupada para iniciar la limpieza.');
    const p=Q.ocupacion(m);
    if(!p||!Q.esPagado(p))fail('El pedido debe estar pagado para iniciar la limpieza.');
    p.adicionAutorizada=false;
    Object.assign(m,{estadoFisico:'limpieza',pedidoOcupacionId:p.id});
    logE('mesa','Inició la limpieza de la mesa '+m.numero,p.id);
  })},
  habilitarMesa(id){need('mozo');tx(()=>{
    const m=Q.mesa(+id);
    if(!m||!m.activa||Q.mesaEstado(m)!=='limpieza')fail('La mesa debe estar en limpieza para habilitarla.');
    const p=Q.ocupacion(m);
    if(!p||!Q.esPagado(p))fail('El pedido debe estar pagado para habilitar la mesa.');
    Object.assign(m,{estadoFisico:'disponible',pedidoOcupacionId:null});
    logE('mesa','Habilitó la mesa '+m.numero,p.id);
  })},

  /* --- configuración --- */
  configGuardar(d){need('administrador');tx(()=>{
    const nombre=txt(d.nombre,'El nombre del restaurante',2,60),ruc=String(d.ruc||'').trim();
    if(ruc&&!/^\d{11}$/.test(ruc))fail('El RUC debe tener 11 dígitos.');
    const metodos=String(d.metodos||'').split(',').map(s=>s.trim()).filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).slice(0,8);
    if(!metodos.length)fail('Configura al menos un método de pago.');
    Object.assign(db.config,{nombre,ruc,direccion:String(d.direccion||'').trim().slice(0,120),telefono:String(d.telefono||'').trim().slice(0,30),pie:String(d.pie||'').trim().slice(0,100),metodos,tz:d.tz||'America/Lima'});
    logE('config','Actualizó los datos del restaurante')})},
  cargarEjemplo(){need('administrador');tx(()=>{
    if(db.productos.length||db.categorias.length)fail('El catálogo ya tiene datos. Esta carga solo es para un catálogo vacío.');
    const cats={};for(const n of['Comidas','Bebidas','Postres']){const c={id:++db.seq.categoria,nombre:n,activa:true,ejemplo:true};db.categorias.push(c);cats[n]=c.id}
    [['Pachamanca','Comidas',25,'Plato típico de la sierra'],['Picante de cuy','Comidas',30,'Cuy con ají y papas'],['Trucha frita','Comidas',28,'Con arroz y ensalada'],['Chicha morada','Bebidas',5,'Jarra personal'],['Limonada','Bebidas',6,'Vaso grande'],['Mazamorra morada','Postres',8,'Postre tradicional']]
      .forEach(([n,c,p,d])=>db.productos.push({id:++db.seq.producto,nombre:n,descripcion:d,categoriaId:cats[c],precio:p,imagen:'',disponible:true,activo:true,ejemplo:true,creado:Date.now()}));
    if(!db.mesas.length){for(let i=1;i<=8;i++)db.mesas.push({id:++db.seq.mesa,numero:i,capacidad:4,activa:true,ejemplo:true})}
    logE('catalogo','Cargó el catálogo y las mesas de ejemplo (demo)')})},
  quitarEjemplo(){need('administrador');tx(()=>{
    let del=0,off=0;
    db.productos=db.productos.filter(p=>{if(!p.ejemplo)return true;if(db.detalles.some(d=>d.productoId===p.id)){p.activo=false;off++;return true}del++;return false});
    db.categorias=db.categorias.filter(c=>{if(!c.ejemplo)return true;if(db.productos.some(p=>p.categoriaId===c.id)){c.activa=false;return true}return false});
    db.mesas=db.mesas.filter(m=>{if(!m.ejemplo)return true;if(db.pedidos.some(p=>p.mesaId===m.id)){if(Q.mesaEstado(m)==='disponible')m.activa=false;return true}return false});
    logE('catalogo','Quitó los datos de ejemplo ('+del+' eliminados, '+off+' desactivados por tener historial)')})},
  reiniciar(){need('administrador');refreshDB();db=blank();saveDB();sess={uid:null,viewAs:null};saveSess()},

  /* --- pedidos (mozo) --- */
  pedidoEnviar({mesaId,items,token,pedidoEsperado}){need('mozo');return tx(()=>{
    if(token&&db.tokens.includes(token))return{duplicado:true,pedido:null};
    const mesa=Q.mesa(+mesaId);
    let ped=validarPedidoEnMesa(mesa),adicion=0;
    if(pedidoEsperado!==undefined&&(ped?.id??null)!==pedidoEsperado)fail('La ocupación cambió. Revisa el pedido de la mesa antes de enviarlo.');
    if(!Array.isArray(items)||!items.length)fail('El pedido está vacío.');
    const L=[];
    for(const it of items){const p=Q.prod(+it.productoId);if(!p||!p.activo)fail('Un producto ya no existe en el catálogo.');
      const c=Q.cat(p.categoriaId);if(!c||!c.activa)fail('«'+p.nombre+'» pertenece a una categoría desactivada.');
      if(!p.disponible)fail('«'+p.nombre+'» está agotado.');
      const cant=Number(it.cant);if(!Number.isInteger(cant)||cant<1||cant>99)fail('Cantidad inválida para «'+p.nombre+'».');
      const opcion=Q.opcionVenta(p,it.presentacionId);
      if(!opcion)fail('Selecciona una presentación disponible para «'+p.nombre+'».');
      const datos=opcion===p?{}:{presentacionId:opcion.id,presentacionNombre:opcion.nombre};
      L.push({productoId:p.id,nombre:p.nombre,precio:opcion.precio,cant,obs:String(it.obs||'').trim().slice(0,120),...datos})}
    if(ped){
      const listo=infoListo(ped);
      if(listo)ped.tListo=listo.t;
      adicion=++ped.adiciones;ped.adicionAutorizada=false}
    else{const u=this.me();ped={id:++db.seq.pedido,codigo:codigo(db.seq.pedido),mesaId:mesa.id,usuarioId:u.id,usuarioNombre:u.nombre,t:Date.now(),estado:'abierto',adiciones:0,adicionAutorizada:false};db.pedidos.push(ped)}
    Object.assign(mesa,{estadoFisico:'ocupada',pedidoOcupacionId:ped.id});
    const now=Date.now();
    for(const l of L)db.detalles.push({id:++db.seq.detalle,pedidoId:ped.id,...l,adicion,est:'pendiente',t:now,tEst:now});
    if(token){db.tokens.push(token);if(db.tokens.length>200)db.tokens.shift()}
    const resumen=L.map(l=>l.cant+'× '+nombreDetalle(l)).join(', ');
    logE(adicion?'adicion':'pedido',(adicion?'Adición '+adicion:'Pedido registrado en la mesa '+mesa.numero)+': '+resumen,ped.id);
    return{duplicado:false,pedido:ped,adicion};
  })},

  /* --- cocina --- */
  _cerrar(p){if(p.estado==='abierto'&&Q.esPagado(p)&&Q.prep(p)==='listo'){
    const m=Q.mesa(p.mesaId);
    if(m&&!m.estadoFisico&&Q.ocupacion(m)===p)Object.assign(m,{estadoFisico:'ocupada',pedidoOcupacionId:p.id});
    p.estado='cerrado';p.tCierre=Date.now();logE('cierre','Pedido cerrado: pagado y listo',p.id)
  }},
  cocinaItem(detId,est){need('cocina');tx(()=>{const d=db.detalles.find(x=>x.id===+detId);if(!d)fail('El producto del pedido no existe.');
    if(!['preparacion','listo'].includes(est))fail('Estado inválido.');
    const ok=(d.est==='pendiente'&&est==='preparacion')||(d.est!=='listo'&&est==='listo');if(!ok)fail('Cambio de estado no permitido.');
    const p=Q.ped(d.pedidoId),listo=infoListo(p);
    d.est=est;d.tEst=Date.now();
    if(listo||Q.prep(p)==='listo')p.tListo=listo?listo.t:d.tEst;
    logE('cocina','«'+nombreDetalle(d)+'» → '+(est==='listo'?'listo':'en preparación'),p.id);this._cerrar(p)})},
  cocinaPedido(pid,est){need('cocina');tx(()=>{const p=Q.ped(+pid);if(!p)fail('El pedido no existe.');if(!['preparacion','listo'].includes(est))fail('Estado inválido.');
    const pendientes=Q.det(p.id).filter(d=>est==='listo'?d.est!=='listo':d.est==='pendiente');
    if(!pendientes.length)return;
    const listo=infoListo(p),now=Date.now();
    for(const d of pendientes){d.est=est;d.tEst=now}
    if(listo||Q.prep(p)==='listo')p.tListo=listo?listo.t:now;
    logE('cocina','Pedido completo → '+(est==='listo'?'listo para servir':'en preparación'),p.id);this._cerrar(p)})},

  /* --- caja --- */
  cobrar({pedidoId,metodo,recibido,tipoDoc,cliente,token}){need('caja');return tx(()=>{
    if(token&&db.tokens.includes(token))fail('Este cobro ya fue registrado.');
    const p=Q.ped(+pedidoId);if(!p)fail('El pedido no existe.');
    const total=Q.total(p);if(!(total>0))fail('El importe del pedido no es válido.');
    const saldo=Q.saldo(p);if(saldo<=0)fail('Este pedido ya está pagado. No se puede cobrar dos veces.');
    if(!db.config.metodos.includes(metodo))fail('Método de pago no válido.');
    let rec=null,vuelto=0;
    if(metodo==='Efectivo'){rec=num(recibido,'El monto recibido',0,99999);if(rec<saldo)fail('El monto recibido es menor al importe a cobrar ('+money(saldo)+').');vuelto=r2(rec-saldo)}
    if(!['ticket','boleta','factura'].includes(tipoDoc))fail('Tipo de comprobante inválido.');
    const cli={doc:String(cliente?.doc||'').trim(),nombre:String(cliente?.nombre||'').trim().slice(0,80),direccion:String(cliente?.direccion||'').trim().slice(0,120)};
    if(tipoDoc==='factura'){if(!/^\d{11}$/.test(cli.doc))fail('La factura requiere un RUC de 11 dígitos.');if(cli.nombre.length<2)fail('La factura requiere la razón social.')}
    if(tipoDoc==='boleta'&&cli.doc&&!/^\d{8}$/.test(cli.doc))fail('El DNI debe tener 8 dígitos.');
    if(tipoDoc==='ticket'){cli.doc='';cli.nombre='';cli.direccion=''}
    const u=this.me(),now=Date.now();
    const pago={id:++db.seq.pago,pedidoId:p.id,monto:saldo,metodo,recibido:rec,vuelto,usuarioId:u.id,usuarioNombre:u.nombre,t:now};db.pagos.push(pago);
    const comp={id:++db.seq.comprobante,numero:'INT-'+String(db.seq.comprobante).padStart(6,'0'),pedidoId:p.id,pagoId:pago.id,tipo:tipoDoc,cliente:cli,t:now};db.comprobantes.push(comp);pago.comprobanteId=comp.id;
    if(token){db.tokens.push(token)}
    logE('pago','Cobro de '+money(saldo)+' ('+metodo+') · '+comp.numero+(tipoDoc!=='ticket'?' · solicitud de '+tipoDoc:''),p.id);
    this._cerrar(p);
    return{pago,comp};
  })},
  autorizarAdicional(pedidoId,motivo){need('administrador');tx(()=>{const p=Q.ped(+pedidoId);if(!p)fail('El pedido no existe.');
    motivo=txt(motivo,'El motivo',5,120);const m=Q.mesa(p.mesaId);
    if(p.estado!=='abierto'||!m||Q.mesaEstado(m)!=='ocupada'||Q.ocupacion(m)!==p)fail('El pedido ya no admite consumo adicional.');
    if(!Q.esPagado(p))fail('El pedido aún no está pagado; el mozo puede agregar productos directamente.');
    p.adicionAutorizada=true;logE('autorizacion','Autorizó un consumo adicional. Motivo: '+motivo,p.id)})},
};
