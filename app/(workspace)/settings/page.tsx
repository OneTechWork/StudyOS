import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getStudentProfile } from "@/lib/queries/profile";
import { SettingsManager } from "@/components/settings/settings-manager";

export default async function SettingsPage() {
  await connection();

  const profile = await getStudentProfile();
  if (!profile) {
    redirect("/login");
  }

  return <SettingsManager profile={profile} />;
}
