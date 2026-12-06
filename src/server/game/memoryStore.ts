
import type { Store } from './service.ts';

// In-memory transaction double for local integration tests only.
export class MemoryStore implements Store {
  private values = new Map<string, string>();
  private hashes = new Map<string, Record<string, string>>();
  private revisions = new Map<string, number>();

  async get(key: string) { return this.values.get(key); }
  async hGetAll(key: string) { return { ...this.hashes.get(key) }; }

  async watch(key: string) {
    const revision = this.revisions.get(key);
    const operations: (() => string | number)[] = [];
    return {
      multi: async () => undefined,
      unwatch: async () => undefined,
      discard: async () => { operations.length = 0; },
      set: async (target: string, value: string) => {
        operations.push(() => {
          this.values.set(target, value);
          this.revisions.set(target, (this.revisions.get(target) ?? 0) + 1);
          return 'OK';
        });
      },
      hIncrBy: async (target: string, field: string, value: number) => {
        operations.push(() => {
          const hash = this.hashes.get(target) ?? {};
          const next = Number(hash[field] ?? 0) + value;
          hash[field] = String(next);
          this.hashes.set(target, hash);
          return next;
        });
      },
      exec: async () => {
        if (revision !== this.revisions.get(key)) return [];
        return operations.map((operation) => operation());
      },
    };
  }
}
