import { batalha, ranking } from './batalha.mjs'
import { dono, estaBloqueado } from './dono.mjs'
import makeWASocket, { useMultiFileAuthState, DisconnectReason, downloadMediaMessage } from '@whiskeysockets/baileys'
import pino from 'pino'
import readline from 'readline'
import fs from 'fs'
import { execFile } from 'child_process'
import { extras } from './extras.mjs'
import { grupos, verificarEntrada, verificarAntilink } from './grupos.mjs'

const logger = pino({ level: 'silent' })
const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
const perguntar = (t) => new Promise((r) => rl.question(t, r))
let numero = null
fs.mkdirSync('tmp', { recursive: true })

const MENU = [
  '⛩️━━━━━━━━━━━━⛩️',
  '『 ✦ KAITO BOT ✦ 』',
  '⛩️━━━━━━━━━━━━⛩️',
  '👑 Dono: Sílvio Figura',
  '🔰 Prefixo: !',
  '🟢 Status: Online',
  '',
  '😂 Stickers',
  '!sticker imagem/vídeo em sticker',
  '!toimg sticker em imagem',
  '',
  '🎵 Áudio',
  '!audio vídeo em áudio',
  '!musica nome da música',
  '',
  '🎮 Diversão',
  '!piada !curiosidade !dado !moeda',
  '!escolher pizza, sushi, hambúrguer',
  '',
  '🛠️ Ferramentas',
  '!tempo cidade  !pais nome  !wiki tema  !qr texto',
  '',
  '👮 Grupos (admins)',
  '!ban !promover !rebaixar !kick !mute !desmute',
  '!fechar !abrir !advertir !avisos',
  '!antilink on/off !bemvindo !regras !todos !grupo',
  '',
  '⚔️ !batalha nome — desafiar alguém',
  '!ataque poder — atacar (ver !poderes)',
  '!contra poder — turno do adversário',
  '!ranking — ver vitórias/derrotas',
  '',
  '✨ !extras mais funções',
  '!ping ver se estou vivo',
  '',
  '🌸 Figura IA - grafite & anime 🎴',
  '⛩️━━━━━━━━━━━━⛩️'
].join(String.fromCharCode(10))

const PIADAS = [
  "Porque é que o livro de matemática estava triste? Porque tinha muitos problemas. 📚",
  "O que diz o zero ao oito? Bonito cinto! 😂",
  "Porque é que o computador foi ao médico? Porque estava com um vírus! 💻",
  "Como se chama um dinossauro que nunca chega a horas? Atrasadossauro! 🦖",
  "Porque é que o esqueleto não foi à festa? Porque não tinha ninguém com quem dançar. 💀",
  "O que disse o oceano à praia? Nada, só acenou. 🌊"
]
const CURIOSIDADES = [
  "O mel nunca estraga: já encontraram mel comestível em tumbas egípcias com milhares de anos. 🍯",
  "Os polvos têm três corações. 🐙",
  "A luz do Sol demora cerca de 8 minutos a chegar à Terra. ☀️",
  "Um dia em Vénus é mais longo do que um ano em Vénus. 🪐",
  "O coração do camarão fica na cabeça. 🦐",
  "O Japão tem mais de 6000 ilhas. 🗾"
]

const sorteia = (a) => a[Math.floor(Math.random() * a.length)]
const tmp = (ext) => `tmp/${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`
const apagar = (...fl) => fl.forEach((f) => fs.existsSync(f) && fs.unlinkSync(f))
const limpa = (j) => (j || '').split(':')[0].split('@')[0]
const ehAdmin = (meta, jid) => meta.participants.some((p) => p.admin && [p.id, p.lid, p.phoneNumber, p.jid].some((x) => x && limpa(x) === limpa(jid)))

const run = (cmd, args, timeout = 120000) =>
  new Promise((res, rej) =>
    execFile(cmd, args, { timeout }, (e, so, se) => (e ? rej(new Error((se || e.message).slice(-200))) : res(so)))
  )

const get = async (url, tipo = 'json') => {
  const r = await fetch(url, { headers: { 'User-Agent': 'FiguraIA/1.0' } })
  if (!r.ok) throw new Error('Não encontrei (' + r.status + ')')
  if (tipo === 'buf') return Buffer.from(await r.arrayBuffer())
  return tipo === 'json' ? r.json() : r.text()
}

function achaMidia(m) {
  const msg = m.message
  if (msg.imageMessage || msg.videoMessage || msg.stickerMessage || msg.audioMessage) return { key: m.key, message: msg }
  const ctx = msg.extendedTextMessage?.contextInfo
  if (ctx?.quotedMessage) {
    return { key: { remoteJid: m.key.remoteJid, id: ctx.stanzaId, participant: ctx.participant }, message: ctx.quotedMessage }
  }
  return null
}

