---
title: Política de Segurança
description: Como relatar uma falha de segurança no AXCode e como protegemos os Serviços.
updated: 2026-12-31
---

<h2 id="introduction">1. O que esta política cobre</h2>

Esta política vale para os aplicativos AXCode, a versão web em [app.axurion.co](https://app.axurion.co), o Axurion Connect e este site. Seus computadores, repositórios, redes e provedores ficam sob o seu controle.

<h2 id="reporting">2. Como relatar uma falha</h2>

Escreva para [contato@axurion.co](mailto:contato@axurion.co) com “Segurança” no assunto. Não abra uma issue pública nem divulgue o problema antes de termos tempo razoável para corrigi-lo.

Inclua, se puder:

- o que acontece e qual é o impacto;
- a versão, a página ou o componente afetado;
- os passos para reproduzir;
- registros ou imagens sem senhas, tokens ou dados de outras pessoas;
- como prefere ser contatado e se quer crédito público.

Vamos responder o quanto antes, manter você informado e combinar a divulgação depois da correção. O prazo depende da gravidade e de terceiros. Não prometemos recompensa em dinheiro.

<h2 id="safe-harbor">3. Pesquisa de boa-fé</h2>

Consideramos autorizada a pesquisa feita de boa-fé que siga esta política. Não tomaremos medidas legais por violações acidentais nesse contexto. Para isso:

- teste apenas contas, dados e sistemas seus ou com autorização;
- pare e avise se encontrar dados de outras pessoas;
- acesse o mínimo necessário para demonstrar a falha;
- não interrompa o serviço nem altere ou apague dados;
- não use engenharia social, ataques físicos ou negação de serviço;
- não teste serviços de terceiros.

Esta política não autoriza violar a lei nem fala em nome de terceiros.

<h2 id="practices">4. Como protegemos os Serviços</h2>

- **Menos dados.** Conversas e código ficam no seu computador. O tráfego do Axurion Connect passa por um túnel até ele, e o servidor de conexão não armazena as sessões.
- **Conexões criptografadas.** Os serviços da Axurion usam HTTPS.
- **Credenciais limitadas.** O acesso remoto usa credenciais de curta duração vinculadas ao dispositivo. Você pode exigir a aprovação de cada dispositivo.
- **Verificação dos downloads.** O instalador da linha de comando confere o arquivo do servidor com a soma SHA-256 publicada na versão.
- **Acesso restrito.** Só quem precisa opera a infraestrutura de produção.

Nenhum sistema é totalmente seguro.

<h2 id="responsibilities">5. O que depende de você</h2>

- Mantenha o AXCode, o sistema e os agentes atualizados.
- Proteja seus dispositivos e use verificação em duas etapas nas suas contas.
- Dê aos agentes apenas as permissões necessárias e revise o que eles fazem.
- Remova dispositivos perdidos e troque credenciais expostas.
- Não envie senhas, chaves ou tokens em relatos de falha.

<h2 id="contact">6. Contato</h2>

Falhas de segurança, privacidade e assuntos legais: [contato@axurion.co](mailto:contato@axurion.co).
