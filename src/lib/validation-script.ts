/**
 * Roteiro do condutor (só ele vê). Texto padrão, igual para todos os segmentos. Os cartões e as combinações
 * é que mudam de segmento para segmento. Fonte: roteiro de entrevista aprovado pela Diretoria.
 */

export const RULES = [
  "Ouvir mais do que falar. O silêncio ajuda.",
  "Não apresentar produto nem citar oferta. Se o cliente perguntar: “Anoto e voltamos nisso depois. Agora queremos entender o problema.”",
  "Pedir exemplos reais (“me conta a última vez que…”) em vez de opinião.",
  "Não sugerir a resposta e não corrigir o cliente.",
  "Anotar as palavras do cliente exatamente como ele diz.",
  "As combinações só aparecem depois que o cliente falou das dores sem ajuda e ordenou os cartões.",
];

export const OPENING =
  "Obrigado pelo seu tempo. Estamos conversando com clientes do segmento para entender os principais desafios do dia a dia. Não vamos apresentar nenhum produto: queremos aprender com a sua experiência. Posso gravar a conversa, só para não perdermos nada? O material é de uso interno e nada será citado com o nome da instituição.";

export const CONTEXT_QUESTIONS = [
  "Qual é o seu papel e do que você é responsável?",
  "Como é a instituição (tipo, porte, número de unidades)?",
  "O que mudou na sua área no último ano?",
];

export const OPEN_QUESTIONS = [
  "O que mais tira o seu sono hoje na sua área?",
  "Conta o último problema que travou o trabalho de vocês. O que aconteceu e o que fizeram?",
  "O que já tentaram para resolver, e por que não resolveu?",
  "Se pudesse mudar uma coisa no próximo ano, qual seria?",
];

export const CARDS_INSTRUCTION =
  "Entregue os cartões e peça: “Separe em três grupos: acontece aqui, não acontece e não sei. Depois ordene os que acontecem, do que mais pesa para o que menos pesa.” Anote o que o cliente comenta ao separar. Não explique o cartão além do que está escrito. Ao terminar, mostre o cartão “Em branco” e pergunte se faltou alguma dor; o que o cliente citar vira um cartão novo para ele posicionar.";

export const DEEP_QUESTIONS = [
  "Me conta a última vez que isso aconteceu.",
  "Quem mais é afetado? E quem decide o que fazer a respeito?",
  "O que isso custa: tempo, dinheiro, risco?",
  "O que já tentaram? Por que não resolveu?",
  "O que acontece se nada mudar nos próximos 12 meses?",
  "Isso está entre as prioridades deste ano? Existe verba, ou um caminho até ela?",
];

export const CONCEPT_INTRO =
  "Estamos desenhando algumas ideias de como ajudar empresas como a sua nesse tema. Ainda não estão prontas, e queremos a sua crítica, inclusive se não fizerem sentido.";

export const CONCEPT_QUESTIONS = [
  "Com as suas palavras, o que é isso?",
  "Isso descreve um problema que vocês têm? Em que ponto não descreve?",
  "O que está faltando? O que está sobrando?",
  "Quem compraria isso aqui? Seria uma pessoa só ou várias áreas?",
  "Vocês comprariam tudo junto ou em partes? Por onde começariam?",
  "O que impediria de avançar (verba, decisão, TI, tempo)?",
  "Qual destes nomes descreve melhor? Como você chamaria isso na sua empresa?",
  "Qual seria a melhor forma de contratar isso: assinatura, por uso, projeto fechado, por resultado?",
  "De onde sairia o orçamento? Depende da forma como cobramos (TI, área, investimento)?",
  "O que faria vocês fecharem mais rápido?",
];

export const CLOSING_QUESTIONS = [
  "Como você explicaria esse problema ao seu diretor?",
  "Que palavras vocês usam aqui para falar disso?",
  "Que dado ou número convenceria a diretoria?",
  "Tem alguma coisa importante que não perguntamos? Faltou alguma dor entre os cartões?",
  "Quem mais deveríamos ouvir, da sua empresa, de outra área ou do seu time? Pode nos passar o contato?",
  "Você conhece algum grupo de profissionais (associação, comunidade, evento, grupo de mensagens) para quem faria sentido enviar uma pesquisa por link?",
  "Podemos voltar a falar com você quando tivermos algo para mostrar?",
];
