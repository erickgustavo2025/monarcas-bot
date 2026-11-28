export const config = {
    nomeBot: 'Monarcas Bot',
    // nome do pacote e autor gravados nas figurinhas. Vazios = figurinha sai sem marcação nenhuma (o !rename ainda põe, se quiserem)
    pacoteFigurinha: '',
    autorFigurinha: '',
    prefixo: '!', // o que aparece nas mensagens do bot
    prefixos: ['!', '-'], // todos aceitos pra chamar um comando
    // quanto tempo (ms) o bot espera a pessoa responder o menu com um número
    tempoRespostaMenu: 2 * 60 * 1000
}

// A ordem aqui é a ordem que aparece no menu.
// Pra criar categoria nova: adiciona aqui e cria a pasta em src/comandos/<id>
export const categorias = {
    geral: { emoji: '🧭', nome: 'geral', descricao: 'Básico do bot' },
    economia: { emoji: '💰', nome: 'economia', descricao: 'Moedas, daily e loja' },
    banco: { emoji: '🏦', nome: 'banco', descricao: 'Depósito, investimento e empréstimo' },
    cassino: { emoji: '🎰', nome: 'cassino', descricao: 'Apostas com moedas' },
    jogos: { emoji: '🎮', nome: 'jogos', descricao: 'Jogos em grupo' },
    rpg: { emoji: '🐉', nome: 'rpg', descricao: 'Heróis, batalhas e masmorras' },
    clan: { emoji: '🛡️', nome: 'clãs', descricao: 'Crie e participe de clãs' },
    casamento: { emoji: '💍', nome: 'casamento', descricao: 'Casar, namorar e divorciar' },
    diversao: { emoji: '🎉', nome: 'brincadeiras', descricao: 'Medidores, interações e zoeira' },
    figurinhas: { emoji: '🖼️', nome: 'figurinhas', descricao: 'Criar e editar figurinhas' },
    imagem: { emoji: '🎨', nome: 'imagem', descricao: 'Efeitos em fotos' },
    download: { emoji: '⬇️', nome: 'downloads', descricao: 'Baixar vídeos e músicas' },
    midia: { emoji: '🎧', nome: 'áudio e vídeo', descricao: 'Converter e aplicar efeitos' },
    pesquisas: { emoji: '🔎', nome: 'pesquisas', descricao: 'CEP, wiki, pokémon, países...' },
    ia: { emoji: '🤖', nome: 'ia', descricao: 'Inteligência artificial' },
    util: { emoji: '🛠️', nome: 'utilidades', descricao: 'Ferramentas do dia a dia' },
    grupo: { emoji: '⚙️', nome: 'adm', descricao: 'Administração de grupo' }
}
