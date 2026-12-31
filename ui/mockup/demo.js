'use strict';
// Datos ficticios y operaciones locales del demo. No constituye autenticación de servidor.
const Demo = (() => {
  const KEY = 'gato-negro-demo-v2';
  const stations = ['Parrilla', 'Flameo y Frituras', 'Comidas Tradicionales', 'Barra'];
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const assert = (ok, text) => { if (!ok) throw new Error(text); };
  const amount = n => Math.round(n * 100) / 100;
  function seed() {
    const now = Date.now();
    const products = [
      ['Pachamanca', 'Comidas', 2, 'Plato', 28, '◎'],
      ['Lomo saltado', 'Comidas', 1, 'Plato', 32, '♨'],
      ['Anticuchos de la casa', 'Comidas', 0, 'Porción', 24, '♧'],
      ['Picante de cuy', 'Comidas', 2, 'Plato', 35, '◎'],
      ['Chicha morada', 'Bebidas', 3, 'Vaso', 5, '◒'],
      ['Maracuyá', 'Bebidas', 3, 'Vaso', 6, '◒'],
      ['Pisco sour', 'Bebidas', 3, 'Copa', 20, '♧'],
      ['Mazamorra morada', 'Postres', 2, 'Porción', 8, '◡'],
    ].map((p, i) => ({ id: i + 1, name: p[0], category: p[1], station: stations[p[2]], icon: p[5], active: true, variants: [{ id: 1, name: p[3], price: p[4], available: true }] }));
    products[4].variants.push({ id: 2, name: 'Jarra 1 L', price: 16, available: true });
    products[5].variants.push({ id: 2, name: 'Jarra 1 L', price: 18, available: true });
    products[7].variants[0].available = false;
    const line = (id, product, qty, status, batch = 1) => ({ id, productId: product.id, name: product.name, variant: product.variants[0].name, price: product.variants[0].price, qty, station: product.station, status, note: '', batch, at: now - 720000 });
    return { version: 2, revision: 0, seq: 3, blockSeq: 1, products, categories: ['Comidas', 'Bebidas', 'Postres'],
      users: [{ id: 1, name: 'Mozo demo 01', role: 'Mozo', active: true, stations: [] }, { id: 2, name: 'Mozo demo 02', role: 'Mozo', active: true, stations: [] }],
      tables: Array.from({ length: 12 }, (_, i) => ({ id: i + 1, seats: i < 8 ? 4 : 6, active: true, state: i === 9 ? 'limpieza' : [0, 1, 3].includes(i) ? 'ocupada' : 'lista', session: [0, 3].includes(i) ? 's1' : i === 1 ? 's2' : null })),
      sessions: [{ id: 's1', tables: [1, 4], block: 1, active: true, waiter: 1 }, { id: 's2', tables: [2], block: null, active: true, waiter: 2 }],
      orders: [{ id: 1, code: 'PED-000001', session: 's1', tables: [1, 4], block: 1, waiter: 1, at: now - 720000, paid: false, lines: [line('a1', products[0], 2, 'preparacion'), line('a2', products[4], 1, 'listo')] },
        { id: 2, code: 'PED-000002', session: 's2', tables: [2], block: null, waiter: 2, at: now - 360000, paid: false, lines: [line('b1', products[1], 1, 'pendiente'), line('b2', products[6], 2, 'pendiente')] }],
      payments: [], shifts: [], attendance: [], events: [], created: today() };
  }
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch (_) {}
  if (!db || db.version !== 2) db = seed();
  let persistent = true;
  const save = () => { db.revision++; try { localStorage.setItem(KEY, JSON.stringify(db)); persistent = true; } catch (_) { persistent = false; } };
  save();
  let role = 'Administrador', waiter = 1, station = stations[0];
  const need = (...roles) => assert(roles.includes(role), 'Esta acción no corresponde al rol seleccionado.');
  const session = id => db.sessions.find(s => s.id === id);
  const order = id => { const p = db.orders.find(p => p.id === Number(id)); assert(p, 'Pedido no encontrado.'); return p; };
  const total = p => amount(p.lines.reduce((n, l) => n + l.price * l.qty, 0));
  const label = obj => obj.block ? `Bloque ${obj.block} · Mesas ${obj.tables.join(', ')}` : `Mesa ${obj.tables[0]}`;
  const own = s => { if (role === 'Mozo') assert(s.waiter === waiter, 'La atención pertenece a otro mozo.'); };
  const log = (action, detail) => db.events.unshift({ at: Date.now(), actor: role, action, detail });
  function tx(fn) { const before = JSON.stringify(db); try { const result = fn(); save(); return result; } catch (e) { db = JSON.parse(before); throw e; } }
  function selectRole(r, w, s) { assert(['Administrador', 'Mozo', 'Cocina', 'Barra', 'Caja'].includes(r), 'Rol inválido.'); role = r; waiter = Number(w) || 1; station = stations.includes(s) ? s : stations[0]; }
  function openSession(ids) {
    need('Administrador', 'Mozo');
    return tx(() => {
      ids = [...new Set(ids.map(Number))]; assert(ids.length, 'Selecciona una mesa.');
      const tables = ids.map(id => db.tables.find(t => t.id === id));
      assert(tables.every(t => t?.active && t.state === 'lista'), 'Solo puedes unir mesas listas y activas.');
      const s = { id: crypto.randomUUID(), tables: ids, block: ids.length > 1 ? ++db.blockSeq : null, active: true, waiter };
      db.sessions.push(s); tables.forEach(t => { t.state = 'ocupada'; t.session = s.id; }); log('Atención iniciada', label(s)); return s;
    });
  }
  function extendSession(sid, ids) {
    need('Administrador', 'Mozo'); return tx(() => {
      const s = session(sid); assert(s?.active, 'La atención está cerrada.'); own(s);
      const tables = [...new Set(ids.map(Number))].map(id => db.tables.find(t => t.id === id));
      assert(tables.length && tables.every(t => t?.active && t.state === 'lista'), 'Solo puedes incorporar mesas listas.');
      s.block ||= ++db.blockSeq; tables.forEach(t => { s.tables.push(t.id); t.state = 'ocupada'; t.session = s.id; }); log('Bloque ampliado', label(s));
    });
  }
  function send(sid, cart, token) {
    need('Administrador', 'Mozo'); return tx(() => {
      const prior = db.orders.find(p => (p.tokens || []).includes(token)); if (prior) return prior;
      const s = session(sid); assert(s?.active, 'Selecciona una atención activa.'); own(s);
      assert(s.tables.every(id => db.tables.find(t => t.id === id)?.state === 'ocupada'), 'La atención ya no está disponible.');
      assert(cart.length > 0, 'Agrega productos al pedido.');
      let p = db.orders.find(p => p.session === sid && !p.paid);
      const batch = p ? Math.max(...p.lines.map(l => l.batch)) + 1 : 1;
      const lines = cart.map(l => {
        const product = db.products.find(p => p.id === Number(l.productId));
        const v = product?.variants.find(v => v.id === Number(l.variantId));
        assert(product?.active && v?.available && db.categories.includes(product.category), 'Un producto o presentación ya no está disponible.');
        assert(stations.includes(product.station), 'Configura la estación del producto.');
        assert(Number.isInteger(l.qty) && l.qty > 0 && l.qty <= 99, 'La cantidad debe estar entre 1 y 99.');
        return { id: crypto.randomUUID(), productId: product.id, name: product.name, variant: v.name, price: v.price, qty: l.qty, station: product.station, status: 'pendiente', note: String(l.note || '').trim().slice(0, 160), batch, at: Date.now() };
      });
      if (!p) { const id = db.seq++; p = { id, code: 'PED-' + String(id).padStart(6, '0'), session: sid, tables: [...s.tables], block: s.block, waiter: s.waiter, at: Date.now(), paid: false, lines: [], tokens: [] }; db.orders.push(p); }
      p.lines.push(...lines); (p.tokens ||= []).push(token); log(batch > 1 ? 'Adición enviada' : 'Pedido enviado', p.code); return p;
    });
  }
  function prepare(pid, lid) {
    need('Administrador', 'Cocina', 'Barra'); return tx(() => {
      const p = order(pid), l = p.lines.find(l => l.id === lid); assert(l, 'Ítem no encontrado.');
      const allowed = role === 'Barra' ? 'Barra' : station;
      assert(role === 'Administrador' || l.station === allowed, 'Este ítem pertenece a otra estación.');
      assert(['pendiente', 'preparacion'].includes(l.status), 'El ítem ya está listo.'); l.status = l.status === 'pendiente' ? 'preparacion' : 'listo'; log('Preparación', `${p.code}: ${l.name} → ${l.status}`);
    });
  }
  function deliver(pid, lid) { need('Administrador', 'Mozo'); return tx(() => { const p = order(pid); own(session(p.session)); const l = p.lines.find(l => l.id === lid); assert(l?.status === 'listo', 'El producto aún no está listo.'); l.status = 'entregado'; log('Entrega', `${p.code}: ${l.name}`); }); }
  function clean(sid) { need('Administrador', 'Mozo'); return tx(() => { const s = session(sid); assert(s?.active, 'La atención está cerrada.'); own(s); const orders = db.orders.filter(p => p.session === sid); assert(orders.every(p => p.paid && p.lines.every(l => l.status === 'entregado')), 'Hay pagos o entregas pendientes.'); s.active = false; s.tables.forEach(id => db.tables.find(t => t.id === id).state = 'limpieza'); log('Limpieza iniciada', label(s)); }); }
  function ready(tid) { need('Administrador', 'Mozo'); return tx(() => { const t = db.tables.find(t => t.id === Number(tid)); assert(t?.state === 'limpieza', 'La mesa no está en limpieza.'); const s = session(t.session); if (s) own(s); const ids = s ? s.tables : [t.id]; ids.forEach(id => { const m = db.tables.find(t => t.id === id); m.state = 'lista'; m.session = null; }); log('Mesas listas', ids.join(', ')); }); }
  const shift = () => db.shifts.find(s => !s.closed);
  function openShift(cash) { need('Administrador', 'Caja'); return tx(() => { assert(!shift(), 'Ya existe un turno abierto.'); assert(Number.isFinite(cash) && cash >= 0, 'Fondo inicial inválido.'); db.shifts.push({ id: crypto.randomUUID(), cashier: 'Caja demo', at: Date.now(), initial: amount(cash), movements: [], closed: false }); log('Apertura de caja', String(cash)); }); }
  function pay(pid, method, received, reference) { need('Administrador', 'Caja'); return tx(() => { const s = shift(); assert(s, 'Abre caja antes de registrar el pago simulado.'); const p = order(pid); assert(!p.paid, 'El pedido ya fue pagado.'); assert(['Efectivo', 'Tarjeta externa', 'Billetera digital'].includes(method), 'Método inválido.'); assert(method !== 'Efectivo' || Number.isFinite(received) && received >= total(p), 'El efectivo recibido no cubre el total.'); assert(method === 'Efectivo' || String(reference).trim(), 'Ingresa la referencia simulada.'); const payment = { id: crypto.randomUUID(), order: p.id, shift: s.id, amount: total(p), method, reference: String(reference).trim(), received: method === 'Efectivo' ? amount(received) : total(p), at: Date.now(), tables: [...p.tables], block: p.block }; p.paid = true; db.payments.push(payment); log('Pago simulado', p.code); return payment; }); }
  function move(type, value, reason) { need('Administrador', 'Caja'); return tx(() => { const s = shift(); assert(s, 'Abre caja primero.'); assert(['Ingreso', 'Egreso'].includes(type) && Number.isFinite(value) && value > 0 && reason.trim(), 'Completa importe y motivo.'); assert(type !== 'Egreso' || value <= expected(s), 'El egreso supera el efectivo disponible.'); s.movements.push({ type, amount: amount(value), reason: reason.trim(), at: Date.now() }); log('Movimiento de caja', reason); }); }
  const expected = s => amount(s.initial + db.payments.filter(p => p.shift === s.id && p.method === 'Efectivo').reduce((a, p) => a + p.amount, 0) + s.movements.reduce((a, m) => a + (m.type === 'Ingreso' ? m.amount : -m.amount), 0));
  function closeShift(count, reason) { need('Administrador', 'Caja'); return tx(() => { const s = shift(); assert(s && Number.isFinite(count) && count >= 0, 'Conteo inválido.'); const diff = amount(count - expected(s)); assert(!diff || reason.trim(), 'Indica el motivo de la diferencia.'); Object.assign(s, { closed: true, closedAt: Date.now(), expected: expected(s), counted: amount(count), difference: diff, reason: reason.trim() }); log('Cierre de caja', String(diff)); }); }
  function product(data) { need('Administrador'); return tx(() => { assert(data.name.trim() && db.categories.includes(data.category) && stations.includes(data.station), 'Completa los datos y la estación.'); assert(data.variants.length && data.variants.every(v => v.name.trim() && Number.isFinite(v.price) && v.price > 0), 'Cada presentación requiere nombre y precio mayor a cero.'); const existing = db.products.find(p => p.id === Number(data.id)); const value = { ...data, name: data.name.trim(), variants: data.variants.map((v, i) => ({ ...v, id: i + 1, price: amount(v.price) })) }; if (existing) Object.assign(existing, value, { id: existing.id }); else db.products.push({ ...value, id: Math.max(0, ...db.products.map(p => p.id)) + 1, icon: '◎' }); log('Catálogo actualizado', value.name); }); }
  function toggleProduct(id) { need('Administrador'); return tx(() => { const p = db.products.find(p => p.id === Number(id)); assert(p, 'Producto no encontrado.'); p.active = !p.active; log('Disponibilidad', p.name); }); }
  function category(name) { need('Administrador'); return tx(() => { name = name.trim(); assert(name && !db.categories.some(c => c.toLowerCase() === name.toLowerCase()), 'Nombre vacío o categoría duplicada.'); db.categories.push(name); log('Categoría creada', name); }); }
  function table(data) { need('Administrador'); return tx(() => { assert(Number.isInteger(data.id) && data.id > 0 && Number.isInteger(data.seats) && data.seats > 0, 'Número y capacidad deben ser enteros positivos.'); const t = db.tables.find(t => t.id === data.id); assert(!t || t.state === 'lista', 'Solo puedes modificar mesas listas.'); if (t) Object.assign(t, data); else db.tables.push({ ...data, state: 'lista', session: null }); log('Mesa actualizada', String(data.id)); }); }
  function user(data) { need('Administrador'); return tx(() => { assert(data.name.trim() && ['Mozo', 'Cocina', 'Barra', 'Caja', 'Administrador'].includes(data.role), 'Completa nombre y rol.'); assert(data.role !== 'Cocina' || data.stations.length > 0, 'Asigna al menos una estación de cocina.'); const u = db.users.find(u => u.id === Number(data.id)); if (u) Object.assign(u, data, { id: u.id }); else db.users.push({ ...data, id: Math.max(0, ...db.users.map(u => u.id)) + 1 }); log('Personal actualizado', data.name); }); }
  function attendance(data) { need('Administrador'); return tx(() => {
    assert(/^\d{4}-\d{2}-\d{2}$/.test(data.date) && data.date <= today(), 'No se registra asistencia futura.');
    assert(new Date(data.date + 'T12:00:00').getDay() !== 1, 'El lunes es descanso.');
    assert(db.users.some(u => u.id === data.user && u.role === 'Mozo' && u.active), 'Selecciona un mozo activo.');
    assert(['Presente', 'Ausente'].includes(data.status), 'Estado inválido.');
    assert(data.status !== 'Ausente' || !data.entry && !data.exit, 'Una ausencia no lleva horas.');
    assert(!data.exit || data.entry && data.exit > data.entry, 'La salida debe ser posterior a la entrada.');
    const old = db.attendance.find(a => a.date === data.date && a.user === data.user);
    assert((!old && data.date === today()) || data.reason.trim(), 'Indica un motivo para correcciones o registros pasados.');
    log('Asistencia registrada', JSON.stringify({ before: old || null, after: data })); if (old) Object.assign(old, data); else db.attendance.push(data);
  }); }
  function reset() { need('Administrador'); db = seed(); save(); }
  function sync() { try { const next = JSON.parse(localStorage.getItem(KEY)); if (next?.version === 2 && next.revision > db.revision) { db = next; return true; } } catch (_) {} return false; }
  return { get db() { return db; }, get persistent() { return persistent; }, stations, today, selectRole, session, order, total, label, openSession, extendSession, send, prepare, deliver, clean, ready, shift, openShift, pay, move, expected, closeShift, product, toggleProduct, category, table, user, attendance, reset, sync };
})();
