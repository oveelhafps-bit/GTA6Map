# Leonida: mapa de fã do GTA 6

Mapa interativo e **não oficial** de Leonida (GTA 6), em visual neon de Vice City. Mostra onde ficam carros raros
(blindados, tunados e antigos), armas lendárias (com e sem silenciador, submetralhadoras), relógios, missões,
animais lendários, colecionáveis, segredos e lugares, com busca, filtros, progresso salvo e um ranking dos itens
mais procurados.

**Abrir o mapa:** https://oveelhafps-bit.github.io/GTA6Map/

Desenvolvido por **oveelhagod**. O contato está no mapa: toque na assinatura, no canto de baixo.

## Instalar como app no celular

- **Android (Chrome):** abra o link, toque no menu ⋮ e em **Instalar app** (ou **Adicionar à tela inicial**).
- **iPhone (Safari):** abra o link, toque em **Compartilhar** e em **Adicionar à Tela de Início**.

Depois, em **Camadas → Opções**, dá para baixar o mapa todo (13 MB) e usar sem internet.
O progresso (o que você marcou como encontrado) fica salvo no aparelho.

## Ranking da galera

O troféu no canto do mapa mostra o top 3 da galera. Em **Social → Chamar a galera**, mande o convite no grupo:
quem tocar no link (ou digitar o código da sala) entra, e o ranking passa a se atualizar sozinho para todo mundo.
Não precisa de conta. A sala usa os servidores MQTT públicos da EMQX e da HiveMQ, e tudo vai cifrado com o código
da sala (só nick, avatar, frase e progresso).

Com a galera na sala:

- **Desafio → Corrida ao vivo**: sorteia 5 itens perto um do outro que ninguém pegou; o placar aparece na hora para todo mundo.
- **Metas**: campeão da semana (de segunda a domingo), meta da galera somando o que todo mundo achou e
  **Cada um na sua região**, que divide o mapa por regiões, equilibrando o que falta pegar.
- **Lucro**: os carros que mais compensam pegar e vender, com quem compra cada um (Moses, Randy ou Pay ’n’ Spray).
- **Perfil → Sua garagem**: os carros que você registrou e quanto valem, com ranking da garagem.
- **Jogos**: *Adivinha onde é* (uma foto real do jogo, você marca no mapa onde acha que é; quanto mais perto, mais pontos),
  *Quiz da galera* (perguntas tiradas do próprio mapa, 15 segundos cada) e *Jogo da memória* (16 cartas com fotos do jogo,
  o mesmo tabuleiro para a sala toda; menos jogadas ganha), com placar ao vivo.
- **Metas**: missões da semana iguais para a sala, guerra de territórios (cada região fica com a cor de quem mais achou
  coisa nela) e sequência de dias seguidos 🔥 no ranking.
- **Social → Cartão para o grupo**: uma imagem do seu progresso ou do pódio, pronta para o WhatsApp ou o story.
- **Perfil**: suas estatísticas (gráfico dos últimos 30 dias, ritmo e previsão de 100%) e **Trocar de celular sem perder nada**
  (backup em arquivo, ou "Sou eu" no perfil antigo dentro da sala).
- **Caçadas → Rota completa**: o caminho mais curto para pegar tudo o que falta de uma categoria, com tempo estimado.
- **Social → Caçada do dia**: 3 itens por dia (os mesmos do widget do iPhone); quem completa sobe no ranking de **Caçadas**.
- **Álbum**: cada categoria é uma página de figurinhas; o que você pegou aparece com a foto, o que falta fica com o número.
- **Dicas da galera** (em cada pino): recados com 👍 *Ajudou*, a melhor dica em cima e **Pedir dica pra galera**.
- **Rota da platina** (primeira ficha do topo, ou `#platina` no link): os 55 troféus em 7 etapas, com o que fazer, quando libera, quantos
  já têm e onde fica no mapa, mais os 35 requisitos dos 100%. O que é marcado no mapa já entra na conta. Quem marca o troféu é a pessoa:
  o app não lê a conta do PlayStation nem do Xbox. Ao ganhar os 55, a platina fica no começo do site e aparece para os amigos da sala.
- **Randy e Moses** (`#randy` e `#moses`): a lista de carros que cada um pede, com foto, lugar exato, código da porta, quanto paga e rota.
- **Quero pegar**: marque itens no pino e monte a rota só com eles, em **Caçadas**.
- **Caçadas → Tenho pouco tempo**: diga se tem 10, 20, 30 ou 45 minutos e o app monta o circuito que cabe.
- **Ir até lá** (em cada item): traça a rota pelas ruas, de onde você está no jogo até o item, com a distância e o tempo
  (usa a malha de estradas do gtageolib e respeita a mão das ruas). A mira atualiza onde você está.
