/* Rota da platina e carros que o Randy e o Moses pedem.
   Os textos são próprios. Os fatos (nome oficial em português, o que cada troféu pede, raridade, os 35 requisitos dos 100%)
   vêm dos guias citados no fim do painel. O desenho dos troféus é deste mapa, não é o da Sony nem o da Rockstar.
   O que a pessoa marca fica só no aparelho (leonida:platina). Para os amigos da sala vai apenas quantos troféus e a data da platina. */
(() => {
'use strict';
const A = window.LEONIDA;
if (!A) return;
const { esc, fmt, icon, store, norm, REDUCED } = A;
const $ = (id) => document.getElementById(id);
const KEY = 'leonida:platina', TOTAL = 55, LAUNCH = Date.UTC(2026, 10, 19);
const inFrame = window.top !== window;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const money = (v) => 'US$ ' + fmt(v);
const pct = (v) => (v >= 10 ? Math.round(v) : v >= 1 ? v.toFixed(1).replace('.', ',') : v.toFixed(2).replace('.', ',')) + '%';
const dataBr = (t) => new Date(t).toLocaleDateString('pt-BR');

// ================================================================ troféu desenhado
const GR = { B: ['bronze', '#ffa46b', 'Bronze'], P: ['prata', '#d7def5', 'Prata'], O: ['ouro', '#ffd23f', 'Ouro'], L: ['platina', '#9fe8ff', 'Platina'] };
const D = {
  hand: 'M15.5 12.5H9.2c-1.2 0-2 1-1.8 2.2 1.1 7 5 11.4 11.3 12.3M48.5 12.5h6.3c1.2 0 2 1 1.8 2.2-1.1 7-5 11.4-11.3 12.3',
  cup: 'M17 7h30v15c0 8.6-6.2 15-15 15s-15-6.4-15-15zM28.6 36.5h6.8L37 46h-10zM22 45h20a2.5 2.5 0 0 1 2.5 2.5V51h-25v-3.5A2.5 2.5 0 0 1 22 45z',
  rim: 'M15.5 5h33a2 2 0 0 1 2 2v1.5a2 2 0 0 1-2 2h-33a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM16.5 51h31a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-31a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2z',
  bowl: 'M17 10.5V22c0 8.6 6.2 15 15 15s15-6.4 15-15V10.5M28.6 36.8 27.2 45M35.4 36.8l1.4 8.2M22 45h20a2.5 2.5 0 0 1 2.5 2.5V51h-25v-3.5A2.5 2.5 0 0 1 22 45z',
  shine: 'M20.5 12v10c0 4.6 1.8 8.2 4.6 10.4',
  palm: 'M31.2 33.5c.5-4.6.7-8.4-.2-12.2 1.6 3.6 2 7.6 2 12.2zM31.2 21c-3.2-2.6-6.6-2.2-8.6.4 3-1 5.6-.8 8.2.6-3.4.2-5.6 2-6 5 2-2.6 4-3.8 6.6-4.2 1.4 2 3.6 3 6.6 2.6-2-.8-3.6-1.8-4.4-3.2 2.8-.2 5 .6 7 2.6-.4-3.4-3-5-6.6-4.4 1.8-1.2 3.6-1.4 5.6-.8-2-2.6-5.6-2.2-8.4 1.4z',
};
const tro = (g, on = true, cls = '', bg = '') => `<svg class="tro ${cls}" viewBox="0 0 64 64" aria-hidden="true">${on
  ? `<path d="${D.hand}" fill="none" stroke="url(#tg${g})" stroke-width="3.6" stroke-linecap="round"/><path d="${D.cup}" fill="url(#tg${g})"/><path d="${D.rim}" fill="url(#tg${g})"/><path d="M15.5 10.5h33M19.5 51h25" stroke="#12061f" stroke-opacity=".28" stroke-width="1.4"/><path d="${D.shine}" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="2.2" stroke-linecap="round"/><path d="${D.palm}" fill="#12061f" fill-opacity=".62"/>`
  : `${bg ? `<path d="${D.cup}${D.rim}" fill="${bg}"/>` : ''}<g fill="none" stroke="${GR[g][1]}" stroke-opacity="${bg ? 1 : 0.7}" stroke-width="2.3" stroke-linejoin="round"><path d="${D.hand}"/><path d="${D.bowl}"/><path d="${D.rim}"/></g>`}</svg>`;
// o mesmo troféu num canvas, para o cartão de mandar no grupo
function troCanvas(g, x, y, size) {
  const k = size / 64, gr = g.createLinearGradient(8, 4, 56, 60);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.38, '#bfeeff'); gr.addColorStop(0.66, '#7db4ff'); gr.addColorStop(1, '#8f6bff');
  g.save(); g.translate(x - size / 2, y - size / 2); g.scale(k, k);
  g.shadowColor = 'rgba(159,232,255,.75)'; g.shadowBlur = 46; g.fillStyle = gr; g.strokeStyle = gr; g.lineWidth = 3.6; g.lineCap = 'round';
  g.stroke(new Path2D(D.hand)); g.shadowBlur = 0; g.fill(new Path2D(D.cup)); g.fill(new Path2D(D.rim));
  g.strokeStyle = 'rgba(18,6,31,.28)'; g.lineWidth = 1.4; g.stroke(new Path2D('M15.5 10.5h33M19.5 51h25'));
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2.2; g.stroke(new Path2D(D.shine));
  g.fillStyle = 'rgba(18,6,31,.62)'; g.fill(new Path2D(D.palm)); g.restore();
}

// ================================================================ a rota: 7 etapas e 55 troféus
const ET = [
  { t: 'Capítulo 1', s: 'Key Lento', d: 'Desde o primeiro dia, passe o WAiNK em todo carro diferente e estude os bichos com o binóculo. Isso adianta os 100%.' },
  { t: 'Capítulo 2', s: 'Port Gellhorn e Condado de Kelly', d: 'Depois da missão Coffee Break abre quase tudo: academia, Billy, roubo em dupla. Comece também os carros do Moses.' },
  { t: 'Capítulo 3', s: 'Vice City', d: 'É o capítulo com mais troféus. Aqui chegam o clonador de chave, o bloqueador de tinta e os roubos de joalheria.' },
  { t: 'Capítulos 4 e 5', s: 'Fim da história', d: 'Não pule a missão opcional That’s Where The Money Is…: é ela que libera os cofres-fortes.' },
  { t: 'Mundo livre', s: 'Troféus avulsos', d: 'Em qualquer ordem, antes ou depois do fim da história.' },
  { t: 'Os 100%', s: 'A parte mais longa', d: 'Siga a aba 100%. Quase todos estes troféus saem sozinhos no caminho.' },
  { t: 'Reta final', s: 'Rumo à platina', d: 'Confira o que sobrou nas outras etapas: o último troféu libera a platina na hora.' },
];
const HIST = 'Vem sozinho jogando a história.';
const ACRO = { c: ['stunt', 'bridge', 'knife', 'basejump'], t: ['Salto acrobático', 'Debaixo da ponte', 'Voo de faca', 'Salto BASE'] };
const RECEP = { c: 'fence', t: ['Receptador', 'Receptadores e Pay n Spray'] };
const FLIP = { c: 'arcade', t: ['Fliperama'] };
const COFRES = { c: 'bank', d: /^Banco grande/ };
// n, grau, nome no PS5, nome em inglês, % de quem já tem, etapa, quando libera, como fazer, extras
//   p: onde fica no mapa · c: [contador, meta] · d: dica · h: detalhe da história (só aparece se a pessoa pedir) · s: lista de marcar · tab: abre outra aba
const T = [
  [2, 'B', 'Vivendo no paraíso', 'Just Like Paradise', 100, 1, 'No começo da história', HIST, { h: 'Missão “Tá nervoso? Vai pescar”.' }],
  [20, 'B', 'Pega na minha vara', 'Baited My Tackle', 42.04, 1, 'Depois da missão Feng Shui', 'O Cal manda mensagem chamando para pescar. Vá até o ponto dele e ganhe a disputa.', { p: { ids: ['cur-cal-pescaria'] } }],
  [21, 'B', 'Meia-lua e soco', 'Stick Fiddler', 8.34, 1, 'Desde o capítulo 1', 'Passe todas as fases de um jogo de fliperama. Três ficam na TV de casa; o Bang For Your Buck fica nas máquinas da rua.', { p: FLIP, d: 'Em partes da história a TV de casa fica fora de alcance, mas ela volta.' }],
  [3, 'B', 'Paraíso perdido', 'Paradise Lost', 85.26, 1, 'Fim do capítulo 1', 'Vem sozinho ao terminar o capítulo 1.', { h: 'Sai depois da missão What’s in the Bag?' }],

  [8, 'B', 'Confia', 'Trust', 80.84, 2, 'Na história', HIST, { h: 'Missão “Café da manhã pra viagem”.' }],
  [46, 'B', 'Bora pro boliche', 'Let’s Go Bowling', 49.65, 2, 'Desde o capítulo 2', 'No Kingpin Bowling, em Port Gellhorn, pegue três coisas: o relógio do escritório, a escopeta em cima da mesa de sinuca e o que está no cofre (código 0300).', { p: { ids: ['gang-operation-004'] }, d: 'Não precisa ser tudo na mesma visita.' }],
  [33, 'B', 'Pressão a dois', 'Hot Together', 42.41, 2, 'Depois de Coffee Break', 'Com o parceiro junto, chegue a 4 estrelas, fuja e saia da área vermelha do mapa.', { d: 'Não saiu agora? A missão dos cofres-fortes, no capítulo 4, costuma dar este troféu.' }],
  [47, 'B', 'Recorde pessoal', 'Personal Best', 27.95, 2, 'Depois de Coffee Break', 'Deixe a força do Jason e da Lucia no máximo ao mesmo tempo, malhando nas academias. Quando um treina, o outro treina junto.', { p: { c: 'leisure', t: ['Academia'] } }],
  [24, 'B', 'Estrada solitária', 'The Lone Rider', 27.37, 2, 'Depois de Coffee Break', 'Faça as 5 missões do Billy, no clube de lama dos Thrillbillies. A última é Hometown Heroes.', { p: { ids: ['cur-billy-thrillbilly-mud-club'] }, c: ['billy', 5] }],
  [50, 'B', 'A verdade está lá fora', 'The Truth Is Out There', 34.53, 2, 'Desde o capítulo 2', 'Sozinho e depois das 2 h da manhã do jogo, procure o carro piscando na estrada perto do Starlet Motel. Siga a trilha até o mato, ajude a pessoa e leve ela de volta ao carro.', { p: { ids: ['cur-o-resgate-do-alien'] }, d: 'Nem sempre aparece. Se não estiver lá, volte outra noite.' }],
  [29, 'B', 'Presa fácil', 'Fair Game', 6.49, 2, 'Depois de Coffee Break, só com o Jason', 'Leve um animal único para o Bret. Cace um deles, tire uma foto do bicho com o Snapmatic e ligue para o Bret buscar.', { p: { c: 'animal', r: /únic/i }, d: 'Os três últimos pedidos de caça dele também são de animais únicos.' }],
  [35, 'B', 'Autos achados', 'Whip It Good', 72.72, 2, 'Desde o capítulo 1', 'Escaneie 100 veículos com o WAiNK. Parado numa avenida movimentada vai rápido.', { c: ['veic', 100] }],
  [55, 'B', 'Tá na mão', 'On the Spot', 22.86, 2, 'Depois da missão do Moses', 'Registre 10 veículos no app Scooter Bros. O Moses registra carro sem rastreador; no capítulo 3, o Pay ’n’ Spray também registra.', { p: { c: 'fence', t: ['Pay \'n\' Spray', 'Receptadores e Pay n Spray'], ids: ['fence-007'] }, c: ['reg', 10], d: 'Precisa ter vaga: veja o troféu Tudo reservado. Carro barato custa menos para registrar.' }],
  [4, 'B', 'T***, rabeta, droga e grana', 'T**s Ass Drug Money', 74.53, 2, 'Fim do capítulo 2', 'Vem sozinho ao terminar o capítulo 2.', { h: 'Sai depois da missão Welcome to Vice City.' }],

  [9, 'B', 'Fechando a conta', 'Break the Bank', 37.23, 3, 'Na história', HIST, { h: 'Missão “Golpe do cartel”.' }],
  [45, 'B', 'Infração capital', 'Capital Offense', 20.65, 3, 'Com o clonador de chave, que vem no primeiro carro do Randy', 'Na Sunrise Premium Autos, em Southside, ligue o Banshee azul com o clonador e saia pela vitrine.', { p: { ids: ['vehicle-request-014'] }, d: 'O Banshee está na lista do Randy: aproveite e leve para ele.' }],
  [49, 'B', 'Azar, eu acho', 'Bad Luck, I Guess', 7.53, 3, 'Depois de Credit Check, só com a Lucia', 'Com a Lucia sozinha, roube de novo a loja de empréstimos de Little Cuba e fuja a pé. De carro não conta.', { p: { ids: ['payday-loan-004'] } }],
  [52, 'B', 'Lavou, tá novo', 'Dime on the Dollar', 26.67, 3, 'Depois de Credit Check', 'Troque US$ 250 mil em notas marcadas com os receptadores. Elas vêm dos bancos e das lojas de empréstimo. O Yasmani é quem paga melhor.', { p: RECEP, d: 'Vale a soma de todos os roubos, e também conta para os 100%.' }],
  [39, 'B', 'Mão leve', 'Sneakthief', 16.22, 3, 'Depois de Yasmani’s Jewelry Jobs', 'Roube uma joalheria sem ser visto: entre pelos fundos com a Pistola Gazua, ache o código do cofre num bilhete e desligue o alarme e as câmeras.', { p: { c: 'smash', d: /^Joalheria/ } }],
  [34, 'B', 'Banho de loja', 'Retail Therapy', 8.98, 3, 'Depois de Yasmani’s Jewelry Jobs', 'Com o parceiro, roube 3 lojas seguidas sem deixar as estrelas sumirem. As três joalherias vizinhas no norte de Vice City servem bem.', { p: { ids: ['smash-n-grab-022', 'smash-n-grab-023', 'smash-n-grab-024'] }, d: 'Vá de colete e com bomba adesiva. O troféu aparece uns 30 segundos depois da terceira.' }],
  [26, 'B', 'Oferta e procura', 'Supply & Demand', 11.8, 3, 'Depois de Clonin’ Keys, Makin’ Gs', 'Roube os carros que o Randy pede e faça a última missão dele, Delivery Day.', { c: ['randy', 16], tab: 'r' }],
  [22, 'B', 'Rumo à reabilitação', 'Road to Rehabilitation', 31.26, 3, 'No capítulo 3, só com a Lucia', 'Faça as 5 missões do Andy. A última é Puff Puff Pass.', { p: { ids: ['cur-andy-cellerica'] }, c: ['andy', 5] }],
  [27, 'B', 'Spin On This!', 'Spin On This!', 19.86, 3, 'Depois de Here, Kitty Kitty, só com o Jason', 'Destrua laboratórios Kitty Litter para o Tyrone até ele chamar para a última missão.', { p: { ids: ['cur-tyrone-take-out-kitty-litter'], c: 'kittylab' } }],
  [44, 'B', 'No início…', 'In The Beginning…', 7.53, 3, 'No capítulo 3', 'Suba ao bar do terraço do Ocean View, em Ocean Beach, peça um Apple Martini e beba ali mesmo, no balcão.', { p: { ids: ['bar-057'] } }],
  [53, 'B', 'Eu mereço', 'Treat Yo Self', 52.39, 3, 'Desde o começo', 'Gaste US$ 100 mil em lojas. Armas, modificações de carro e tatuagens somam mais rápido.', {}],
  [5, 'B', 'Vice City, baby!', 'Vice City, Baby!', 37.06, 3, 'Fim do capítulo 3', 'Vem sozinho ao terminar o capítulo 3.', { h: 'Sai depois das missões Ocean Beach e Another Life.' }],
  [23, 'B', 'Não foi acidente de barco', 'This Was No Boat Accident', 24.23, 3, 'Só fecha depois do capítulo 3', 'Faça as missões do Kenton. No meio delas você mergulha em naufrágios com o detector; a última, Maritime Dispute, só aparece depois do capítulo 3.', { p: { ids: ['cur-kenton-tesouros-submersos'], c: 'underwater', t: ['Naufrágio'] }, d: 'Os conjuntos de tesouro dele também contam para os 100%.' }],

  [10, 'B', 'Questões de família', 'Family Matters', 24.56, 4, 'No capítulo 4', HIST, { h: 'Missão “Brincadeira de criança”.' }],
  [11, 'B', 'DWNGRADE', 'DWNFALL', 21.22, 4, 'No capítulo 4', HIST, { h: 'Missão “Atrações principais”.' }],
  [12, 'B', 'Extraviado', 'Hi-Jacked', 20.87, 4, 'No capítulo 4', HIST, { h: 'Missão “Turbulência no Aeroporto de Vice City”.' }],
  [41, 'B', 'Jogada ensaiada clássica', 'A Classic Blitz Play', 11.15, 4, 'A qualquer hora', 'Roube um carro-forte e fuja. Dá para abrir a porta de trás com bomba adesiva. Roubar um cofre-forte de banco também conta.', {}],
  [40, 'P', 'Sacou, vazou', 'Maximum Withdrawal', 6.32, 4, 'Depois de That’s Where The Money Is… (capítulo 4)', 'Roube 5 cofres-fortes e fuja. São 8, só nos bancos grandes, e cada um dá 4 estrelas: deixe a fuga pronta antes.', { p: COFRES, c: ['cofres', 5], d: 'Para os 100% são os 8.' }],
  [6, 'B', 'No topo do mundo', 'Top Of The World, Ma', 18.58, 4, 'Fim do capítulo 4', 'Vem sozinho ao terminar o capítulo 4.', {}],
  [13, 'B', 'Empoderado', 'Snow Storm', 18.04, 4, 'No capítulo 5', HIST, { h: 'Missão “Operação glória brutal”.' }],
  [7, 'O', 'Tem que saber a hora de sair', 'You Gotta Know When to Get Off', 16.36, 4, 'Fim da história', 'Termine a última missão. Qualquer final vale.', {}],

  [51, 'B', 'Strike', 'Ten Pin', 4.88, 5, 'A qualquer hora', 'De moto, chute 10 pedestres em 60 segundos. Lugar cheio de gente ajuda.', {}],
  [36, 'B', 'Pontaria focada', 'Gunslinger', 7.74, 5, 'A qualquer hora', 'Derrube 5 criminosos em um só uso do Foco de Combate. Policial, soldado e civil não contam. O telhado da Irons Building Supply, em Ambrosia, junta bastante gente.', { p: { ids: ['gang-operation-014'] }, d: 'Comer, beber e tomar banho enchem o foco, e adrenalina faz durar mais. Salve antes de tentar.' }],
  [37, 'B', 'Prenda-me se for capaz', 'Catch Me If You Can', 6.78, 5, 'No capítulo 3', 'No aeroporto, roube um avião de passageiros parado no portão de embarque (E3 e E4 são os mais fáceis) e voe 1 km.', { p: { ids: ['public-transport-005'] } }],
  [38, 'B', 'Tanquinho invejável', 'Challenging Tank', 4.94, 5, 'A qualquer hora', 'Roube um tanque na Mile Zero Air Station, em Mariana, e atire nos inimigos até o troféu aparecer.', { p: { ids: ['vehicle-spawn-044'] } }],
  [42, 'B', 'O Estado da Curtição', 'The Goodtime State', 4.08, 5, 'A qualquer hora', 'Tire toda a névoa do mapa do jogo. De avião é bem mais rápido: dá para pegar um na pista ao norte de Key Lento.', { p: { ids: ['public-transport-016'] }, d: 'Voe em faixas e não esqueça as ilhas e as beiradas. O combustível acaba: fique de olho.' }],
  [54, 'B', 'Tudo reservado', 'Little Boxes', 22.6, 5, 'Depois de Daily Driver (capítulo 2)', 'Compre as 8 garagens à venda no app Vice City Real Estate. No total são uns US$ 160 mil.', { p: { c: 'safehouse', t: ['Garagem'] }, c: ['gar', 8], d: 'As que vêm da história ou de presente não contam.' }],
  [19, 'B', 'Sempre no corre', 'Earn Cash, Not Kudos', 5.87, 5, 'A qualquer hora', 'Vença 20 corridas diferentes. Para os 100% são 30.', { p: { c: 'race' }, c: ['corridas', 20] }],
  [16, 'B', 'Pau pra toda obra', 'Master of None', 3.81, 5, 'A qualquer hora', 'Faça cada tipo de atividade uma vez:', { s: 'ativ' }],
  [25, 'P', 'Estranhos e doidos', 'Strangers & Freaks', 5.38, 5, 'A qualquer hora', 'Termine 8 histórias de desconhecidos. Valem estas:', { s: 'estr', d: 'Moses, Tyrone, Yasmani, Andy, Billy e Eddie não contam aqui.' }],

  [43, 'B', 'Fazendo a limpa', 'Pest Control', 13.8, 6, 'Desde o capítulo 2', 'Roube uma operação de cada uma das 9 gangues. Para os 100% são as 39.', { p: { c: 'gang', t: ['Operação de gangue'] }, c: ['gangs9', 9] }],
  [17, 'P', 'O atirador', 'The Shootist', 4.66, 6, 'A qualquer hora', 'Ganhe ouro em todas as provas dos estandes de tiro: são 42.', { p: { c: 'range' }, c: ['tiro', 42] }],
  [18, 'B', 'Top Fun', 'Top Fun', 2.41, 6, 'A qualquer hora', 'Vença uma corrida de drone em cada um dos 14 lugares. Para os 100% são as 42.', { p: { c: 'drone' }, c: ['drone14', 14] }],
  [28, 'B', 'Pensamentos positivos', 'Positive Mental Attitude', 5.11, 6, 'A qualquer hora', 'Faça as 18 meditações. Quase todo lugar conta duas vezes: uma com o Jason e outra com a Lucia.', { p: { c: 'meditation' }, c: ['medit', 18], d: 'Espere a animação do fim acabar, senão não conta.' }],
  [30, 'P', 'Não toca no meu baralho', 'Don’t Touch My Deck', 1.4, 6, 'A qualquer hora', 'Complete 3 conjuntos de cartas. Para os 100% são 15 dos 18.', { p: { c: 'card' }, c: ['cartas', 3] }],
  [31, 'P', 'Só no WAiNK', 'You WAiNKer!', 1.27, 6, 'A qualquer hora', 'Escaneie 100 lugares com o WAiNK, a pé: monumentos, curiosidades, esculturas, placas do Peewee e adesivos No Flusher.', { p: { c: 'waink' }, c: ['waink', 100] }],
  [15, 'P', 'Manobras e crânios rachados', 'Cunning Stunts', 0.74, 6, 'A qualquer hora', 'Faça 250 acrobacias: saltos, passar debaixo de pontes, voos de faca e BASE jumps. As pontes são as mais rápidas. Para os 100% são 300.', { p: ACRO, c: ['acro', 250] }],
  [32, 'B', 'Só mais uma coisa', 'One Last Thing', 0.82, 6, 'Desde o começo', 'Complete 50 dos 80 desafios. Muitos saem sozinhos: deixe os que faltam para o fim. Para os 100% são 70.', { c: ['desafios', 50] }],
  [14, 'O', 'Longa estrada', 'A Long Road', 0.39, 6, 'Por último nesta etapa', 'Chegue a 100% no jogo: são os 35 requisitos da aba 100%.', { c: ['cem', 35], tab: 'c' }],

  [48, 'B', 'Melhor fazer do que falar', 'Actions Speak Louder', 10.47, 7, 'Desde o começo', 'Faça 500 ações que mexem no perfil criminal, boas ou ruins. Vai somando sozinho durante o jogo.', { c: ['acoes', 500], d: 'O progresso aparece na lista de troféus do console.' }],
  [1, 'L', 'Vice City cobra caro!', 'Vice Got a Price!', 0.38, 7, 'Com os outros 54 na mão', 'Ganhe todos os outros troféus. A platina vem sozinha.', {}],
].map(([n, g, nome, en, r, et, q, como, x]) => Object.assign({ n, g, nome, en, r, et, q, como }, x));
const TN = new Map(T.map((t) => [t.n, t]));
const GT = { B: 0, P: 0, O: 0, L: 0 };
for (const t of T) GT[t.g]++;
// listas de marcar dentro de um troféu
const SUB = {
  ativ: { need: 9, it: ['Pescar', 'Caçar', 'Jogar golfe', 'Estande de tiro', 'Vencer alguém na sinuca', 'Acertar cestas de basquete', 'Jogar um videogame', 'Vencer uma corrida (carro, desafio ou drone)', 'Um salto, uma ponte, um voo de faca e um BASE jump'] },
  estr: { need: 8, it: [['Kirk e o Skunk Ape', 'cur-kirk-ca-a-ao-skunk-ape'], ['Kyle e o Red Hulk', 'cur-kyle-mckittrick-o-red-hulk'], ['Alvan e os turistas sumidos', 'cur-alvan-west-gellhorn-s-missing-tourists'], ['Yago e os rachas de rua', 'cur-yago-rachas-de-rua'], ['Pilot Pete', 'cur-pilot-pete-the-last-mile'], ['Dr. Merle', 'cur-dr-merle-the-final-flush'], ['Freddie', 'cur-freddie-retest-freddie-s-defenses'], ['Papa Audacity', 'cur-papa-audacity-audacity-crypto-stunts'], ['Dodos Rising', 'strangers-011']] },
};
// os 35 requisitos dos 100%: chave, grupo, nome, precisa, quantos existem, dica, onde no mapa (precisa 0 = só marcar)
const RG = ['História e crime', 'Exploração e atividades', 'Descobertas'];
const RQ = [
  ['hist', 0, 'Terminar a história', 0, 0, 'A lista dos 100% só aparece no jogo depois disso, em Progresso › Estatísticas. O que você já fez antes conta.'],
  ['opc', 0, 'Tarefas opcionais', 100, 0, 'São os ícones roxos e as letras rosa no mapa do jogo. Entregas do Randy e do Moses, laboratórios, meditações, pescaria e desconhecidos contam.'],
  ['gangues', 0, 'Operações de gangue', 39, 39, 'Leve tudo o que tem valor em cada uma. Se esquecer algo, elas voltam depois de um tempo.', { c: 'gang', t: ['Operação de gangue'] }],
  ['bancos', 0, 'Bancos', 22, 22, 'Libera depois de Credit Check, no capítulo 3. Nos pequenos, esvazie o caixa e o cofre.', { c: 'bank' }],
  ['payday', 0, 'Lojas de empréstimo', 7, 7, 'Libera depois de Credit Check. Leve o caixa do balcão e o cofre dos fundos.', { c: 'payday' }],
  ['smash', 0, 'Joalherias e casas de penhor', 34, 35, 'Quebre as vitrines e abra também o cofre dos fundos.', { c: 'smash' }],
  ['lojas', 0, 'Assaltos a lojas', 50, 91, 'Conveniência, lanchonete e loja de bebida.', { c: 'store' }],
  ['drogas', 0, 'Vender US$ 100 mil em drogas', 0, 0, 'Vêm das operações de gangue e dos flamingos. Qualquer receptador compra.', RECEP],
  ['joias', 0, 'Vender US$ 100 mil em joias', 0, 0, 'Vêm das joalherias, a partir do capítulo 3.', RECEP],
  ['notas', 0, 'Trocar US$ 250 mil em notas marcadas', 0, 0, 'Vêm dos bancos e das lojas de empréstimo. É o mesmo do troféu Lavou, tá novo.', RECEP],
  ['cofres', 0, 'Cofres-fortes', 8, 8, 'Só nos 8 maiores bancos, depois de That’s Where The Money Is… (capítulo 4). O mapa mostra os bancos grandes.', COFRES],
  ['veics', 0, 'Vender US$ 200 mil em veículos', 0, 0, 'A lista de carros do Randy sozinha já passa disso.', null, 'r'],
  ['kenton', 1, 'Conjuntos de tesouro do Kenton', 5, 7, 'Um conjunto é tudo o que tem em um dos naufrágios dele.', { c: 'treasure' }],
  ['cartas', 1, 'Conjuntos de cartas', 15, 18, 'São 480 cartas em 18 conjuntos. As repetidas não contam.', { c: 'card' }],
  ['waink', 1, 'Lugares escaneados com o WAiNK', 100, 108, 'A pé, com o celular.', { c: 'waink' }],
  ['sub', 1, 'Descobertas subaquáticas', 33, 33, 'Leve o equipamento de mergulho.', { c: 'underwater', t: ['Descoberta subaquática'] }],
  ['livros', 1, 'Revistas, livros e HQs', 30, 34, 'Só conta título diferente: 27 de ler e 7 trocas de livros.', { c: ['magazine', 'bookswap'], t: ['Revista', 'Quadrinhos', 'Troca de livros'] }],
  ['medit', 1, 'Meditações', 15, 18, 'Quase todo lugar conta duas vezes: uma com o Jason e outra com a Lucia.', { c: 'meditation' }],
  ['flam', 1, 'Flamingos de cocaína', 100, 125, 'Atire nos rosas de bico preto e branco. Nem precisa pegar o que cai.', { c: 'flamingo' }],
  ['play', 1, 'Playlists únicas', 2, 2, 'Escaneie os cartazes: 4 da The Sniper of La Perle e 3 da The Vault Radio.', { c: 'playlist' }],
  ['estilos', 1, 'Estilos descobertos', 70, 79, 'Revistas de estilo e de tatuagem, mais os relógios de luxo.', { c: ['magazine', 'relogio'], t: ['Estilo de revista da Lucia', 'Estilo de revista do Jason', 'Revista de tatuagens', 'Relógio de luxo'] }],
  ['corridas', 1, 'Corridas vencidas', 30, 40, 'Só corridas diferentes contam.', { c: 'race' }],
  ['ourocor', 1, 'Ouro em desafios de corrida', 10, 13, 'Escolha os 10 mais fáceis.'],
  ['tiro', 1, 'Ouro nos estandes de tiro', 42, 42, 'Todas as provas.', { c: 'range' }],
  ['games', 1, 'Videogames jogados', 4, 4, 'Basta abrir cada um: três na TV de casa e o Bang For Your Buck numa máquina.', FLIP],
  ['sinuca', 1, 'Adversários de sinuca', 5, 7, 'Ficam sempre nos mesmos bares.', { c: 'arcade', t: ['Sinuca'] }],
  ['mini', 1, 'Minigolfe', 2, 3, 'King Gator, Frontier e Dino Golf. O golfe de campo grande não conta aqui.', { c: 'arcade', t: ['Minigolfe'] }],
  ['cestas', 1, 'Cestas de basquete', 90, 100, 'Uma bola em cada cesta.', { c: 'hoop' }],
  ['drones', 1, 'Provas de drone', 42, 42, 'São 14 lugares com 3 provas. Bata o tempo das duas primeiras para abrir a terceira.', { c: 'drone' }],
  ['acro', 1, 'Acrobacias', 300, 397, '130 saltos, 202 pontes, 40 voos de faca e 25 BASE jumps. Pode misturar.', ACRO],
  ['desafios', 1, 'Desafios', 70, 80, 'Oito tipos, dez de cada. Deixe os mais chatos de fora.'],
  ['bret', 1, 'Pedidos de caça do Bret', 15, 15, 'Só com o Jason.', { c: 'animal', t: ['Painel de alvos', 'Target deck'] }],
  ['veic', 2, 'Veículos escaneados', 200, 277, 'Só modelos comuns contam. Cada região tem carros diferentes.'],
  ['armas', 2, 'Armas encontradas', 50, 66, 'Basta segurar uma vez, nem precisa comprar. A Ammu-Nation tem a maioria.'],
  ['bichos', 2, 'Animais estudados', 100, 255, 'Com o binóculo. Cada raça de cachorro e de gato conta, e peixe também.', { c: 'hunting' }],
].map(([k, g, nome, need, tot, dica, p, tab]) => ({ k, g, nome, need, tot: tot || need, dica, p, tab }));
const RK = new Map(RQ.map((r) => [r.k, r]));
const RIC = { hist: ['flag', '#c45bff'], opc: ['clipboard-list', '#e47cff'], drogas: ['flask-conical', '#e36bff'], joias: ['gem', '#ff8c2d'], notas: ['banknote', '#2de2c0'], cofres: ['lock', '#f5c542'], veics: ['car', '#ff3b6b'], estilos: ['shirt', '#ff6bd5'], ourocor: ['medal', '#ffd23f'], sinuca: ['dice-5', '#2dffb4'], mini: ['flag-triangle-right', '#7dff6b'], desafios: ['swords', '#ff4f7b'], veic: ['car', '#22e6ff'], armas: ['crosshair', '#ffb000'] };
const reqIc = (r) => RIC[r.k] || (() => { const k = [].concat(r.p.c)[0], c = A.CATS.find((x) => x.k === k); return c ? [c.i, c.c] : ['target', '#9fe8ff']; })();
const REST = { billy: 5, andy: 5, reg: 10, gar: 8, gangs9: 9, drone14: 14, acoes: 500, randy: 16, cem: 35 };       // contadores que só os troféus usam
const FATOS = [
  ['circle-check', 'Nada se perde', 'Nenhum troféu é perdível: dá para fazer tudo depois da história, num jogo só.'],
  ['circle-alert', 'Nada de trapaça', 'Usar código desliga os troféus. Já a dificuldade não muda nada: pode jogar no fácil.'],
  ['download', 'Salve à mão', 'São 15 espaços, e missão não dá para repetir. Guarde um save antes das coisas difíceis.'],
  ['clock', 'Quanto tempo leva', 'Umas 200 horas: 60 a 80 de história e o resto nos 100%. Até 21 de dezembro, só 0,38% dos jogadores de PlayStation que o Exophase acompanha tinham platinado.'],
  ['gamepad-2', 'No Xbox', 'As conquistas são as mesmas e somam 1.000 G. Lá não existe platina, mas aqui no mapa você ganha a sua do mesmo jeito.'],
];

// ================================================================ o que a pessoa marcou
function clean(o) {
  const s = { t: {}, r: {}, s: {}, a: {}, pt: 0, nm: '', sp: 0, hide: 0 };
  if (!o || typeof o !== 'object') return s;
  const lim = Date.now() + 864e5;
  if (o.t && typeof o.t === 'object') for (const k in o.t) { const n = +k, t = +o.t[k]; if (TN.has(n) && t > 0 && t < lim) s.t[n] = t; }
  if (o.r && typeof o.r === 'object') for (const k in o.r) { const v = Math.round(+o.r[k]); if ((RK.has(k) || k in REST) && v && Math.abs(v) < 1e4) s.r[k] = v; }
  if (o.s && typeof o.s === 'object') for (const k in SUB) if (Array.isArray(o.s[k])) s.s[k] = [...new Set(o.s[k].filter((x) => Number.isInteger(x) && x >= 0 && x < SUB[k].it.length))];
  if (o.a && typeof o.a === 'object') for (const k in o.a) if (TN.has(+k)) s.a[k] = 1;
  const pt = +o.pt; if (pt >= LAUNCH && pt < lim) s.pt = pt;
  if (typeof o.nm === 'string') s.nm = o.nm.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24);
  s.sp = o.sp ? 1 : 0; s.hide = o.hide ? 1 : 0;
  if (T.some((t) => t.n !== 1 && !s.t[t.n])) delete s.t[1]; else if (!s.t[1]) s.t[1] = s.pt || Date.now();
  if (s.t[1] && !s.pt) s.pt = s.t[1];
  return s;
}
let S = clean(store.get(KEY, null));
function save(later) { store.set(KEY, S); if (later) setTimeout(refresh, 260); else refresh(); document.dispatchEvent(new CustomEvent('leonida:plat')); }
const have = (n) => !!S.t[n];
const count = () => Object.keys(S.t).length;
const plat = () => (have(1) ? S.pt || S.t[1] : 0);
const meName = () => S.nm || (A.eu ? A.eu().nome : '');

