export const languages = [
  { code: "pt-BR", path: "", label: "Português (Brasil)" },
  { code: "en", path: "en", label: "English" },
  { code: "es", path: "es", label: "Español" },
] as const;

const en = {
  title: "AXCode | Your coding agents in one workspace",
  headline: ["Your coding agents.", "One workspace."],
  intro:
    "Give your bots memory, pair different models, and automate everyday coding tasks with the accounts you already use.",
  nav: ["Demo", "Features", "Source code", "FAQ"],
  language: "Language",
  menu: "Menu",
  download: "Download AXCode",
  release: "View release on GitHub",
  close: "Close",
  watch: "See it in action",
  scenes: ["Starry night", "Violet coast", "Fireflies", "Amber dunes"],
  previous: "Previous scene",
  next: "Next scene",
  agents: "Works with your favorite agents",
  demo: "See AXCode in action",
  tryDemo: "Choose an example to see what happens in the chat.",
  example: "Example",
  replay: "Replay",
  fresh: "New session",
  examples: [
    {
      name: "Memory",
      description:
        "Each bot has its own notes. Review or edit them anytime, even after starting a fresh session.",
      question: "Remember that we use pnpm and Vitest for this project.",
      action: "Saved to Nova’s memory",
      followUp: "How do I run the checkout tests?",
      answer: "Run the checkout suite with",
      result: "pnpm vitest run checkout",
    },
    {
      name: "Routines",
      description:
        "Send recurring tasks to the same chat. Keep the server running and come back to the results.",
      question: "Every Friday, draft release notes for our listeners.",
      action: "Fridays at 16:00",
      followUp: "Friday · 16:00",
      answer:
        "This week you can change playback speed for each show and reorder episodes in your queue.",
      result: "Draft ready for review",
    },
    {
      name: "Orchestration",
      description:
        "Choose one model to plan and review, another to implement and test. Save the pair as a profile.",
      question: "Fix the cart total when a discount is applied twice.",
      action: "Claude Code · Plan",
      followUp: "Codex · Implementation",
      answer: "I fixed the duplicate discount and added a test for repeated requests.",
      result: "Claude Code · Review complete",
    },
  ],
  features: "From the first prompt to the pull request.",
  highlights: [
    [
      "Project bots",
      "Give each bot a job, a model, and permissions. Switch models without losing its notes or routines.",
    ],
    [
      "Parallel development",
      "Give each agent a separate Git worktree. Review diffs, run tests, and open pull requests in one place.",
    ],
    [
      "Connected apps",
      "Let bots look up messages and issues in Slack, Gmail, and GitHub through read-only Composio tools.",
    ],
    [
      "Remote access",
      "Start work on your computer and answer questions from your phone. Pair directly or use Tailscale.",
    ],
  ],
  install: "Run AXCode locally",
  prerequisites: "Install these tools first",
  desktop: "Desktop",
  copy: "Copy commands",
  copied: "Copied",
  manual: "Select the commands and copy them manually.",
  webHint: "Open the private pairing URL printed in your terminal. Keep the server running.",
  desktopHint: "The desktop app opens in development mode. Keep the terminal running.",
  signIn:
    "In Settings → Providers, sign in to your coding agent. Try Replay (dev) to explore with recorded responses.",
  guide: "Setup guide",
  source: "Run from source",
  faq: "Frequently asked questions",
  questions: [
    [
      "Do I need a new subscription?",
      "AXCode is open source. Use your own provider accounts. Your usual usage limits and charges still apply, including for scheduled tasks and memory reviews.",
    ],
    [
      "Where does my data go?",
      "The AXCode server stores chats and notes on your machine. Selected providers can receive prompts, saved notes, code, and command output. Connected app requests go through Composio.",
    ],
    [
      "Can I turn memory off?",
      "Yes. Choose Off in Settings → Threads → Agent memory. Existing notes stay on disk. Pause or delete the daily review in Scheduled tasks to stop its model calls too.",
    ],
    [
      "Can bots change files on their own?",
      "New bots use Full access where available. Choose Supervised to get approval prompts for commands and edits. Check permissions before scheduling work.",
    ],
  ],
  license: "MIT license",
  legal: "Legal",
  legalIntro: "Privacy, terms and security for AXCode and Axurion Connect.",
  updated: "Last updated:",
  credit: "An independent, unofficial fork of",
  independent: "AXCode is not affiliated with, maintained by, or endorsed by T3 Tools, Inc.",
};

