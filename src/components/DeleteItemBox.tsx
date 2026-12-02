import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { Icon } from "@/components/Icon";

/**
 * Exclusão no fim da tela de edição. Só se exclui o que nenhuma entrevista usou; depois disso resta desativar
 * (desmarcar "Usar nas entrevistas"), o que tira o item das próximas entrevistas sem perder as respostas.
 */
export function DeleteItemBox({ action, segmentId, id, usedIn, noun, title }: { action: (fd: FormData) => Promise<void>; segmentId: string; id: string; usedIn: number; noun: "combinação" | "cartão"; title: string }) {
  const fem = noun === "combinação";
  return (
    <section className="card mt-6 !p-5" aria-label="Excluir">
      <h2 className="mb-1">Excluir {noun}</h2>
      {usedIn > 0 ? (
        <p className="text-sm text-(--ink-2)">{fem ? "Esta combinação" : "Este cartão"} já foi {fem ? "usada" : "usado"} em <b>{usedIn}</b> entrevista{usedIn === 1 ? "" : "s"}, então não pode ser {fem ? "excluída" : "excluído"} (as respostas dos clientes ficariam sem referência). Para {fem ? "tirá-la" : "tirá-lo"} das próximas entrevistas, desmarque “Usar nas entrevistas” e salve; {fem ? "ela" : "ele"} continua nos resultados.</p>
      ) : (
        <form action={action} className="flex flex-wrap items-center gap-3">
          <input type="hidden" name="segment_id" value={segmentId} />
          <input type="hidden" name="id" value={id} />
          <p className="min-w-60 flex-1 text-sm text-(--ink-2)">{fem ? "Ainda não foi usada" : "Ainda não foi usado"} em nenhuma entrevista, então pode ser {fem ? "excluída" : "excluído"}. Não dá para desfazer.</p>
          <ConfirmSubmit className="btn" danger confirmLabel="Excluir" title={`Excluir ${fem ? "esta" : "este"} ${noun}?`} message={`“${title}” sai do material e não dá para desfazer.`}><Icon name="delete" size={16} />Excluir {noun}</ConfirmSubmit>
        </form>
      )}
    </section>
  );
}
