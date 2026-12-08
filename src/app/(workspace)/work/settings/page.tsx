import { SpaceSettingsForm } from "@/components/spaces/space-settings";
import { getSpacePreferences } from "@/modules/spaces/service";
export default async function WorkSettingsPage() { return <div className="space-y-5"><div><h1 className="text-2xl font-semibold">Configurações de Trabalho</h1><p className="text-sm text-muted-foreground">Preferências independentes; configurações globais continuam em /settings.</p></div><SpaceSettingsForm spaceId="work" preferences={await getSpacePreferences("work")} /></div>; }
