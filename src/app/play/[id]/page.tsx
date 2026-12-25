import { notFound } from "next/navigation";
import { findEntry } from "~/game/levels";
import { Game } from "../../_components/Game";

export default async function Play({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!findEntry(id)) notFound();
  return <Game key={id} levelId={id} />;
}
