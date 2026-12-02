import { redirect } from "next/navigation";

/** O material das entrevistas agora tem cadastro próprio (Cadastros → Combinações e Cartões de dor). */
export default async function MaterialPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  redirect(`/admin/combinacoes?segmento=${id}`);
}
