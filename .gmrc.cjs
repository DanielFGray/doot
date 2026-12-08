// graphile-migrate settings. A JavaScript file, because the owner role differs per
// instance: `ops dev db up` writes the dev role name to .env as DATABASE_OWNER.
const databaseOwner = process.env.DATABASE_OWNER
if (!databaseOwner) throw new Error('DATABASE_OWNER is not set; run `ops dev db up`')

module.exports = {
  databaseOwner,
  pgSettings: {
    search_path: 'public',
  },
  afterReset: [
    // graphile-migrate recreates the shadow database empty; ops rebuilds it from the cartridge.
    { _: 'command', shadow: true, command: 'ops dev db reset "$GM_DBNAME"' },
    'afterReset.sql',
  ],
}
