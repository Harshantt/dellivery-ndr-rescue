import { flushStore, hydrateStore } from "./store";

export async function withStore<T>(fn: () => Promise<T> | T): Promise<T> {
  await hydrateStore();
  try {
    return await fn();
  } finally {
    await flushStore();
  }
}
