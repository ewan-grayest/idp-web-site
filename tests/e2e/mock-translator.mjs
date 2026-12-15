// A stand-in for the AI translation service, for the browser tests (scripts/e2e-server.sh starts it on port 3199):
// an OpenAI-compatible /v1/chat/completions that "translates" each text by marking it with the target language,
// [EN] or [ZH], inside each formatting tag. Answers 401 to any key but e2e-key. Already running: exits quietly.
import http from 'node:http'

const PORT = Number(process.env.MOCK_TRANSLATOR_PORT || 3199)

const translate = (text, mark) =>
  /<x\d+>/.test(text) ? text.replace(/<x(\d+)>([\s\S]*?)<\/x\1>/g, (_, n, t) => `<x${n}>[${mark}] ${t}</x${n}>`) : `[${mark}] ${text}`

const server = http.createServer((req, res) => {
  let raw = ''
  req.on('data', (c) => (raw += c))
  req.on('end', () => {
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(body))
    }
    if (req.method !== 'POST' || !req.url?.endsWith('/chat/completions')) return send(404, { error: { message: 'not found' } })
    if (req.headers.authorization !== 'Bearer e2e-key') return send(401, { error: { message: 'bad key' } })
    const user = JSON.parse(raw).messages.find((m) => m.role === 'user').content
    const mark = user.match(/^Target language: .* \(([\w-]+)\)$/m)[1].toUpperCase()
    const texts = JSON.parse(user.slice(user.indexOf('{')))
    const out = Object.fromEntries(Object.entries(texts).map(([key, { text }]) => [key, translate(text, mark)]))
    send(200, { choices: [{ message: { role: 'assistant', content: '```json\n' + JSON.stringify(out) + '\n```' } }] })
  })
})

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') process.exit(0)
  throw e
})
server.listen(PORT, '127.0.0.1')