// ---- pinos do mapa de cada troféu ou requisito
const catK = (i) => A.CATS[A.PC[i]].k;
const typeOf = (i) => { const t = A.REC[i][4]; return t >= 0 ? A.STR[t] : ''; };
const descOf = (i) => { const d = A.REC[i][6]; return typeof d === 'string' ? d : ''; };
function pins(p) {
  if (!p) return [];
  if (p.$) return p.$;
  const out = [], seen = new Set(), cats = p.c ? [].concat(p.c) : [];
  for (const id of p.ids || []) { const i = A.IDX.get(id); if (i != null && !seen.has(i)) { seen.add(i); out.push(i); } }
  if (cats.length) for (let i = 0; i < A.N; i++) {
    if (seen.has(i) || !cats.includes(catK(i)) || (p.t && !p.t.includes(typeOf(i))) || (p.r && !p.r.test(A.nameOf(i))) || (p.d && !p.d.test(descOf(i)))) continue;
    out.push(i);
  }
  p.$set = new Set(out);
  return p.$ = out;
}
const isDone = (i) => !!(A.PF[i] & 128);
const got = (p) => { let n = 0; for (const i of pins(p)) if (isDone(i)) n++; return n; };
// grupos fechados (conjunto de cartas, naufrágio do Kenton, playlist): conta o grupo só quando tudo dele foi marcado
function groups(key, p, nameOfGroup) {
  const all = new Map(), mine = new Map();
  for (const i of pins(p)) {
    const g = nameOfGroup(i); if (!g) continue;
    const nm = A.nameOf(i);
    if (!all.has(g)) { all.set(g, new Set()); mine.set(g, new Set()); }
    all.get(g).add(nm); if (isDone(i)) mine.get(g).add(nm);
  }
  let n = 0; for (const [g, set] of all) if (mine.get(g).size >= set.size) n++;
  return n;
}
const WRECK = /\((Nuestra Señora de la Noche|Bobcat Dive Site|Urca de Cinco Torres|Nuestra Señora Lujuriosa|Urca de Santa Sierra|Belpoint Strait|Nuestra Señora de la Ética Laxa)\)\s*$/;
const AUTO = {
  hist: () => (have(7) ? 1 : 0), notas: () => (have(52) ? 1 : 0), veics: () => (ganho('r') + ganho('m') >= 2e5 ? 1 : 0),
  kenton: () => groups('kenton', RK.get('kenton').p, (i) => { const m = WRECK.exec(A.nameOf(i)); return m && m[1]; }),
  cartas: () => groups('cartas', RK.get('cartas').p, (i) => { const t = typeOf(i); return t === 'Cartão colecionável' ? '' : t; }),
  play: () => groups('play', RK.get('play').p, (i) => A.nameOf(i).replace(/\s+\d+$/, '')),
  medit: () => 2 * got(RK.get('medit').p),
  estilos: () => { const c = {}; for (const i of pins(RK.get('estilos').p)) if (isDone(i)) { const t = typeOf(i); c[t] = (c[t] || 0) + 1; } return Math.min(13, c['Estilo de revista do Jason'] || 0) + Math.min(15, c['Estilo de revista da Lucia'] || 0) + Math.min(17, c['Revista de tatuagens'] || 0) + Math.min(34, c['Relógio de luxo'] || 0); },
  drone14: () => { const s = new Set(); for (const i of pins(RK.get('drones').p)) if (isDone(i)) s.add(Math.floor((+A.REC[i][9].slice(-3) - 1) / 3)); return s.size; },
  reg: () => (A.garage ? A.garage.size : 0),
  randy: () => cars('r').filter((i) => qOf(i).n <= 16 && isDone(i)).length,
  cem: () => RQ.filter((r) => reqOk(r)).length,
};
for (const k of ['gangues', 'bancos', 'payday', 'smash', 'lojas', 'waink', 'sub', 'flam', 'corridas', 'fina', 'cestas', 'drones', 'acro', 'bret']) AUTO[k] = () => got(RK.get(k).p);
let memo = new Map();
const totOf = (k) => (RK.has(k) ? RK.get(k).tot || 1 : REST[k]);
function auto(k) { if (!AUTO[k] || !A.ready) return 0; if (!memo.has(k)) memo.set(k, clamp(AUTO[k](), 0, totOf(k))); return memo.get(k); }
const val = (k) => clamp(auto(k) + (S.r[k] | 0), 0, totOf(k));
function setVal(k, v) { const d = clamp(Math.round(v) || 0, 0, totOf(k)) - auto(k); if (d) S.r[k] = d; else delete S.r[k]; memo.delete('cem'); }
const reqOk = (r) => have(14) || val(r.k) >= (r.need || 1);
const subHas = (k, j) => { const it = SUB[k].it[j]; if ((S.s[k] || []).includes(j)) return true; if (!Array.isArray(it)) return false; const i = A.IDX.get(it[1]); return i != null && isDone(i); };
const subN = (k) => SUB[k].it.reduce((n, _, j) => n + (subHas(k, j) ? 1 : 0), 0);

