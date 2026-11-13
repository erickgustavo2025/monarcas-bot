export const config = {
    nomeBot: 'Monarcas Bot',
    prefixo: '!',
    // quanto tempo (ms) o bot espera a pessoa responder o menu com um número
    tempoRespostaMenu: 2 * 60 * 1000
}

// A ordem aqui é a ordem que aparece no menu.
// Pra criar categoria nova: adiciona aqui e cria a pasta em src/comandos/<id>
export const categorias = {
    geral: { emoji: '🧭', nome: 'Geral', descricao: 'Básico do bot' },
    economia: { emoji: '💰', nome: 'Economia', descricao: 'Moedas, daily e ranking' },
    jogos: { emoji: '🎮', nome: 'Jogos', descricao: 'Diversão e apostas' },
    diversao: { emoji: '🎉', nome: 'Diversão', descricao: 'Brincadeiras pro grupo' },
    midia: { emoji: '🎧', nome: 'Áudio e Vídeo', descricao: 'Converter e aplicar efeitos' },
    util: { emoji: '🛠️', nome: 'Utilidades', descricao: 'Ferramentas do dia a dia' },
    grupo: { emoji: '👥', nome: 'Grupo', descricao: 'Administração' }
}
