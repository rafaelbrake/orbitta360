"use client";

import { Icon } from "@/components/Icon";

/** Várias opções ao mesmo tempo (botões que ligam e desligam). `big` é o tamanho da pesquisa pública, para o toque no celular. */
export function MultiChoice<T extends string>({ label, options, value, onChange, big = false }: {
  label: string; options: readonly { key: T; label: string }[]; value: readonly T[]; onChange: (next: T[]) => void; big?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = value.includes(o.key);
        return (
          <button key={o.key} type="button" aria-pressed={on} onClick={() => onChange(options.map((x) => x.key).filter((k) => (k === o.key ? !on : value.includes(k))))}
            className={`btn ${big ? "!min-h-12 !px-5 !text-base !font-semibold" : "btn-sm"} ${on ? "!border-(--brand) !bg-(--brand) !text-white" : ""}`}>
            {on && <Icon name="check_circle" size={big ? 18 : 14} />}{o.label}
          </button>
        );
      })}
    </div>
  );
}
