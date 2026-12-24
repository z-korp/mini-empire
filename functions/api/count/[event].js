// POST /api/count/<event>: adds 1 to today's total. Nothing else is read or stored.
const EVENTS = ['open', 'start', 'win', 'loss', 'draw', 'tutorial_done', 'tutorial_skip']

export async function onRequest({ request, params, env }) {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } })
  if (!EVENTS.includes(params.event)) return new Response(null, { status: 404 })
  // The name is in the address: no body is expected, and none is ever read.
  if (request.headers.get('content-length') > 0 || request.headers.has('transfer-encoding')) return new Response(null, { status: 413 })
  try {
    await env.DB.prepare("INSERT INTO counters (day, event, total) VALUES (date('now'), ?1, 1) ON CONFLICT (day, event) DO UPDATE SET total = total + 1")
      .bind(params.event).run()
  } catch (e) {
    console.error('counter', e.message)
    return new Response(null, { status: 503 })
  }
  return new Response(null, { status: 204 })
}
