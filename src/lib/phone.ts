// Numeros de WhatsApp: pais escolhido numa lista + numero local.
// Usado no Admin (formulario e validacao). Guardado so com digitos, com o codigo do pais (ex.: 5535999990000).

export type CountryId = "br" | "us" | "pt" | "other";

export const COUNTRIES: { id: CountryId; label: string; code: string; placeholder: string }[] = [
  { id: "br", label: "Brasil (+55)", code: "55", placeholder: "(35) 99999-0000" },
  { id: "us", label: "EUA / Canadá (+1)", code: "1", placeholder: "(857) 588-4230" },
  { id: "pt", label: "Portugal (+351)", code: "351", placeholder: "912 345 678" },
  { id: "other", label: "Outro país", code: "", placeholder: "+44 7700 900123" },
];

// Separa o numero guardado em pais + numero local, para mostrar no formulario
export function splitStored(p: string | null | undefined): { country: CountryId; national: string } {
  if (!p) return { country: "br", national: "" };
  if (/^55\d{10,11}$/.test(p)) {
    const d = p.slice(2);
    return { country: "br", national: `(${d.slice(0, 2)}) ${d.slice(2, -4)}-${d.slice(-4)}` };
  }
  if (/^1\d{10}$/.test(p)) {
    const d = p.slice(1);
    return { country: "us", national: `(${d.slice(0, 3)}) ${d.slice(3, 6)}-${d.slice(6)}` };
  }
  if (/^351\d{9}$/.test(p)) {
    const d = p.slice(3);
    return { country: "pt", national: `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` };
  }
  return { country: "other", national: `+${p}` };
}

// Junta pais + numero digitado. Retorna o numero completo (so digitos) ou o motivo do erro.
export function normalizePhone(country: CountryId, raw: string): { phone: string } | { error: string } {
  const typed = raw.trim();
  let d = typed.replace(/\D/g, "");
  if (!d) return { phone: "" };
  if (typed.startsWith("00")) d = d.slice(2);
  const c = COUNTRIES.find((x) => x.id === country) ?? COUNTRIES[0];

  if (c.id === "other") {
    if (!typed.startsWith("+") && !typed.startsWith("00")) {
      return { error: "Em “Outro país”, digite o número começando com + e o código do país. Ex.: +44 7700 900123." };
    }
    return /^[1-9]\d{7,14}$/.test(d) ? { phone: d } : { error: "Número de WhatsApp inválido. Confira o código do país e o número." };
  }

  // Se a pessoa digitou tambem o codigo do pais (+55, +1...), tira para validar so o numero local
  if ((typed.startsWith("+") || typed.startsWith("00")) && d.startsWith(c.code)) d = d.slice(c.code.length);

  if (c.id === "br") {
    // Celular: DDD + 9 + 8 digitos. Fixo: DDD + 8 digitos comecando de 2 a 5.
    const mobile = /^[1-9][1-9]9\d{8}$/.test(d);
    const landline = /^[1-9][1-9][2-5]\d{7}$/.test(d);
    if (!mobile && !landline) {
      return { error: "Este número não é de um telefone brasileiro (DDD + número, ex.: (35) 99999-0000). Se for de outro país, escolha o país na lista." };
    }
  } else if (c.id === "us") {
    if (!/^[2-9]\d{2}[2-9]\d{6}$/.test(d)) return { error: "Número dos EUA/Canadá: código de área + 7 dígitos, ex.: (857) 588-4230." };
  } else if (c.id === "pt") {
    if (!/^9\d{8}$/.test(d)) return { error: "Celular de Portugal: 9 dígitos começando com 9, ex.: 912 345 678." };
  }
  return { phone: c.code + d };
}
