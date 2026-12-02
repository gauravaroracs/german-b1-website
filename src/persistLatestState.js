// The storage adapter must abort the transaction when this signal is cancelled.
export async function persistLatestState({ update, getCurrent, subscribe, persist, commit }) {
  for (;;) {
    const current = getCurrent();
    const functional = typeof update === "function";
    const next = functional ? update(current) : update;
    if (next === current) return current;
    const controller = new AbortController();
    const unsubscribe = functional ? subscribe(() => {
      const error = new Error("Learning data changed while saving. Retry from its current value.");
      error.name = "StateChangedError";
      controller.abort(error);
    }) : () => {};
    try { await persist(next, { signal: controller.signal }); }
    catch (error) {
      if (controller.signal.aborted && error === controller.signal.reason) continue;
      throw error;
    } finally { unsubscribe(); }
    if (functional && getCurrent() !== current) continue;
    commit(next);
    return next;
  }
}
