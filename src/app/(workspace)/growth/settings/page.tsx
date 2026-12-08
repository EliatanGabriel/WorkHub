import { SpaceSettingsForm } from "@/components/spaces/space-settings";
import { getSpacePreferences } from "@/modules/spaces/service";
export default async function GrowthSettingsPage() { return <div className="space-y-5"><div><h1 className="text-2xl font-semibold">Configurações de Desenvolvimento pessoal</h1><p className="text-sm text-muted-foreground">Preferências separadas deste espaço.</p></div><SpaceSettingsForm spaceId="growth" preferences={await getSpacePreferences("growth")} /></div>; }
