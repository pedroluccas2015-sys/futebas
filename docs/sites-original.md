# Futebas

Site público com jogos, canais, cards atualizados e players em iframe com bloqueio de novas abas e saída para outras páginas.

## Atualização da grade

GET /api/catalog consulta /sports e /channels de https://api.reidoscanais.si. O servidor compartilha consultas simultâneas e reutiliza cada resposta por cinco minutos. A Cache API conserva a última resposta válida por até 24 horas em caso de falha, sempre marcada como desatualizada. Uma agenda vazia válida substitui a anterior. A produção não utiliza a agenda estática de demonstração.

O navegador atualiza ao abrir, a cada cinco minutos enquanto visível, ao recuperar a conexão e ao retornar à página. Em falha, tenta novamente em um minuto. Cards, destaques, categorias, programação, escudos e opções de transmissão vêm da fonte.

## Rotina diária

A tarefa vinculada deve consultar https://futebas-tv.creamy-stork-3799.chatgpt.site/api/catalog por GET público, sem cookies ou credenciais. A operação consulta a fonte e atualiza o cache do servidor. Verifique HTTP 200, stale=false e os horários sports.updated_at e channels.updated_at recentes. Arrays vazios podem ser válidos. Em erro transitório, tente uma segunda vez após pelo menos 30 segundos e avise apenas sobre falha persistente. Atualizar dados não exige recompilar nem republicar.

## Reprodução

Os botões abrem o player dentro do modal do app. Selecionar transmissão troca o iframe.src pelo embed_url disponibilizado pela fonte. Mantém autoplay, mídia criptografada, picture-in-picture e fullscreen. Fechar o modal remove o iframe. A disponibilidade e as políticas de incorporação dependem do provedor.

## Desenvolvimento

Vinext com a integração Sites e Cloudflare Workers. A rota / serve app/index-template.html. O cliente fica em public/. A identidade do site está em .openai/hosting.json.

Desenvolvimento: node scripts/run-framework.mjs dev
Build: helper Sites scripts/build-site.mjs
Testes: node --test tests/catalog.test.mjs
Sintaxe: node --check public/app.js

Os testes cobrem atualização, deduplicação, agenda vazia, dados antigos durante indisponibilidade, expiração do cache, falha sem histórico e validação de embeds.

Os escudos de 88 clubes ficam em public/assets/clubs, com nomes e aliases em public/club-logos.json. /api/player resolve o iframe publicado pelos intermediários rdcanais.org e esportesembed.org, sem executar seus scripts no domínio do app. A URL aceita vem exclusivamente da grade atual; o cliente mantém a reprodução externa no iframe e permite trocar de servidor.

A página inicial cria três cards exclusivos de destaque a partir dos eventos atuais, ordenando ao vivo, próximos e encerrados e respeitando popular da fonte. Os mesmos três eventos alimentam o destaque principal. Em dias com menos de três jogos disponíveis, os espaços restantes indicam que aguardam novas publicações. As animações respeitam prefers-reduced-motion. A rotina diária permanece vinculada ao Site às 06h em America/Sao_Paulo.

A política atual do iframe permite scripts, identidade de origem do player e apresentação, bloqueando pop-ups, abertura de abas, navegação da página principal, formulários externos e downloads. O app não oferece links de saída. Se um fornecedor exigir pop-ups para funcionar, a proteção permanece ativa e o usuário pode escolher outro servidor.

## Integração EmbedTV

A versão atual combina a API Rei dos Canais .cam com o catálogo público HTML de https://embedtv.cc/. O servidor atualiza ambos a cada minuto e a rotina diária existente chama o mesmo endpoint /api/catalog, sem republicação.

A integração preserva os recursos mais recentes de placares, classificação, carrossel automático e espera pelo início de eventos. Importa todas as seções e a seção Eventos. Exclui A Fazenda 18, a categoria Portugal e canais com prefixo PT mesmo quando aparecem em Esportes. Adult Swim disponibilizado pelo EmbedTV é incluído conforme o pedido de importar os demais canais.

Canais repetidos são identificados por nome normalizado e aliases; emissoras regionais ficam no mesmo card com servidores identificados por fonte. Links repetidos em várias categorias não criam cópias do card ou do servidor. Eventos são unidos por equipes e horário compatível, preservando o id e o status verificado da fonte original. Eventos exclusivos entram na agenda com id próprio.

Quando o EmbedTV informa apenas o horário, o status é estimado pela grade: antes do horário é Em breve, durante uma janela de três horas é Horário iniciado, depois é Encerrado. Não há confirmação de placar ou de vídeo ao vivo por esse cálculo. A agenda mantém a consulta independente de placares ESPN. Os três destaques priorizam eventos ativos e o início mais próximo; popularidade só desempata horários iguais.

A Cache API guarda cada fonte separadamente. Falhas no EmbedTV preservam seus últimos dados por até 24h e exibem atualização parcial, sem apagar o catálogo do Rei dos Canais. Falha em uma fonte não elimina os itens da outra. /api/catalog informa sources com atualização, contagens e exclusões por fonte.

Os players usam os links publicados e o contexto original do fornecedor. Para EmbedTV, o iframe usa no-referrer, conforme o modal do próprio site, com a política de bloqueio de novas abas mantida.
