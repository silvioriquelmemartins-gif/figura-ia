import fs from 'fs'

const DONO_NUM = '936758223'
const DB = 'bloqueados.json'

function carregar() {
  try { return JSON.parse(fs.readFileSync(DB)) } catch { return [] }
}
function guardar(d) { fs.writeFileSync(DB, JSON.stringify(d, null, 2)) }

const limpa = (j) => (j || '').replace(/\D/g, '').slice(-9)

export function ehDono(jidOuNumero) {
  return limpa(jidOuNumero) === limpa(DONO_NUM)
}

export function estaBloqueado(jid) {
  const lista = carregar()
  return lista.includes(limpa(jid))
}

export async function dono({ cmd, arg, responder, m, jid }) {
  if (!['!block', '!desblock', '!bloqueados'].includes(cmd)) return false

  const remetente = m.key.participant || m.key.remoteJid
  if (!ehDono(remetente)) {
    await responder('🚫 Só o dono pode usar este comando.')
    return true
  }

  const lista = carregar()

  if (cmd === '!bloqueados') {
    await responder(lista.length ? '🚫 Bloqueados:\n' + lista.join('\n') : 'Ninguém está bloqueado.')
    return true
  }

  const ctx = m.message?.extendedTextMessage?.contextInfo
  const alvoJid = ctx?.mentionedJid?.[0] || ctx?.participant || (arg ? arg.replace(/\D/g, '') + '@s.whatsapp.net' : null)
  if (!alvoJid) {
    await responder('Menciona (@) a pessoa, responde à mensagem dela, ou usa: ' + cmd + ' 244xxxxxxxxx')
    return true
  }
  const alvo = limpa(alvoJid)

  if (ehDono(alvo)) {
    await responder('🚫 Não posso bloquear o dono.')
    return true
  }

  if (cmd === '!block') {
    if (!lista.includes(alvo)) lista.push(alvo)
    guardar(lista)
    await responder('🔇 Pronto, o bot vai ignorar essa pessoa.')
  } else {
    guardar(lista.filter((n) => n !== alvo))
    await responder('🔊 Pronto, o bot volta a responder a essa pessoa.')
  }
  return true
}
