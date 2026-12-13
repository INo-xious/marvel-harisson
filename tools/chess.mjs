import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { lstat, realpath } from 'node:fs/promises'
import { resolve } from 'node:path'
import { Chess } from 'chess.js'

// The native executable stays on loopback. The static site uses its own browser worker.
const digest = 'ab7f6b2ee7483efb6c4e9d4a9791b38614b3478fd9d67b84e5980f9edc1d9909'
const endpoint = '/__willow/chess'
const commands = new Map([
  ['quick', 'go depth 2 movetime 100'],
  ['steady', 'go depth 6 movetime 240'],
  ['deep', 'go depth 14 movetime 680'],
])
const uci = /^[a-h][1-8][a-h][1-8][qrbn]?$/
const loopback = (address) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address)

async function verified(file) {
  if (process.platform !== 'darwin' || process.arch !== 'arm64') return false
  try {
    const s = await lstat(file)
    if (
      !s.isFile() ||
      !(s.mode & 0o100) ||
      s.mode & 0o022 ||
      s.size !== 25588488 ||
      (await realpath(file)) !== file
    )
      return false
    const hash = createHash('sha256')
    for await (const chunk of createReadStream(file)) hash.update(chunk)
    const current = await lstat(file)
    return s.ino === current.ino && s.ctimeMs === current.ctimeMs && hash.digest('hex') === digest
  } catch {
    return false
  }
}

function allowed(server, req) {
  const port = req.socket.localPort
  const host = req.headers.host
  const protocol = req.socket.encrypted ? 'https://' : 'http://'
  const site = req.headers['sec-fetch-site']
  return (
    loopback(server?.address()?.address) &&
    loopback(req.socket.localAddress) &&
    loopback(req.socket.remoteAddress) &&
    ['127.0.0.1', 'localhost', '[::1]'].some((name) => host === name + ':' + port) &&
    req.headers.origin === protocol + host &&
    (!site || site === 'same-origin') &&
    req.headers['x-willow-chess'] === '1' &&
    !req.headers.forwarded &&
    !Object.keys(req.headers).some((h) => h.startsWith('x-forwarded-'))
  )
}

function body(req, size) {
  return new Promise((resolveBody, reject) => {
    let input = ''
    const timeout = setTimeout(() => {
      reject()
      req.destroy()
    }, 2000)
    const done = () => clearTimeout(timeout)
    req.on('error', () => {
      done()
      reject()
    })
    req.on('data', (chunk) => {
      input += chunk.toString('latin1')
      if (input.length > size) {
        done()
        reject()
        req.destroy()
      }
    })
    req.on('end', () => {
      done()
      try {
        resolveBody(JSON.parse(input))
      } catch {
        reject()
      }
    })
  })
}

// Replay the game from the standard start. Only chess.js's canonical move strings
// can reach the engine. Positions, arbitrary UCI options and commands are excluded.
function validate(data) {
  if (
    !data ||
    !Array.isArray(data.moves) ||
    data.moves.length > 384 ||
    !commands.has(data.level) ||
    Object.keys(data).length !== 2
  )
    return
  const game = new Chess()
  const moves = []
  for (const move of data.moves) {
    if (typeof move !== 'string' || !uci.test(move) || game.isGameOver()) return
    const played = game.move({ from: move.slice(0, 2), to: move.slice(2, 4), promotion: move[4] })
    if (played.lan !== move) return
    moves.push(played.lan)
  }
  if (game.isGameOver()) return
  return {
    position: moves.length ? 'position startpos moves ' + moves.join(' ') : 'position startpos',
    go: commands.get(data.level),
    replies: new Set(game.moves({ verbose: true }).map((move) => move.lan)),
  }
}

function reply(file, play, signal) {
  return new Promise((finish) => {
    const engine = spawn(file, [], {
      env: {},
      shell: false,
      stdio: ['pipe', 'pipe', 'ignore'],
    })
    let pending = '',
      bytes = 0,
      answer,
      phase = 0
    const kill = () => {
      if (engine.exitCode === null && !engine.killed) engine.kill('SIGKILL')
    }
    const deadline = setTimeout(kill, 2500)
    signal.addEventListener('abort', kill, { once: true })
    engine.on('error', kill)
    engine.stdin.on('error', kill)
    engine.stdout.on('error', kill)
    engine.once('close', (code) => {
      clearTimeout(deadline)
      signal.removeEventListener('abort', kill)
      finish(code === 0 && !signal.aborted ? answer : undefined)
    })
    engine.stdout.on('data', (chunk) => {
      bytes += chunk.length
      if (bytes > 65536) return kill()
      const lines = (pending + chunk.toString('ascii')).split('\n')
      pending = lines.pop()
      for (const line of lines) {
        if (phase === 0 && line === 'id name Marvelous 1.0') phase = 1
        else if (phase === 1 && line === 'uciok') {
          phase = 2
          engine.stdin.write('setoption name Hash value 8\nsetoption name Threads value 1\nisready\n')
        } else if (phase === 2 && line === 'readyok') {
          phase = 3
          engine.stdin.write(play.position + '\n' + play.go + '\n')
        } else if (phase === 3 && line.startsWith('bestmove ')) {
          phase = 4
          const move = line.split(' ')[1]
          if (play.replies.has(move)) answer = move
          engine.stdin.end('quit\n')
        }
      }
    })
    engine.stdin.write('uci\n')
  })
}

/** Same-origin middleware for the local Vite dev and preview servers only. */
export function localChess() {
  let active,
    nextMove = 0
  function attach(server) {
    const file = process.env.WILLOW_CHESS_ENGINE ? resolve(process.env.WILLOW_CHESS_ENGINE) : ''
    server.httpServer?.once('close', () => active?.abort())
    server.middlewares.use(async (req, res, next) => {
      if (req.url !== endpoint) return next()
      function send(status, data = {}) {
        if (res.destroyed || res.writableEnded) return
        res.writeHead(status, {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'Cross-Origin-Resource-Policy': 'same-origin',
          'X-Content-Type-Options': 'nosniff',
        })
        res.end(JSON.stringify(data))
      }
      if (req.method !== 'POST') return send(405)
      if (!allowed(server.httpServer, req)) return send(403)
      const size = Number(req.headers['content-length'])
      if (!Number.isSafeInteger(size) || size < 2 || size > 4096 || req.headers['transfer-encoding'])
        return send(413)
      if (req.headers['content-type'] !== 'application/json') return send(415)
      if (active) return send(429)
      const job = new AbortController()
      active = job
      res.once('close', () => job.abort())
      try {
        const data = await body(req, size)
        if (data?.check === true && Object.keys(data).length === 1) {
          return send(200, { available: await verified(file) })
        }
        if (Date.now() < nextMove) return send(429)
        const play = validate(data)
        if (!play) return send(400)
        nextMove = Date.now() + 220
        if (!(await verified(file)) || job.signal.aborted) return send(503)
        const move = await reply(file, play, job.signal)
        if (move) send(200, { move })
        else send(503)
      } catch {
        send(400)
      } finally {
        active = undefined
      }
    })
  }
  return {
    name: 'willow-local-chess',
    configureServer: attach,
    configurePreviewServer: attach,
    closeBundle: () => active?.abort(),
  }
}
