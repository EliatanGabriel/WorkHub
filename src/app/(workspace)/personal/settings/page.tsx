import { SpaceSettingsForm } from "@/components/spaces/space-settings";
import { getSpacePreferences } from "@/modules/spaces/service";
export default async function PersonalSettingsPage() { return <div className="space-y-5"><div><h1 className="text-2xl font-semibold">Configurações pessoais</h1><p className="text-sm text-muted-foreground">Preferências independentes do espaço Organização pessoal.</p></div><SpaceSettingsForm spaceId="personal" preferences={await getSpacePreferences("personal")} /></div>; }
