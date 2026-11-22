// ruleid: no-raw-sql-interpolation
repo.query(`SELECT * FROM u WHERE id = ${id}`);
// ruleid: no-raw-sql-interpolation
repo.query("SELECT * FROM u WHERE id = " + id);
// ok: no-raw-sql-interpolation
repo.query("SELECT * FROM u WHERE id = $1", [id]);

// ruleid: no-synchronize-true
const a = { synchronize: true };
// ok: no-synchronize-true
const b = { synchronize: false };
