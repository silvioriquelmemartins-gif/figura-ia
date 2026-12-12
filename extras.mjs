const sorteia = (a) => a[Math.floor(Math.random() * a.length)]

const QUIZ = [
  ['Qual é a capital de Angola?', 'Luanda'],
  ['Quantos planetas tem o Sistema Solar?', '8'],
  ['Qual é o maior oceano do mundo?', 'Pacífico'],
  ['Quantos lados tem um hexágono?', '6'],
  ['Quem pintou a Mona Lisa?', 'Leonardo da Vinci'],
  ['Qual é o planeta mais próximo do Sol?', 'Mercúrio'],
  ['Qual é a fórmula química da água?', 'H2O'],
  ['Em que continente fica o Brasil?', 'América do Sul'],
  ['Quantos jogadores de cada equipa estão em campo num jogo de futebol?', '11']
]

const ADIVINHAS = [
  ['O que é, o que é: quanto mais se tira, maior fica?', 'Um buraco'],
  ['O que é, o que é: tem dentes mas não morde?', 'Um pente'],
  ['O que é, o que é: anda com os pés na cabeça?', 'O piolho'],
  ['O que é, o que é: cai em pé e corre deitada?', 'A chuva'],
  ['O que é, o que é: quanto mais seca, mais molhada fica?', 'A toalha'],
  ['O que é, o que é: tem cidades sem casas, rios sem água e montanhas sem árvores?', 'Um mapa']
]

const VERDADES = [
  'Qual foi a maior mentira que já contaste?',
  'Qual é a coisa mais embaraçosa que já te aconteceu?',
  'Qual é o teu maior medo?',
  'Já fingiste que estavas doente para faltar a algo? Quando?',
  'Qual foi a última coisa que pesquisaste no telemóvel?',
  'Qual é o teu hábito mais estranho?'
]

const CONSEQUENCIAS = [
  'Envia um áudio a cantar o refrão da tua música favorita. 🎤',
  'Muda a tua foto de perfil por uma foto engraçada durante 1 hora. 🤡',
  'Escreve uma mensagem em rima para o grupo. 📝',
  'Faz 10 flexões e conta ao grupo como correu. 💪',
  'Fala só em perguntas durante os próximos 5 minutos. ❓',
  'Envia uma selfie com a tua melhor cara de surpresa. 😲'
]

const FRASES = [
  'Um passo de cada vez também é avançar. 💪',
  'Quem não tenta, nunca descobre o que consegue. 🚀',
  'Os erros ensinam mais do que os acertos fáceis. 🌱',
  'Começa pequeno, mas começa hoje. ✨',
  'A prática vence o talento quando o talento não pratica. 🎯',
  'Descansar também faz parte do caminho. 😌'
]

const MENU_EXTRAS = [
  '✨ *FIGURA IA* — Extras',
  '',
  '!calc 2+2*5 — calculadora',
  '!traduzir en bom dia — traduz (en, es, fr, pt...)',
  '!cambio 100 usd eur — conversor de moedas',
  '!encurtar link — encurta um link',
  '',
  '🎮 *Jogos*',
  '!quiz — pergunta de cultura geral',
  '!adivinha — adivinha com resposta',
  '!verdade • !consequencia',
  '!amor nome1 nome2 — teste de amor 💘',
  '!sortear — sorteia alguém do grupo',
  '!frase — frase do dia'
].join('\n')

