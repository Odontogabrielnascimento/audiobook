"use client";

import { useActionState, useEffect, useRef } from "react";
import { createCoupon, type CouponFormState } from "../actions";

export function CouponForm() {
  const [state, action, pending] = useActionState<CouponFormState, FormData>(createCoupon, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-1">
          <label className="label" htmlFor="code">Código</label>
          <input id="code" name="code" className="input uppercase" placeholder="IGREJA20" required maxLength={30} />
        </div>
        <div>
          <label className="label" htmlFor="kind">Tipo</label>
          <select id="kind" name="kind" className="input">
            <option value="percent">Porcentagem (%)</option>
            <option value="fixed">Valor em R$</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="amount">Desconto</label>
          <input id="amount" name="amount" className="input" inputMode="decimal" placeholder="20" required />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="duration">Vale em</label>
          <select id="duration" name="duration" className="input">
            <option value="first">Só na primeira cobrança</option>
            <option value="forever">Todas as cobranças</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="plans">Planos</label>
          <select id="plans" name="plans" className="input">
            <option value="all">Mensal e anual</option>
            <option value="monthly">Só mensal</option>
            <option value="yearly">Só anual</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="valid_until">Último dia para usar (opcional)</label>
          <input id="valid_until" name="valid_until" type="date" className="input" />
        </div>
        <div>
          <label className="label" htmlFor="max_uses">Limite de pessoas (opcional)</label>
          <input id="max_uses" name="max_uses" className="input" inputMode="numeric" placeholder="Sem limite" />
        </div>
      </div>
      {state?.error && <p className="text-sm text-danger">{state.error}</p>}
      {state?.ok && <p className="text-sm text-accent">Cupom criado.</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Criando..." : "Criar cupom"}</button>
    </form>
  );
}
