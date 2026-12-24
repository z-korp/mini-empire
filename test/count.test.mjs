import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { onRequest } from '../functions/api/count/[event].js'

function setup() {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'))
  const DB = { prepare: sql => ({ bind: (...v) => ({ run: async () => db.prepare(sql).run(...v) }) }) }
  const call = (event, init = { method: 'POST' }, env = { DB }) =>
    onRequest({ request: new Request('http://game/api/count/x', init), params: { event }, env }).then(r => r.status)
  const rows = () => db.prepare('SELECT * FROM counters').all().map(r => ({ ...r }))
  return { call, rows }
}

test("a valid event adds to today's total", async () => {
  const { call, rows } = setup()
  assert.equal(await call('start'), 204)
  assert.equal(await call('start'), 204)
  assert.equal(await call('win'), 204)
  const day = new Date().toISOString().slice(0, 10)
  assert.deepEqual(rows(), [{ day, event: 'start', total: 2 }, { day, event: 'win', total: 1 }])
})

test('unknown event, wrong method or a body: refused, nothing written', async () => {
  const { call, rows } = setup()
  assert.equal(await call('other'), 404)
  assert.equal(await call("start'; DROP TABLE counters"), 404)
  assert.equal(await call('start', { method: 'GET' }), 405)
  assert.equal(await call('start', { method: 'POST', headers: { 'content-length': '5' }, body: 'hello' }), 413)
  assert.deepEqual(rows(), [])
})

test('missing or broken database: 503, no exception', async t => {
  t.mock.method(console, 'error', () => {})
  assert.equal(await setup().call('start', undefined, {}), 503)
})
