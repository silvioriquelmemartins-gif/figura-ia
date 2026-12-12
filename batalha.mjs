import fs from 'fs'

const DB = 'batalhas.json'
function carregar() {
  try { return JSON.parse(fs.readFileSync(DB)) } catch { return {} }
}
function guardar(d) { fs.writeFileSync(DB, JSON.stringify(d, null, 2)) }

const RANK_DB = 'ranking.json'
function carregarRank() {
  try { return JSON.parse(fs.readFileSync(RANK_DB)) } catch { return {} }
}
function guardarRank(d) { fs.writeFileSync(RANK_DB, JSON.stringify(d, null, 2)) }

const PODERES = {
  'dragão infernal': { emoji: '🔥', tipo: 'ataque', dano: [25, 35] },
  'relâmpago divino': { emoji: '⚡', tipo: 'ataque', dano: [20, 30] },
  'fúria do tornado': { emoji: '🌪️', tipo: 'ataque', dano: [22, 32] },
  'prisão glacial': { emoji: '❄️', tipo: 'ataque', dano: [15, 25] },
  'meteoro destruidor': { emoji: '☄️', tipo: 'ataque', dano: [30, 40] },

  'olho do destino': { emoji: '👁️', tipo: 'ataque', dano: [15, 20] },
  'portal dimensional': { emoji: '🌀', tipo: 'escudo' },
  'fantasma sombrio': { emoji: '👻', tipo: 'escudo' },
  'maldição eterna': { emoji: '🧿', tipo: 'ataque', dano: [10, 18] },
  'absorção de energia': { emoji: '💜', tipo: 'roubo', dano: [10, 20] },

  'aniquilação total': { emoji: '☠️', tipo: 'ataque', dano: [35, 45] },
  'despertar do dragão': { emoji: '🐉', tipo: 'ataque', dano: [20, 28] },
  'buraco negro': { emoji: '🌌', tipo: 'ataque', dano: [28, 38] },
  'escudo absoluto': { emoji: '🛡️', tipo: 'escudo' },
  'deus da destruição': { emoji: '👑', tipo: 'ataque', dano: [40, 50] }
}

const aleatorio = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min

function novoLutador() {
  return { hp: 100, escudo: false }
}

function atualizarRank(jid, venceu) {
  const rank = carregarRank()
  if (!rank[jid]) rank[jid] = { vitorias: 0, derrotas: 0 }
  if (venceu) rank[jid].vitorias++
  else rank[jid].derrotas++
  guardarRank(rank)
}

export async function batalha({ cmd, arg, responder, jid, m }) {
  if (!['!batalha', '!ataque', '!contra'].includes(cmd)) return false
  const todas = carregar()

  if (cmd === '!batalha') {
    if (arg.toLowerCase() === 'fim') {
      if (!todas[jid]) { await responder('Não há batalha a decorrer aqui.'); return true }
      delete todas[jid]
      guardar(todas)
      await responder('🏳️ Batalha terminada.')
      return true
    }
    if (!arg) { await responder('Usa: !batalha Nome do Adversário'); return true }
    todas[jid] = {
      adversario: arg,
      jogador: novoLutador(),
      inimigo: novoLutador(),
      vez: 'jogador'
    }
    guardar(todas)
    await responder(
      '⚔️ DESAFIO ACEITE!\n\n' +
      '🔴 Tu: 100 HP\n' +
      '🔵 ' + arg + ': 100 HP\n\n' +
      'Usa !ataque nome-do-poder para começar!'
    )
    return true
  }

  if (cmd === '!ataque' || cmd === '!contra') {
    const estado = todas[jid]
    if (!estado) { await responder('Nenhuma batalha a decorrer. Usa !batalha Nome'); return true }
    if (!arg) { await responder('Usa: !ataque nome-do-poder'); return true }

    const ladoAtacante = cmd === '!ataque' ? 'jogador' : 'inimigo'
    const ladoDefensor = ladoAtacante === 'jogador' ? 'inimigo' : 'jogador'
    const nomeAtacante = ladoAtacante === 'jogador' ? 'Tu' : estado.adversario
    const nomeDefensor = ladoDefensor === 'jogador' ? 'Tu' : estado.adversario

    const chave = arg.toLowerCase().trim()
    const poder = PODERES[chave]
    let texto = ''

    if (poder && poder.tipo === 'escudo') {
      estado[ladoAtacante].escudo = true
      texto = `${poder.emoji} ${nomeAtacante} usa *${arg}*!\n🛡️ Próximo ataque recebido será bloqueado.`
    } else if (poder && poder.tipo === 'roubo') {
      let dano = aleatorio(...poder.dano)
      if (estado[ladoDefensor].escudo) { dano = 0; estado[ladoDefensor].escudo = false }
      estado[ladoDefensor].hp = Math.max(0, estado[ladoDefensor].hp - dano)
      estado[ladoAtacante].hp = Math.min(100, estado[ladoAtacante].hp + dano)
      texto = `${poder.emoji} ${nomeAtacante} usa *${arg}*!\n${nomeDefensor} perdeu ${dano} HP, ${nomeAtacante} recuperou ${dano} HP.`
    } else {
      const emoji = poder ? poder.emoji : '💥'
      let dano = poder ? aleatorio(...poder.dano) : aleatorio(8, 22)
      if (estado[ladoDefensor].escudo) {
        dano = 0
        estado[ladoDefensor].escudo = false
        texto = `${emoji} ${nomeAtacante} usa *${arg}*!\n🛡️ ${nomeDefensor} bloqueou o ataque!`
      } else {
        estado[ladoDefensor].hp = Math.max(0, estado[ladoDefensor].hp - dano)
        texto = `${emoji} ${nomeAtacante} usa *${arg}*!\n${nomeDefensor} perdeu ${dano} HP.`
      }
    }

    texto += `\n\n❤️ Tu: ${estado.jogador.hp} HP\n❤️ ${estado.adversario}: ${estado.inimigo.hp} HP`

    if (estado.jogador.hp <= 0 || estado.inimigo.hp <= 0) {
      const venceu = estado.inimigo.hp <= 0
      texto += venceu ? `\n\n🏆 TU VENCESTE A BATALHA!` : `\n\n💀 ${estado.adversario} VENCEU A BATALHA!`
      delete todas[jid]
      guardar(todas)
      atualizarRank(jid, venceu)
    } else {
      guardar(todas)
    }

    await responder(texto)
    return true
  }

  return false
}

export async function ranking({ cmd, responder, jid }) {
  if (cmd !== '!ranking') return false
  const rank = carregarRank()
  const meu = rank[jid] || { vitorias: 0, derrotas: 0 }
  await responder(`🏆 O teu histórico:\n✅ Vitórias: ${meu.vitorias}\n❌ Derrotas: ${meu.derrotas}`)
  return true
}
