import { PgClient } from '@effect/sql-pg'
import { Config } from 'effect'

/** The one connection pool of the process, configured from DATABASE_URL. */
export const PgLive = PgClient.layerConfig({
  url: Config.Redacted('DATABASE_URL'),
  maxConnections: Config.succeed(10),
})
