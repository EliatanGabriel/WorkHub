import { SpaceSettingsForm } from "@/components/spaces/space-settings";
import { getSpacePreferences } from "@/modules/spaces/service";
export default async function FinanceSettingsPage() { return <div className="space-y-5"><div><h1 className="text-2xl font-semibold">Configurações financeiras</h1><p className="text-sm text-muted-foreground">Moeda, idioma, densidade, notificações e preferências só deste espaço.</p></div><SpaceSettingsForm spaceId="finance" preferences={await getSpacePreferences("finance")} /></div>; }
