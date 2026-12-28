import "server-only";
import { getSetting } from "./settings";

// Estetica nova (audio e video separados). Desligada: so administradores veem, para aprovar antes.
// Ligada em Admin > Aparencia: todo mundo ve.
export async function newLookForAll() {
  return (await getSetting("estetica_nova")) === "on";
}

export async function newLook(user: { role: string } | null) {
  return user?.role === "admin" || (await newLookForAll());
}