// ---- carros pedidos
const qOf = (i) => { const x = A.REC[i][15]; return x && x.q ? x.q : null; };
const payOf = (i) => { const x = A.REC[i][15]; return x && x.v ? x.v[0] || 0 : 0; };
const LOJA = { r: 'fence-009', m: 'fence-007' };
const carsC = {};
function cars(w) {
  if (!A.ready) return [];
  if (!carsC[w]) { carsC[w] = []; for (let i = 0; i < A.N; i++) { const q = qOf(i); if (q && q.w === w) carsC[w].push(i); } carsC[w].sort((a, b) => qOf(a).n - qOf(b).n); }
  return carsC[w];
}
const ganho = (w) => cars(w).reduce((s, i) => s + (isDone(i) ? payOf(i) : 0), 0);
const RASTRO = { n: ['Não tem', 'ok'], s: ['Normal', 'md'], a: ['Avançado', 'hi'], v: ['Varia', 'md'] };
const carName = (i) => A.nameOf(i).replace(/\s*\(pedido do [^)]+\)\s*$/, '');
// outros lugares do mapa onde o mesmo modelo aparece parado (o Randy aceita qualquer um igual)
function alsoAt(i) {
  const q = qOf(i), out = [];
  if (q.a) for (const id of q.a) { const j = A.IDX.get(id); if (j != null) out.push(j); }
  if (q.m) for (let j = 0; j < A.N; j++) if (catK(j) === 'carro' && A.REC[j][9].startsWith('vehicle-spawn') && A.nameOf(j).toLowerCase().includes(q.m)) out.push(j);
  return out;
}

