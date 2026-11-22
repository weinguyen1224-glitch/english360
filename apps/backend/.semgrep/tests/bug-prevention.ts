// ruleid: no-unsafe-await-in-foreach
items.forEach(async (i) => { await run(i); });
// ok: no-unsafe-await-in-foreach
for (const i of items) { await run(i); }
