// Mini-store : un objet d'état immuable + abonnements. Les composants Preact
// s'abonnent avec `useStore` et se redessinent quand `set` est appelé.
import { useEffect, useReducer } from "preact/hooks";

export interface Store<T> {
  get(): T;
  set(patch: Partial<T> | ((state: T) => Partial<T>)): void;
  subscribe(listener: () => void): () => void;
}

export function createStore<T extends object>(initial: T): Store<T> {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set(patch) {
      state = { ...state, ...(typeof patch === "function" ? patch(state) : patch) };
      listeners.forEach(l => l());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}

export function useStore<T>(store: Store<T>): T {
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const seen = store.get();
  useEffect(() => {
    // Un changement a pu arriver entre le rendu et l'abonnement.
    if (store.get() !== seen) rerender(0);
    return store.subscribe(() => rerender(0));
  }, [store]);
  return seen;
}
