// @ts-check
import pg from 'pg'
import inquirer from 'inquirer'

if (!process.env.DATABASE_HOST) throw new Error('missing DATABASE_HOST')
if (!process.env.DATABASE_NAME) throw new Error('missing DATABASE_NAME')
if (!process.env.DATABASE_OWNER) throw new Error('missing DATABASE_OWNER')
if (!process.env.DATABASE_OWNER_PASSWORD) throw new Error('missing DATABASE_OWNER_PASSWORD')
if (!process.env.DATABASE_URL) throw new Error('missing DATABASE_URL')
if (!process.env.ROOT_DATABASE_PASSWORD) throw new Error('missing ROOT_DATABASE_PASSWORD')
if (!process.env.ROOT_DATABASE_USER) throw new Error('missing ROOT_DATABASE_USER')

const {
  DATABASE_HOST,
  DATABASE_NAME,
  DATABASE_OWNER,
  DATABASE_OWNER_PASSWORD,
  DATABASE_URL,
  ROOT_DATABASE_PASSWORD,
  ROOT_DATABASE_USER,
} = process.env

const RECONNECT_BASE_DELAY = 100
const RECONNECT_MAX_DELAY = 30000
const [DB_HOST, DB_PORT] = DATABASE_HOST.split(':')

/**
 * @param {number} ms
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

const appPool = new pg.Pool({ connectionString: DATABASE_URL })
const rootPool = new pg.Pool({
  user: ROOT_DATABASE_USER,
  password: ROOT_DATABASE_PASSWORD,
  host: DB_HOST,
  port: Number(DB_PORT),
  database: 'template1',
})

const rootAppPool = new pg.Pool({
  user: ROOT_DATABASE_USER,
  password: ROOT_DATABASE_PASSWORD,
  host: DB_HOST,
  port: Number(DB_PORT),
  database: DATABASE_NAME,
})

async function main() {
  let attempts = 0
  // eslint-disable-next-line no-constant-condition
  while (true) {
    try {
      await rootPool.query('select true as "Connection test"')
      break
    } catch (e) {
      if (e.code === '28P01') throw e
      attempts++
      if (attempts >= 30) {
        console.log('Database never came up, aborting :(')
        process.exit(1)
      }
      const delay = Math.floor(
        Math.min(RECONNECT_MAX_DELAY, RECONNECT_BASE_DELAY * Math.random() * 2 ** attempts),
      )
      await sleep(delay)
    }
  }

  console.log(`DROP DATABASE ${DATABASE_NAME}?`)
  console.log(`DROP ROLE ${DATABASE_OWNER}?`)

  const { confirm } = process.env.NOCONFIRM
    ? { confirm: true }
    : await inquirer.prompt({
        name: 'confirm',
        message: 'press y to continue:',
        type: 'confirm',
        prefix: '',
        default: false,
      })
  if (! confirm) process.exit()

  try {
    await rootPool.query(`drop database if exists ${DATABASE_NAME}`)
    await rootPool.query(`drop role if exists ${DATABASE_OWNER}`)

    await rootPool.query(`create database ${DATABASE_NAME}`)
    console.log(`CREATE DATABASE ${DATABASE_NAME}`)

    await rootPool.query(
      `create role ${DATABASE_OWNER} with login password '${DATABASE_OWNER_PASSWORD}' noinherit`,
    )
    console.log(`CREATE ROLE ${DATABASE_OWNER}`)

    await rootPool.query(`grant all privileges on database ${DATABASE_NAME} to ${DATABASE_OWNER}`)
    console.log(`GRANT ${DATABASE_OWNER}`)

    await appPool.query('create schema migrations')
    console.log('CREATE SCHEMA migrations')

    await rootAppPool.query('create extension pg_hashids;')
    await rootAppPool.query('create extension pgtap;')
    // await rootAppPool.query('create extension pg_cron;')
    console.log('CREATE EXTENSION')
  } catch (e) {
    console.error(e)
    process.exit(1)
  } finally {
    rootPool.end()
    rootAppPool.end()
    appPool.end()
  }
}

main()
