// ruleid: no-as-any-cast
const a = value as any;
// ruleid: no-any-generic-arg
const b = value as Record<string, any>;
// ok: no-as-any-cast
const c = value as unknown as Foo;

// ruleid: no-explicit-any
function f1(x: any) {}
// ruleid: no-explicit-any
function f2(): any { return 1; }
// ruleid: no-explicit-any
const f3 = (x: any) => x;
// ruleid: no-explicit-any
const v1: any = 1;
// ok: no-explicit-any
const v2: unknown = 1;
// ok: no-explicit-any
function f4(x: unknown): string { return ""; }

// ruleid: no-explicit-any-array
const arr: any[] = [];
// ruleid: no-explicit-any-array
function f5(x: any[]) {}
// ok: no-explicit-any-array
const arr2: unknown[] = [];

// ruleid: no-any-generic-arg
async function g1(): Promise<any> { return 1; }
// ruleid: no-any-generic-arg
type R1 = Record<string, any>;
// ruleid: no-any-generic-arg
class P<E = any> {}
// ok: no-any-generic-arg
async function g2(): Promise<string> { return ""; }
// ok: no-any-generic-arg
type R2 = Record<string, unknown>;

interface Foo {
  // ruleid: no-any-member
  data: any;
  // ruleid: no-any-member
  list: any[];
  // ok: no-any-member
  safe: unknown;
}
