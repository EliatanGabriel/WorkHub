import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { freshTestDb, resetModules } from "../helpers/db";

const PROJECT_ID = "11111111-1111-4111-8111-111111111111";

let db: typeof import("@/lib/db/client").db;
let schema: typeof import("@/lib/db/schema");
let planning: typeof import("@/modules/project-planning/service");

beforeAll(async () => {
  freshTestDb("project-planning-complete");
  await resetModules();
  const clientMod = await import("@/lib/db/client");
  await clientMod.dbReady;
  db = clientMod.db;
  await db.$client.execute("PRAGMA foreign_keys = ON");
  schema = await import("@/lib/db/schema");
  planning = await import("@/modules/project-planning/service");
});

afterAll(async () => {
  const { libsqlClient } = await import("@/lib/db/client");
  libsqlClient.close();
});

describe("Planejamento de projetos (DB real)", () => {
  it("persiste todas as seções, calcula progresso e aplica etapas sugeridas", async () => {
    const now = new Date();
    await db.insert(schema.projects).values({
      id: PROJECT_ID,
      name: "Portal de clientes",
      description: "Ideia inicial",
      identifier: "PORTAL",
      status: "not_started",
      startDate: new Date("2026-12-14T00:00:00"),
      createdAt: now,
      updatedAt: now,
    });

    await planning.updateProjectGeneralInfo(PROJECT_ID, {
      projectId: PROJECT_ID,
      problem: "Processos comerciais dispersos",
      mainObjective: "Centralizar solicitações",
      targetAudience: "Equipe comercial",
      projectType: "Sistema web",
      businessModel: "Uso interno",
    });

    await planning.upsertProjectStrategy({
      projectId: PROJECT_ID,
      vision: "Um único portal para o time comercial",
      specificObjectives: "Reduzir retrabalho\nPadronizar solicitações",
      identifiedProblem: "Informações dispersas",
      proposedSolution: "Portal com formulários e acompanhamento",
      targetAudience: "Comercial",
      differentiators: "Integração com a base atual",
      valueProposition: "Agilidade e rastreabilidade",
      revenueSources: "",
      requirementsConstraints: "Limitar acesso por perfil",
    });

    await planning.upsertProjectArchitecture({
      projectId: PROJECT_ID,
      architectureType: "Monolito modular",
      systemOrganization: "Camadas de domínio, aplicação e infraestrutura",
      frontend: "Next.js",
      backend: "Server actions",
      database: "libSQL",
      apisIntegrations: "API interna de clientes",
      authAuthorization: "Gate compartilhado do WorkHub",
      hostingInfrastructure: "Servidor interno",
      environments: "development, staging, production",
      folderStructure: "src/app\nsrc/modules\nsrc/components",
      folderStructureNotes: "Seguir padrão existente",
      flowDescription: "Solicitação -> análise -> execução",
      importantFlows: "Cadastro e aprovação",
      businessRules: "Solicitações críticas exigem aprovação",
    });

    await planning.upsertProjectDataModel({
      projectId: PROJECT_ID,
      databaseChoice: "libSQL",
      entities: "Cliente, Solicitação",
      tables: "clients, requests",
      fields: "id, name, status",
      dataTypes: "text, integer",
      relationships: "Solicitação pertence a Cliente",
      integrityRules: "Exclusão em cascata",
      notes: "",
      diagram: "",
    });

    const technologyId = await planning.createTechnology({
      projectId: PROJECT_ID,
      name: "Next.js",
      category: "Frameworks",
      purpose: "Interface web",
      officialUrl: "https://nextjs.org",
      notes: "",
      status: "PLANNED",
    });
    const moduleId = await planning.createModule({
      projectId: PROJECT_ID,
      name: "Solicitações",
      description: "Fluxo principal",
    });
    const featureId = await planning.createFeature({
      projectId: PROJECT_ID,
      moduleId,
      name: "Criar solicitação",
      description: "Formulário de entrada",
      objective: "Registrar necessidades",
      priority: "ALTA",
      status: "PLANEJADA",
      requirements: "Selecionar cliente",
      technicalNotes: "",
    });
    const stageId = await planning.createStage({
      projectId: PROJECT_ID,
      name: "Etapa inicial",
      description: "Ajustes iniciais",
      startDate: "2026-12-14",
      endDate: "2026-12-20",
      status: "PLANEJADA",
      priority: "MEDIA",
      notes: "",
    });
    const documentId = await planning.createDocument({
      projectId: PROJECT_ID,
      title: "Especificação funcional",
      category: "Requisitos funcionais",
      content: "Fluxos e regras",
    });
    const adrId = await planning.createAdr({
      projectId: PROJECT_ID,
      title: "Adotar libSQL",
      context: "Persistência local e remota",
      decision: "Usar libSQL",
      alternatives: "SQLite puro",
      rationale: "Compatibilidade com o WorkHub",
      consequences: "Dependência do cliente libsql",
      decisionDate: "2026-12-14",
    });

    const overview = await planning.getProjectPlanningOverview(PROJECT_ID);
    expect(overview).not.toBeNull();
    expect(overview!.progress).toBe(100);
    expect(overview!.counts).toMatchObject({
      technologies: 1,
      modules: 1,
      features: 1,
      stages: 1,
      documents: 1,
      adrs: 1,
    });

    expect(await planning.getTechnologyById(technologyId, PROJECT_ID)).toMatchObject({ name: "Next.js" });
    expect(await planning.getFeatureById(featureId, PROJECT_ID)).toMatchObject({ moduleId });
    expect(await planning.getStageById(stageId, PROJECT_ID)).toMatchObject({ status: "PLANEJADA" });
    expect(await planning.getDocumentById(documentId, PROJECT_ID)).toMatchObject({ title: "Especificação funcional" });
    expect(await planning.getAdrById(adrId, PROJECT_ID)).toMatchObject({ title: "Adotar libSQL" });

    const seeded = await planning.seedSuggestedStages(PROJECT_ID);
    expect(seeded).toEqual({ created: 10, skipped: 0 });
    expect((await planning.listProjectStages(PROJECT_ID)).length).toBe(11);
    expect(await planning.seedSuggestedStages(PROJECT_ID)).toEqual({ created: 0, skipped: 10 });

    await planning.updateStage(stageId, {
      projectId: PROJECT_ID,
      name: "Etapa inicial revisada",
      description: "Ajustes validados",
      startDate: "2026-12-14",
      endDate: "2026-12-21",
      status: "EM_ANDAMENTO",
      priority: "CRITICA",
      notes: "Priorizada",
    });
    expect(await planning.getStageById(stageId, PROJECT_ID)).toMatchObject({
      name: "Etapa inicial revisada",
      status: "EM_ANDAMENTO",
      priority: "CRITICA",
    });

    await planning.deleteModule(moduleId, PROJECT_ID);
    expect(await planning.getFeatureById(featureId, PROJECT_ID)).toMatchObject({ moduleId: null });

    const bundle = await planning.getProjectPlanningBundle(PROJECT_ID);
    expect(bundle).not.toBeNull();
    expect(bundle!.technologies.length).toBe(1);
    expect(bundle!.documents.length).toBe(1);
    expect(bundle!.adrs.length).toBe(1);

    const list = await planning.getPlanningProjects();
    expect(list.find((item) => item.id === PROJECT_ID)).toMatchObject({
      progress: 100,
      technologies: 1,
      stages: 11,
    });

    await db.delete(schema.projects).where(eq(schema.projects.id, PROJECT_ID));
    expect(await planning.listProjectTechnologies(PROJECT_ID)).toHaveLength(0);
    expect(await planning.listProjectStages(PROJECT_ID)).toHaveLength(0);
    expect(await planning.listProjectDocuments(PROJECT_ID)).toHaveLength(0);
    expect(await planning.listProjectAdrs(PROJECT_ID)).toHaveLength(0);
  });
});
