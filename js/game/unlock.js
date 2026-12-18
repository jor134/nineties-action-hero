// The full-game unlock (17 Dec, Jordan): the game is a free download; one durable add-on, "Full Game: The Whole Crew"
// (SKU full_game, US$14.99), opens the other five missions and six heroes. Free for everyone: the dojo, the Jungle Base and the
// three starting heroes (progress.js FREE_MAPS / START_HEROES).
// In the app installed from the Meta Horizon Store the Digital Goods service exists: listPurchases() says whether this account
// owns the add-on (asked every launch, so a purchase on another headset carries over) and PaymentRequest opens Meta's own
// purchase dialog. Anywhere else (a browser) there's no service: only the free part plays, unless DEV > UNLOCK EVERYTHING is on.
// Copied from You Can't Hide's store/unlock.js, including its stopgap: if the game closes while Meta's purchase dialog is open
// (the store can take over the headset), the next launch believes the purchase while Meta's purchase list can't be read.
// No engine imports: the tests run it with a fake service.

export const STORE = {
  billing: 'https://quest.meta.com/billing',   // Meta's Digital Goods / PaymentRequest method
  sku: 'full_game',                            // the add-on in the Developer Dashboard (durable)
  price: 'US$14.99',                           // shown until Meta answers with the local price
  pendingDays: 14,
};

const skuOf = p => p && (p.itemId || p.sku || p.itemID);

// kv: { get(k), set(k, v) } (the game's store, or localStorage); win: the page's window (globalThis in a browser)
export function makeUnlock(kv, win = globalThis) {
  const get = k => { try { return kv.get(k, null); } catch (e) { return null; } }, put = (k, v) => { try { kv.set(k, v); } catch (e) { /* no storage */ } };
  const U = { owned: get('fullGame') === true, svc: null, store: false, listOk: false, price: STORE.price, err: '', claimed: false };
  U.full = () => U.owned;
  const list = async () => { const mine = ((await U.svc.listPurchases()) || []).find(p => skuOf(p) === STORE.sku); U.owned = !!mine; U.listOk = true; put('fullGame', U.owned); return U.owned; };
  U.ready = (async () => {
    if (typeof win.getDigitalGoodsService !== 'function') { U.owned = false; return; }   // a browser: nothing bought here counts
    try {
      U.svc = await win.getDigitalGoodsService(STORE.billing); U.store = true;
      await list();
      try { const it = ((await U.svc.getDetails([STORE.sku])) || []).find(d => skuOf(d) === STORE.sku);
        if (it && it.price) U.price = new Intl.NumberFormat(undefined, { style: 'currency', currency: it.price.currency }).format(+it.price.value); } catch (e) { /* keep the default price */ }
    } catch (e) { U.err = String(e && e.message || e); }   // offline: the last answer (kept in fullGame) stands
    if (U.listOk) { put('fullPending', 0); return; }
    const pend = +get('fullPending') || 0;   // the game closed during Meta's purchase dialog
    if (pend && Date.now() - pend < STORE.pendingDays * 864e5 && !U.owned) { U.owned = true; U.claimed = true; put('fullGame', true); }
    put('fullPending', 0);
  })();
  // Meta's purchase dialog. Resolves true once the add-on is owned.
  U.buy = async () => {
    if (!U.svc || typeof win.PaymentRequest !== 'function') return false;
    const req = new win.PaymentRequest([{ supportedMethods: STORE.billing, data: { sku: STORE.sku } }], { total: { label: 'Total', amount: { currency: 'USD', value: '0' } } });   // Meta doesn't use the amount
    put('fullPending', Date.now());
    let res; try { res = await req.show(); } finally { put('fullPending', 0); }
    try { await res.complete('success'); } catch (e) { /* already closed */ }   // straight away, or the browser holds input until it times out
    try { await list(); } catch (e) { U.owned = !!(res && res.details && res.details.purchaseToken); put('fullGame', U.owned); }
    return U.owned;
  };
  // RESTORE PURCHASE: ask Meta again (a purchase made on another headset, or one the game missed)
  U.restore = async () => { if (!U.svc) return false; try { return await list(); } catch (e) { U.err = String(e && e.message || e); return U.owned; } };
  return U;
}
