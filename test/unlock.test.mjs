// The full-game add-on (17 Dec): what's free, what needs the purchase, and the purchase flow against a fake Meta service.
import { strict as assert } from 'node:assert';
const { Progress, MISSIONS, START_HEROES } = await import('../js/game/progress.js');
const { makeUnlock, STORE } = await import('../js/game/unlock.js');

// the free part
let owned = false; Progress.paid = () => owned;
const p = new Progress({ done: Object.keys(MISSIONS) });   // even with every mission finished
assert(p.mapOpen('jungle'), 'the Jungle Base is free');
for (const m of ['dam', 'city', 'prison', 'futurecity', 'battlefield']) { assert(!p.mapOpen(m), m + ' needs the full game'); assert.equal(p.mapLock(m), 'FULL GAME'); }
for (const h of START_HEROES) assert(p.heroOpen(h), h + ' is free');
for (const h of ['predator', 'jcvd', 'blade', 'noir', 'neo', 't800']) { assert(!p.heroOpen(h), h + ' needs the full game'); assert.equal(p.heroLock(h), 'FULL GAME'); }
assert(p.mapOpen('drill'), 'the dojo drill is not a mission: always open');
const fresh = new Progress(); assert.deepEqual(fresh.complete('jungle').heroes, [], 'finishing the Jungle without the full game announces no hero it cannot play');
// bought: the progression decides again
owned = true; assert(p.mapOpen('battlefield') && p.heroOpen('t800'), 'the full game opens everything finished');
assert.equal(new Progress().mapLock('prison'), 'FINISH THE DAM AND DOWNTOWN', 'and the order still applies');
// (18 Dec) bought: the Dam and Downtown, and Jean-Claude Dam and West Pipes, open at once, the Jungle unfinished; the rest in order
Progress.bought = () => owned;
{ const n = new Progress(); assert(n.mapOpen('dam') && n.mapOpen('city') && n.heroOpen('jcvd') && n.heroOpen('blade'), 'bought: the next two missions and their heroes');
  assert(!n.mapOpen('prison') && !n.heroOpen('predator') && !n.heroOpen('noir'), 'the rest still in order (the Jungle\'s hunter: finish the Jungle)');
  owned = false; assert(!n.mapOpen('dam') && !n.heroOpen('jcvd'), 'not bought: shut'); owned = true; }
Progress.bought = () => false;
owned = false; const dev = new Progress(); dev.all = true; assert(dev.mapOpen('battlefield') && dev.heroOpen('neo'), 'DEV > UNLOCK EVERYTHING still opens it all');
Progress.paid = () => true;

// the unlock module
const kv = () => { const m = new Map(); return { get: (k, d) => (m.has(k) ? m.get(k) : d), set: (k, v) => m.set(k, v), m }; };
{ const U = makeUnlock(kv(), {}); await U.ready; assert(!U.full() && !U.store, 'a browser: no store, only the free part'); assert.equal(await U.buy(), false); }
{
  let bought = false, shown = 0; const svc = { listPurchases: async () => (bought ? [{ itemId: STORE.sku, purchaseToken: 't' }] : []), getDetails: async () => [{ itemId: STORE.sku, price: { currency: 'CAD', value: '19.99' } }] };
  class PR { constructor(m) { assert.equal(m[0].data.sku, 'full_game'); } async show() { shown++; bought = true; return { complete: async () => { }, details: {} }; } }
  const store = kv(), win = { getDigitalGoodsService: async u => { assert.equal(u, STORE.billing); return svc; }, PaymentRequest: PR };
  const U = makeUnlock(store, win); await U.ready;
  assert(U.store && !U.full(), 'the store app, not bought yet'); assert(/19\.99/.test(U.price), 'the local price from Meta');
  assert.equal(await U.buy(), true, 'bought through Meta'); assert(shown === 1 && U.full() && store.m.get('fullGame') === true);
  const U2 = makeUnlock(store, win); await U2.ready; assert(U2.full(), 'the next launch asks Meta and still owns it');
  // the game closed during Meta's purchase dialog and Meta can't be asked at the next launch: believed on this headset
  const s3 = kv(); s3.set('fullPending', Date.now()); const U3 = makeUnlock(s3, { getDigitalGoodsService: async () => { throw new Error('clientAppUnavailable'); } }); await U3.ready;
  assert(U3.full() && U3.claimed, 'a purchase cut short is believed while Meta cannot answer');
  const s4 = kv(); s4.set('fullPending', Date.now()); bought = false; const U4 = makeUnlock(s4, win); await U4.ready; assert(!U4.full(), 'but when Meta answers, its answer wins');
}
console.log('ok');