// ================================================================ ganhar um troféu
let pend = null;                        // o que acabou de ser marcado, para dar para desfazer (e só depois contar para os amigos)
function award(list) {
  const fresh = list.filter((n) => n !== 1 && !have(n));
  if (!fresh.length) return;
  const now = Date.now(), r0 = Object.assign({}, S.r);
  for (const n of fresh) {
    S.t[n] = now; delete S.a[n];
    const t = TN.get(n);
    if (t.c && t.c[0] !== 'cem' && t.c[0] !== 'randy' && val(t.c[0]) < t.c[1]) setVal(t.c[0], t.c[1]);      // quem ganhou o troféu já bateu a meta
  }
  const all = T.every((t) => t.n === 1 || have(t.n));
  if (all) { S.t[1] = now; if (!S.pt) S.pt = now; }
  memo.clear();
  if (openEt) for (const k of [...openEt]) if (T.every((t) => t.et !== k || have(t.n))) { openEt.delete(k); const nx = next(); if (nx) openEt.add(nx.et); }
  flushFeed();
  pend = { list: fresh, plat: all };
  pend.t = setTimeout(flushFeed, 7000);
  save();
  if (all) { flushFeed(); festa(); } else unlockFx(fresh, r0);
}
function flushFeed() {
  if (!pend) return;
  clearTimeout(pend.t);
  const { list, plat: p } = pend; pend = null;
  if (typeof A.pushFeed !== 'function') return;
  const left = list.filter(have);
  if (left.length === 1) A.pushFeed({ y: 'tf', i: left[0] }); else if (left.length > 1) A.pushFeed({ y: 'tn', n: left.length });
  if (p && have(1)) A.pushFeed({ y: 'tp' });
}
function drop(list) {
  for (const n of list) delete S.t[n];
  delete S.t[1];
  memo.clear();
  if (pend) { clearTimeout(pend.t); pend = null; }
  save();
}
let fxEl = null;
function fxPill(g, on, small, big, em, btn, act, ms) {
  if (fxEl) fxEl.remove();
  const el = fxEl = document.createElement('div');
  el.id = 'trofFx'; el.className = 'g' + g; el.setAttribute('role', 'status');
  el.innerHTML = `<span class="cp">${tro(g, on)}<i></i></span><span class="tx"><small>${esc(small)}</small><b>${esc(big)}</b><em>${esc(em)}</em></span><button type="button"${on ? '' : ' class="go"'}>${btn}</button>`;
  document.body.appendChild(el);
  const bye = () => { if (fxEl !== el) return; el.classList.add('out'); setTimeout(() => { el.remove(); if (fxEl === el) fxEl = null; }, REDUCED ? 0 : 320); };
  el.querySelector('button').onclick = () => { bye(); act(); };
  setTimeout(bye, ms);
}
function unlockFx(list, r0) {
  const one = list.length === 1 ? TN.get(list[0]) : null, best = one || list.map((n) => TN.get(n)).sort((a, b) => 'OPB'.indexOf(a.g) - 'OPB'.indexOf(b.g))[0], g = best.g;
  fxPill(g, true, one ? 'Troféu de ' + GR[g][0] + ' conquistado' : 'Troféus conquistados', one ? one.nome : list.length + ' de uma vez', `${count()} de ${TOTAL}`, 'Desfazer', () => { S.r = r0; drop(list); A.toast('Desfeito'); }, 5200);
  if (!REDUCED) setTimeout(() => A.confetti(innerWidth / 2, 86, { n: g === 'O' ? 90 : g === 'P' ? 56 : 34, power: g === 'O' ? 9 : 7, angle: Math.PI / 2, spread: Math.PI * 1.5, colors: g === 'O' ? ['#ffd23f', '#fff3b0', '#ff8c42'] : g === 'P' ? ['#ffffff', '#c3cbe4', '#9fe8ff'] : ['#ffa46b', '#ffd0a6', '#ff2a6d'] }), 260);
}

// ================================================================ a festa da platina
let festaEl = null;
function festa() {
  if (festaEl) return;
  if (fxEl) { fxEl.remove(); fxEl = null; }
  A.hideToast();
  const el = festaEl = document.createElement('div'), nm = meName();
  el.id = 'platFx'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'pfT');
  el.innerHTML = `<div class="in"><div class="cup"><span class="rays"></span><span class="halo"></span>${tro('L')}<i class="sp a"></i><i class="sp b"></i><i class="sp c"></i></div>
    <div class="script" aria-hidden="true">você conseguiu</div><h2 id="pfT">PLATINA</h2>
    <p class="who">${esc(nm || 'Vice City cobra caro!')}</p>
    <p class="sub">55 de 55 troféus de GTA 6 · ${dataBr(plat() || Date.now())}</p>
    ${nm ? '' : '<label class="nm"><span>Seu nome na placa</span><input maxlength="24" placeholder="Como a galera te chama" autocomplete="nickname" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done"></label>'}
    <div class="acts"><button class="act primary" data-f="share">${icon('share-2')}Mandar para os amigos</button><button class="act" data-f="ok">${icon('check')}Pôr no começo do site</button></div></div>`;
  const cena = document.querySelector('#load svg.scene'); if (cena) { const c = cena.cloneNode(true); c.setAttribute('class', 'cena'); el.prepend(c); }
  document.body.appendChild(el);
  const frente = (z) => { const c = document.getElementById('fxCanvas'); if (c) c.style.zIndex = z; }; // o confete passa na frente da festa
  const burst = (x, y, n) => { A.confetti(innerWidth * x, innerHeight * y, { n, power: 12, colors: ['#ffffff', '#9fe8ff', '#7db4ff', '#a48bff', '#ff2a6d', '#ffd23f'] }); frente(75); };
  if (!REDUCED) [[0.5, 0.42, 90, 500], [0.2, 0.55, 50, 1000], [0.8, 0.55, 50, 1250], [0.5, 0.36, 80, 2000]].forEach(([x, y, n, ms]) => setTimeout(() => { if (festaEl === el) burst(x, y, n); }, ms));
  const inp = el.querySelector('input');
  const keep = () => { if (inp && inp.value.trim()) { S.nm = inp.value.replace(/[<>]/g, '').trim().slice(0, 24); save(); } };
  if (inp) inp.addEventListener('change', keep);
  const bye = () => { if (festaEl !== el) return; keep(); festaEl = null; el.classList.add('out'); setTimeout(() => { el.remove(); if (!festaEl) frente(''); }, REDUCED ? 0 : 380); renderTop(true); };
  el.addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]'); if (!b) return;
    keep();
    if (b.dataset.f === 'share') sharePlat(); else { bye(); close(); if (A.mask) A.clearMask(); }
  });
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); bye(); }
    if (e.key === 'Tab') { const f = [...el.querySelectorAll('input,button')], k = f.indexOf(document.activeElement); e.preventDefault(); f[(k + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); }
  });
  el.tabIndex = -1; el.focus({ preventScroll: true });
}
const sharePlat = () => { if (A.shareCard) A.shareCard('platina'); };

// ================================================================ no mapa
let hunt = null;
A.platHunt = () => hunt;
// “Ver todos no mapa” dos carros: o número da lista em cima de cada pino (os que ficam juntos dividem a mesma plaquinha)
let nums = null, placas = [];
const NF = '12.5px Righteous, Archivo, sans-serif';
A.addLayer({
  obstacles(obst, L) {
    placas = [];
    if (!nums || !A.mask) return;
    const g = medidor(), m = new Map(), bols = L.mode === 0 ? L.items.filter((q) => q[0].n > 1) : [];
    for (const [i, t] of nums.l) {
      if (!A.VIS[i]) continue;
      const X = A.PX[i], Y = A.PY[i], b = bols.find(([c]) => X >= c.x0 && X <= c.x1 && Y >= c.y0 && Y <= c.y1);
      const [x, y] = b ? [b[1], b[2]] : A.pinAt(i), k = b ? 'b' + b[1] : 'p' + i;
      if (x < -30 || x > A.W + 30 || y < -30 || y > A.H + 30) continue;
      if (!m.has(k)) m.set(k, { x, y, r: b ? 15 : 13, t: [] });
      m.get(k).t.push([t, isDone(i), i]);
    }
    // em cima da bolinha; se já houver outra plaquinha ali, embaixo ou do lado
    const cheio = [...m.values()].map((p) => [p.x - p.r, p.y - p.r, p.x + p.r, p.y + p.r]), bate = (a) => cheio.some((b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]);
    for (const p of [...m.values()].sort((a, b) => a.t.length - b.t.length || a.y - b.y)) {
      const ws = p.t.map((q) => g.measureText(q[0]).width), w = ws.reduce((a, v) => a + v, 0) + (ws.length - 1) * 11 + 13, d = p.r + 13;
      const cx = clamp(p.x, w / 2 + 4, Math.max(w / 2 + 4, A.W - w / 2 - 4)), lug = [[cx, p.y - d], [cx, p.y + d], [p.x + p.r + 3 + w / 2, p.y], [p.x - p.r - 3 - w / 2, p.y]];
      const cx2 = lug.map(([x, y]) => [x - w / 2, y - 10, x + w / 2, y + 10]), k = Math.max(0, cx2.findIndex((a) => !bate(a)));
      cheio.push(cx2[k]); obst.push(cx2[k]); placas.push({ x: lug[k][0], y: lug[k][1], w, ws, t: p.t });
    }
  },
  // tocar em um número abre aquele carro, mesmo com vários na mesma bolinha
  over(g, now, hits) {
    if (!placas.length || !nums || !A.mask) return;
    g.save(); g.font = NF; g.textBaseline = 'middle'; g.textAlign = 'left';
    for (const p of placas) {
      const all = p.t.every((q) => q[1]);
      g.beginPath(); if (g.roundRect) g.roundRect(p.x - p.w / 2, p.y - 10, p.w, 20, 10); else g.rect(p.x - p.w / 2, p.y - 10, p.w, 20);
      g.fillStyle = all ? '#2dffb4' : '#ffa46b'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#12061f'; g.stroke();
      g.fillStyle = '#12061f';
      let x = p.x - p.w / 2 + 6.5;
      p.t.forEach((q, k) => { if (k) { g.globalAlpha = 0.55; g.fillText('·', x + 3.5, p.y); g.globalAlpha = 1; x += 11; } g.globalAlpha = q[1] && !all ? 0.42 : 1; g.fillText(q[0], x, p.y + 0.5); g.globalAlpha = 1; hits.push([x + p.ws[k] / 2, p.y, 8, 0, q[2]]); x += p.ws[k]; });
    }
    g.restore();
  },
});
let med = null;
function medidor() { if (!med) med = document.createElement('canvas').getContext('2d'); med.font = NF; return med; }
const SPOILER = 'Esses lugares são de um capítulo mais para a frente (modo sem spoiler ligado em Opções).';
function showOn(l0, nome, carros) {
  const list = l0.filter((i) => A.chapOk(i));
  if (!list.length) { A.toast(l0.length ? SPOILER : 'Esse não tem lugar marcado no mapa.'); return; }
  if (list.length === 1) { leave(''); A.select(list[0]); return; }
  const m = new Uint8Array(A.N); let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const i of list) { m[i] = 1; x0 = Math.min(x0, A.PX[i]); x1 = Math.max(x1, A.PX[i]); y0 = Math.min(y0, A.PY[i]); y1 = Math.max(y1, A.PY[i]); }
  leave(nome);
  A.setMask(m, nome); A.fitBox(x0, y0, x1, y1, undefined, carros ? 26 : 0);
}
const ROTA = 40;
function routeOn(list, nome) {
  const falta = list.filter((i) => !isDone(i)), left = falta.filter((i) => A.chapOk(i));
  if (!left.length) { A.toast(falta.length ? SPOILER : 'Você já marcou todos esses no mapa.'); return; }
  const here = A.onde ? A.onde() : null, x = here ? here.x : A.view.cx, y = here ? here.y : A.view.cy;
  const near = left.map((i) => [Math.hypot(A.PX[i] - x, A.PY[i] - y), i]).sort((a, b) => a[0] - b[0]).slice(0, ROTA).map((r) => r[1]);
  leave('Rota: ' + nome);
  hunt = { id: 'plat', nome, ids: near.map((i) => A.REC[i][9]), label: 'Rota: ' + nome };
  A.showHunt(hunt, true);
  A.toast(left.length > ROTA ? `Rota com os ${ROTA} mais perto ${here ? 'de você' : 'daqui'}. Abra um pino e toque em “Próxima da rota”.` : `Rota com ${near.length} parada${near.length === 1 ? '' : 's'}. Abra um pino e toque em “Próxima da rota”.`);
}

