export type ProjectLinkType = "REPO" | "DEPLOY" | "DOCS" | "DESIGN" | "OTHER";

export type ProjectLinkItem = {
  id: string;
  type: ProjectLinkType;
  label: string;
  url: string;
};

export const PROJECT_LINK_TYPES: Record<ProjectLinkType, string> = {
  REPO: "Repositório",
  DEPLOY: "Deploy",
  DOCS: "Documentação",
  DESIGN: "Design",
  OTHER: "Outro",
};
