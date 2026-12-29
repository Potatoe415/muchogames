import { HomeScreen } from "@/components/undercover/HomeScreen";

/** Invite link and QR code: the home screen with the code already typed. */
export default async function UndercoverJoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <HomeScreen inviteCode={code.toUpperCase().slice(0, 4)} />;
}