// ================================================================ painel
const sheet = $('plat'), body = $('platBody');
// dois painéis na mesma folha, cada um com a sua ficha no topo do mapa: a Platina e os carros do Randy e do Moses
const ABAS = { plat: [['t', 'Troféus'], ['c', '100%']], ped: [['r', 'Randy', 'car'], ['m', 'Moses', 'car']] };
let tab = 't', open = '', openEt = null, skip = 0, anim = true, arm = '';
let novo = '', pop = '';                // o que acabou de abrir e o que acabou de ser marcado: só isso se mexe ao redesenhar
const last = {}; let bk = null;         // onde a pessoa estava em cada painel, e ao sair para o mapa (para o “Voltar”)
const GRUPO = { plat: ['t', 'c'], ped: ['r', 'm'] };
const painel = (k = tab) => (GRUPO.ped.includes(k) ? 'ped' : 'plat');
const guarda = () => { last[painel()] = { tab, open, y: body.scrollTop }; };
function openPlat(to) {
  if (!A.ready) return;
  let y = 0;
  if (sheet.classList.contains('open')) guarda();
  if (GRUPO[to]) {                      // pelas fichas do topo: continua de onde parou
    if (last[to]) ({ tab, open, y } = last[to]); else { tab = GRUPO[to][0]; open = ''; }
    to = '';
  } else if (to === 'volta') { if (bk) ({ tab, open, y } = bk); to = ''; } else if (to) goTo(to);
  A.closeOthers('plat'); A.hideToast();
  store.set('leonida:viuplat', 1);
  anim = !y; memo.clear();
  sheet.classList.add('open'); sheet.setAttribute('aria-hidden', 'false');
  render();
  body.scrollTop = y;
  if (to) reveal();
  A.syncSheetClass();
}
function goTo(to) {
  if (to === 'c' || to === 'r' || to === 'm' || to === 't') { tab = to; open = ''; return; }
  open = to;
  if (to[0] === 't') { tab = 't'; const t = TN.get(+to.slice(1)); openEt = new Set([t.et]); } else if (to[0] === 'k') tab = 'c';
  else if (to[0] === 'v') { const i = A.IDX.get(to.slice(2)); tab = i != null && qOf(i) ? qOf(i).w : 'r'; }
}
function reveal() { const el = body.querySelector('[data-o="' + CSS.escape(open) + '"]'); if (el) { const y = el.getBoundingClientRect().top - body.getBoundingClientRect().top; body.scrollTop += y - 70; } }
function close() {
  if (!sheet.classList.contains('open')) return;
  guarda();
  sheet.classList.remove('open'); sheet.setAttribute('aria-hidden', 'true');
  A.syncSheetClass();
}
// saindo para o mapa: guarda o lugar da lista, e o mapa mostra um “Voltar” ao lado do filtro
function leave(label) { bk = { label, tab, open, y: body.scrollTop }; A.hideToast(); close(); }
A.platLeave = () => { bk = null; };          // a rota pedida pelo cartão de um item não tem lista para onde voltar
A.platBack = (label) => (bk && bk.label === label ? (painel(bk.tab) === 'ped' ? 'Lista' : 'Platina') : '');
document.addEventListener('leonida:mask', (e) => { const l = e.detail && e.detail.label; if (bk && bk.label !== l) bk = null; if (nums && nums.label !== l) { nums = null; A.requestDraw(); } });
A.openPlat = openPlat;
A.addSheet('plat', sheet, close);
$('platClose').onclick = close;
{
  const h = $('platGrab'); let y0 = null, dy = 0;
  h.addEventListener('pointerdown', (e) => { y0 = e.clientY; dy = 0; h.setPointerCapture(e.pointerId); sheet.style.transition = 'none'; });
  h.addEventListener('pointermove', (e) => { if (y0 == null) return; dy = Math.max(0, e.clientY - y0); sheet.style.transform = `translateY(${dy}px)`; });
  const up = () => { if (y0 == null) return; y0 = null; sheet.style.transition = ''; sheet.style.transform = ''; if (dy > 70) close(); };
  h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
}
const bar = (v, need, cls = '', key = '') => `<div class="pt ${cls}"${key ? ` data-b="${key}"` : ''}><i style="width:${clamp((100 * v) / need, 0, 100).toFixed(1)}%"></i></div>`;
// botões em duas colunas iguais; se sobrar um, o principal ocupa a linha toda
const acts = (l) => { const x = l.filter(Boolean); return x.length ? `<div class="acts g2${x.length % 2 ? ' odd' : ''}">${x.join('')}</div>` : ''; };
const nomeT = (t) => (A.prefs.chap && A.prefs.chap < 7 && t.h && t.et > A.prefs.chap && !have(t.n) ? 'Troféu da história' : t.nome);
const next = () => { const left = T.filter((t) => !have(t.n) && t.n !== 1); return left.length ? left[skip % left.length] : null; };

