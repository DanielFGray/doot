import path from 'node:path'
import pgcodebase from '@jifeon/pgcodebase'

pgcodebase({
  connectionString: process.env.DATABASE_URL,
  dir: path.resolve('db'),
}).catch(console.error)
