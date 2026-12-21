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
4. No chat, abra o seletor de modelos e clique no ícone de orquestração abaixo dos favoritos. Escolha o perfil e ative o modo. Para voltar a um único modelo, desative o modo pelo mesmo ícone.

Os ajustes feitos no chat valem apenas para aquela conversa. Se você editar ou excluir um perfil nas configurações, as conversas anteriores mantêm seus modelos. Para usar uma versão atualizada, selecione o perfil novamente no chat.

Na Orquestração V2, o orquestrador é o agente principal. Ele pode responder, editar arquivos e executar comandos por conta própria ou delegar parte do pedido ao executor. Ao delegar, ele define o que falta e como verificar o resultado. O executor devolve um relatório ao orquestrador, que revisa o trabalho, pode fazer ajustes diretamente, pedir mudanças ou refazer o plano. O AXCode permite até cinco rodadas do executor por pedido.

Cada etapa começa com as permissões selecionadas no chat, inclusive quando um modelo reserva assume. Com **Full access**, o orquestrador e o executor podem editar e executar comandos diretamente. Se você selecionar **Plan**, o orquestrador entrega o plano sem iniciar a execução. As [restrições do provedor e da organização](./docs/user/permission-modes.md) continuam valendo.

Uma mudança de requisito, um bloqueio ou duas falhas do mesmo comando podem levar ao replanejamento. Em tarefas longas, o executor recebe a orientação de relatar o progresso em até 20 chamadas de ferramenta. Quando o provedor aceita orientações durante o trabalho sem interromper ferramentas, o AXCode também envia um lembrete ao atingir esse marco. O retorno acontece quando o agente encerra a etapa. Use a opção de orientar a execução para mudar o rumo do trabalho. Mensagens deixadas na fila aguardam o próximo turno.

Se um modelo ficar indisponível, o AXCode tenta o próximo da lista daquela função. O substituto continua nas rodadas seguintes do pedido. Um novo pedido volta a tentar os modelos principais. Interromper a execução ou negar uma permissão não aciona um modelo reserva para contornar a restrição.

Os provedores acionados podem receber o pedido, anexos, contexto da conversa, relatórios, nomes de arquivos e informações sobre os comandos executados. Cada tentativa e revisão pode gerar cobrança. Se um executor falhar depois de alterar arquivos, as alterações ficam disponíveis para o próximo.

## Licença e créditos

O código-fonte é distribuído sob a [licença MIT](./LICENSE). A licença do código não concede direitos sobre as marcas e os ícones do projeto original. Consulte a [política de marcas do upstream](./TRADEMARK.md).

O AXCode deriva do [T3 Code](https://github.com/pingdotgg/t3code), desenvolvido pela T3 Tools, Inc. e pelos colaboradores do projeto. Agradecemos à equipe e à comunidade pela [base de código original](https://github.com/pingdotgg/t3code/tree/9068108e5e24afcb71df4d414b3b7da4e01f82d8).
