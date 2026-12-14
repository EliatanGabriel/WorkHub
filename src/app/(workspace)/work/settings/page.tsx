import { redirect } from "next/navigation";

/** Configurações unificadas em /settings (seção do espaço Trabalho). */
export default function WorkSettingsPage() {
  redirect("/settings#espaco-trabalho");
}
