import fs from 'fs'

const DB = 'dados_grupos.json'
function carregar() {
  try { return JSON.parse(fs.readFileSync(DB)) } catch { return {} }
}
function guardar(d) { fs.writeFileSync(DB, JSON.stringify(d, null, 2)) }

const limpa = (j) => { if (typeof j !== 'string') j = j?.id || j?.jid || ''; return (j || '').split(':')[0].split('@')[0] }
const ehAdmin = (meta, jid) => meta.participants.some((p) => p.admin && [p.id, p.lid, p.phoneNumber, p.jid].some((x) => x && limpa(x) === limpa(jid)))

function pegaAlvos(msg) {
  const ctx = msg.extendedTextMessage?.contextInfo
  if (ctx?.mentionedJid?.length) return ctx.mentionedJid
  if (ctx?.participant) return [ctx.participant]
  return []
}

export async function grupos({ cmd, arg, responder, sock, jid, m, msg }) {
  if (!jid.endsWith('@g.us')) return false
  const comandosDeGrupo = ['!kick', '!desban', '!mute', '!desmute', '!advertir', '!avisos', '!antilink', '!fechar', '!abrir', '!bemvindo', '!regras']
  if (!comandosDeGrupo.includes(cmd)) return false

  const meta = await sock.groupMetadata(jid)
  const quem = m.key.participant || m.participant
  const souAdmin = ehAdmin(meta, sock.user.id) || ehAdmin(meta, sock.user.lid)
  const dados = carregar()
  dados[jid] = dados[jid] || { avisos: {}, antilink: false, bemvindo: null, regras: null }

  const precisaAdminUser = ['!kick', '!desban', '!mute', '!desmute', '!advertir', '!antilink', '!fechar', '!abrir', '!bemvindo', '!regras']
  if (precisaAdminUser.includes(cmd) && !ehAdmin(meta, quem)) {
    await responder('🚫 Só admins podem usar este comando.')
    return true
  }

  switch (cmd) {
    case '!kick': {
      if (!souAdmin) return responder('⚠️ Preciso de ser admin do grupo para isso.'), true
      const alvos = pegaAlvos(msg)
      if (!alvos.length) return responder('Menciona (@) ou responde à mensagem da pessoa.'), true
      await sock.groupParticipantsUpdate(jid, alvos, 'remove')
      await responder('✅ Membro removido!')
      return true
    }

    case '!desban': {
      if (!arg) return responder('Usa: !desban 244xxxxxxxxx'), true
      const num = arg.replace(/\D/g, '') + '@s.whatsapp.net'
      try {
        await sock.groupParticipantsUpdate(jid, [num], 'add')
        await responder('✅ Convite enviado / desbloqueado.')
      } catch {
        await responder('⚠️ Não consegui. O número pode já estar no grupo ou bloqueado.')
      }
      return true
    }

    case '!mute': {
      if (!souAdmin) return responder('⚠️ Preciso de ser admin do grupo para isso.'), true
      await sock.groupSettingUpdate(jid, 'announcement')
      await responder('🔇 Grupo silenciado: só admins podem escrever.')
      return true
    }

    case '!desmute': {
      if (!souAdmin) return responder('⚠️ Preciso de ser admin do grupo para isso.'), true
      await sock.groupSettingUpdate(jid, 'not_announcement')
      await responder('🔊 Grupo liberado: todos podem escrever.')
      return true
    }

    case '!fechar': {
      if (!souAdmin) return responder('⚠️ Preciso de ser admin do grupo para isso.'), true
      await sock.groupSettingUpdate(jid, 'announcement')
      await responder('🔒 Grupo fechado.')
      return true
    }

    case '!abrir': {
      if (!souAdmin) return responder('⚠️ Preciso de ser admin do grupo para isso.'), true
      await sock.groupSettingUpdate(jid, 'not_announcement')
      await responder('🔓 Grupo aberto.')
      return true
    }

    case '!advertir': {
      if (!souAdmin) return responder('⚠️ Preciso de ser admin do grupo para isso.'), true
      const alvos = pegaAlvos(msg)
      if (!alvos.length) return responder('Menciona (@) ou responde à mensagem da pessoa.'), true
      const alvo = alvos[0]
      const id = limpa(alvo)
      dados[jid].avisos[id] = (dados[jid].avisos[id] || 0) + 1
      guardar(dados)
      const n = dados[jid].avisos[id]
      if (n >= 3) {
        await sock.groupParticipantsUpdate(jid, [alvo], 'remove')
        dados[jid].avisos[id] = 0
        guardar(dados)
        await responder('⚠️ @' + id + ' atingiu 3 avisos e foi removido.', { mentions: [alvo] })
      } else {
        await responder('⚠️ @' + id + ' recebeu um aviso (' + n + '/3).', { mentions: [alvo] })
      }
      return true
    }

    case '!avisos': {
      const alvos = pegaAlvos(msg)
      const alvo = alvos[0] || quem
      const id = limpa(alvo)
      const n = dados[jid].avisos[id] || 0
      await responder('📋 @' + id + ' tem ' + n + '/3 avisos.', { mentions: [alvo] })
      return true
    }

    case '!antilink': {
      if (!souAdmin) return responder('⚠️ Preciso de ser admin do grupo para isso.'), true
      if (arg === 'on') { dados[jid].antilink = true; guardar(dados); await responder('🔗 Antilink ativado.') }
      else if (arg === 'off') { dados[jid].antilink = false; guardar(dados); await responder('🔗 Antilink desativado.') }
      else await responder('Usa: !antilink on  ou  !antilink off')
      return true
    }

    case '!bemvindo': {
      if (!souAdmin) return responder('⚠️ Preciso de ser admin do grupo para isso.'), true
      if (arg === 'off') { dados[jid].bemvindo = null; guardar(dados); await responder('👋 Boas-vindas desativadas.') }
      else if (arg) { dados[jid].bemvindo = arg; guardar(dados); await responder('👋 Boas-vindas definidas! Usa {nome} para o nome do membro.') }
      else await responder('Usa: !bemvindo Bem-vindo {nome}! Lê as regras.\nOu: !bemvindo off')
      return true
    }

    case '!regras': {
      if (arg && souAdmin === false) return responder('⚠️ Só admins podem definir as regras.'), true
      if (arg) { dados[jid].regras = arg; guardar(dados); await responder('📜 Regras atualizadas!') }
      else await responder(dados[jid].regras ? '📜 *Regras do grupo*\n\n' + dados[jid].regras : 'Ainda não há regras definidas. Usa: !regras texto das regras')
      return true
    }
  }
  return false
}

export async function verificarEntrada(sock, jid, participants) {
  const dados = carregar()
  const cfg = dados[jid]
  if (!cfg?.bemvindo) return
  for (const p of participants) {
    const nome = '@' + limpa(p)
    const texto = cfg.bemvindo.replace('{nome}', nome)
    await sock.sendMessage(jid, { text: texto, mentions: [p] })
  }
}

export async function verificarAntilink(sock, jid, m, texto) {
  const dados = carregar()
  if (!dados[jid]?.antilink) return false
  const temLink = /(https?:\/\/|wa\.me\/|chat\.whatsapp\.com)/i.test(texto)
  if (!temLink) return false
  const meta = await sock.groupMetadata(jid)
  const quem = m.key.participant || m.participant
  if (ehAdmin(meta, quem)) return false
  try { await sock.sendMessage(jid, { delete: m.key }) } catch {}
  await sock.sendMessage(jid, { text: '🔗 Links não são permitidos neste grupo!' })
  return true
}
