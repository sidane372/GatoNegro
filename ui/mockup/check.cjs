const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { webcrypto } = require('node:crypto');
const storage = new Map();
const nodes = new Map();
function node(id) { if (!nodes.has(id)) nodes.set(id, { innerHTML: '', addEventListener() {}, close() {}, showModal() {}, focus() {} }); return nodes.get(id); }
const context = vm.createContext({
  console, crypto: webcrypto, Date, Intl, setTimeout, clearTimeout,
  localStorage: { getItem: k => storage.get(k) || null, setItem: (k, v) => storage.set(k, v) },
  document: { querySelector: node, addEventListener() {} }, window: { addEventListener() {} },
});
vm.runInContext(readFileSync(__dirname + '/demo.js', 'utf8') + '\nglobalThis.demo = Demo;', context);
const d = context.demo;
let checks = 0;
function check(name, fn) { fn(); checks++; console.log('OK ' + name); }
const cart = (productId = 1) => [{ productId, variantId: 1, qty: 2, note: 'Sin sal' }];
check('Blocks reject occupied tables and rollback', () => { const count = d.db.sessions.length; assert.throws(() => d.openSession([1, 3])); assert.equal(d.db.sessions.length, count); assert.equal(d.db.tables.find(t => t.id === 3).state, 'lista'); });
let s, p;
check('Open block and route products by station in a single order', () => { s = d.openSession([3, 5]); p = d.send(s.id, [...cart(), ...cart(5)], 'token1'); assert.equal(p.lines.length, 2); assert.equal(p.lines[0].station, 'Comidas Tradicionales'); assert.equal(p.lines[1].station, 'Barra'); assert.equal(d.db.orders.filter(o => o.session === s.id).length, 1); });
check('Retry token does not duplicate lines', () => { d.send(s.id, cart(), 'token1'); assert.equal(d.order(p.id).lines.length, 2); });
check('Unavailable presentation is blocked', () => { assert.throws(() => d.send(s.id, cart(8), 'invalid')); assert.equal(d.order(p.id).lines.length, 2); });
check('Only the assigned station changes its items', () => { d.selectRole('Cocina', 1, 'Parrilla'); assert.throws(() => d.prepare(p.id, p.lines[0].id)); d.selectRole('Cocina', 1, 'Comidas Tradicionales'); d.prepare(p.id, p.lines[0].id); d.prepare(p.id, p.lines[0].id); assert.equal(d.order(p.id).lines[0].status, 'listo'); d.selectRole('Administrador'); });
check('Addition preserves existing preparation and order identity', () => { const addition = d.send(s.id, cart(2), 'token2'); assert.equal(addition.id, p.id); assert.equal(addition.lines[0].status, 'listo'); assert.equal(addition.lines.at(-1).batch, 2); });
check('Block extension preserves previous table snapshot', () => { const prior = JSON.stringify(d.order(p.id).tables); d.extendSession(s.id, [6]); assert.equal(JSON.stringify(d.order(p.id).tables), prior); assert.ok(d.session(s.id).tables.includes(6)); });
check('Payment needs an open shift and sufficient received cash', () => { assert.throws(() => d.pay(p.id, 'Efectivo', 500, '')); d.openShift(100); assert.throws(() => d.pay(p.id, 'Efectivo', 1, '')); d.pay(p.id, 'Efectivo', 500, ''); assert.ok(d.order(p.id).paid); assert.equal(d.db.tables.find(t => t.id === 3).state, 'ocupada'); assert.throws(() => d.pay(p.id, 'Efectivo', 500, '')); });
let next;
check('After payment a new consumption gets its own order', () => { next = d.send(s.id, cart(5), 'token3'); assert.notEqual(next.id, p.id); assert.equal(next.tables.length, 3); assert.equal(d.db.payments.filter(x => x.order === next.id).length, 0); });
check('Cleaning blocks pending payments and deliveries', () => { assert.throws(() => d.clean(s.id)); d.pay(next.id, 'Tarjeta externa', 0, 'DEMO-123'); assert.throws(() => d.clean(s.id)); for (const o of d.db.orders.filter(o => o.session === s.id)) for (const l of o.lines) { while (['pendiente', 'preparacion'].includes(l.status)) d.prepare(o.id, l.id); d.deliver(o.id, l.id); } d.clean(s.id); assert.equal(d.db.tables.find(t => t.id === 3).state, 'limpieza'); assert.throws(() => d.send(s.id, cart(), 'closed')); d.ready(3); for (const id of [3, 5, 6]) assert.equal(d.db.tables.find(t => t.id === id).state, 'lista'); });
check('Catalog edits preserve historical prices', () => { const oldPrice = d.order(p.id).lines[0].price; const product = d.db.products[0]; d.product({ ...product, variants: [{ id: 1, name: 'Plato nuevo', price: 99, available: true }] }); assert.equal(d.order(p.id).lines[0].price, oldPrice); });
check('Attendance disallows future dates, rest days and invalid hours', () => { const base = { user: 1, status: 'Presente', entry: '', exit: '', reason: 'Prueba', note: '' }; assert.throws(() => d.attendance({ ...base, date: '2099-01-01' })); assert.throws(() => d.attendance({ ...base, date: '2026-12-28' })); assert.throws(() => d.attendance({ ...base, date: '2026-12-29', entry: '18:00', exit: '10:00' })); d.attendance({ ...base, date: '2026-12-29', entry: '10:00', exit: '18:00' }); d.attendance({ ...base, date: '2026-12-29', entry: '10:15', exit: '18:00' }); assert.equal(d.db.attendance.length, 1); });
check('Cash closing preserves difference and requires reason', () => { const s = d.shift(); d.move('Egreso', 10, 'Insumos de prueba'); assert.throws(() => d.closeShift(d.expected(s) + 1, '')); const expected = d.expected(d.shift()); d.closeShift(expected, ''); assert.equal(d.db.shifts.at(-1).difference, 0); assert.equal(d.shift(), undefined); });
check('Roles restrict business mutations', () => { d.selectRole('Mozo'); assert.throws(() => d.openShift(100)); assert.throws(() => d.category('Nueva')); d.selectRole('Barra'); assert.throws(() => d.openSession([7])); d.selectRole('Administrador'); });
vm.runInContext(readFileSync(__dirname + '/app.js', 'utf8'), context);
check('Every role view renders without runtime errors', () => { vm.runInContext(`for (const role of Object.keys(navs)) { ui.role = role; for (const nav of navs[role]) { ui.view = nav[0]; render(); if (!document.querySelector('#app').innerHTML.includes('Demo V2')) throw new Error('Empty view: ' + nav[0]); } } ui.role = 'Administrador'; ui.view = 'salon'; render(); ui.view = 'comanda'; ui.session = Demo.openSession([7]).id; render(); ui.view = 'salon'; render();`, context); });
check('V2 storage stays independent of V1', () => { assert.ok(storage.has('gato-negro-demo-v2')); assert.equal(storage.has('gatonegro_demo_v1'), false); });
console.log(`\n${checks} scenario checks passed. No operational database was accessed.`);