function render() {
  if (!sheet.classList.contains('open')) return;
  const antes = medidas();
  const pn = painel(), cs = (w) => { const l = cars(w).filter((i) => w === 'm' || qOf(i).n <= 16); return `${l.filter(isDone).length}/${l.length}`; };
  const conta = { t: () => `${count()}/${TOTAL}`, c: () => `${RQ.filter(reqOk).length}/${RQ.length}`, r: () => cs('r'), m: () => cs('m') };
  sheet.classList.toggle('ped', pn === 'ped'); sheet.setAttribute('aria-label', pn === 'ped' ? 'Carros do Randy e do Moses' : 'Rota da platina');
  $('platTabs').innerHTML = ABAS[pn].map(([k, n, ic]) => `<button class="tab" role="tab" data-k="${k}" aria-selected="${k === tab}"${ic ? ` aria-label="Carros do ${n}"` : ''}>${ic ? icon(ic) : ''}${n}<small>${conta[k]()}</small></button>`).join('');
  $('platTit').firstChild.nodeValue = pn === 'ped' ? 'Randy e Moses' : tab === 'c' ? 'Os 100%' : 'Rota da platina';
  $('platSub').textContent = pn === 'ped' ? 'Os carros que eles pedem e onde achar' : tab === 'c' ? 'Os 35 requisitos que o jogo pede' : plat() ? 'Completa: 55 de 55 troféus' : `${count()} de ${TOTAL} troféus na mão`;
  const fotos = new Map();
  if (!anim) for (const im of body.querySelectorAll('img.shot')) if (im.complete && im.naturalWidth) { if (!fotos.has(im.src)) fotos.set(im.src, []); fotos.get(im.src).push(im); }
  body.innerHTML = tab === 't' ? tabTrofeus() : tab === 'c' ? tabCem() : tabCarros(tab);
  if (fotos.size) for (const im of body.querySelectorAll('img.shot')) { const l = fotos.get(im.src), v = l && l.shift(); if (v) { v.alt = im.alt; im.replaceWith(v); } }
  body.classList.toggle('calmo', !anim);
  A.wireShots(body);
  body.classList.toggle('stag', anim && !REDUCED);
  if (anim) [...body.children].forEach((el, k) => el.style.setProperty('--i', Math.min(k, 9)));
  mexe(antes);
  anim = false; novo = ''; pop = '';
}
// o que mudou desde o último desenho anda até o valor novo: barras, anel, sol e o número grande
function medidas() {
  if (REDUCED || anim || !body.animate) return null;
  const m = { tab: body.dataset.tab, b: new Map(), n: 0 };
  for (const el of body.querySelectorAll('[data-b]')) m.b.set(el.dataset.b, el.firstChild.style.width);
  const h = body.querySelector('[data-n0]'); if (h) m.n = +h.dataset.n0;
  return m;
}
function mexe(a) {
  body.dataset.tab = tab;
  if (!a || a.tab !== tab) return;
  const op = { duration: 700, easing: 'cubic-bezier(.2,.9,.25,1)' };
  for (const el of body.querySelectorAll('[data-b]')) { const w0 = a.b.get(el.dataset.b), w1 = el.firstChild.style.width; if (w0 && w0 !== w1) el.firstChild.animate([{ width: w0 }, { width: w1 }], op); }
  const h = body.querySelector('[data-n0]'), n1 = h ? +h.dataset.n0 : 0;
  if (!h || n1 === a.n) return;
  const n0 = a.n, t0 = performance.now(), arc = body.querySelector('.ring .arc'), sol = body.querySelector('.ring .sol');
  if (arc) arc.animate([{ strokeDasharray: arcOf(n0) }, { strokeDasharray: arcOf(n1) }], op);
  if (sol) sol.animate([{ transform: `translateY(${solY(n0) - solY(n1)}px)` }, { transform: 'none' }], op);
  const step = (now) => { if (!h.isConnected) return; const t = clamp((now - t0) / 480, 0, 1); h.textContent = Math.round(n0 + (n1 - n0) * (1 - (1 - t) ** 3)); if (t < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}
// ---- aba Troféus
const ARC = 2 * Math.PI * 46;
const arcOf = (n) => `${((ARC * n) / TOTAL).toFixed(1)}px ${ARC.toFixed(1)}px`;
const solY = (n) => 100 - 50 * Math.min(1, n / TOTAL);
function solRing(n) {
  const y = solY(n), faixa = (d, h) => `<path d="M20 ${(y + d).toFixed(1)}h64v${h}H20z"/>`;
  return `<svg class="ring" viewBox="0 0 104 104" aria-hidden="true"><clipPath id="prC"><circle cx="52" cy="52" r="41"/></clipPath><clipPath id="prH"><path d="M0 0h104v75H0z"/></clipPath>
    <g clip-path="url(#prC)"><path d="M0 0h104v104H0z" fill="url(#prSky)"/><g fill="#fff"><circle cx="32" cy="27" r=".9"/><circle cx="70" cy="22" r=".8"/><circle cx="80" cy="40" r=".7"/><circle cx="24" cy="46" r=".7"/></g>
      <g clip-path="url(#prH)"><g class="sol"><circle cx="52" cy="${y.toFixed(1)}" r="29" fill="url(#vcSun)"/><g fill="#4a1a66">${faixa(5, 1.6)}${faixa(11, 2.4)}${faixa(17, 3.2)}${faixa(23, 4)}</g></g></g>
      <path d="M0 75h104v29H0z" fill="#1c0a3c"/><path d="M0 75h104M0 80.500h104M0 88h104M52 75v29M52 75 28 104M52 75l24 29M52 75-6 104M52 75l58 29" fill="none" stroke="#ff2a6d" stroke-opacity=".6" stroke-width=".9"/></g>
    <circle cx="52" cy="52" r="46" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="6.500"/>${n ? `<circle class="arc" cx="52" cy="52" r="46" fill="none" stroke="url(#tgL)" stroke-width="6.500" stroke-linecap="round" style="stroke-dasharray:${arcOf(n)}" transform="rotate(-90 52 52)"/>` : ''}</svg>`;
}
function heroHtml() {
  const n = count(), p = plat(), gs = { B: 0, P: 0, O: 0, L: 0 };
  for (const t of T) if (have(t.n)) gs[t.g]++;
  const grades = ['L', 'O', 'P', 'B'].map((g) => `<span class="g${g}${gs[g] === GT[g] ? ' full' : ''}" title="${GR[g][2]}">${tro(g, gs[g] > 0)}<b>${gs[g]}</b><small>/${GT[g]}</small></span>`).join('');
  if (p) return `<div class="phero won"><svg class="palms" viewBox="0 0 150 120" aria-hidden="true"><use href="#vcPalm" x="8" y="22" width="68" height="106"/><use href="#vcPalm" x="70" y="0" width="82" height="128"/></svg><div class="pcup"><span class="halo"></span>${tro('L')}</div><div class="tx"><small>Platina conquistada</small><h3>${esc(meName() || 'GTA 6')}</h3><p>${dataBr(p)} · 55 de 55 troféus</p></div>
      ${acts([`<button class="act primary" data-p="share">${icon('share-2')}Mandar para os amigos</button>`, `<button class="act" data-p="festa">${icon('sparkles')}Ver a festa</button>`, `<button class="act" data-p="link">${icon('link')}Mandar a rota</button>`])}
      <details class="padj"><summary>${icon('pencil')}Ajustar a placa</summary><label><span>Nome na placa</span><input data-in="nm" maxlength="24" value="${esc(S.nm || meName())}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"></label>
        <label><span>Dia da platina</span><input data-in="pt" type="date" min="2026-11-19" max="${isoDay(Date.now())}" value="${isoDay(p)}"></label>
        <label class="sw1"><input data-in="hide" type="checkbox"${S.hide ? '' : ' checked'}><span>Mostrar no começo do site</span></label></details></div>`;
  return `<div class="phero"><div class="pcup">${solRing(n)}${tro('L', false, '', 'rgba(18,6,31,.5)')}</div><div class="tx"><h3><b data-n0="${n}">${n}</b> de ${TOTAL}</h3><p>${n ? `Faltam ${TOTAL - n} para a platina` : 'Marque os troféus que você já ganhou e siga a rota'}</p></div><div class="pgr">${grades}</div></div>`;
}
const isoDay = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function muralHtml() {
  const ps = A.platAmigos ? A.platAmigos() : [];
  if (ps.length < 2) return '';
  ps.sort((a, b) => (b.pt ? 1 : 0) - (a.pt ? 1 : 0) || (a.pt && b.pt ? a.pt - b.pt : 0) || b.n - a.n);
  return `<div class="grp"><h3>Corrida da platina</h3><span class="gnote" style="margin:0">seus amigos</span></div><div class="pmur">${ps.slice(0, 8).map((p, k) => `<div class="pm${p.me ? ' me' : ''}${p.pt ? ' won' : ''}"><span class="k">${k + 1}º</span>${p.ava}<span class="tx"><b>${esc(p.nome)}${p.me ? ' (você)' : ''}</b>${p.pt ? `<span>Platinou em ${dataBr(p.pt)}</span>` : bar(p.n, TOTAL)}</span>${p.pt ? tro('L') : `<span class="num">${p.n}</span>`}</div>`).join('')}</div>`;
}
function whereBtns(p, key) {
  const l = pins(p); if (!l.length) return [];
  if (l.length === 1) return [`<button class="act" data-p="ir" data-i="${l[0]}">${icon('navigation')}Ir até lá</button>`, `<button class="act" data-p="pino" data-i="${l[0]}">${icon('map-pin')}Ver no mapa</button>`];
  return [`<button class="act" data-p="mapa" data-o="${key}">${icon('map')}Ver no mapa<small>${fmt(l.length)}</small></button>`, `<button class="act" data-p="rota" data-o="${key}">${icon('route')}Montar a rota</button>`];
}
function stepper(k, need) {
  const v = val(k), tot = totOf(k);
  return `<div class="pstep"><button type="button" data-p="dec" data-k="${k}" aria-label="Tirar um"${v <= 0 ? ' disabled' : ''}>${icon('minus')}</button><label><input data-in="n" data-k="${k}" inputmode="numeric" maxlength="4" value="${v}" aria-label="Quantos você já fez"><span>de ${fmt(need)}${tot > need ? ` <small>(existem ${fmt(tot)})</small>` : ''}</span></label><button type="button" data-p="inc" data-k="${k}" aria-label="Somar um"${v >= tot ? ' disabled' : ''}>${icon('plus')}</button></div>`;
}
const subHtml = (k) => `<div class="psub">${SUB[k].it.map((it, j) => { const on = subHas(k, j), nm = Array.isArray(it) ? it[0] : it, i = Array.isArray(it) ? A.IDX.get(it[1]) : null; return `<div class="${on ? 'on' : ''}"><button type="button" class="ck" data-p="sub" data-k="${k}" data-j="${j}" aria-pressed="${on}"><span>${on ? icon('check') : ''}</span>${esc(nm)}</button>${i != null ? `<button type="button" class="go" data-p="pino" data-i="${i}" aria-label="Ver ${esc(nm)} no mapa">${icon('map-pin')}</button>` : ''}</div>`; }).join('')}</div>`;
// o miolo de um troféu: o mesmo no cartão do próximo passo e na linha aberta
function troDetail(t) {
  const on = have(t.n), prog = t.c ? [val(t.c[0]), t.c[1]] : t.s ? [subN(t.s), SUB[t.s].need] : null;
  let h = `<p class="how">${esc(t.como)}</p>`;
  if (t.s && !on) h += subHtml(t.s);
  if (prog && !on && !t.s && t.c[0] !== 'cem' && t.c[0] !== 'randy') h += stepper(t.c[0], t.c[1]);
  if (prog && !on) h += bar(prog[0], prog[1], '', 'd' + t.n);
  if (t.d) h += `<p class="tip">${icon('lightbulb')}<span>${esc(t.d)}</span></p>`;
  if (t.h) h += S.sp ? `<p class="tip">${icon('flag')}<span>${esc(t.h)}</span></p>` : `<button type="button" class="spoil" data-p="spoil">${icon('eye')}Mostrar qual missão é (spoiler)</button>`;
  h += `<p class="meta"><span>${icon('key-round')}${esc(t.q)}</span><span>${icon('users')}${pct(t.r)} já têm</span>${nomeT(t) === t.nome ? `<span class="en">Em inglês: ${esc(t.en)}</span>` : ''}</p>`;
  const main = t.n === 1 ? '' : on ? `<button class="act" data-p="un" data-n="${t.n}">${icon('undo-2')}${arm === 'u' + t.n ? 'Toque de novo' : 'Desmarcar'}</button>` : `<button class="act primary" data-p="mark" data-n="${t.n}">${icon('trophy')}Consegui</button>`;
  return h + acts([main, t.tab && `<button class="act" data-p="tab" data-k="${t.tab}">${icon(t.tab === 'c' ? 'clipboard-list' : 'car')}${t.tab === 'c' ? 'Ver os 35' : 'Ver os carros'}</button>`, ...whereBtns(t.p, 't' + t.n)]);
}
function troRow(t) {
  const on = have(t.n), k = 't' + t.n, op = open === k;
  const prog = !on && t.c ? [val(t.c[0]), t.c[1]] : !on && t.s ? [subN(t.s), SUB[t.s].need] : null, hit = prog && prog[0] >= prog[1];
  return `<div class="tr g${t.g}${on ? ' on' : ''}${op ? ' op' : ''}${hit ? ' hit' : ''}${novo === k ? ' new' : ''}${pop === k ? ' pop' : ''}" data-o="${k}">
    <div class="th"><button type="button" class="tm" data-p="open" data-o="${k}" aria-expanded="${op}">${tro(t.g, on)}<span class="tx"><b>${esc(nomeT(t))}</b><span>${on ? 'Conquistado em ' + dataBr(S.t[t.n]) : op ? 'Troféu de ' + GR[t.g][0] : esc(t.como)}</span>${prog && prog[0] > 0 ? `<em>${hit ? 'Meta batida: já ganhou no jogo?' : fmt(prog[0]) + ' de ' + fmt(prog[1])}</em>${hit ? '' : bar(prog[0], prog[1], 'fina', 'l' + t.n)}` : ''}</span></button>
    ${t.n === 1 ? '' : `<button type="button" class="tk" data-p="${on ? 'un' : 'mark'}" data-n="${t.n}" aria-pressed="${on}" aria-label="${on ? 'Desmarcar' : 'Consegui'}: ${esc(t.nome)}">${arm === 'u' + t.n ? '?' : on ? icon('check') : ''}</button>`}</div>
    ${op ? `<div class="tb">${troDetail(t)}</div>` : ''}</div>`;
}
let nxWas = 0;
function tabTrofeus() {
  const nx = next();
  if (!openEt) openEt = new Set([nx ? nx.et : 7]);
  let h = heroHtml() + muralHtml();
  if (nx) h += `<div class="pnext g${nx.g}${nxWas && nxWas !== nx.n && !anim ? ' new' : ''}"><div class="lb"><span>Próximo passo</span><button type="button" data-p="skip">${icon('shuffle')}Ver outro</button></div><div class="nh">${tro(nx.g)}<div><h3>${esc(nomeT(nx))}</h3><p>${ET[nx.et - 1].t} · ${GR[nx.g][2].toLowerCase()}</p></div></div>${troDetail(nx)}</div>`;
  nxWas = nx ? nx.n : 0;
  if (!plat()) h += `<details class="pfat"><summary>${icon('info')}<span>Antes de começar<small>Nada se perde, sem trapaça, umas 200 horas</small></span>${icon('chevron-down')}</summary><ul>${FATOS.map(([i, t, d]) => `<li>${icon(i)}<span><b>${esc(t)}</b>${esc(d)}</span></li>`).join('')}</ul></details>`;
  const fst = T.find((t) => !have(t.n) && t.n !== 1), here = fst ? fst.et : 7;
  ET.forEach((e, k) => {
    const n = k + 1, l = T.filter((t) => t.et === n), d = l.filter((t) => have(t.n)).length, op = openEt.has(n), full = d === l.length, now = !full && n === here;
    h += `<section class="pet${op ? ' op' : ''}${full ? ' full' : ''}${now ? ' now' : ''}"><button type="button" class="eh" data-p="et" data-k="${n}" aria-expanded="${op}"><span class="nb">${full ? icon('check') : n}</span><span class="tx"><b>${esc(e.t)}</b><span>${now ? '<u>Você está aqui</u> · ' : ''}${esc(e.s)}</span>${d && !full ? bar(d, l.length, 'fina', 'e' + n) : ''}</span><span class="ct">${d}/${l.length}</span>${icon('chevron-down')}</button>
      ${op ? `<div class="eb${novo === 'e' + n ? ' new' : ''}"><p class="ed">${esc(e.d)}</p>${l.map(troRow).join('')}${d < l.length - (n === 7 ? 1 : 0) ? `<button type="button" class="mini all" data-p="all" data-k="${n}">${arm === 'e' + n ? 'Toque de novo para marcar todos' : 'Já fiz tudo desta etapa'}</button>` : ''}</div>` : ''}</section>`;
  });
  h += `${acts([plat() ? '' : `<button class="act" data-p="link">${icon('share-2')}Compartilhar esta rota</button>`, plat() ? '' : `<button class="act" data-p="tudo">${icon('trophy')}${arm === 'tudo' ? 'Marcar os 55?' : 'Já platinei'}</button>`, count() ? `<button class="act warn" data-p="zera">${icon('undo-2')}${arm === 'zera' ? 'Apagar mesmo?' : 'Zerar troféus'}</button>` : ''])}
    <p class="gnote">O mapa não lê a sua conta do PlayStation nem do Xbox: quem marca é você. Tudo fica neste aparelho e entra no backup do Perfil.</p>${fontes()}`;
  return h;
}
const FONTE = [['PowerPyx', 'https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/'], ['PowerPyx, 100%', 'https://www.powerpyx.com/gta-6-100-completion-checklist-guide/'], ['Push Square', 'https://www.pushsquare.com/guides/gta-6-trophy-guide-and-roadmap'], ['Exophase', 'https://www.exophase.com/game/grand-theft-auto-vi-psn/trophies/pt-BR/'], ['Critical Hits', 'https://criticalhits.com.br/dicas/gta-6-guia-da-platina/'], ['República DG', 'https://republicadg.com.br/gta-6-guia-trofeus-roteiro-platina/']];
const FONTEC = { r: [['PowerPyx', 'https://www.powerpyx.com/gta-6-randys-wish-list-car-locations-walkthrough/'], ['KeenGamer', 'https://www.keengamer.com/articles/guides/gta-6-all-randys-wish-list-car-locations-and-rewards/'], ['GTA Playbook', 'https://gtaplaybook.com/gta6/answers/randys-wish-list/'], ['games.gg', 'https://games.gg/grand-theft-auto-vi/guides/all-randys-car-locations-gta-6/'], ['6Cheats', 'https://www.6cheats.com/en/guides/gta-6-randy-wish-list-car-locations']], m: [['Glory Days', 'https://glorydays.gg/guides/moses-vehicle-list'], ['GTA 6 Game Base', 'https://gta6gamebase.com/en/gta-6-moses-vehicle-requests-locations-sultan-en/'], ['Atlas GTA 6', 'https://atlasgta6.com/vehicle-jobs/moses']] };
const linksOf = (l) => l.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join(', ');
const fontes = () => `<p class="gnote">Conferido em 22/12/2026 nos guias ${linksOf(FONTE)}. O jogo recebe atualizações: se algo mudou, vale o que aparece no console.</p>`;

// ---- aba 100%
function reqRow(r) {
  const v = val(r.k), ok = reqOk(r), k = 'k' + r.k, op = open === k, chk = !r.need, [ic, c] = reqIc(r);
  return `<div class="tr rq${ok ? ' on' : ''}${op ? ' op' : ''}${novo === k ? ' new' : ''}${pop === k ? ' pop' : ''}" data-o="${k}"><div class="th"><button type="button" class="tm" data-p="open" data-o="${k}" aria-expanded="${op}"><span class="badge" style="--c:${c}">${icon(ic)}</span><span class="tx"><b>${esc(r.nome)}</b>${chk ? '' : bar(ok ? r.need : v, r.need, '', 'r' + r.k)}</span>${chk ? '' : ok ? `<span class="tk st">${icon('check')}</span>` : `<span class="nm">${fmt(v)}<small>/${fmt(r.need)}</small></span>`}</button>
    ${chk ? `<button type="button" class="tk" data-p="chk" data-k="${r.k}" aria-pressed="${ok}" aria-label="Feito: ${esc(r.nome)}">${ok ? icon('check') : ''}</button>` : ''}</div>
    ${op ? `<div class="tb"><p class="how">${esc(r.dica)}</p>${chk ? '' : stepper(r.k, r.need)}${AUTO[r.k] && !chk ? `<p class="gnote">${icon('map-pin')} Já conta o que você marca no mapa. Use os botões para acertar.</p>` : ''}${acts([r.tab && `<button class="act" data-p="tab" data-k="${r.tab}">${icon('car')}Ver os carros</button>`, ...whereBtns(r.p, k)])}</div>` : ''}</div>`;
}
function tabCem() {
  const d = RQ.filter(reqOk).length, all = d === RQ.length;
  let h = `<div class="phero cem"><div class="tx"><h3><b data-n0="${d}">${d}</b> de 35</h3><p>${all ? (have(14) ? 'Troféu Longa estrada na mão. O resto é só passear.' : 'Tudo pronto: confira os 100% no jogo e marque o troféu.') : 'Os 35 valem o ouro Longa estrada'}</p></div>${tro('O', have(14))}${bar(d, 35, 'big', 'cem')}${all && !have(14) ? acts([`<button class="act primary" data-p="mark" data-n="14">${icon('trophy')}Consegui os 100%</button>`]) : ''}</div>`;
  const perto = RQ.filter((r) => r.need > 1 && !reqOk(r) && val(r.k) >= r.need * 0.3).sort((a, b) => val(b.k) / b.need - val(a.k) / a.need).slice(0, 3);
  if (perto.length) h += `<div class="grp"><h3>Mais perto de fechar</h3></div><div class="pperto n${perto.length}">${perto.map((r) => { const [ic, c] = reqIc(r); return `<button type="button" data-p="salta" data-o="k${r.k}"><span class="badge" style="--c:${c}">${icon(ic)}</span><b>${esc(r.nome)}</b><span>${r.need - val(r.k) === 1 ? 'Falta 1' : 'Faltam ' + fmt(r.need - val(r.k))}</span></button>`; }).join('')}</div>`;
  h += RG.map((g, k) => { const l = RQ.filter((r) => r.g === k), f = l.filter(reqOk).length; return `<div class="grp"><h3>${g}</h3><span class="gnote" style="margin:0">${f} de ${l.length}</span></div><div class="prq">${l.map(reqRow).join('')}</div>`; }).join('');
  return h + `<p class="gnote">Quando a meta é menor que o total, é porque o jogo não pede todos. Lista conferida em 22/12/2026 no guia de 100% da ${linksOf([FONTE[1]])}.</p>`;
}

// ---- abas dos carros
const QUEM = {
  r: { nome: 'Randy', q: 'Libera no capítulo 3, na missão Clonin’ Keys, Makin’ Gs. Ele pede 16 carros de luxo e depois liga para mais três serviços especiais.', loja: 'na Leonida Auto World, em Balsero',
    regras: ['O Randy dá a dica de um carro por vez, mas aceita qualquer um igual que você achar na rua: escaneie com o WAiNK e veja se aparece o ícone dele.', 'Quase todos têm rastreador avançado. Ande rápido: perto da loja o sinal some e a polícia perde você.', 'Carro batido paga menos; inteiro rende um bônus de até US$ 10 mil. O posto em frente à loja conserta.'],
    fim: 'No fim vem a missão Delivery Day: US$ 25 mil e o troféu Oferta e procura. O Randy ainda te dá um Tempesta exclusivo e uma garagem em Balsero.', extra: 'Alguns guias citam também o Cypher, o Neon e o Carbonizzare. Eles não estão entre os 16.' },
  m: { nome: 'Moses', q: 'Libera no capítulo 2. O Crawler é a missão Daily Driver; depois ele pede mais seis, um por vez e sempre nesta ordem.', loja: 'na oficina dele, em Port Gellhorn',
    regras: ['Tem que ser exatamente o veículo que ele pediu, no lugar que ele mandou.', 'Ele só aceita carro sem rastreador e recusa o que foi roubado perto demais da oficina.', 'Cada um tem preço fixo, com um bônus se chegar inteiro.'],
    fim: 'Depois do sexto, espere um ou dois dias do jogo: ele manda mensagem e deixa o Sultan dele de presente na garagem pequena, ao lado da oficina.', extra: '' },
};
// o código da porta, em teclas
const codHtml = (k) => (k ? `<div class="cod"><small>Código da porta</small><b>${[...String(k)].map((x) => `<i>${x}</i>`).join('')}</b></div>` : '');
function carRow(i) {
  const q = qOf(i), on = isDone(i), k = 'v:' + A.REC[i][9], op = open === k, sh = A.shotUrl(q.f ? A.IDX.get(q.f) : i), c = A.CATS[A.PC[i]];
  const num = q.n > 16 || !q.n ? '★' : q.n, also = q.w === 'r' && op ? alsoAt(i) : [], ra = RASTRO[(A.REC[i][15].v || [])[2]];
  const img = (cls, alt) => (sh ? `<img class="shot" src="${esc(sh)}" alt="${alt}" loading="lazy" decoding="async" crossorigin="anonymous" referrerpolicy="no-referrer">` : '');
  return `<div class="tr car${on ? ' on' : ''}${op ? ' op' : ''}${novo === k ? ' new' : ''}${pop === k ? ' pop' : ''}" data-o="${k}"><div class="th"><button type="button" class="tm" data-p="open" data-o="${k}" aria-expanded="${op}"><span class="hthumb shotbox"><span class="badge" style="--c:${c.c}">${icon('car')}</span>${img('', '')}<u>${num}</u></span><span class="tx"><b>${esc(carName(i))}</b><span>${icon('map-pin')}<i>${esc(A.areaOf(i))}</i></span><em>${on ? '+ ' : ''}${money(payOf(i))}${q.k && !on ? ` · código ${q.k}` : ''}</em></span></button>
    <button type="button" class="tk" data-p="car" data-i="${i}" aria-pressed="${on}" aria-label="${on ? 'Desmarcar' : 'Entreguei'}: ${esc(carName(i))}">${on ? icon('check') : ''}</button></div>
    ${op ? `<div class="tb">${sh ? `<div class="cphoto shotbox">${img('', esc(carName(i)) + ' no jogo')}<u>${num}</u></div>` : ''}<p class="how">${esc(descOf(i))}</p>
      <div class="cfact"><div><small>Paga uns</small><b>${money(payOf(i))}</b></div>${ra ? `<div class="${ra[1]}"><small>Rastreador</small><b>${ra[0]}</b></div>` : ''}${codHtml(q.k)}</div>
      ${acts([`<button class="act ${on ? 'done' : 'primary'}" data-p="car" data-i="${i}">${icon(on ? 'circle-check' : 'check')}${on ? 'Entregue' : 'Entreguei'}</button>`, `<button class="act" data-p="ir" data-i="${i}">${icon('navigation')}Ir até lá</button>`, `<button class="act" data-p="pino" data-i="${i}">${icon('map-pin')}Ver no mapa</button>`, also.length ? `<button class="act" data-p="outros" data-i="${i}">${icon('map')}Outros ${also.length} lugares</button>` : ''])}</div>` : ''}</div>`;
}
function tabCarros(w) {
  const Q = QUEM[w], l = cars(w), main = l.filter((i) => (w === 'r' ? qOf(i).n <= 16 : true)), sp = l.filter((i) => w === 'r' && qOf(i).n > 16);
  const d = main.filter(isDone).length, g = ganho(w), left = l.filter((i) => !isDone(i)), loja = A.IDX.get(LOJA[w]);
  let h = `<div class="phero carh"><div class="tx"><h3><b data-n0="${d}">${d}</b> de ${main.length}</h3><p>carros entregues</p></div><div class="grana"><small>${g ? 'Você já fez uns' : 'A lista vale uns'}</small><b>${money(g || main.reduce((s, i) => s + payOf(i), 0))}</b></div>${bar(d, main.length, 'big', 'c' + w)}
      <p class="how">${esc(Q.q)}</p>
      ${acts([left.length ? `<button class="act primary" data-p="rota" data-o="cars${w}">${icon('route')}Montar a rota</button>` : '', `<button class="act" data-p="mapa" data-o="cars${w}">${icon('map')}Todos no mapa</button>`, loja != null ? `<button class="act" data-p="ir" data-i="${loja}">${icon('store')}Ir até o ${Q.nome}</button>` : ''])}</div>`;
  if (!left.length) h += `<div class="gcard hl"><h3>${icon('trophy')}Lista fechada</h3><p>${esc(Q.fim)}</p></div>`;
  h += `<div class="prq cars">${main.map(carRow).join('')}</div>`;
  if (sp.length) h += `<div class="grp"><h3>Pedidos especiais</h3><span class="gnote" style="margin:0">fora dos 16</span></div><div class="prq cars">${sp.map(carRow).join('')}</div>`;
  h += `<details class="pfat" open><summary>${icon('info')}<span>Como ele paga</span>${icon('chevron-down')}</summary><ul>${Q.regras.map((r, k) => `<li>${icon(['scan-line', 'radar', 'hand-coins'][w === 'm' ? [0, 1, 2][k] : k])}<span>${esc(r)}</span></li>`).join('')}<li>${icon('gift')}<span>${esc(Q.fim)}</span></li></ul></details>`;
  h += `<p class="gnote">Entregue ${esc(Q.loja)}. ${Q.extra ? esc(Q.extra) + ' ' : ''}Os valores são os que os guias receberam e mudam com o estado do carro. Lugares e preços: ${linksOf(FONTEC[w])}. Fotos do jogo: <a href="https://github.com/fbritoferreira/gta6" target="_blank" rel="noopener">Open GTA 6 Map</a>.</p>`;
  return h;
}

// ================================================================ toques no painel
const listOf = (o, rota) => (o.startsWith('cars') ? cars(o[4]).filter((i) => !rota || o[4] === 'm' || qOf(i).n <= 16) : o[0] === 't' ? pins(TN.get(+o.slice(1)).p) : pins(RK.get(o.slice(1)).p));
const nameOfO = (o) => (o.startsWith('cars') ? 'Carros do ' + QUEM[o[4]].nome : o[0] === 't' ? TN.get(+o.slice(1)).nome : RK.get(o.slice(1)).nome);
let armT = 0;
function armed(k) { if (arm === k) { arm = ''; clearTimeout(armT); return true; } arm = k; clearTimeout(armT); armT = setTimeout(() => { arm = ''; keepRender(); }, 3500); keepRender(); return false; }
function keepRender() {
  if (!sheet.classList.contains('open')) return;
  const y = body.scrollTop, det = [...body.querySelectorAll('details')].map((d) => [d.className, d.open]);
  render();
  for (const [c, o] of det) { const d = [...body.querySelectorAll('details')].find((x) => x.className === c); if (d) d.open = o; }
  body.scrollTop = y;
}
$('platTabs').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (!b || !sheet.classList.contains('open')) return; tab = b.dataset.k; open = ''; anim = true; render(); body.scrollTop = 0; });
body.addEventListener('click', (e) => {
  const b = e.target.closest('[data-p]'); if (!b) return;
  const d = b.dataset, i = +d.i;
  switch (d.p) {
    case 'open': open = open === d.o ? '' : d.o; novo = open; keepRender(); if (open) { const el = body.querySelector('.tr.op'); if (el) { const r = el.getBoundingClientRect(), R = body.getBoundingClientRect(); if (r.bottom > R.bottom) body.scrollTop += Math.min(r.top - R.top - 8, r.bottom - R.bottom + 14); } } break;
    case 'et': { const k = +d.k; if (openEt.has(k)) openEt.delete(k); else { openEt.add(k); novo = 'e' + k; } keepRender(); break; }
    case 'salta': open = novo = d.o; keepRender(); { const el = body.querySelector('.tr.op'); if (el) body.scrollTo({ top: body.scrollTop + el.getBoundingClientRect().top - body.getBoundingClientRect().top - 70, behavior: REDUCED ? 'auto' : 'smooth' }); } break;
    case 'skip': skip++; keepRender(); break;
    case 'mark': { const n = +d.n; skip = 0; pop = 't' + n; award([n]); break; }
    case 'un': if (armed('u' + d.n)) { drop([+d.n]); A.toast('Troféu desmarcado'); } break;
    case 'all': if (armed('e' + d.k)) award(T.filter((t) => t.et === +d.k).map((t) => t.n)); break;
    case 'tudo': if (armed('tudo')) award(T.map((t) => t.n)); break;
    case 'zera': if (armed('zera')) { S = clean(null); memo.clear(); openEt = null; skip = 0; save(); A.toast('Troféus zerados. O que você marcou no mapa continua.'); } break;
    case 'inc': setVal(d.k, val(d.k) + 1); save(); break;
    case 'dec': setVal(d.k, val(d.k) - 1); save(); break;
    case 'chk': { const on = val(d.k) >= 1; setVal(d.k, on ? 0 : 1); if (!on) pop = 'k' + d.k; save(); if (!on) A.confettiAt(b, { n: 20, power: 6 }); break; }
    case 'sub': { const k = d.k, j = +d.j, it = SUB[k].it[j], id = Array.isArray(it) ? it[1] : '', on = subHas(k, j), l = new Set(S.s[k] || []); if (on) l.delete(j); else l.add(j); S.s[k] = [...l]; if (id && A.IDX.has(id)) { meu = true; A.setFoundMany([id], !on, true); memo.clear(); } save(); break; }
    case 'spoil': S.sp = 1; save(); break;
    case 'tab': guarda(); tab = d.k; open = ''; anim = true; render(); body.scrollTop = 0; break;
    case 'ir': leave('Ir até lá'); A.goTo(i); break;
    case 'pino': leave(''); A.select(i); break;
    case 'mapa': showOn(listOf(d.o), (d.o.startsWith('cars') ? '' : 'Platina: ') + nameOfO(d.o), d.o.startsWith('cars')); if (d.o.startsWith('cars') && A.mask) { nums = { label: nameOfO(d.o), l: cars(d.o[4]).map((j) => [j, qOf(j).n > 16 || !qOf(j).n ? '★' : String(qOf(j).n)]) }; A.requestDraw(); } break;
    case 'rota': routeOn(listOf(d.o, true), nameOfO(d.o)); break;
    case 'outros': showOn([i, ...alsoAt(i)], carName(i) + ' para o Randy'); break;
    case 'car': {
      const on = !isDone(i), q = qOf(i);
      meu = true; A.setFoundMany([A.REC[i][9]], on, true);
      if (on) pop = 'v:' + A.REC[i][9];
      memo.clear(); keepRender();
      if (!on) { A.toast('Desmarcado'); break; }
      const nb = body.querySelector(`.tr[data-o="v:${A.REC[i][9]}"] .tk`); if (nb) A.confettiAt(nb, { n: 30, power: 7, colors: ['#2dffb4', '#ffd23f', '#ffffff'] });
      const l = cars(q.w).filter((j) => q.w === 'm' || qOf(j).n <= 16), left = l.filter((j) => !isDone(j)).length;
      if (!left && q.w === 'r') S.a[26] = 1;
      A.toast(left ? `+ ${money(payOf(i))} · ${left === 1 ? 'falta 1 carro' : `faltam ${left} carros`}` : q.w === 'r' && have(26) ? 'Lista do Randy fechada!' : q.w === 'r' ? 'Os 16 do Randy foram! Agora os pedidos especiais e Delivery Day.' : 'Lista do Moses fechada! O Sultan dele vem de presente.');
      break;
    }
    case 'share': sharePlat(); break;
    case 'festa': festa(); break;
    case 'link': shareRoute(); break;
    default:
  }
});
body.addEventListener('change', (e) => {
  const t = e.target, k = t.dataset.in; if (!k) return;
  if (k === 'n') { setVal(t.dataset.k, parseInt(t.value.replace(/\D/g, ''), 10) || 0); save(true); }
  else if (k === 'nm') { S.nm = t.value.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24); save(true); }
  else if (k === 'pt') { const p = t.value.split('-').map(Number), ms = p.length === 3 ? new Date(p[0], p[1] - 1, p[2], 12).getTime() : NaN; if (ms >= LAUNCH && ms < Date.now() + 864e5) { S.pt = ms; save(true); } }
  else if (k === 'hide') { S.hide = t.checked ? 0 : 1; save(true); }
});
body.addEventListener('focusin', (e) => { if (e.target.dataset && e.target.dataset.in === 'n') setTimeout(() => { try { e.target.select(); } catch (err) { /* sem seleção */ } }, 0); });
body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.target.blur(); });
async function shareRoute() {
  const url = (A.baseUrl ? A.baseUrl() : location.origin + location.pathname) + '#platina', text = 'Rota da platina de GTA 6, passo a passo e em português, com tudo marcado no mapa.';
  A.lastShare = url;
  if (navigator.share && !inFrame) { try { await navigator.share({ title: 'Rota da platina de GTA 6', text, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); A.toast('Link da rota copiado.'); } catch (e) { A.toast('Não deu para copiar o link aqui.'); }
}

// ================================================================ no começo do site: a ficha, a placa e o aviso de meta batida
const topEl = $('platTop');
function renderChip() {
  const pd = document.querySelector('#chips .chip[data-id=pedidos] small'); if (pd) pd.textContent = A.pedSub();
  const c = document.querySelector('#chips .chip[data-id=plat]'); if (!c) return;
  c.classList.toggle('won', !!plat());
  const s = c.querySelector('small'); if (s) s.textContent = `${count()}/${TOTAL}`;
}
A.platSub = () => `${count()}/${TOTAL}`;
A.pedSub = () => { const l = [...cars('r'), ...cars('m')]; return l.length ? `${l.filter(isDone).length}/${l.length}` : ''; };
A.platWon = () => !!plat();
// quem já platinou: você e os amigos da sala. Fica guardado para a tela de abertura mostrar antes de o mapa carregar.
function winners() {
  const out = plat() && !S.hide ? [{ n: meName(), t: plat(), me: 1 }] : [];
  for (const p of A.platAmigos && A.ready ? A.platAmigos() : []) if (!p.me && p.pt) out.push({ n: p.nome, t: p.pt });
  return out.sort((a, b) => (b.me || 0) - (a.me || 0) || a.t - b.t);
}
let topSig = '';
function renderTop(pop) {
  if (!topEl || !A.ready) return;
  const w = winners(), sig = JSON.stringify(w);
  if (sig !== topSig) { topSig = sig; store.set('leonida:platmural', w.slice(0, 4).map((x) => ({ n: x.n, t: x.t, me: x.me || 0 }))); }
  if (!w.length) { topEl.hidden = true; topEl.innerHTML = ''; return; }
  const f = w[0], more = w.length - 1;
  topEl.hidden = false;
  topEl.innerHTML = `${tro('L')}<span class="tx"><small>${f.me ? 'Platina de GTA 6' : 'Platinou o GTA 6'}</small><b>${esc(f.n || 'Conquistada')}</b></span><span class="dt">${dataBr(f.t)}${more ? `<small>e mais ${more}</small>` : ''}</span>`;
  topEl.setAttribute('aria-label', `${f.me ? 'Sua platina' : 'Platina de ' + f.n}, ${dataBr(f.t)}. Abrir a rota da platina`);
  if (pop && !REDUCED) { topEl.classList.remove('pop'); void topEl.offsetWidth; topEl.classList.add('pop'); }
}
if (topEl) topEl.onclick = () => openPlat('t');
function refresh() { renderChip(); renderTop(); keepRender(); }
let liveSig = '';
A.platLive = () => {
  const sig = JSON.stringify((A.platAmigos ? A.platAmigos() : []).map((p) => [p.id, p.nome, p.n, p.pt]));
  if (sig === liveSig) return;                          // os amigos mandam sinal a cada minuto: só redesenha se mudou algum troféu
  liveSig = sig; renderTop(); if (sheet.classList.contains('open') && tab === 't' && !(document.activeElement && body.contains(document.activeElement) && document.activeElement.tagName === 'INPUT')) keepRender();
};
let foundT = 0, meu = false;
document.addEventListener('leonida:found', () => {
  memo.clear();
  clearTimeout(foundT);
  foundT = setTimeout(() => {
    renderChip();
    // a conta do mapa chegou na meta de um troféu: avisa uma vez só, e quem confirma é a pessoa
    let hit = null;
    for (const t of T) if (t.c && !have(t.n) && !S.a[t.n] && AUTO[t.c[0]] && auto(t.c[0]) > 0 && val(t.c[0]) >= t.c[1]) { S.a[t.n] = 1; hit = t; }
    if (hit) { store.set(KEY, S); setTimeout(() => { if (hit.n === 26) A.toast('Os 16 carros do Randy foram! Falta a missão Delivery Day para o troféu.'); else if (!have(hit.n)) fxPill(hit.g, false, 'Meta batida no mapa', hit.nome, 'Já ganhou no jogo?', 'Consegui', () => award([hit.n]), 9000); }, 900); }
    if (meu) meu = false; else keepRender();
  }, 60);
});
document.addEventListener('leonida:garage', () => { memo.clear(); keepRender(); });

// ---- no cartão de um item: qual troféu ele ajuda a ganhar, e o pedido do Randy ou do Moses
const LISTA = { 'fence-009': 'r', 'cur-randy-lista-de-desejos': 'r', 'fence-007': 'm', 'cur-moses-oficina-em-port-gellhorn': 'm' };
A.platPin = (i, pinBody) => {
  const acts = pinBody.querySelector('.acts'), q = qOf(i), li = LISTA[A.REC[i][9]]; let h = '';
  if (li) { const l = cars(li).filter((j) => li === 'm' || qOf(j).n <= 16); h += `<button type="button" class="hitem inbld platl" data-plat="${li}"><span class="badge" style="--c:#ffa46b">${icon('clipboard-list')}</span><span class="tx"><b>Lista de carros do ${QUEM[li].nome}</b><span>${l.filter(isDone).length} de ${l.length} entregues · onde achar cada um</span></span>${icon('chevron-right')}</button>`; }
  if (q) {
    const Q = QUEM[q.w], tot = q.w === 'r' ? 16 : 6, sub = q.n > 16 ? 'Pedido especial, fora dos 16' : q.n ? `Carro ${q.n} de ${tot} da lista` : 'O primeiro, na missão Daily Driver';
    h += `${q.k ? `<div class="cfact">${codHtml(q.k)}</div>` : ''}<button type="button" class="hitem inbld platl" data-plat="v:${esc(A.REC[i][9])}"><span class="badge" style="--c:#ffa46b">${icon('clipboard-list')}</span><span class="tx"><b>Lista de carros do ${Q.nome}</b><span>${sub}</span></span>${icon('chevron-right')}</button>`;
  }
  const inP = (p) => p && pins(p) && p.$set.has(i);
  let hits = T.filter((t) => inP(t.p)).sort((a, b) => (have(a.n) ? 1 : 0) - (have(b.n) ? 1 : 0) || pins(a.p).length - pins(b.p).length).slice(0, 2);
  if (q && q.w === 'r' && q.n <= 16 && !hits.some((t) => t.n === 45)) hits = [TN.get(26)];
  const used = new Set(hits.map((t) => t.c && t.c[0]));
  for (const t of hits) { const on = have(t.n), pr = t.c && t.c[0] !== 'cem' ? `${fmt(val(t.c[0]))} de ${fmt(t.c[1])}` : 'Toque para ver como ganhar'; h += `<button type="button" class="hitem inbld platl" data-plat="t${t.n}">${tro(t.g, on)}<span class="tx"><b>Troféu: ${esc(t.nome)}</b><span>${on ? 'Você já ganhou este' : pr}</span></span>${icon('chevron-right')}</button>`; }
  if (hits.length < 2) { const r = RQ.find((x) => x.p && x.p !== RECEP && x.k !== 'cofres' && !used.has(x.k) && inP(x.p)); if (r) h += `<button type="button" class="hitem inbld platl" data-plat="k${r.k}"><span class="badge" style="--c:#ffd23f">${icon('target')}</span><span class="tx"><b>Conta para os 100%: ${esc(r.nome.toLowerCase())}</b><span>${reqOk(r) ? 'Requisito completo' : `${fmt(val(r.k))} de ${fmt(r.need)}`}</span></span>${icon('chevron-right')}</button>`; }
  if (!h || !acts) return;
  const w = document.createElement('div'); w.className = 'platw'; w.innerHTML = h;
  acts.before(w);
  w.addEventListener('click', (e) => { const b = e.target.closest('[data-plat]'); if (b) openPlat(b.dataset.plat); });
};
// ---- busca: "platina", "troféu", "randy", "moses" ou o nome de um troféu
A.platSearch = (words) => {
  const row = (to, ic, b, s) => `<button class="res cat" data-plat="${to}">${ic}<span class="tx"><b>${esc(b)}</b><span>${esc(s)}</span></span></button>`;
  const bd = `<span class="badge" style="--c:#ffa46b">${icon('clipboard-list')}</span>`, all = (s) => words.every((w) => s.includes(w)), any = (re) => words.some((w) => re.test(w));
  let top = '', end = '';
  if (any(/^(plat|trof|conqu|100%)/) && all('rota da platina de gta 6 trofeus trofeu conquistas conquista platinar 100%')) top += row('t', tro('L'), 'Rota da platina', `${count()} de ${TOTAL} troféus`);
  if (any(/^(rand|pedid|wish|lista)/) && all('lista de carros do randy pedidos pedido wish list')) top += row('r', bd, 'Lista de carros do Randy', `${auto('randy')} de 16 entregues`);
  if (any(/^(mose|pedid|lista)/) && all('lista de carros do moses pedidos pedido')) top += row('m', bd, 'Lista de carros do Moses', `${cars('m').filter(isDone).length} de 7 entregues`);
  if (words.join('').length >= 4) for (const t of T.filter((x) => all(norm(x.nome + ' ' + x.en))).slice(0, 3)) end += row('t' + t.n, tro(t.g, have(t.n)), 'Troféu: ' + nomeT(t), have(t.n) ? 'Você já ganhou' : t.como);
  return [top, end];
};
// ---- para o ranking dos amigos, o backup e o cartão de compartilhar
A.trofeus = { n: count, pt: plat, nome: (n) => (TN.has(n) ? TN.get(n).nome : ''), nomeNaPlaca: meName, canvas: troCanvas, svg: tro,
  dump: () => S, dados: () => ({ T, RQ, SUB, pins, val, cars, alsoAt }),
  merge(o) {
    const b = clean(o), c = clean(S), out = clean(null);
    for (const x of [c, b]) { for (const n in x.t) out.t[n] = out.t[n] ? Math.min(out.t[n], x.t[n]) : x.t[n]; for (const k in x.s) out.s[k] = [...new Set((out.s[k] || []).concat(x.s[k]))]; for (const k in x.r) out.r[k] = Math.max(out.r[k] || 0, x.r[k]); }
    out.pt = c.pt && b.pt ? Math.min(c.pt, b.pt) : c.pt || b.pt; out.nm = c.nm || b.nm; out.sp = c.sp || b.sp; out.hide = c.hide && b.hide;
    return clean(out);
  } };
function start() {
  renderChip(); renderTop();
  // novidade: avisa uma vez quem já usava o mapa
  if (!inFrame && !store.get('leonida:viuplat', 0)) setTimeout(() => { if (store.get('leonida:viuplat', 0) || document.body.classList.contains('sheet-open')) return; store.set('leonida:viuplat', 1); A.toast('Novo no topo: rota da platina e os carros do Randy e do Moses'); }, 5200);
  const h = location.hash.slice(1).toLowerCase();
  const to = { platina: 't', trofeus: 't', cem: 'c', randy: 'r', moses: 'm' }[h];
  if (to) { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* ignora */ } setTimeout(() => openPlat(to), 500); }
}
if (A.ready) start(); else document.addEventListener('leonida:ready', start, { once: true });
})();
