import { RoomScreen } from "@/components/undercover/RoomScreen";

export default async function UndercoverRoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <RoomScreen code={code.toUpperCase().slice(0, 4)} />;
}
