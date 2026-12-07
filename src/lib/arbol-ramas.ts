// ---------------------------------------------------------------------------
// De quién cuelga cada persona en el árbol de la red (7-dic-2026)
//
// Esta regla vive aparte de `arbol.ts` **para poder probarla**: el resto de ese
// archivo habla con Prisma, y lo que puede fallar aquí falla en silencio —un
// renglón repetido, alguien colgando de sí mismo, un indicador contado dos
// veces— sin que `tsc`, `eslint` ni el build digan nada.
//
// ⚠️ **Y REVIERTE LA DECISIÓN DEL 23-SEP-2026.** Hasta hoy cada persona colgaba
// solo de su mentor, y el grupo era un dato de su renglón. El caso que lo
// cambió: **Hárold Narváez reúne cada semana a Harver y a Krystel en su Casa de
// Fe, y los dos colgaban de Juan Felipe**, su mentor — quien de verdad los
// acompaña no los veía en su red. Decisión del usuario con la medida delante:
// 61 ramas nuevas, y 31 personas que quedan colgando de dos sitios.
// ---------------------------------------------------------------------------

/// De un grupo, lo único que esta regla necesita: su identidad.
type ConId = { id: string };

/// Los tipos de grupo que existen: los tres de `faith_house_group` más Alpha,
/// que vive en su propia tabla.
export type TipoDeGrupoEnLaRed =
  | "CASA_DE_FE"
  | "RESTAURADOS"
  | "MENTORIA"
  | "ALPHA";

/// **¿Los miembros de este tipo de grupo cuelgan de quien lo lleva?**
///
/// ⚠️ **Solo Casa de Fe** (decisión del usuario, 7-dic-2026, el mismo día que
/// pidió lo de colgar). El motivo es su caso: Juan Felipe lleva «Restaura2
/// Jairo & Yuli» y **Jairo y Yuli son de la mesa ministerial** — acompañar a
/// una pareja en Restaurados, o dar una mentoría puntual, no es tenerlos en tu
/// línea, y colgarlos ahí decía algo falso de la estructura de la iglesia.
/// Medido ese día: de 61 ramas se quedan **33**, y se van 20 de Alpha, 5 de
/// Restaurados y 3 de mentorías.
///
/// Es la misma frontera que ya gobierna el taller, el correo de inscripción y
/// el recordatorio diario (§7, `rotulos.conTaller`).
///
/// ⚠️ **Y está escrito como un `switch` exhaustivo a propósito**: el día que
/// aparezca un quinto tipo de grupo, esto **no compila** hasta que alguien
/// decida si cuelga o no. Es la lección que este sistema ya pagó dos veces —
/// un tipo nuevo en una tabla compartida amplía en silencio todo lo que
/// consultaba esa tabla sin filtrar (§12.6).
export function elGrupoCuelgaEnLaRed(tipo: TipoDeGrupoEnLaRed): boolean {
  switch (tipo) {
    case "CASA_DE_FE":
      return true;
    // Discipulado de parejas: quien lo acompaña no se lleva a sus miembros a
    // su línea. Es el caso de Jairo y Yuli.
    case "RESTAURADOS":
    // Discipulado personalizado y puntual, por lo mismo.
    case "MENTORIA":
    // Pasar por un Alpha no es estar en la línea de quien lo lleva, y son 20
    // ramas: el grupo más numeroso de los que se dejan fuera.
    case "ALPHA":
      return false;
  }
}

/// **Por qué alguien cuelga de quien cuelga.** Los dos motivos pueden ser
/// ciertos a la vez —tu discípulo que además va a tu Casa de Fe— y entonces es
/// **un solo renglón** con los dos, no dos renglones.
export type MotivoDeLaRama<G extends ConId = ConId> = {
  /// Esa cuenta es su mentor. Es la línea de siempre, y manda.
  mentoria: boolean;
  /// Esa cuenta lleva estos grupos suyos —como líder o como encargada—, así que
  /// es quien lo reúne.
  grupos: G[];
};

export type RamaDeUnPadre<G extends ConId = ConId> = {
  learnerId: string;
  porQue: MotivoDeLaRama<G>;
};

/// **Los hijos directos de una cuenta en el árbol, y por qué cada uno está
/// ahí.** Devuelve los de mentoría primero, en el orden en que llegan, y
/// después los que solo cuelgan por un grupo.
export function ramasDeUnPadre<G extends ConId>(entrada: {
  /// La cuenta de la que cuelgan.
  cuenta: string;
  /// Los expedientes que acompaña como mentor.
  porMentoria: readonly string[];
  /// A quién reúne en sus grupos, y en cuáles.
  reunidos?: ReadonlyMap<string, readonly G[]>;
  /// ¿Este expediente lo dibuja el árbol? Los dados de baja quedan fuera, así
  /// que un miembro retirado no debe reaparecer por la puerta del grupo.
  dibujado: (learnerId: string) => boolean;
  /// La cuenta de un expediente, o `null` si no tiene. Sirve para que **nadie
  /// cuelgue de sí mismo**.
  cuentaDe: (learnerId: string) => string | null;
}): RamaDeUnPadre<G>[] {
  const { cuenta, porMentoria, reunidos, dibujado, cuentaDe } = entrada;
  const ramas: RamaDeUnPadre<G>[] = [];

  // **Por mentoría**, y manda: si además va a un grupo de esta cuenta, el
  // renglón lo dice con los dos motivos en vez de duplicarse.
  const yaPuestos = new Set<string>();
  for (const learnerId of porMentoria) {
    if (yaPuestos.has(learnerId)) continue;
    yaPuestos.add(learnerId);
    ramas.push({
      learnerId,
      porQue: { mentoria: true, grupos: [...(reunidos?.get(learnerId) ?? [])] },
    });
  }

  // **Y por los grupos que lleva**: los que no estaban ya por mentoría.
  for (const [learnerId, grupos] of reunidos ?? []) {
    if (yaPuestos.has(learnerId)) continue;
    // Un miembro dado de baja no está en el árbol: tampoco entra por aquí.
    if (!dibujado(learnerId)) continue;
    // ⚠️ Nadie cuelga de sí mismo. Un líder puede estar inscrito en su propio
    // grupo, y sin esto se volvería su propio hijo — con sus indicadores
    // contados dos veces.
    if (cuentaDe(learnerId) === cuenta) continue;

    yaPuestos.add(learnerId);
    ramas.push({ learnerId, porQue: { mentoria: false, grupos: [...grupos] } });
  }

  return ramas;
}

/// **Cuántas personas DISTINTAS hay en un subárbol**, dado el expediente propio
/// y los conjuntos de los hijos.
///
/// ⚠️ Existe porque **sumar los hijos cuenta dos veces** a quien cuelga de dos
/// sitios: hoy son 31 personas. Un número que se puede abrir tiene que contarse
/// con la misma regla que su lista (§12.6) — es el fallo que ya nos costó la
/// pantalla de Oración.
export function expedientesDelSubarbol(
  propio: string | null,
  deLosHijos: readonly ReadonlySet<string>[],
): Set<string> {
  const ids = new Set<string>();
  if (propio) ids.add(propio);
  for (const delHijo of deLosHijos) {
    for (const id of delHijo) ids.add(id);
  }
  return ids;
}
