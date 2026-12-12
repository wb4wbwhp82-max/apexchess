import { DuelClient } from "./DuelClient";

export default async function DuelPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <DuelClient code={code.toUpperCase()} />;
}
