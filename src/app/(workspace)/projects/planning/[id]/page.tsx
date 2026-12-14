import { notFound } from "next/navigation";
import { getProjectPlanningBundle } from "@/modules/project-planning/service";
import {
  createAdrAction,
  createDocumentAction,
  createFeatureAction,
  createModuleAction,
  createStageAction,
  createTechnologyAction,
  deleteAdrAction,
  deleteDocumentAction,
  deleteFeatureAction,
  deleteModuleAction,
  deleteStageAction,
  deleteTechnologyAction,
  saveArchitectureAction,
  saveDataModelAction,
  saveStrategyAction,
  seedSuggestedStagesAction,
  updateAdrAction,
  updateDocumentAction,
  updateFeatureAction,
  updateProjectGeneralInfoAction,
  updateModuleAction,
  updateStageAction,
  updateTechnologyAction,
} from "@/modules/project-planning/actions";
import { ProjectPlanningWorkspace } from "@/components/project-planning/project-planning-workspace";

export default async function ProjectPlanningDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bundle = await getProjectPlanningBundle(id);
  if (!bundle) notFound();

  const actions = {
    updateGeneralInfo: updateProjectGeneralInfoAction,
    saveStrategy: saveStrategyAction,
    saveArchitecture: saveArchitectureAction,
    saveDataModel: saveDataModelAction,
    technology: {
      create: createTechnologyAction,
      update: updateTechnologyAction,
      remove: deleteTechnologyAction,
    },
    module: {
      create: createModuleAction,
      update: updateModuleAction,
      remove: deleteModuleAction,
    },
    feature: {
      create: createFeatureAction,
      update: updateFeatureAction,
      remove: deleteFeatureAction,
    },
    stage: {
      create: createStageAction,
      update: updateStageAction,
      remove: deleteStageAction,
      seed: seedSuggestedStagesAction,
    },
    document: {
      create: createDocumentAction,
      update: updateDocumentAction,
      remove: deleteDocumentAction,
    },
    adr: {
      create: createAdrAction,
      update: updateAdrAction,
      remove: deleteAdrAction,
    },
  };

  return <ProjectPlanningWorkspace bundle={bundle} actions={actions} />;
}
