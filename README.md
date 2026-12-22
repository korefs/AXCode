<img src="assets/icon.svg" width="64" height="64" alt="">

# AXCode

**AXCode** é a abreviação de **Axurion Code**, uma interface para trabalhar com agentes de programação. O servidor roda na sua máquina e conecta os provedores que você já configurou aos clientes web, desktop e mobile.

Este projeto é um fork independente e não oficial do T3 Code. A T3 Tools, Inc. não mantém nem endossa o AXCode.

## Rodar a partir do código-fonte

Instale o [Vite+](https://viteplus.dev/guide/) e abra um terminal na raiz do repositório. O projeto especifica as versões de Node.js e pnpm no [package.json](./package.json).

```sh
vp i
vp run dev --home-dir .t3 --no-seed
```

Abra no navegador a URL de pareamento exibida no terminal. A opção `--home-dir .t3` mantém os dados de desenvolvimento nesta cópia do projeto e `--no-seed` inicia sem importar o histórico de outra instalação.

Para testar sem consumir créditos, selecione **Replay (dev)** no chat. Para trabalhar com um provedor real, instale e autentique a CLI correspondente. Consulte a [configuração de provedores](./docs/user/install.md#providers).

Para iniciar o cliente desktop em desenvolvimento, use `vp run dev:desktop --home-dir .t3 --no-seed` no lugar de `vp run dev`.

## Orquestração de agentes

1. Na web e no desktop, abra **Configurações → Threads → Orquestração de agentes**. Nos clientes móveis, abra **Configurações → Provedores**.
2. Sua configuração anterior fica no perfil **Padrão**. Escolha **Novo perfil** para começar em branco ou **Duplicar perfil** no menu de opções para partir de uma cópia. Nesse menu você também pode renomear e excluir os perfis que criou.
3. Em cada perfil, escolha quem planeja e quem executa. Cada papel aceita um modelo principal e até sete alternativas, na ordem em que devem assumir. Os modelos podem vir de provedores diferentes, inclusive de um proxy. Você pode alternar entre perfis antes de salvar todas as alterações.
4. No chat, abra o seletor de modelos e clique no ícone de orquestração abaixo dos favoritos. Cada perfil mostra o ícone do provedor do orquestrador. Na web e no desktop, escolher um perfil completo já ativa a orquestração. Nos aplicativos móveis, confirme a escolha.
5. Ajuste o modelo e o esforço de cada agente no próprio seletor. Para editar os modelos de reserva, abra a engrenagem ao lado das permissões. Para voltar a um único modelo, escolha **Desativar**.

Os ajustes feitos no chat valem apenas para aquela conversa. Se você editar ou excluir um perfil nas configurações, as conversas anteriores mantêm seus modelos. Para usar uma versão atualizada, selecione o perfil novamente no chat.

Na Orquestração V2, o orquestrador responde a perguntas rápidas e prepara um plano para tarefas como auditorias, investigações em vários arquivos, implementações e testes. Se você pedir para implementar uma auditoria anterior, cabe ao orquestrador detalhar cada problema relevante no plano, com evidências, arquivos conhecidos, resultado esperado, restrições e formas de validar a correção.

O executor trabalha até concluir a tarefa e as verificações ou precisar de ajuda. Se faltar uma informação essencial, ele deve pedir o detalhe ao orquestrador. Ao receber o resultado, o orquestrador confere as evidências, pode pedir ajustes específicos ou revisar o plano e entrega a resposta final.

Na conversa, procure a etapa **Executor** para saber quando o segundo modelo foi acionado. Se o orquestrador declarar o trabalho concluído já no planejamento ou fizer uma investigação extensa sem delegar, o AXCode pede uma conferência independente em **Executor · Verify**. Nessa etapa, a instrução é verificar as evidências sem alterar arquivos nem repetir ações externas. Para trabalhar com um único modelo, desative a orquestração.

Cada etapa começa com as permissões selecionadas no chat, inclusive quando um modelo reserva assume. A orientação para planejar e revisar em modo de leitura não reduz as permissões de **Full access**. Se você selecionar **Plan**, o orquestrador entrega o plano sem iniciar a execução. As [restrições do provedor e da organização](./docs/user/permission-modes.md) continuam valendo.

O AXCode não limita o número de rodadas nem interrompe o executor por contagem de ferramentas ou falhas de comando. Os limites do provedor continuam valendo. Use a opção de orientar a execução para mudar o rumo do trabalho ou **Parar** para interrompê-lo. Mensagens deixadas na fila aguardam o próximo turno.

Se um modelo ficar indisponível, o AXCode tenta o próximo da lista daquela função. O substituto continua nas rodadas seguintes do pedido. Um novo pedido volta a tentar os modelos principais. Interromper a execução ou negar uma permissão não aciona um modelo reserva para contornar a restrição.

Os provedores acionados podem receber o pedido, anexos, contexto da conversa, relatórios, nomes de arquivos e informações sobre os comandos executados. Cada tentativa e revisão pode gerar cobrança. Se um executor falhar depois de alterar arquivos, as alterações ficam disponíveis para o próximo.

## Licença e créditos

O código-fonte é distribuído sob a [licença MIT](./LICENSE). A licença do código não concede direitos sobre as marcas e os ícones do projeto original. Consulte a [política de marcas do upstream](./TRADEMARK.md).

O AXCode deriva do [T3 Code](https://github.com/pingdotgg/t3code), desenvolvido pela T3 Tools, Inc. e pelos colaboradores do projeto. Agradecemos à equipe e à comunidade pela [base de código original](https://github.com/pingdotgg/t3code/tree/9068108e5e24afcb71df4d414b3b7da4e01f82d8).