async function iniciar() {
  const { state, saveCreds } = await useMultiFileAuthState('sessao')

  if (!state.creds.registered && !numero) {
    numero = (process.env.NUMERO_BOT || await perguntar('Número do bot (com código do país, sem +): ')).replace(/\D/g, '')
  }

  const sock = makeWASocket({
    auth: state,
    logger,
    browser: ['Ubuntu', 'Chrome', '120.0.0']
  })
  let pedido = false

  sock.ev.on('creds.update', saveCreds)

  sock.ev.on('connection.update', async ({ connection, lastDisconnect, qr }) => {
    if (qr && !state.creds.registered && !pedido) {
      pedido = true
      try {
        const codigo = await sock.requestPairingCode(numero)
        console.log('CÓDIGO:', codigo)
      } catch (e) {
        console.log('Erro ao pedir código:', e.message)
      }
    }
    if (connection === 'open') console.log('✅ Figura IA ligado!')
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode
      if (code !== DisconnectReason.loggedOut) iniciar()
      else console.log('Sessão terminada.')
    }
  })

  sock.ev.on('group-participants.update', async (ev) => {
    if (ev.action === 'add') await verificarEntrada(sock, ev.id, ev.participants)
  })

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    const m = messages[0]
    if (!m?.message || m.key.fromMe || type !== 'notify') return
    const jid = m.key.remoteJid
    if (jid === 'status@broadcast') return
    const msg = m.message
    const texto = (msg.conversation || msg.extendedTextMessage?.text || msg.imageMessage?.caption || msg.videoMessage?.caption || '').trim()

    if (jid.endsWith('@g.us') && await verificarAntilink(sock, jid, m, texto)) return
    if (!texto.startsWith('!')) return

    const [cmdRaw, ...resto] = texto.split(/\s+/)
    const cmd = cmdRaw.toLowerCase()
    const arg = resto.join(' ')
    const responder = (t) => sock.sendMessage(jid, { text: t }, { quoted: m })
    const baixar = (alvo) => downloadMediaMessage(alvo, 'buffer', {}, { logger, reuploadRequest: sock.updateMediaMessage })

    try {
      if (await dono({ cmd, arg, responder, m, jid })) return
      if (await batalha({ cmd, arg, responder, jid, m })) return
      if (await ranking({ cmd, responder, jid })) return
      if (await extras({ cmd, arg, responder, sock, jid, m, get })) return
      if (await grupos({ cmd, arg, responder, sock, jid, m, msg })) return
      switch (cmd) {
        case '!ping':
          await responder('Pong! 🏓 Kaito Bot 🤖 está vivo.')
          break

        case '!menu': {
          const temFoto = fs.existsSync('perfil.jpg')
          if (temFoto) {
            await sock.sendMessage(jid, { image: fs.readFileSync('perfil.jpg'), caption: MENU }, { quoted: m })
          } else {
            await responder(MENU)
          }
          break
        }

        case '!sticker':
        case '!s': {
          const alvo = achaMidia(m)
          const tipo = alvo && ['imageMessage', 'videoMessage'].find((k) => alvo.message[k])
          if (!tipo) return responder('Envia ou responde a uma imagem/vídeo com !sticker')
          await responder('⏳ A criar o sticker...')
          const ent = tmp(tipo === 'imageMessage' ? 'jpg' : 'mp4')
          const sai = tmp('webp')
          fs.writeFileSync(ent, await baixar(alvo))
          const base = 'format=rgba,scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black@0'
          try {
            if (tipo === 'imageMessage') {
              await run('ffmpeg', ['-y', '-i', ent, '-vf', base, '-vcodec', 'libwebp', '-lossless', '1', sai])
            } else {
              await run('ffmpeg', ['-y', '-i', ent, '-t', '6', '-vf', 'fps=10,' + base, '-vcodec', 'libwebp', '-loop', '0', '-an', '-q:v', '30', '-compression_level', '6', sai])
            }
            await sock.sendMessage(jid, { sticker: fs.readFileSync(sai) }, { quoted: m })
          } finally {
            apagar(ent, sai)
          }
          break
        }

        case '!toimg': {
          const alvo = achaMidia(m)
          if (!alvo?.message.stickerMessage) return responder('Responde a um sticker com !toimg')
          const ent = tmp('webp')
          const sai = tmp('png')
          fs.writeFileSync(ent, await baixar(alvo))
          try {
            await run('ffmpeg', ['-y', '-i', ent, sai])
            await sock.sendMessage(jid, { image: fs.readFileSync(sai) }, { quoted: m })
          } finally {
            apagar(ent, sai)
          }
          break
        }

        case '!audio': {
          const alvo = achaMidia(m)
          if (!alvo || !(alvo.message.videoMessage || alvo.message.audioMessage)) return responder('Responde a um vídeo com !audio')
          await responder('⏳ A extrair o áudio...')
          const ent = tmp('mp4')
          const sai = tmp('mp3')
          fs.writeFileSync(ent, await baixar(alvo))
          try {
            await run('ffmpeg', ['-y', '-i', ent, '-vn', '-acodec', 'libmp3lame', '-q:a', '4', sai])
            await sock.sendMessage(jid, { audio: fs.readFileSync(sai), mimetype: 'audio/mpeg' }, { quoted: m })
          } finally {
            apagar(ent, sai)
          }
          break
        }

        case '!musica': {
          if (!arg) return responder('Usa: !musica nome da música')
          await responder('🎵 A procurar, pode demorar um pouco...')
          const base = tmp('x').replace(/\.x$/, '')
          const f = base + '.mp3'
          try {
            await run('yt-dlp', ['-x', '--audio-format', 'mp3', '--no-playlist', '--max-filesize', '20M', '-o', base + '.%(ext)s', 'ytsearch1:' + arg], 180000)
            await sock.sendMessage(jid, { audio: fs.readFileSync(f), mimetype: 'audio/mpeg' }, { quoted: m })
          } finally {
            apagar(f)
          }
          break
        }

        case '!piada':
          await responder('😂 ' + sorteia(PIADAS))
          break

        case '!curiosidade':
          await responder('🧠 ' + sorteia(CURIOSIDADES))
          break

        case '!dado':
          await responder('🎲 Saiu: *' + (1 + Math.floor(Math.random() * 6)) + '*')
          break

        case '!moeda':
          await responder('🪙 Deu: *' + sorteia(['Cara', 'Coroa']) + '*')
          break

        case '!escolher': {
          const opcoes = arg.split(',').map((o) => o.trim()).filter(Boolean)
          if (opcoes.length < 2) return responder('Usa: !escolher pizza, sushi, hambúrguer')
          await responder('🤔 Escolho: *' + sorteia(opcoes) + '*')
          break
        }

        case '!tempo': {
          if (!arg) return responder('Usa: !tempo Luanda')
          const t = await get('https://wttr.in/' + encodeURIComponent(arg) + '?format=3&lang=pt', 'texto')
          await responder('🌤️ ' + t.trim())
          break
        }

        case '!pais': {
          if (!arg) return responder('Usa: !pais Angola')
          const [p] = await get('https://restcountries.com/v3.1/name/' + encodeURIComponent(arg) + '?fields=name,capital,population,region,translations')
          await responder(`🌍 *${p.translations?.por?.common || p.name.common}*\nCapital: ${p.capital?.[0] || '—'}\nRegião: ${p.region}\nPopulação: ${p.population.toLocaleString('pt-PT')}`)
          break
        }

        case '!wiki': {
          if (!arg) return responder('Usa: !wiki tema')
          const d = await get('https://pt.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(arg))
          await responder('📖 *' + d.title + '*\n' + (d.extract || 'Sem resumo.').slice(0, 700))
          break
        }

        case '!qr': {
          if (!arg) return responder('Usa: !qr texto ou link')
          const img = await get('https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=' + encodeURIComponent(arg), 'buf')
          await sock.sendMessage(jid, { image: img, caption: '✅ QR Code pronto!' }, { quoted: m })
          break
        }

        case '!grupo': {
          if (!jid.endsWith('@g.us')) return responder('Só funciona em grupos.')
          const meta = await sock.groupMetadata(jid)
          await responder(`👥 *${meta.subject}*\nMembros: ${meta.participants.length}\n\n${meta.desc || 'Sem descrição.'}`)
          break
        }

        case '!todos':
        case '!ban':
        case '!promover':
        case '!rebaixar': {
          if (!jid.endsWith('@g.us')) return responder('Só funciona em grupos.')
          const meta = await sock.groupMetadata(jid)
          const quem = m.key.participant || m.participant
          if (!ehAdmin(meta, quem)) return responder('🚫 Só admins podem usar este comando.')

          if (cmd === '!todos') {
            const ids = meta.participants.map((p) => p.id)
            await sock.sendMessage(jid, { text: '📢 ' + (arg || 'Atenção!') + '\n' + ids.map((i) => '@' + limpa(i)).join(' '), mentions: ids })
            break
          }

          if (!ehAdmin(meta, sock.user.id) && !ehAdmin(meta, sock.user.lid)) return responder('⚠️ Preciso de ser admin do grupo para isso.')
          const ctx = msg.extendedTextMessage?.contextInfo
          const alvos = ctx?.mentionedJid?.length ? ctx.mentionedJid : ctx?.participant ? [ctx.participant] : []
          if (!alvos.length) return responder('Menciona (@) ou responde à mensagem da pessoa.')
          const acao = { '!ban': 'remove', '!promover': 'promote', '!rebaixar': 'demote' }[cmd]
          await sock.groupParticipantsUpdate(jid, alvos, acao)
          await responder('✅ Feito!')
          break
        }
      }
    } catch (e) {
      const falta = e.message.includes('ENOENT')
      await responder(falta ? '⚠️ Falta instalar uma ferramenta no Termux.' : '❌ Erro: ' + e.message)
    }
  })
}

iniciar()
