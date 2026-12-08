// graphile-migrate configuration. See https://github.com/graphile/migrate
//
// Schema layout:
//   migrations/committed/  tables, domains and enums; each file is immutable once committed
//   db/types, db/functions, db/views
//                          re-applied after every migrate (afterAllMigrations); they hold no data.
//
// Types and views are dropped and recreated each time. Functions use `create or
// replace`, so changing a function's arguments or return type needs an explicit
// `drop function` in a new migration.
const fs = require('node:fs')
const path = require('node:path')

const { DATABASE_URL, ROOT_DATABASE_URL, SHADOW_DATABASE_URL } = process.env

// Disposable twin database that `commit` and `reset --shadow` use to check migrations.
function shadowUrl() {
  if (SHADOW_DATABASE_URL) return SHADOW_DATABASE_URL
  if (!DATABASE_URL) return undefined
  const url = new URL(DATABASE_URL)
  url.pathname += '_shadow'
  return url.toString()
}

// Applies each file after the files it names in `-- require <dir>/<file>.sql`
// comments (paths relative to db/). Files without requirements sort by name,
// types before functions before views.
function codeFiles() {
  const all = ['types', 'functions', 'views'].flatMap(dir =>
    fs
      .readdirSync(path.join(__dirname, 'db', dir))
      .filter(f => f.endsWith('.sql'))
      .sort()
      .map(f => `${dir}/${f}`),
  )
  const ordered = []
  const visit = (file, trail = []) => {
    if (ordered.includes(file)) return
    if (trail.includes(file)) throw new Error(`circular -- require: ${[...trail, file].join(' -> ')}`)
    const src = fs.readFileSync(path.join(__dirname, 'db', file), 'utf8')
    for (const [, dep] of src.matchAll(/^-- require (\S+)$/gm)) {
      if (!all.includes(dep)) throw new Error(`${file} requires unknown file ${dep}`)
      visit(dep, [...trail, file])
    }
    ordered.push(file)
  }
  all.forEach(f => visit(f))
  return ordered.map(f => `../db/${f}`)
}

module.exports = {
  connectionString: DATABASE_URL,
  shadowConnectionString: shadowUrl(),
  rootConnectionString: ROOT_DATABASE_URL,
  // Creates the owner role the connection strings log in as; reset needs it to exist.
  beforeReset: [{ _: 'command', command: 'bun scripts/ensureOwnerRole.mjs' }],
  afterAllMigrations: codeFiles(),
  afterCurrent: codeFiles(),
  blankMigrationContent: '-- Enter migration here\n',
}