const ptBR: typeof en = {
  title: "AXCode | Seus agentes de código em um só lugar",
  headline: ["Seus agentes de código.", "Um só lugar."],
  intro:
    "Crie bots com memória, combine modelos e automatize tarefas de programação com as contas que você já usa.",
  nav: ["Demo", "Recursos", "Código-fonte", "FAQ"],
  language: "Idioma",
  menu: "Menu",
  download: "Baixar AXCode",
  release: "Ver versão no GitHub",
  close: "Fechar",
  watch: "Ver demonstração",
  scenes: ["Noite estrelada", "Costa violeta", "Vaga-lumes", "Dunas de âmbar"],
  previous: "Paisagem anterior",
  next: "Próxima paisagem",
  agents: "Funciona com seus agentes favoritos",
  demo: "Veja o AXCode em ação",
  tryDemo: "Escolha um exemplo para ver como funciona na conversa.",
  example: "Exemplo",
  replay: "Repetir",
  fresh: "Nova sessão",
  examples: [
    {
      name: "Memória",
      description:
        "Cada bot tem suas próprias anotações. Você pode conferir e editar o que ele lembra, mesmo depois de começar uma nova sessão.",
      question: "Lembre que usamos pnpm e Vitest neste projeto.",
      action: "Salvo na memória da Nova",
      followUp: "Como rodo os testes do checkout?",
      answer: "Para rodar só os testes do checkout, use",
      result: "pnpm vitest run checkout",
    },
    {
      name: "Rotinas",
      description:
        "Agende tarefas recorrentes na mesma conversa. Deixe o servidor ligado e volte para conferir o resultado.",
      question: "Toda sexta, prepare as notas da versão para os ouvintes.",
      action: "Sextas às 16h",
      followUp: "Sexta-feira · 16h",
      answer:
        "Agora você pode ajustar a velocidade de cada podcast e reorganizar os episódios da fila.",
      result: "Rascunho pronto para revisão",
    },
    {
      name: "Orquestração",
      description:
        "Um modelo planeja e revisa. Outro implementa e testa. Salve a dupla em um perfil.",
      question: "Corrija o total do carrinho quando o desconto é aplicado duas vezes.",
      action: "Claude Code · Planejamento",
      followUp: "Codex · Implementação",
      answer: "Corrigi o desconto duplicado e adicionei um teste para requisições repetidas.",
      result: "Claude Code · Revisão concluída",
    },
  ],
  features: "Do primeiro pedido ao pull request.",
  highlights: [
    [
      "Bots por projeto",
      "Dê a cada bot uma função, um modelo e permissões. Troque de modelo sem perder as memórias ou rotinas.",
    ],
    [
      "Trabalho em paralelo",
      "Isole o trabalho de cada agente com Git worktrees. Revise alterações, rode testes e abra pull requests no mesmo lugar.",
    ],
    [
      "Apps conectados",
      "Seus bots podem buscar mensagens e issues no Slack, Gmail e GitHub com as ferramentas de leitura do Composio.",
    ],
    [
      "Acesso remoto",
      "Comece no computador e responda pelo celular. Conecte os dispositivos diretamente ou pelo Tailscale.",
    ],
  ],
  install: "Rode o AXCode na sua máquina",
  prerequisites: "Instale primeiro",
  desktop: "Desktop",
  copy: "Copiar comandos",
  copied: "Copiado",
  manual: "Selecione os comandos e copie manualmente.",
  webHint: "Abra o link privado de pareamento que aparece no terminal. Mantenha o servidor ligado.",
  desktopHint: "O aplicativo abre no modo de desenvolvimento. Mantenha o terminal aberto.",
  signIn:
    "Em Configurações → Provedores, entre na conta do seu agente. Use Replay (dev) para explorar com respostas gravadas.",
  guide: "Guia de instalação",
  source: "A partir do código-fonte",
  faq: "Perguntas frequentes",
  questions: [
    [
      "Preciso de outra assinatura?",
      "O AXCode é de código aberto. Use as contas que você já tem. Os limites e custos dos provedores continuam valendo, inclusive para rotinas e revisões de memória.",
    ],
    [
      "Para onde vão os meus dados?",
      "O servidor do AXCode armazena conversas e memórias na sua máquina. Os provedores escolhidos podem receber mensagens, memórias, código e saídas de comandos. As consultas aos apps conectados passam pelo Composio.",
    ],
    [
      "Posso desativar a memória?",
      "Sim. Em Configurações → Threads → Memória dos agentes, desative a memória. As notas salvas ficam no disco. Pause ou exclua a revisão diária em Tarefas agendadas para interromper também as chamadas ao modelo.",
    ],
    [
      "Os bots podem alterar arquivos sozinhos?",
      "Novos bots usam Acesso total quando disponível. Escolha Supervisionado para receber pedidos de aprovação de comandos e edições. Confira as permissões antes de agendar tarefas.",
    ],
  ],
  license: "Licença MIT",
  legal: "Avisos legais",
  legalIntro: "Privacidade, termos e segurança do AXCode e do Axurion Connect.",
  updated: "Última atualização:",
  credit: "Um fork independente e não oficial do",
  independent:
    "O AXCode não tem vínculo com a T3 Tools, Inc., que não mantém nem endossa o projeto.",
};

