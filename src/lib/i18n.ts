export const localeValues = ["pt-BR", "en"] as const;
export type Locale = (typeof localeValues)[number];

type Dictionary = {
  groups: Record<string, string>;
  nav: Record<string, string>;
  common: {
    search: string;
    create: string;
    notifications: string;
    skipToContent: string;
    openNotifications: string;
    createItem: string;
  };
};

const ptBR: Dictionary = {
  groups: {
    overview: "Visão geral",
    management: "Gestão",
    personal: "Organização pessoal",
    insights: "Insights e sistema",
  },
  nav: {
    dashboard: "Dashboard",
    inbox: "Caixa de entrada",
    notifications: "Notificações",
    users: "Usuários",
    projects: "Projetos",
    ideas: "Ideias",
    demands: "Demandas",
    qa: "QA e testes",
    releases: "Versões",
    bugs: "Bugs",
    workflows: "Workflows",
    gantt: "Cronograma",
    tasks: "Tarefas",
    calendar: "Calendário",
    time: "Registro de tempo",
    goals: "Metas",
    templates: "Modelos",
    knowledge: "Base de conhecimento",
    reports: "Relatórios",
    activity: "Atividades",
    assistant: "Assistente",
    import: "Importar dados",
    settings: "Configurações",
  },
  common: {
    search: "Pesquisar",
    create: "Criar",
    notifications: "Notificações",
    skipToContent: "Pular para o conteúdo",
    openNotifications: "Abrir notificações",
    createItem: "Criar item na caixa de entrada",
  },
};

const en: Dictionary = {
  groups: {
    overview: "Overview",
    management: "Management",
    personal: "Personal organization",
    insights: "Insights & system",
  },
  nav: {
    dashboard: "Dashboard",
    inbox: "Inbox",
    notifications: "Notifications",
    users: "Users",
    projects: "Projects",
    ideas: "Ideas",
    demands: "Demands",
    qa: "QA & testing",
    releases: "Releases",
    bugs: "Bugs",
    workflows: "Workflows",
    gantt: "Timeline",
    tasks: "Tasks",
    calendar: "Calendar",
    time: "Time tracking",
    goals: "Goals",
    templates: "Templates",
    knowledge: "Knowledge base",
    reports: "Reports",
    activity: "Activity",
    assistant: "Assistant",
    import: "Import data",
    settings: "Settings",
  },
  common: {
    search: "Search",
    create: "Create",
    notifications: "Notifications",
    skipToContent: "Skip to content",
    openNotifications: "Open notifications",
    createItem: "Create inbox item",
  },
};

export const dictionaries: Record<Locale, Dictionary> = { "pt-BR": ptBR, en };

export function getDictionary(locale: string | undefined | null): Dictionary {
  return dictionaries[(locale as Locale) in dictionaries ? (locale as Locale) : "pt-BR"];
}
