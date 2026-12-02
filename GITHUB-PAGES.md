# Publicação independente do Futebas

Este repositório preserva o código da versão publicada do Futebas e adiciona uma versão para o GitHub Pages. O site do GitHub não depende das rotas do ChatGPT Sites.

## Ativar uma vez

1. Em **Settings → Pages → Build and deployment**, selecione **GitHub Actions** como Source.
2. Em **Actions → Publicar e atualizar Futebas**, execute **Run workflow**.
3. O endereço será `https://pedroluccas2015-sys.github.io/futebas/` após a primeira execução bem-sucedida.

## Atualizações

- O fluxo roda a cada alteração na branch `main`, manualmente e aproximadamente a cada 5 minutos. O GitHub pode atrasar tarefas agendadas. Em repositórios públicos sem atividade por 60 dias, o GitHub pode desativar agendamentos; reative em Actions quando necessário.
- Cada execução consulta `https://api.reidoscanais.im` e `https://embedtv.my/`, combina os canais repetidos em servidores e remove canais de Portugal e A Fazenda 18.
- A página consulta o catálogo publicado a cada minuto. Os três destaques priorizam eventos ativos e os próximos horários da grade. Horários estimados pelo EmbedTV aparecem como “Horário iniciado”, sem afirmar que o vídeo está ao vivo.
- Com a página aberta, o Rei dos Canais também é consultado diretamente a cada minuto. O EmbedTV depende da coleta do GitHub porque não permite consultas entre sites pelo navegador. A pasta `seed/` contém uma coleta real datada para recuperar a primeira publicação se uma das fontes falhar; ela expira em 24 horas e nunca é apresentada como dados recém-consultados.
- Placares, classificações e rodadas tentam consultar a API pública da ESPN pelo navegador, com fallback para os dados coletados na publicação. Dados sem cobertura permanecem sem placar.
- Em falha parcial das fontes, o coletor tenta preservar dados da publicação anterior por até 24 horas. Se nenhuma grade recente puder ser obtida, o fluxo falha sem substituir a publicação anterior.
- O player do Rei dos Canais abre sem sandbox nos domínios configurados. Os demais players mantêm o bloqueio de novas abas e navegação externa. O repositório e a hospedagem não garantem a disponibilidade das transmissões.

## Conferir antes de publicar

Requer Node.js 24. O build do Pages não precisa instalar dependências:

```sh
node --test tests/*.test.mjs
node scripts/build-pages.mjs
```

O resultado fica em `pages-dist/`. Esse diretório é gerado e não deve ser editado manualmente. A versão original para o ChatGPT Sites permanece em `app/`, `lib/`, `public/` e nos arquivos de configuração. O identificador em `.openai/hosting.json` aponta para o projeto original; não é uma credencial.