- **Contador de uso**: cada aparelho soma +1 no total e +1 por dia no [Abacus](https://abacus.jasoncameron.dev), sem nick, lugar nem
  identificador (`js/conta.js`). Para ver os números, digite `contador` na busca do mapa.
- **Dois links diferentes**: o link do site abre só o mapa, sem pedir nada e sem conectar em sala nenhuma. O **convite**
  (Social → Chamar a galera) leva o código da sala: só entra no ranking quem tem ele.
- **Nick**: é pedido a quem chega pelo convite ou quer criar um ranking. Sem nick ninguém aparece no ranking, e a mesma
  tela aceita o link ou o código da sala. Nick repetido na mesma sala é recusado.
- **Perfil protegido**: cada aparelho tem um par de chaves (ECDSA P-256) e assina tudo o que manda para a sala. O id do
  jogador é tirado da chave pública, então ninguém da sala muda o nick ou o placar de outro, nem escreve no nome dele.
  Mensagem forjada é recusada e quem está na sala é avisado. Perfis de versões antigas do app aparecem até 20/01/2027.
- **Backup**: o arquivo leva junto a chave do perfil (no celular novo você volta a ser o mesmo jogador), e o Social lembra
  de salvar quando há progresso novo sem backup.
- **Mapa**: cidade, mata, brejo e areia com cores próprias, relevo com curvas de nível, prédios com volume, ruas nítidas de
  perto com nome, escudos de rodovia e busca por rua. De perto, pinos no mesmo ponto se abrem em volta dele.
- **Prédios em 3D**: de perto a câmera inclina e sobem os prédios em que dá para entrar, que têm loot, assalto, missão ou
  atividade, com o contorno real de cada um. Tocar num prédio abre a lista do que tem dentro, andar por andar, com os itens na
  altura em que ficam no jogo. Dois dedos giram e inclinam; a legenda acende só um tipo; o botão 3D desliga.
  Na ficha do prédio dá para marcar tudo de uma vez e pular para o próximo que ainda tem coisa. A busca também acha prédio pelo nome.
- **Deitado**: com o celular na horizontal, as fichas e listas abrem num painel à direita e o mapa continua à vista.
- **Cidade viva**: no 3D, carros andam nas ruas, a água brilha e as palmeiras balançam (é enfeite, não vem do jogo). Descansa sozinha
  depois de um tempo parado e desliga em **Camadas → Opções**.
- **Rotas pelas ruas** em todas as caçadas (e no Quero pegar, Tenho pouco tempo e Montar rota), respeitando a mão das ruas.
  O cartão do item diz perto de que rua ele fica, e a rua buscada acende no mapa.
- **Metas → Zerar região**: medalha para cada região 100%, com o mapa das regiões.
- **Perfil → Tema do mapa**: Pôr do sol, Noir, Esmeralda e Dia claro, liberados com 1, 3, 5 e 8 medalhas.

Os nomes de rios, baías, ilhas, lagos e condados aparecem em português ("Lago Leonida", "Baía Catalan"); cidades, bairros, lojas, carros e armas
ficam como no jogo. A busca aceita os dois nomes, e o cartão do item mostra o nome do jogo.

No mapa: o botão de chama liga o **mapa de calor** do que falta pegar, e em **Camadas → Opções** fica o
**modo sem spoiler** (escolha o capítulo em que você está). A lista **Perdíveis** fica em **Mais procurados**.

## Créditos

- Locais, descrições e traduções: [Open GTA 6 Map](https://github.com/fbritoferreira/gta6) (fbritoferreira e colaboradores),
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.pt-br). Aqui foram reorganizados em categorias, traduzidos e mesclados.
- Mapa base: desenhado a partir dos geodados do [gtadb.org / gtageolib](https://github.com/rolux/gtageolib), CC BY 4.0.
- Prédios em 3D: contornos do [OpenGTAMap](https://github.com/mKenfenheuer/opengtamap-db) (© OpenGTAMap contributors), alturas do
  [gtamaplib](https://github.com/rolux/gtamaplib) e do [OpenStreetMap](https://www.openstreetmap.org/copyright) (© OpenStreetMap contributors, via
  [Leonida Atlas](https://github.com/phall1/leonida-atlas)); onde não há medida, a altura é estimada. O arquivo `data/predios.json` é oferecido sob a
  [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Palmeiras (`data/verde.json`, também ODbL) e trânsito são ilustrativos. Posição e altura dos itens: [GTAVIMap](https://jeanropke.github.io/GTAVIMap/).
- Rankings, blindados e armas com silenciador: resumos próprios de guias da internet, citados dentro do app e em `LICENSES.txt`.
- Rota da platina e listas de carros: textos próprios, com os fatos conferidos em 22/12/2026 nos guias da
  [PowerPyx](https://www.powerpyx.com/gta-6-grand-theft-auto-vi-trophy-guide-roadmap/), [Push Square](https://www.pushsquare.com/guides/gta-6-trophy-guide-and-roadmap),
  [Exophase](https://www.exophase.com/game/grand-theft-auto-vi-psn/trophies/pt-BR/), Critical Hits, República DG, KeenGamer, GTA Playbook, games.gg, 6Cheats,
  [Glory Days](https://glorydays.gg/guides/moses-vehicle-list), GTA 6 Game Base e Atlas GTA 6. O desenho dos troféus é próprio, não é o da Sony nem o da Rockstar.
- Preços de venda e registro e rastreadores: [NiaDB](https://meowdb.com/gta6/keep-or-sell), completados com números pontuais de outros guias citados no cartão de cada carro.
- Fotos dos itens: carregadas do [Open GTA 6 Map](https://github.com/fbritoferreira/gta6) (imagens do jogo, da Rockstar Games); não ficam neste repositório.
- Ícones: [Lucide](https://lucide.dev) (ISC). Ilustrações dos itens e ícone do app: desenhos próprios, não são imagens do jogo.

Projeto de fã, sem vínculo com a Rockstar Games ou a Take-Two Interactive. Grand Theft Auto, Leonida, Vice City e os
nomes do jogo pertencem aos seus donos. Detalhes das licenças em [`LICENSES.txt`](LICENSES.txt).
