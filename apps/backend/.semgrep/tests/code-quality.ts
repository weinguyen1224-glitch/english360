// ruleid: no-console-log
console.log("x");
// ruleid: no-console-log
console.error("x");
// ok: no-console-log
logger.log("x");

// ruleid: no-then-chain
repo.find().then((r) => r);
// ok: no-then-chain
const rows = await repo.find();

// ruleid: no-process-env
const p = process.env.PORT;
// ok: no-process-env
const q = config.get("PORT");

// ruleid: no-string-interpolation-in-log
Logger.log(`hello ${name}`);
// ok: no-string-interpolation-in-log
Logger.log("hello");

// ruleid: no-hardcoded-secrets
const password = "supersecret123";
// ok: no-hardcoded-secrets
const pw = config.get("PASSWORD");

// ruleid: no-todo-comment
// TODO: fix later
// ok: no-todo-comment
// plain comment

async function f() {
  // ruleid: no-floating-promise-persist
  this.repo.save(x);
  // ok: no-floating-promise-persist
  await this.repo.save(x);
  // ok: no-floating-promise-persist
  return this.repo.save(x);
  // ok: no-floating-promise-persist
  const saved = await this.repo.save(x);
}
