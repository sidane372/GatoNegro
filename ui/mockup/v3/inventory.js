'use strict';
// Simulación aislada. Cantidades: enteros g/ml/unidad; costos: millonésimas de sol.
// El libro de movimientos es la fuente de los saldos. No se escribe en el POS V2.
const Inventory = (() => {
  const KEY = 'gato-negro-inventory-demo-v3';
  const MICRO = 1000000;
  const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const dateAfter = days => { const d = new Date(today() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
  const assert = (value, message) => { if (!value) throw new Error(message); };
  const uid = () => crypto.randomUUID();
  function seed() {
    const now = Date.now();
    const items = [
      { id: 1, sku: 'INS-001', name: 'Pollo crudo', category: 'Carnes y aves', unit: 'g', min: 2500, target: 15000, pack: 'kg', factor: 1000, active: true, expiry: true },
      { id: 2, sku: 'INS-002', name: 'Arroz crudo', category: 'Secos', unit: 'g', min: 3000, target: 25000, pack: 'Saco 25 kg', factor: 25000, active: true, expiry: true },
      { id: 3, sku: 'INS-003', name: 'Maíz morado', category: 'Secos', unit: 'g', min: 2000, target: 10000, pack: 'kg', factor: 1000, active: true, expiry: true },
      { id: 4, sku: 'INS-004', name: 'Azúcar', category: 'Secos', unit: 'g', min: 2000, target: 10000, pack: 'kg', factor: 1000, active: true, expiry: true },
      { id: 5, sku: 'PRE-001', name: 'Chicha preparada', category: 'Preparados', unit: 'ml', min: 2000, target: 12000, pack: 'L', factor: 1000, active: true, expiry: true },
      { id: 6, sku: 'BEB-001', name: 'Gaseosa 500 ml', category: 'Bebidas', unit: 'unidad', min: 12, target: 72, pack: 'Caja 24 botellas', factor: 24, active: true, expiry: true },
      { id: 7, sku: 'INS-005', name: 'Aceite vegetal', category: 'Aceites', unit: 'ml', min: 2000, target: 15000, pack: 'Bidón 5 L', factor: 5000, active: true, expiry: true },
      { id: 8, sku: 'MAT-001', name: 'Envase descartable', category: 'Materiales', unit: 'unidad', min: 30, target: 200, pack: 'Paquete 50', factor: 50, active: true, expiry: false },
    ];
    const lots = [
      ['POL-A', 1, 10000, 12000, 5, 'usable', 1], ['POL-B', 1, 3000, 13000, -1, 'usable', 1],
      ['ARR-A', 2, 18000, 4500, 90, 'usable', 1], ['MAI-A', 3, 1600, 8000, 30, 'usable', 1],
      ['AZU-A', 4, 8000, 4000, 120, 'usable', 1], ['CHI-A', 5, 5000, 2200, 2, 'usable', 3],
      ['GAS-A', 6, 10, 2500000, 180, 'usable', 3], ['ACE-A', 7, 10000, 7000, 80, 'usable', 1],
      ['ENV-A', 8, 120, 350000, null, 'usable', 1], ['POL-Q', 1, 1000, 12000, 4, 'blocked', 1],
    ].map(([id, item, qty, cost, days, state, location]) => ({ id, item, qty, cost, expires: days === null ? '' : dateAfter(days), state, location, supplier: 1, at: now - 86400000, origin: 'Saldo inicial demo' }));
    return { version: 3, revision: 0, seq: 1, items,
      locations: [{ id: 1, name: 'Almacén demo', zone: 'Común' }, { id: 2, name: 'Preparación demo', zone: 'Parrilla' }, { id: 3, name: 'Barra demo', zone: 'Barra' }],
      suppliers: [{ id: 1, name: 'Proveedor de ejemplo A', contact: 'Contacto por confirmar', terms: 'Contado · demo', lead: 2, active: true }, { id: 2, name: 'Proveedor de ejemplo B', contact: 'Sin datos reales', terms: 'Crédito · demo', lead: 3, active: true }],
      lots: lots.map(({ qty, cost, location, ...lot }) => lot),
      movements: lots.map(l => ({ id: uid(), group: 'initial-' + l.id, type: 'Saldo inicial', item: l.item, lot: l.id, location: l.location, qty: l.qty, value: l.qty * l.cost, at: now - 86400000, actor: 'Fixture V3', reason: 'Conteo inicial ficticio', reference: 'DEMO-INICIAL' })),
      requests: [], purchases: [{ id: 'OC-DEMO-001', supplier: 1, item: 1, qty: 5000, packQty: 5, factor: 1000, pack: 'kg', unitCost: 12000, state: 'Aprobada', received: 0, rejected: 0, createdBy: 'Compras', at: now, due: dateAfter(1), reason: 'Reposición ficticia' }],
      receipts: [], reservations: [], tickets: [], recipes: [
        { id: 'r1', name: 'Porción de pollo · Plato', kind: 'commercial', output: null, yield: 1, mode: 'Control demo', station: 'Parrilla', source: 2, price: 2500, versions: [{ version: 1, at: now, components: [{ item: 1, qty: 250 }] }] },
        { id: 'r2', name: 'Chicha morada · Vaso', kind: 'commercial', output: null, yield: 1, mode: 'Control demo', station: 'Barra', source: 3, price: 500, versions: [{ version: 1, at: now, components: [{ item: 5, qty: 250 }] }] },
        { id: 'r3', name: 'Chicha morada · Jarra 1 L', kind: 'commercial', output: null, yield: 1, mode: 'Control demo', station: 'Barra', source: 3, price: 1600, versions: [{ version: 1, at: now, components: [{ item: 5, qty: 1000 }] }] },
        { id: 'r4', name: 'Gaseosa · Botella 500 ml', kind: 'commercial', output: null, yield: 1, mode: 'Control demo', station: 'Barra', source: 3, price: 500, versions: [{ version: 1, at: now, components: [{ item: 6, qty: 1 }] }] },
        { id: 'r5', name: 'Preparación de chicha · Lote', kind: 'production', output: 5, yield: 10000, mode: 'Control demo', station: 'Barra', source: 1, price: 0, versions: [{ version: 1, at: now, components: [{ item: 3, qty: 1000 }, { item: 4, qty: 800 }] }] },
      ], productions: [], losses: [], counts: [], tokens: {}, events: [], scenario: [], created: today() };
  }
  let db, role = 'Administrador', persistent = true;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch (_) {}
  if (db?.version !== 3) db = seed();
  const data = () => db;
  const item = id => { const x = db.items.find(i => i.id === Number(id)); assert(x, 'Artículo no encontrado.'); return x; };
  const lot = id => { const l = db.lots.find(l => l.id === id); assert(l, 'Lote no encontrado.'); return l; };
  const recipe = id => { const r = db.recipes.find(r => r.id === id); assert(r, 'Receta no encontrada.'); return r; };
  const latest = r => r.versions.at(-1);
  const need = (...roles) => assert(roles.includes(role), 'El perfil seleccionado no tiene permiso para esta operación.');
  const scope = location => assert(!['Parrilla', 'Barra'].includes(role) || db.locations.find(l => l.id === Number(location))?.zone === role, 'Ubicación fuera del ámbito de esta estación.');
  const qty = n => assert(Number.isSafeInteger(n) && n > 0, 'Usa una cantidad positiva entera en g, ml o unidades.');
  const positiveMoney = n => assert(Number.isSafeInteger(n) && n > 0, 'El costo debe ser positivo.');
  const save = () => { db.revision++; try { localStorage.setItem(KEY, JSON.stringify(db)); persistent = true; } catch (_) { persistent = false; } };
  save();
  function setRole(value) { assert(['Administrador', 'Almacén', 'Compras', 'Parrilla', 'Barra'].includes(value), 'Perfil no válido.'); role = value; }
  const audit = (action, detail) => db.events.unshift({ at: Date.now(), actor: role, action, detail });
  function tx(token, fn) {
    assert(typeof token === 'string' && token.length > 0, 'Falta la referencia de operación.');
    if (Object.hasOwn(db.tokens, token)) return db.tokens[token];
    const old = JSON.stringify(db);
    try { const result = fn(); db.tokens[token] = result ?? true; save(); return result; } catch (e) { db = JSON.parse(old); throw e; }
  }
  const physical = (lotId, location) => db.movements.filter(m => m.lot === lotId && m.location === Number(location)).reduce((n, m) => n + m.qty, 0);
  const valueAt = (lotId, location) => db.movements.filter(m => m.lot === lotId && m.location === Number(location)).reduce((n, m) => n + m.value, 0);
  const costAt = (lotId, location) => { const q = physical(lotId, location); return q ? Math.round(valueAt(lotId, location) / q) : 0; };
  const expired = l => !!l.expires && l.expires < today();
  const usable = l => l.state === 'usable' && !expired(l);
  const reserved = (lotId, location) => db.reservations.filter(r => r.lot === lotId && r.location === Number(location) && r.state === 'Reservada').reduce((n, r) => n + r.qty, 0);
  const available = (lotId, location) => usable(lot(lotId)) ? Math.max(0, physical(lotId, location) - reserved(lotId, location)) : 0;
  const unlocked = location => assert(!db.counts.some(c => c.location === Number(location) && !['Cerrado', 'Anulado'].includes(c.state)), 'Ubicación pausada por conteo. Finaliza o anula el conteo antes de mover stock.');
  function balance(itemId, location) {
    const locations = location ? [Number(location)] : db.locations.map(l => l.id);
    const result = { physical: 0, usable: 0, reserved: 0, available: 0, value: 0, blocked: 0 };
    for (const l of db.lots.filter(l => l.item === Number(itemId))) for (const id of locations) { const q = physical(l.id, id); result.physical += q; result.value += valueAt(l.id, id); result.reserved += reserved(l.id, id); if (usable(l)) { result.usable += q; result.available += available(l.id, id); } else result.blocked += q; }
    return result;
  }
  function movement({ type, lot: lotId, location, qty: quantity, group, reason, reference = '', cost }) {
    const l = lot(lotId); assert(db.locations.some(x => x.id === Number(location)), 'Ubicación inválida.');
    assert(Number.isSafeInteger(quantity) && quantity !== 0, 'Cantidad inválida.');
    if (quantity < 0) assert(physical(lotId, location) >= -quantity, 'Stock físico insuficiente.');
    const unitCost = cost ?? costAt(lotId, location); assert(Number.isSafeInteger(unitCost) && unitCost >= 0 && Number.isSafeInteger(quantity * unitCost), 'Valor fuera del rango admitido.');
    const value = quantity < 0 && -quantity === physical(lotId, location) ? -valueAt(lotId, location) : quantity * unitCost;
    const m = { id: uid(), group, type, item: l.item, lot: lotId, location: Number(location), qty: quantity, value, at: Date.now(), actor: role, reason, reference };
    db.movements.push(m); return m;
  }
  function allocations(itemId, location, needed) {
    item(itemId); scope(location); unlocked(location); qty(needed);
    const eligible = db.lots.filter(l => l.item === Number(itemId) && usable(l)).sort((a, b) => (a.expires || '9999').localeCompare(b.expires || '9999') || a.at - b.at);
    const found = []; let remaining = needed;
    for (const l of eligible) { const n = Math.min(remaining, available(l.id, location)); if (n > 0) { found.push({ lot: l.id, location: Number(location), qty: n }); remaining -= n; } if (!remaining) break; }
    assert(!remaining, `Stock disponible insuficiente de ${item(itemId).name}: faltan ${remaining} ${item(itemId).unit}.`); return found;
  }
  function itemSave(d, token) { need('Administrador'); return tx(token, () => {
    assert(d.name.trim() && d.sku.trim() && d.category.trim(), 'Completa código, nombre y categoría.');
    assert(['g', 'ml', 'unidad'].includes(d.unit), 'Unidad base no compatible.');
    qty(d.factor); assert(d.pack.trim(), 'Nombra la presentación de compra.');
    assert(Number.isSafeInteger(d.min) && d.min >= 0 && Number.isSafeInteger(d.target) && d.target >= d.min, 'El objetivo debe ser mayor o igual al mínimo.');
    const previous = db.items.find(i => i.id === Number(d.id)); assert(!db.items.some(i => i.sku.toLowerCase() === d.sku.trim().toLowerCase() && i !== previous), 'El código ya existe.');
    assert(!previous || previous.unit === d.unit || !db.movements.some(m => m.item === previous.id), 'No puedes cambiar la unidad base de un artículo con movimientos.');
    if (previous) Object.assign(previous, d, { id: previous.id }); else db.items.push({ ...d, id: Math.max(0, ...db.items.map(i => i.id)) + 1 });
    audit('Artículo guardado', { before: previous?.sku, name: d.name });
  }); }
  function locationSave(d, token) { need('Administrador'); return tx(token, () => { assert(d.name.trim() && ['Común', 'Parrilla', 'Barra'].includes(d.zone), 'Completa nombre y ámbito.'); assert(!db.locations.some(l => l.name.toLowerCase() === d.name.trim().toLowerCase()), 'La ubicación ya existe.'); db.locations.push({ id: Math.max(...db.locations.map(l => l.id)) + 1, ...d }); audit('Ubicación creada', d.name); }); }
  function supplierSave(d, token) { need('Administrador', 'Compras'); return tx(token, () => { assert(d.name.trim() && Number.isInteger(d.lead) && d.lead >= 0, 'Completa nombre y plazo válido.'); const old = db.suppliers.find(s => s.id === Number(d.id)); if (old) Object.assign(old, d, { id: old.id }); else db.suppliers.push({ ...d, id: Math.max(0, ...db.suppliers.map(s => s.id)) + 1 }); audit('Proveedor guardado', d.name); }); }
  function request(d, token) { need('Administrador', 'Almacén', 'Compras', 'Parrilla', 'Barra'); return tx(token, () => { item(d.item); qty(d.qty); assert(d.reason.trim(), 'Indica el motivo.'); const r = { ...d, id: 'SOL-' + String(db.seq++).padStart(4, '0'), state: 'Pendiente', actor: role, at: Date.now() }; db.requests.push(r); audit('Solicitud creada', r.id); return r.id; }); }
  function requestReview(id, approve, reason, token) { need('Administrador'); return tx(token, () => { const r = db.requests.find(r => r.id === id); assert(r?.state === 'Pendiente', 'La solicitud ya fue revisada.'); assert(reason.trim(), 'Indica una observación.'); r.state = approve ? 'Aprobada' : 'Rechazada'; r.review = reason; audit('Solicitud revisada', { id, state: r.state, reason }); }); }
  function purchase(d, token) { need('Administrador', 'Compras'); return tx(token, () => {
    const i = item(d.item); assert(i.active, 'Artículo inactivo.'); assert(db.suppliers.some(s => s.id === d.supplier && s.active), 'Proveedor inválido.');
    assert(Number.isFinite(d.packQty) && d.packQty > 0, 'Cantidad de compra inválida.'); const base = Math.round(d.packQty * i.factor); qty(base); assert(Math.abs(base - d.packQty * i.factor) < 0.000001, 'La conversión debe dar g, ml o unidades enteras.'); positiveMoney(d.packCostCents);
    const p = { ...d, id: 'OC-' + String(db.seq++).padStart(4, '0'), qty: base, factor: i.factor, pack: i.pack, unitCost: Math.round(d.packCostCents * 10000 / i.factor), state: 'Borrador', received: 0, rejected: 0, createdBy: role, at: Date.now() };
    assert(p.unitCost > 0, 'Costo por unidad demasiado pequeño.'); db.purchases.push(p); audit('Orden creada sin ingreso de stock', p.id); return p.id;
  }); }
  function approvePurchase(id, token, reason = '') { need('Administrador'); return tx(token, () => { const p = db.purchases.find(p => p.id === id); assert(p?.state === 'Borrador', 'Solo se aprueban borradores.'); assert(p.createdBy !== role || reason.trim(), 'Si compras y apruebas, registra el motivo de la excepción demo.'); p.state = 'Aprobada'; p.approvalReason = reason; p.approvedBy = role; audit('Compra aprobada', { id, reason }); }); }
  function receive(d, token) { need('Administrador', 'Almacén'); return tx(token, () => {
    const p = db.purchases.find(p => p.id === d.purchase); assert(p && ['Aprobada', 'Parcial'].includes(p.state), 'La orden no admite recepciones.');
    assert(Number.isSafeInteger(d.accepted) && d.accepted >= 0 && Number.isSafeInteger(d.rejected) && d.rejected >= 0 && d.accepted + d.rejected > 0, 'Registra cantidades válidas.');
    assert(d.accepted + d.rejected <= p.qty - p.received - p.rejected, 'La recepción supera el saldo autorizado.');
    assert(d.lot.trim() && !db.lots.some(l => l.id === d.lot.trim()), 'El lote debe ser único.');
    const i = item(p.item); assert(!i.expiry || /^\d{4}-\d{2}-\d{2}$/.test(d.expires), 'Registra el vencimiento del lote.');
    assert(['usable', 'blocked'].includes(d.state), 'Estado de calidad inválido.'); assert(d.state !== 'usable' || !d.expires || d.expires >= today(), 'Un lote vencido no puede ingresar como utilizable.');
    scope(d.location); unlocked(d.location); assert(d.reference.trim(), 'Registra la referencia del documento demo.');
    if (d.accepted > 0) { db.lots.push({ id: d.lot.trim(), item: p.item, expires: d.expires, state: d.state, supplier: p.supplier, at: Date.now(), origin: p.id }); movement({ type: 'Recepción', lot: d.lot.trim(), location: d.location, qty: d.accepted, cost: p.unitCost, group: token, reason: d.note, reference: p.id }); }
    p.received += d.accepted; p.rejected += d.rejected; p.state = p.received + p.rejected === p.qty ? 'Recibida' : 'Parcial';
    db.receipts.push({ ...d, id: uid(), at: Date.now(), actor: role, factor: p.factor, unitCost: p.unitCost }); audit('Recepción confirmada', { order: p.id, accepted: d.accepted, rejected: d.rejected });
  }); }
  function transfer(d, token) { need('Administrador', 'Almacén'); return tx(token, () => { qty(d.qty); assert(d.from !== d.to && db.locations.some(l => l.id === d.to), 'Elige ubicaciones diferentes.'); unlocked(d.from); unlocked(d.to); assert(d.reason.trim(), 'Indica el motivo.'); const entries = allocations(d.item, d.from, d.qty); for (const a of entries) { const cost = costAt(a.lot, d.from); const outgoing = movement({ type: 'Transferencia salida', lot: a.lot, location: d.from, qty: -a.qty, group: token, reason: d.reason, cost }); const incoming = movement({ type: 'Transferencia entrada', lot: a.lot, location: d.to, qty: a.qty, group: token, reason: d.reason, cost }); incoming.value = -outgoing.value; } audit('Transferencia confirmada', d); }); }
  function returnSupplier(d, token) { need('Administrador', 'Almacén'); return tx(token, () => { qty(d.qty); scope(d.location); unlocked(d.location); assert(d.reason.trim(), 'Indica el motivo.'); assert(physical(d.lot, d.location) - reserved(d.lot, d.location) >= d.qty, 'No hay físico libre suficiente.'); movement({ type: 'Devolución proveedor', lot: d.lot, location: d.location, qty: -d.qty, group: token, reason: d.reason, reference: d.reference }); audit('Devolución a proveedor', d); }); }
  function setLot(id, state, reason, token) { need('Administrador', 'Almacén'); return tx(token, () => { const l = lot(id); assert(['usable', 'blocked'].includes(state) && reason.trim(), 'Completa estado y motivo.'); assert(state !== 'usable' || !expired(l), 'No habilites un lote vencido.'); l.state = state; audit('Estado de lote', { id, state, reason }); }); }
  function recipeSave(d, token) { need('Administrador'); return tx(token, () => {
    assert(d.name.trim() && ['commercial', 'production'].includes(d.kind), 'Completa nombre y tipo.');
    assert(d.components.length, 'Agrega componentes.'); const seen = new Set();
    for (const c of d.components) { item(c.item); qty(c.qty); assert(!seen.has(c.item), 'No repitas un componente.'); seen.add(c.item); assert(c.item !== d.output, 'La receta no puede consumirse a sí misma.'); }
    assert(db.locations.some(l => l.id === d.source), 'Selecciona ubicación de suministro.');
    if (d.kind === 'production') { item(d.output); qty(d.yield); const visit = (output, stack) => { assert(!stack.has(output), 'Hay una referencia circular entre preparados.'); const next = new Set([...stack, output]); const r = db.recipes.find(r => r.kind === 'production' && r.output === output && r.id !== d.id); const components = output === d.output ? d.components : r ? latest(r).components : []; for (const c of components) if (db.recipes.some(r => r.kind === 'production' && r.output === c.item) || c.item === d.output) visit(c.item, next); }; visit(d.output, new Set()); }
    let r = db.recipes.find(r => r.id === d.id); const version = { version: r ? latest(r).version + 1 : 1, at: Date.now(), components: JSON.parse(JSON.stringify(d.components)), yield: d.yield, output: d.output };
    const { components, ...meta } = d; if (r) { Object.assign(r, meta); r.versions.push(version); } else { r = { ...meta, id: uid(), versions: [version] }; db.recipes.push(r); } audit('Versión de receta creada', { id: r.id, version: version.version }); return r.id;
  }); }
  function simulate(lines, reference, token) { need('Administrador', 'Parrilla', 'Barra'); return tx(token, () => {
    assert(lines.length && reference.trim(), 'Agrega presentaciones y una referencia de pedido demo.');
    const ticket = { id: 'SIM-' + String(db.seq++).padStart(4, '0'), reference: reference.trim(), at: Date.now(), lines: [] };
    for (const line of lines) { qty(line.qty); const r = recipe(line.recipe); assert(r.kind === 'commercial', 'Usa una receta comercial.'); scope(r.source);
      const l = { id: uid(), recipe: r.id, name: r.name, station: r.station, source: r.source, version: latest(r).version, components: JSON.parse(JSON.stringify(latest(r).components)), qty: line.qty, state: r.mode === 'Observación' ? 'Observación' : 'Pendiente', value: 0 };
      ticket.lines.push(l);
      if (r.mode !== 'Observación') for (const c of l.components) for (const a of allocations(c.item, r.source, c.qty * line.qty)) db.reservations.push({ id: uid(), ticket: ticket.id, line: l.id, item: c.item, ...a, state: 'Reservada', at: Date.now() });
    }
    db.tickets.push(ticket); audit('Evento POS simulado: reserva', ticket.id); return ticket.id;
  }); }
  function findLine(ticketId, lineId) { const t = db.tickets.find(t => t.id === ticketId), l = t?.lines.find(l => l.id === lineId); assert(l, 'Detalle simulado no encontrado.'); scope(l.source); return [t, l]; }
  function start(ticketId, lineId, token) { need('Administrador', 'Parrilla', 'Barra'); return tx(token, () => {
    const [t, l] = findLine(ticketId, lineId); assert(l.state === 'Pendiente', 'El detalle ya inició o no está controlado.'); unlocked(l.source);
    const reservations = db.reservations.filter(r => r.line === l.id && r.state === 'Reservada'); assert(reservations.length, 'Falta reserva.');
    assert(reservations.every(r => usable(lot(r.lot))), 'Un lote reservado venció o fue bloqueado. Cancela la línea y vuelve a reservar con lotes aptos.');
    for (const r of reservations) { const m = movement({ type: 'Consumo preparación', lot: r.lot, location: r.location, qty: -r.qty, group: token, reason: l.name, reference: t.id }); l.value -= m.value; r.state = 'Consumida'; }
    l.state = 'En preparación'; audit('Reserva convertida a consumo', { ticketId, lineId });
  }); }
  function finish(ticketId, lineId, token) { need('Administrador', 'Parrilla', 'Barra'); return tx(token, () => { const [, l] = findLine(ticketId, lineId); assert(['En preparación', 'Listo'].includes(l.state), 'Inicia preparación primero.'); l.state = l.state === 'En preparación' ? 'Listo' : 'Entregado'; audit('Avance de pedido sin nuevo descuento', { ticketId, lineId, state: l.state }); }); }
  function cancel(ticketId, lineId, reason, token) { need('Administrador', 'Parrilla', 'Barra'); return tx(token, () => { const [t, l] = findLine(ticketId, lineId); assert(!['Cancelado', 'Entregado'].includes(l.state) && reason.trim(), 'No se puede cancelar o falta motivo.'); const consumed = ['En preparación', 'Listo'].includes(l.state); db.reservations.filter(r => r.line === l.id && r.state === 'Reservada').forEach(r => r.state = 'Liberada'); if (consumed) db.losses.push({ id: uid(), type: 'Pérdida ya consumida', item: null, location: l.source, qty: null, value: l.value, reason, reference: t.id, line: l.id, at: Date.now(), actor: role, state: 'Registrada' }); l.state = 'Cancelado'; audit('Cancelación sin doble descuento', { ticketId, lineId, consumed, reason }); }); }
  function simulatePayment(id, token) { need('Administrador'); return tx(token, () => { const t = db.tickets.find(t => t.id === id); assert(t, 'Pedido no encontrado.'); t.paid = true; audit('Pago demo sin movimiento de inventario', id); }); }
  function produce(d, token) { need('Administrador', 'Almacén', 'Barra'); return tx(token, () => {
    const r = recipe(d.recipe); assert(r.kind === 'production', 'Selecciona una receta de producción.'); scope(r.source); scope(d.location); unlocked(d.location); qty(d.outputQty);
    assert(d.lot.trim() && !db.lots.some(l => l.id === d.lot.trim()), 'El lote de salida debe ser único.'); assert(d.expires && d.expires >= today(), 'Define un vencimiento válido de prueba; no se asume vida útil real.');
    let value = 0; const inputs = [];
    for (const c of latest(r).components) for (const a of allocations(c.item, r.source, c.qty)) { const m = movement({ type: 'Insumo producción', lot: a.lot, location: a.location, qty: -a.qty, group: token, reason: r.name, reference: d.lot }); value -= m.value; inputs.push({ ...a, item: c.item, value: -m.value }); }
    const newLot = { id: d.lot.trim(), item: r.output, expires: d.expires, state: 'usable', supplier: null, at: Date.now(), origin: r.id }; db.lots.push(newLot);
    const unitCost = Math.round(value / d.outputQty); const m = movement({ type: 'Ingreso elaborado', lot: newLot.id, location: d.location, qty: d.outputQty, cost: unitCost, group: token, reason: r.name, reference: r.id }); m.value = value;
    db.productions.push({ ...d, id: uid(), version: latest(r).version, expected: r.yield, inputs, value, at: Date.now(), actor: role }); audit('Producción confirmada', { lot: d.lot, value });
  }); }
  function loss(d, token) { need('Administrador', 'Almacén', 'Parrilla', 'Barra'); return tx(token, () => { scope(d.location); unlocked(d.location); qty(d.qty); assert(d.reason.trim(), 'Indica el motivo de la merma.'); assert(physical(d.lot, d.location) - reserved(d.lot, d.location) >= d.qty, 'El físico libre no cubre la merma. Libera o revisa reservas primero.'); const m = movement({ type: 'Merma adicional', lot: d.lot, location: d.location, qty: -d.qty, group: token, reason: d.reason }); db.losses.push({ ...d, id: uid(), item: lot(d.lot).item, type: 'Pérdida física adicional', value: -m.value, at: Date.now(), actor: role, state: 'Registrada' }); audit('Merma física registrada', d); }); }
  function countOpen(location, token) { need('Administrador', 'Almacén'); return tx(token, () => { unlocked(location); assert(db.locations.some(l => l.id === Number(location)), 'Ubicación inválida.'); const lines = db.lots.filter(l => physical(l.id, location) > 0).map(l => ({ lot: l.id, item: l.item, expected: physical(l.id, location), counted: null, value: valueAt(l.id, location) })); assert(lines.length, 'La ubicación no tiene existencias para contar.'); const c = { id: 'CON-' + String(db.seq++).padStart(4, '0'), location: Number(location), state: 'En conteo', at: Date.now(), actor: role, lines }; db.counts.push(c); audit('Conteo abierto; movimientos pausados', c.id); return c.id; }); }
  function countSubmit(id, entries, reason, token) { need('Administrador', 'Almacén'); return tx(token, () => { const c = db.counts.find(c => c.id === id); assert(c?.state === 'En conteo', 'El conteo no está abierto.'); assert(reason.trim(), 'Registra una observación o motivo.'); c.lines.forEach(l => { const q = entries[l.lot]; assert(Number.isSafeInteger(q) && q >= 0, 'Completa todas las cantidades contadas.'); l.counted = q; }); c.state = 'En revisión'; c.reason = reason; c.countedBy = role; audit('Conteo enviado a revisión', id); }); }
  function countApprove(id, reason, token) { need('Administrador'); return tx(token, () => {
    const c = db.counts.find(c => c.id === id); assert(c?.state === 'En revisión', 'El conteo no está en revisión.'); assert(reason.trim(), 'Indica el motivo de aprobación; si hiciste el conteo, justifica la excepción demo.');
    for (const l of c.lines) { assert(physical(l.lot, c.location) === l.expected, 'El saldo cambió desde el corte. Se requiere reconteo.'); assert(l.counted >= reserved(l.lot, c.location), 'El conteo no cubre las reservas activas. Resuelve la incidencia antes de aprobar.'); const delta = l.counted - l.expected; if (delta) movement({ type: 'Ajuste aprobado', lot: l.lot, location: c.location, qty: delta, group: token, reason, reference: c.id }); }
    c.state = 'Cerrado'; c.approvedBy = role; c.approvedAt = Date.now(); c.approvalReason = reason; audit('Conteo aprobado y conciliado', id);
  }); }
  function countCancel(id, reason, token) { need('Administrador', 'Almacén'); return tx(token, () => { const c = db.counts.find(c => c.id === id); assert(c && ['En conteo', 'En revisión'].includes(c.state) && reason.trim(), 'No se puede anular o falta motivo.'); c.state = 'Anulado'; c.cancelReason = reason; audit('Conteo anulado sin ajuste', id); }); }
  function referenceCost(itemId) { const b = balance(itemId); return b.physical ? Math.round(b.value / b.physical) : null; }
  function recipeCost(r) { let value = 0; for (const c of latest(r).components) { const cost = referenceCost(c.item); if (cost === null) return null; value += cost * c.qty; } return value; }
  function restock(itemId) { const i = item(itemId), b = balance(itemId), pending = db.purchases.filter(p => p.item === i.id && ['Aprobada', 'Parcial'].includes(p.state)).reduce((a, p) => a + p.qty - p.received - p.rejected, 0); const raw = Math.max(0, i.target - b.available - pending); return { available: b.available, pending, raw, packs: Math.ceil(raw / i.factor), suggested: Math.ceil(raw / i.factor) * i.factor }; }
  function reset(token) { need('Administrador'); db = seed(); save(); }
  function sync() { try { const next = JSON.parse(localStorage.getItem(KEY)); if (next?.version === 3 && next.revision > db.revision) { db = next; return true; } } catch (_) {} return false; }
  return { KEY, MICRO, today, dateAfter, get db() { return db; }, get role() { return role; }, get persistent() { return persistent; }, setRole, item, lot, recipe, latest, physical, valueAt, costAt, expired, usable, reserved, available, balance, itemSave, locationSave, supplierSave, request, requestReview, purchase, approvePurchase, receive, transfer, returnSupplier, setLot, recipeSave, simulate, start, finish, cancel, simulatePayment, produce, loss, countOpen, countSubmit, countApprove, countCancel, referenceCost, recipeCost, restock, reset, sync };
})();
