// Vercel serverless relay for the Gemini API.
// Why: Google rejects Gemini calls from some hosting regions ("User location is not supported").
// Vercel functions run in the US (iad1), so the FastAPI backend relays through here.
// The caller must send its own key in x-goog-api-key, so this relay grants nothing by itself.

export const maxDuration = 60

const MODEL = /^[a-z0-9][a-z0-9.\-]{2,60}$/

export async function POST(request: Request): Promise<Response> {
  const url = new URL(request.url)
  const model = url.searchParams.get('model') ?? ''
  const key = request.headers.get('x-goog-api-key') ?? ''
  if (!MODEL.test(model) || !key) {
    return Response.json({ error: { message: 'model query param and x-goog-api-key header are required' } }, { status: 400 })
  }
  const upstream = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: await request.text(),
    },
  )
  return new Response(await upstream.text(), {
    status: upstream.status,
    headers: { 'content-type': 'application/json' },
  })
}

export function GET(): Response {
  return Response.json({ ok: true, relay: 'gemini' })
}