export async function extras({ cmd, arg, responder, sock, jid, m, get }) {
  const fim = async (t) => { await responder(t); return true }
  const depois = (ms, t) => setTimeout(() => sock.sendMessage(jid, { text: t }, { quoted: m }), ms)

  switch (cmd) {
    case '!extras':
      return fim(MENU_EXTRAS)

    case '!calc': {
      const e = arg.replace(/,/g, '.').replace(/\^/g, '**').replace(/x/gi, '*')
      if (!e || !/^[0-9+\-*/().%\s]+$/.test(e)) return fim('Usa: !calc 2+2*5')
      const r = Function('"use strict"; return (' + e + ')')()
      if (!Number.isFinite(r)) return fim('❌ Conta inválida.')
      return fim('🧮 ' + arg + ' = *' + r + '*')
    }

    case '!traduzir': {
      const [lang, ...t] = arg.split(/\s+/)
      if (!lang || !t.length) return fim('Usa: !traduzir en bom dia')
      const d = await get('https://api.mymemory.translated.net/get?q=' + encodeURIComponent(t.join(' ')) + '&langpair=Autodetect|' + encodeURIComponent(lang))
      return fim('🌐 ' + d.responseData.translatedText)
    }

    case '!cambio': {
      const [v, de, para] = arg.split(/\s+/)
      const valor = parseFloat((v || '').replace(',', '.'))
      if (!valor || !de || !para) return fim('Usa: !cambio 100 usd eur')
      const d = await get('https://open.er-api.com/v6/latest/' + de.toUpperCase())
      const taxa = d.rates?.[para.toUpperCase()]
      if (!taxa) return fim('❌ Moeda não encontrada. Ex.: !cambio 100 usd eur')
      return fim('💱 ' + valor + ' ' + de.toUpperCase() + ' = *' + (valor * taxa).toLocaleString('pt-PT', { maximumFractionDigits: 2 }) + ' ' + para.toUpperCase() + '*')
    }

    case '!encurtar': {
      if (!arg) return fim('Usa: !encurtar https://link-muito-grande.com')
      const l = await get('https://is.gd/create.php?format=simple&url=' + encodeURIComponent(arg), 'texto')
      return fim('🔗 ' + l.trim())
    }

    case '!quiz': {
      const [p, r] = sorteia(QUIZ)
      depois(20000, '✅ Resposta: *' + r + '*')
      return fim('🧠 *Quiz*\n' + p + '\n\n⏳ Respondam! A resposta sai em 20 segundos.')
    }

    case '!adivinha': {
      const [p, r] = sorteia(ADIVINHAS)
      depois(20000, '✅ Resposta: *' + r + '*')
      return fim('🤔 *Adivinha*\n' + p + '\n\n⏳ A resposta sai em 20 segundos.')
    }

    case '!verdade':
      return fim('🫣 *Verdade:* ' + sorteia(VERDADES))

    case '!consequencia':
      return fim('😈 *Consequência:* ' + sorteia(CONSEQUENCIAS))

    case '!frase':
      return fim('💬 ' + sorteia(FRASES))

    case '!amor': {
      const nomes = arg.split(/\s+/).filter(Boolean).slice(0, 2)
      if (nomes.length < 2) return fim('Usa: !amor Ana Pedro')
      const s = nomes.map((n) => n.toLowerCase()).sort().join('')
      let h = 0
      for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 101
      return fim('💘 ' + nomes[0] + ' + ' + nomes[1] + ' = *' + h + '%*')
    }

    case '!sortear': {
      if (!jid.endsWith('@g.us')) return fim('Só funciona em grupos.')
      const meta = await sock.groupMetadata(jid)
      const p = sorteia(meta.participants).id
      await sock.sendMessage(jid, { text: '🎉 O sorteado é @' + p.split('@')[0].split(':')[0] + '!', mentions: [p] }, { quoted: m })
      return true
    }


    case '!dono':
      return fim('👑 Dono do bot: *' + DONO + '*')

    case '!bot':
      return fim('🤖 *FIGURA IA*\nDono: ' + DONO + '\nStatus: Online ✅')

    case '!play': {
      await responder('🎵 A procurar, pode demorar um pouco...')
      const base = 'tmp/' + Date.now()
      const f = base + '.mp3'
      try {
        const { execFile } = await import('child_process')
        const fs = await import('fs')
        await new Promise((res, rej) => execFile('yt-dlp', ['-x', '--audio-format', 'mp3', '--no-playlist', '--max-filesize', '20M', '-o', base + '.%(ext)s', 'ytsearch1:' + arg], { timeout: 180000 }, (e, so, se) => e ? rej(new Error((se || e.message).slice(-200))) : res()))
        await sock.sendMessage(jid, { audio: fs.readFileSync(f), mimetype: 'audio/mpeg' }, { quoted: m })
        fs.existsSync(f) && fs.unlinkSync(f)
      } catch (e) { return fim('❌ Não consegui: ' + e.message) }
      return true
    }

    case '!tiktok': {
      try {
        const d = await get('https://www.tikwm.com/api/?url=' + encodeURIComponent(arg))
        await sock.sendMessage(jid, { video: { url: d.data.play }, caption: '🎵 TikTok' }, { quoted: m })
      } catch (e) { return fim('❌ Erro: ' + e.message) }
      return true
    }

    case '!insta': {
      try {
        const d = await get('https://api.tikwm.com/api/igdl?url=' + encodeURIComponent(arg))
        const item = d?.data?.[0]
        await sock.sendMessage(jid, { video: { url: item.url }, caption: '📷 Instagram' }, { quoted: m })
      } catch (e) { return fim('❌ Erro: ' + e.message) }
      return true
    }

    default:
      return false
  }
}

const DONO = 'Sílvio Figura'
