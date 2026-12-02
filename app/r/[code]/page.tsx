import { RoomScreen } from "./room-screen";

export default async function RoomPage({ params }: { params: Promise<{ code: string }> }) {
  return <RoomScreen code={(await params).code.toUpperCase()} />;
}
