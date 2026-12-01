// Küçük bir dış durum deposu: React bileşenleri useStore ile, çizim ve hesap kodu store.get() ile okur.
import { useSyncExternalStore } from 'react';

export function createStore(initial) {
  let state = initial;
  const subs = new Set();
  return {
    get: () => state,
    set(patch) {
      const prev = state;
      const next = typeof patch === 'function' ? patch(state) : patch;
      state = { ...state, ...next };
      subs.forEach(f => f(state, prev));
    },
    subscribe(f) { subs.add(f); return () => subs.delete(f); }
  };
}

// Seçici sabit (referansı değişmeyen) bir değer döndürmelidir: ilkel değer ya da depodaki nesnenin kendisi.
export function makeUseStore(store) {
  return function useStore(selector) {
    return useSyncExternalStore(store.subscribe, () => selector(store.get()));
  };
}
