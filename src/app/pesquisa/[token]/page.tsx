import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { SurveyFlow } from "@/components/SurveyFlow";
import { loadPublicSurvey } from "@/lib/survey-public";

export const metadata: Metadata = { title: "Pesquisa — Selbetti", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="min-h-screen bg-(--forest) px-4 py-16">
      <div className="mx-auto max-w-md text-center">
        <Logo variant="negativo" className="mx-auto h-10" />
        <div className="card mt-8"><h1 className="text-2xl">{title}</h1><p className="mt-2 text-(--ink-2)">{text}</p></div>
      </div>
    </div>
  );
}

/** Pesquisa pública de uma campanha (sem login): o token do endereço identifica o segmento e o grupo. */
export default async function PesquisaPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const r = await loadPublicSurvey(token);
  if (r.state === "missing") return <Message title="Link não encontrado" text="Confira o endereço com quem enviou o convite." />;
  if (r.state !== "ok") return <Message title="Pesquisa encerrada" text="Esta pesquisa não recebe mais respostas. Obrigado pelo interesse." />;
  if (!r.survey.cards.length) return <Message title="Pesquisa em preparação" text="Esta pesquisa ainda não está pronta. Tente de novo mais tarde." />;
  return <SurveyFlow survey={r.survey} />;
}
