"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icon";
import type { SaveResult } from "@/app/actions/bu";

/**
 * Grava `value` depois de uma pausa nas mudanças. Os valores devem ser trocados por novos objetos a cada mudança
 * (a comparação é por referência). Uma gravação só começa quando a anterior termina, para a ordem no banco ser a da tela.
 * Se der erro, o valor continua na tela e a próxima mudança tenta de novo.
 */
export function useSaveQueue<T>(value: T, save: (v: T) => Promise<SaveResult>, delay = 700) {
  const [saved, setSaved] = useState(value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const saveRef = useRef(save);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const dirty = value !== saved;

  useEffect(() => { saveRef.current = save; });

  useEffect(() => {
    if (value === saved) return;
    const timer = setTimeout(() => {
      queue.current = queue.current.then(async () => {
        setBusy(true);
        try {
          const r = await saveRef.current(value);
          if (r.ok) { setSaved(value); setError(null); } else setError(r.error);
        } catch {
          setError("Sem conexão. O que você preencheu continua na tela; tente de novo.");
        } finally {
          setBusy(false);
        }
      });
    }, delay);
    return () => clearTimeout(timer);
  }, [value, saved, delay]);

  useEffect(() => {
    if (!dirty && !busy) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, busy]);

  return { dirty, busy, error };
}

/** Indicador discreto do estado da gravação. */
export function SaveState({ dirty, busy, error }: { dirty: boolean; busy: boolean; error: string | null }) {
  if (error) return <span role="alert" className="inline-flex items-center gap-1 text-sm font-semibold text-(--danger)"><Icon name="error" size={16} />{error}</span>;
  if (busy || dirty) return <span role="status" className="inline-flex items-center gap-1 text-sm text-(--ink-3)"><Icon name="progress_activity" size={16} className="animate-spin" />Salvando…</span>;
  return <span role="status" className="inline-flex items-center gap-1 text-sm text-(--brand-800)"><Icon name="check_circle" size={16} />Salvo</span>;
}
