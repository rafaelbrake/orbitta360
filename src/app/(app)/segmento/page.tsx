import Link from "next/link";
import { redirect } from "next/navigation";
import { EmptyState } from "@/components/EmptyState";
import { Icon } from "@/components/Icon";
import { PageHeader, ProgressBar } from "@/components/ui";
import { SegmentOverviewTable } from "@/components/SegmentOverviewTable";
import { loadConfig, loadSegmentLeaders } from "@/lib/data";
import { loadSegmentOverview } from "@/lib/segment-overview";
import { requireProfile } from "@/lib/session";
import { GOAL } from "@/lib/validation";

/** Segmentos que o usuário consolida: os que lidera (ou todos, para a Diretoria Corporativa). */
export default async function SegmentosPage() {
  const { supabase, profile } = await requireProfile();
  const [config, leaders] = await Promise.all([loadConfig(supabase), loadSegmentLeaders(supabase)]);
  const mine = config.activeSegments.filter((s) => profile.role === "admin" || (leaders.get(s.id) ?? []).includes(profile.id));
  if (mine.length === 1 && profile.role !== "admin") redirect(`/segmento/${mine[0].id}`);
  const overview = profile.role === "admin" ? await loadSegmentOverview(supabase, config) : [];
  // Entrevistas de validação concluídas por segmento (a meta é GOAL em cada um)
  const interviews = profile.role === "admin" ? ((await supabase.from("validation_interviews").select("segment_id").eq("status", "concluida")).data ?? []) as { segment_id: string }[] : [];
  const concluded = new Map<string, number>();
  for (const i of interviews) concluded.set(i.segment_id, (concluded.get(i.segment_id) ?? 0) + 1);
  return (
    <div>
      <PageHeader title="Consolidação por segmento" subtitle="Prioridades, estratégia e book de cada segmento" />
      {profile.role === "admin" ? (
        <>
          <p className="mb-3 max-w-3xl text-sm text-(--ink-2)">Acompanhe cada segmento: o que os heads já avaliaram, o que o líder decidiu e o que as regionais disseram. Abra qualquer segmento para ver ou ajudar no preenchimento.</p>
          <SegmentOverviewTable rows={overview} />
          <h2 className="mt-8 mb-1">Validação com clientes</h2>
          <p className="mb-3 max-w-3xl text-sm text-(--ink-2)">Entrevistas concluídas por segmento. A meta é {GOAL} em cada um, para ter validação mínima das dores e das combinações.</p>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {config.activeSegments.map((s) => (
              <Link key={s.id} href={`/segmento/${s.id}/validacao`} className="card block !p-4 transition-shadow hover:shadow-(--shadow-2)">
                <div className="mb-2 font-semibold text-(--forest)">{s.name}</div>
                <ProgressBar done={Math.min(concluded.get(s.id) ?? 0, GOAL)} total={GOAL} unit="entrevistas" />
              </Link>
            ))}
          </div>
        </>
      ) : mine.length === 0 ? (
        <div className="card"><EmptyState icon="target" title="Você não lidera nenhum segmento">A Diretoria Corporativa atribui os líderes em Segmentos.</EmptyState></div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {mine.map((s) => (
            <Link key={s.id} href={`/segmento/${s.id}`} className="card flex items-center gap-3 !p-4 transition-shadow hover:shadow-(--shadow-2)">
              <span className="grid size-10 place-items-center rounded-full bg-(--brand-100) text-(--brand-800)"><Icon name="target" size={20} /></span>
              <div className="min-w-0 flex-1"><div className="font-semibold text-(--forest)">{s.name}</div><div className="text-xs text-(--ink-3)">{s.leader ? `Líder: ${s.leader}` : "Sem líder atribuído"}</div></div>
              <Icon name="arrow_forward" size={18} className="text-(--ink-3)" />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