const es: typeof en = {
  title: "AXCode | Tus agentes de código en un solo lugar",
  headline: ["Tus agentes de código.", "Un solo lugar."],
  intro:
    "Crea bots con memoria, combina modelos y automatiza tareas de programación con las cuentas que ya usas.",
  nav: ["Demo", "Funciones", "Código fuente", "FAQ"],
  language: "Idioma",
  menu: "Menú",
  download: "Descargar AXCode",
  release: "Ver versión en GitHub",
  close: "Cerrar",
  watch: "Ver demostración",
  scenes: ["Noche estrellada", "Costa violeta", "Luciérnagas", "Dunas de ámbar"],
  previous: "Paisaje anterior",
  next: "Paisaje siguiente",
  agents: "Compatible con tus agentes favoritos",
  demo: "AXCode en acción",
  tryDemo: "Elige un ejemplo para ver cómo funciona en el chat.",
  example: "Ejemplo",
  replay: "Repetir",
  fresh: "Nueva sesión",
  examples: [
    {
      name: "Memoria",
      description:
        "Cada bot tiene sus propias notas. Puedes revisar y editar lo que recuerda incluso después de iniciar otra sesión.",
      question: "Recuerda que usamos pnpm y Vitest en este proyecto.",
      action: "Guardado en la memoria de Nova",
      followUp: "¿Cómo ejecuto las pruebas del checkout?",
      answer: "Para ejecutar solo las pruebas del checkout, usa",
      result: "pnpm vitest run checkout",
    },
    {
      name: "Rutinas",
      description:
        "Programa tareas recurrentes en la misma conversación. Deja el servidor encendido y vuelve para consultar los resultados.",
      question: "Cada viernes, prepara las notas de la versión para los oyentes.",
      action: "Viernes a las 16:00",
      followUp: "Viernes · 16:00",
      answer:
        "Ahora puedes ajustar la velocidad de cada pódcast y reordenar los episodios de la cola.",
      result: "Borrador listo para revisar",
    },
    {
      name: "Orquestación",
      description:
        "Un modelo planifica y revisa. Otro implementa y prueba. Guarda la pareja en un perfil.",
      question: "Corrige el total del carrito cuando se aplica el descuento dos veces.",
      action: "Claude Code · Planificación",
      followUp: "Codex · Implementación",
      answer: "Corregí el descuento duplicado y añadí una prueba para solicitudes repetidas.",
      result: "Claude Code · Revisión completa",
    },
  ],
  features: "Del primer mensaje al pull request.",
  highlights: [
    [
      "Bots por proyecto",
      "Asigna una función, un modelo y permisos a cada bot. Cambia de modelo sin perder las notas ni las rutinas.",
    ],
    [
      "Trabajo en paralelo",
      "Usa un worktree de Git para cada agente. Revisa cambios, ejecuta pruebas y abre pull requests en el mismo lugar.",
    ],
    [
      "Aplicaciones conectadas",
      "Tus bots pueden buscar mensajes e incidencias en Slack, Gmail y GitHub con las herramientas de lectura de Composio.",
    ],
    [
      "Acceso remoto",
      "Empieza en el ordenador y responde desde el móvil. Conecta los dispositivos directamente o con Tailscale.",
    ],
  ],
  install: "Ejecuta AXCode en tu equipo",
  prerequisites: "Instala primero",
  desktop: "Escritorio",
  copy: "Copiar comandos",
  copied: "Copiado",
  manual: "Selecciona los comandos y cópialos manualmente.",
  webHint:
    "Abre el enlace privado de emparejamiento que aparece en la terminal. Deja el servidor en marcha.",
  desktopHint: "La aplicación se abre en modo de desarrollo. Deja la terminal abierta.",
  signIn:
    "En Configuración → Proveedores, inicia sesión con tu agente. Prueba Replay (dev) para explorar con respuestas grabadas.",
  guide: "Guía de instalación",
  source: "Desde el código fuente",
  faq: "Preguntas frecuentes",
  questions: [
    [
      "¿Necesito otra suscripción?",
      "AXCode es de código abierto. Usa las cuentas que ya tienes. Se aplican los límites y las tarifas de tus proveedores, incluso en las rutinas y las revisiones de memoria.",
    ],
    [
      "¿Adónde van mis datos?",
      "El servidor de AXCode almacena las conversaciones y las notas en tu equipo. Los proveedores elegidos pueden recibir mensajes, notas, código y resultados de comandos. Las consultas a las aplicaciones conectadas pasan por Composio.",
    ],
    [
      "¿Puedo desactivar la memoria?",
      "Sí. Desactívala en Configuración → Hilos → Memoria del agente. Las notas guardadas permanecen en el disco. Pausa o elimina la revisión diaria en Tareas programadas para detener también las llamadas al modelo.",
    ],
    [
      "¿Los bots pueden modificar archivos por su cuenta?",
      "Los bots nuevos usan Acceso completo cuando está disponible. Elige Supervisado para aprobar comandos y ediciones. Revisa los permisos antes de programar tareas.",
    ],
  ],
  license: "Licencia MIT",
  legal: "Avisos legales",
  legalIntro: "Privacidad, términos y seguridad de AXCode y Axurion Connect.",
  updated: "Última actualización:",
  credit: "Un fork independiente y no oficial de",
  independent:
    "AXCode no tiene relación con T3 Tools, Inc., que no mantiene ni respalda el proyecto.",
};

export const copy = { en, "pt-BR": ptBR, es };
