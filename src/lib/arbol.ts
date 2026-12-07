import {
  LearnerStatus,
  MilestoneKind,
  MilestoneStatus,
  Operation72Status,
  Phase,
  Role,
} from "@iglesia/prisma-client";
import { getPrisma } from "@/lib/prisma";
import {
  elGrupoCuelgaEnLaRed,
  expedientesDelSubarbol,
  type MotivoDeLaRama as MotivoDeLaRamaGenerico,
  ramasDeUnPadre,
} from "@/lib/arbol-ramas";
import { veTodaLaRed, type UsuarioSesion } from "@/lib/auth";
import { nombreCompleto } from "@/lib/dominio";
import { urgenciaDe } from "@/lib/op72";
import { DIAS_SIN_CONTACTO } from "@/lib/red";

/// Días recientes que cuentan como «nuevo» en los indicadores de red.
export const DIAS_NUEVO = 30;

export type IndicadoresDeRed = {
  personas: number;
  porFase: Record<Phase, number>;
  activas: number;
  estancadas: number;
  operacion72Vencida: number;
  bautismos: number;
  encuentros: number;
  graduaciones: number;
  multiplicadores: number;
  nuevas: number;
};

/// **Un grupo que alguien lleva**, para el renglón del árbol. Con cuánta gente
/// reúne: es el dato que convierte «Hárold, discípulo de Juan Felipe» en
/// «Hárold, que además reúne a dos personas cada semana».
export type GrupoQueReune = {
  tipo: "alpha" | "casa-de-fe";
  id: string;
  nombre: string;
  personas: number;
};

/// **Un grupo al que alguien ASISTE**, llevado por otra persona.
export type GrupoAlQueVa = {
  tipo: "alpha" | "casa-de-fe";
  id: string;
  nombre: string;
  lider: string;
  /// La CUENTA de quien lo lleva. Hace falta en id y no solo en nombre para
  /// poder responder «¿lo reúne su propio mentor, o alguien de otra línea?»
  /// sin comparar cadenas de texto.
  liderId: string;
};

export type NodoDeRed = {
  /// `learnerId` cuando la persona tiene expediente; nulo para un líder que
  /// nunca fue registrado como aprendiz (el pastor fundador, por ejemplo).
  learnerId: string | null;
  userId: string | null;
  nombre: string;
  rol: Role | null;
  fase: Phase | null;
  estado: LearnerStatus | null;
  alertas: string[];
  /// Personas que acompaña directamente.
  aCargo: number;
  /// Todo lo que cuelga de esta persona, sin contarla a ella.
  enLaRed: number;
  indicadores: IndicadoresDeRed;
  /// Los Alpha y Casas de Fe que lleva —como líder o como encargada—, con
  /// cuánta gente reúne en cada uno.
  ///
  /// ⚠️ **CAMBIADO EL 7-DIC-2026, Y REVIERTE LA DECISIÓN DEL 23-SEP.** Hasta
  /// hoy esto era solo un dato del renglón y **no colgaba a nadie**: cada
  /// persona colgaba únicamente de su mentor. El argumento de entonces era que
  /// un árbol donde los miembros cuelguen de su líder de grupo deja a la misma
  /// persona en dos sitios cuando su mentor y su líder son distintos — y sigue
  /// siendo verdad: eran 9 de 20 entonces y hoy son **31 de 60**.
  ///
  /// El usuario lo decidió al revés con ese número delante (y un mockup), y el
  /// motivo es el caso que lo destapó: **Hárold Narváez reúne cada semana a
  /// Harver y a Krystel en su Casa de Fe, y los dos colgaban de Juan Felipe**,
  /// su mentor. Quien de verdad los acompaña no los veía en su red.
  ///
  /// **Lo que NO cambió:** la mentoría sigue definiendo la línea y nadie se
  /// movió de donde estaba; el grupo **añade** una rama. Y quien cumple las dos
  /// cosas sale **una sola vez** bajo ese padre, con los dos motivos en
  /// `porQue` — y los indicadores cuentan **personas distintas**, no renglones.
  reune: GrupoQueReune[];
  /// Los grupos a los que va, llevados por otra persona.
  enElGrupoDe: GrupoAlQueVa[];
  /// Cuántos jóvenes acompaña en GI.
  giACargo: number;
  /// **Por qué esta persona cuelga de quien cuelga** (7-dic-2026).
  ///
  /// Sin esto el árbol enseñaría ramas nuevas sin decir de dónde salen, y la
  /// misma persona aparecería dos veces sin explicación. Vacío en las raíces,
  /// que no cuelgan de nadie.
  porQue: MotivoDeLaRama;
  hijos: NodoDeRed[];
};

/// **Por qué alguien cuelga de quien cuelga.** La regla y sus pruebas viven en
/// `arbol-ramas.ts`, aparte porque este archivo habla con Prisma y eso no se
/// puede probar.
export type MotivoDeLaRama = MotivoDeLaRamaGenerico<GrupoQueReune>;

const SIN_MOTIVO: MotivoDeLaRama = { mentoria: false, grupos: [] };

function faseVacia(): Record<Phase, number> {
  return { GANAR: 0, FORTALECER: 0, ENTRENAR: 0, MULTIPLICAR: 0 };
}

function indicadoresVacios(): IndicadoresDeRed {
  return {
    personas: 0,
    porFase: faseVacia(),
    activas: 0,
    estancadas: 0,
    operacion72Vencida: 0,
    bautismos: 0,
    encuentros: 0,
    graduaciones: 0,
    multiplicadores: 0,
    nuevas: 0,
  };
}

function sumar(destino: IndicadoresDeRed, origen: IndicadoresDeRed) {
  destino.personas += origen.personas;
  for (const fase of Object.keys(destino.porFase) as Phase[]) {
    destino.porFase[fase] += origen.porFase[fase];
  }
  destino.activas += origen.activas;
  destino.estancadas += origen.estancadas;
  destino.operacion72Vencida += origen.operacion72Vencida;
  destino.bautismos += origen.bautismos;
  destino.encuentros += origen.encuentros;
  destino.graduaciones += origen.graduaciones;
  destino.multiplicadores += origen.multiplicadores;
  destino.nuevas += origen.nuevas;
}

/// El árbol de discipulado (§9).
///
/// La jerarquía no es un campo: sale de `MentorRelationship`, que es la
/// relación viva entre un líder y quien acompaña. Un aprendiz que ya lidera
/// aparece dos veces en el mismo nodo —su fase como discípulo y su rol como
/// líder— porque es la misma persona.
///
/// Se arma completo en el servidor y luego se recorta a la rama de quien mira:
/// nadie recibe en el navegador una rama que no le corresponde (§9.2).
export async function cargarArbol(usuario: UsuarioSesion, ahora = new Date()) {
  const prisma = await getPrisma();

  const [usuarios, aprendices, contactos, operaciones] = await Promise.all([
    prisma.appUser.findMany({
      where: { active: true },
      select: { id: true, fullName: true, role: true, personId: true },
    }),
    prisma.learnerProfile.findMany({
      // Los dados de baja (Retirado) no salen en el árbol de la red.
      where: { status: { not: LearnerStatus.RETIRADO } },
      select: {
        id: true,
        personId: true,
        phase: true,
        status: true,
        createdAt: true,
        person: { select: { firstName: true, lastName: true } },
        operation72: { select: { status: true, deadlineAt: true } },
        milestones: {
          where: { status: MilestoneStatus.COMPLETADO },
          select: { kind: true },
        },
        faithHouseProgress: { select: { completedAt: true } },
        privateNotes: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { createdAt: true },
        },
        mentorRelationships: {
          where: { endedAt: null },
          orderBy: { startedAt: "desc" },
          take: 1,
          select: { mentorId: true },
        },
      },
    }),
    prisma.contactAttempt.groupBy({
      by: ["operation72Id"],
      _max: { occurredAt: true },
    }),
    prisma.operation72.findMany({ select: { id: true, learnerId: true } }),
  ]);

  // **Quién reúne a quién.** Los tres van en UN solo `$transaction`, que es un
  // solo viaje al pooler: con `PrismaPg max: 1` tres consultas sueltas serían
  // tres latencias en fila (la regla del 7-sep-2026).
  const [casas, alphas, giPorLider] = await prisma.$transaction([
    prisma.faithHouseGroup.findMany({
      where: { closedAt: null },
      select: {
        id: true,
        name: true,
        // Hace falta para saber si cuelga en la red: en esta tabla viven los
        // tres tipos y solo Casa de Fe cuelga (7-dic-2026).
        kind: true,
        leaderId: true,
        coLeaders: { select: { userId: true } },
        members: { select: { learnerId: true } },
      },
    }),
    prisma.alphaProgram.findMany({
      where: { closedAt: null },
      select: {
        id: true,
        name: true,
        leaderId: true,
        coLeaders: { select: { userId: true } },
        enrollments: { select: { learnerId: true } },
      },
    }),
    // Se cuentan en memoria y no con un `groupBy`: son unas decenas de filas,
    // y así cabe en el mismo `$transaction` sin pelear con los tipos.
    prisma.giAssignment.findMany({
      where: { endedAt: null },
      select: { leaderId: true },
    }),
  ]);

  const nombrePorCuenta = new Map(usuarios.map((u) => [u.id, u.fullName]));
  const giACargoPorCuenta = new Map<string, number>();
  for (const fila of giPorLider) {
    giACargoPorCuenta.set(
      fila.leaderId,
      (giACargoPorCuenta.get(fila.leaderId) ?? 0) + 1,
    );
  }

  /// Los grupos que lleva cada cuenta: **el líder y sus encargados**, porque
  /// desde el 21-sep-2026 un grupo lo puede llevar más de uno y el que no
  /// figura como `leaderId` lo reúne igual.
  const reunePorCuenta = new Map<string, GrupoQueReune[]>();
  /// Y a la inversa: en qué grupo está cada expediente, con quién lo lleva.
  const vaAlGrupoPorAprendiz = new Map<string, GrupoAlQueVa[]>();
  /// **A quién reúne cada cuenta, para colgarlos de ella** (7-dic-2026).
  ///
  /// Misma lista de cuentas que `reunePorCuenta` —el líder **y** sus
  /// encargados—, porque en todo el resto del sistema «llevar un grupo»
  /// significa eso desde el 21-sep. Los encargados añaden solo 15 ramas en 4
  /// cuentas, medido el 7-dic.
  ///
  /// Sale de los grupos **ya cargados**: ni una consulta más (§12.5).
  const miembrosPorCuenta = new Map<string, Map<string, GrupoQueReune[]>>();

  function anotarGrupo(
    tipo: "alpha" | "casa-de-fe",
    grupo: {
      id: string;
      name: string;
      leaderId: string;
      coLeaders: { userId: string }[];
    },
    miembros: string[],
    /// ⚠️ **Si los miembros de este grupo CUELGAN de quien lo lleva.**
    ///
    /// Solo las **Casas de Fe** (decisión del usuario, 7-dic-2026, el mismo día
    /// que pidió lo de colgar). El motivo es su caso: Juan Felipe lleva
    /// «Restaura2 Jairo & Yuli», y **Jairo y Yuli son de la mesa ministerial** —
    /// acompañar a una pareja en Restaurados o dar una mentoría puntual no es
    /// tenerlos en tu línea, y colgarlos ahí decía algo falso de la estructura
    /// de la iglesia.
    ///
    /// Es la misma frontera que ya gobierna el taller, el correo de
    /// inscripción y el recordatorio diario (§7, `rotulos.conTaller`): de los
    /// cuatro tipos de grupo, **solo Casa de Fe**.
    ///
    /// Los otros tipos **siguen saliendo en el renglón** como «Lleva X» y «Va a
    /// X»: se dicen, pero no cuelgan a nadie.
    cuelgaEnLaRed: boolean,
  ) {
    const dato: GrupoQueReune = {
      tipo,
      id: grupo.id,
      nombre: grupo.name,
      personas: miembros.length,
    };
    for (const cuenta of [grupo.leaderId, ...grupo.coLeaders.map((c) => c.userId)]) {
      reunePorCuenta.set(cuenta, [...(reunePorCuenta.get(cuenta) ?? []), dato]);

      // Y a quién reúne, para poder colgarlo de ella — solo si este tipo de
      // grupo cuelga (ver `cuelgaEnLaRed`).
      if (cuelgaEnLaRed) {
        const suyos = miembrosPorCuenta.get(cuenta) ?? new Map<string, GrupoQueReune[]>();
        for (const learnerId of miembros) {
          suyos.set(learnerId, [...(suyos.get(learnerId) ?? []), dato]);
        }
        miembrosPorCuenta.set(cuenta, suyos);
      }
    }
    const lider = nombrePorCuenta.get(grupo.leaderId) ?? "alguien";
    for (const learnerId of miembros) {
      vaAlGrupoPorAprendiz.set(learnerId, [
        ...(vaAlGrupoPorAprendiz.get(learnerId) ?? []),
        { tipo, id: grupo.id, nombre: grupo.name, lider, liderId: grupo.leaderId },
      ]);
    }
  }

  for (const casa of casas) {
    anotarGrupo(
      "casa-de-fe",
      casa,
      casa.members.map((m) => m.learnerId),
      // ⚠️ `faith_house_group` guarda los TRES tipos (Casa de Fe, Restaurados
      // y Mentorías) y todos entran por aquí como «casa-de-fe»: solo los
      // separa `kind`. Sin este filtro, una mentoría de pareja colgaría a sus
      // dos miembros de quien la lleva — el caso de Jairo y Yuli.
      elGrupoCuelgaEnLaRed(casa.kind),
    );
  }
  for (const alpha of alphas) {
    anotarGrupo(
      "alpha",
      alpha,
      alpha.enrollments.map((e) => e.learnerId),
      elGrupoCuelgaEnLaRed("ALPHA"),
    );
  }

  const op72PorAprendiz = new Map(operaciones.map((o) => [o.learnerId, o.id]));
  const ultimoIntento = new Map(contactos.map((c) => [c.operation72Id, c._max.occurredAt]));
  const usuarioPorPersona = new Map(
    usuarios.filter((u) => u.personId).map((u) => [u.personId!, u]),
  );

  /// Para poder colgar a un miembro de grupo del que lo reúne hace falta su
  /// expediente, y de `miembrosPorCuenta` solo viene el id (7-dic-2026).
  const aprendizPorId = new Map(aprendices.map((a) => [a.id, a]));

  // Quién acompaña a quién, en un solo paso.
  const hijosPorMentor = new Map<string, typeof aprendices>();
  for (const aprendiz of aprendices) {
    const mentorId = aprendiz.mentorRelationships[0]?.mentorId;
    if (!mentorId) continue;
    const lista = hijosPorMentor.get(mentorId) ?? [];
    lista.push(aprendiz);
    hijosPorMentor.set(mentorId, lista);
  }

  type Aprendiz = (typeof aprendices)[number];

  /// Todo expediente que ya quedó dibujado en alguna rama. Lo que no esté aquí
  /// al final no cuelga de nadie, y hay que mostrarlo igual: una persona que
  /// desaparece del árbol es una persona que nadie va a buscar.
  const emitidos = new Set<string>();

  /// Los indicadores propios de cada expediente, **cacheados por learnerId**.
  ///
  /// Hace falta desde que una persona puede colgar de dos sitios (7-dic-2026):
  /// `armar` ya no suma los indicadores de los hijos —eso la contaría dos
  /// veces— sino que los recalcula sobre los **expedientes distintos** del
  /// subárbol, y para eso necesita poder volver a pedir los de uno por su id.
  const propiosPorLearner = new Map<string, IndicadoresDeRed>();

  function propios(aprendiz: Aprendiz): IndicadoresDeRed {
    const yaCalculado = propiosPorLearner.get(aprendiz.id);
    if (yaCalculado) return yaCalculado;

    const propio = indicadoresVacios();
    propio.personas = 1;
    propio.porFase[aprendiz.phase] += 1;

    if (aprendiz.status === LearnerStatus.ACTIVO) propio.activas += 1;
    if (aprendiz.phase === Phase.MULTIPLICAR) propio.multiplicadores += 1;

    const kinds = new Set(aprendiz.milestones.map((h) => h.kind));
    // La graduación es el hito formal del §8.4, no un estado suelto.
    if (kinds.has(MilestoneKind.GRADUACION)) propio.graduaciones += 1;
    if (kinds.has(MilestoneKind.BAUTISMO)) propio.bautismos += 1;
    if (kinds.has(MilestoneKind.ENCUENTRO)) propio.encuentros += 1;

    const dias = (ahora.getTime() - aprendiz.createdAt.getTime()) / 86_400_000;
    if (dias <= DIAS_NUEVO) propio.nuevas += 1;

    const op72 = aprendiz.operation72;
    const enOperacion72 =
      op72 &&
      op72.status !== Operation72Status.ENTREGADA &&
      op72.status !== Operation72Status.CERRADA;
    if (enOperacion72 && urgenciaDe(op72.deadlineAt, ahora) === "vencida") {
      propio.operacion72Vencida += 1;
    }

    if (diasSinRegistro(aprendiz) >= DIAS_SIN_CONTACTO) propio.estancadas += 1;

    propiosPorLearner.set(aprendiz.id, propio);
    return propio;
  }

  function diasSinRegistro(aprendiz: Aprendiz): number {
    const fechas = [
      aprendiz.privateNotes[0]?.createdAt ?? null,
      ultimoIntento.get(op72PorAprendiz.get(aprendiz.id) ?? "") ?? null,
      ...aprendiz.faithHouseProgress.map((a) => a.completedAt),
    ].filter((f): f is Date => f instanceof Date);

    const ultima = fechas.length
      ? new Date(Math.max(...fechas.map((f) => f.getTime())))
      : aprendiz.createdAt;

    return Math.floor((ahora.getTime() - ultima.getTime()) / 86_400_000);
  }

  function alertasDe(aprendiz: Aprendiz): string[] {
    const alertas: string[] = [];
    const op72 = aprendiz.operation72;
    const enOperacion72 =
      op72 &&
      op72.status !== Operation72Status.ENTREGADA &&
      op72.status !== Operation72Status.CERRADA;

    if (enOperacion72 && urgenciaDe(op72.deadlineAt, ahora) === "vencida") {
      alertas.push("Operación 72 vencida");
    }
    const dias = diasSinRegistro(aprendiz);
    if (dias >= DIAS_SIN_CONTACTO) alertas.push(`${dias} días sin registro`);
    if (aprendiz.status === LearnerStatus.PAUSADO) alertas.push("En pausa");

    return alertas;
  }

  /// `visitados` corta cualquier ciclo: si por un error de datos A acompaña a B
  /// y B a A, el recorrido termina en vez de colgarse.
  function construirDesdeUsuario(
    usuarioId: string,
    nombre: string,
    rol: Role,
    aprendiz: Aprendiz | null,
    visitados: Set<string>,
    porQue: MotivoDeLaRama = SIN_MOTIVO,
  ): NodoDeRed {
    const hijos: NodoDeRed[] = [];
    if (!visitados.has(usuarioId)) {
      visitados.add(usuarioId);

      // **De quién cuelga cada uno, y por qué** (7-dic-2026). La regla —y sus
      // pruebas— están en `ramasDeUnPadre`: la mentoría primero, después los
      // que solo cuelgan porque esta cuenta los reúne, nadie duplicado, nadie
      // colgando de sí mismo y ningún retirado de vuelta.
      for (const rama of ramasDeUnPadre({
        cuenta: usuarioId,
        porMentoria: (hijosPorMentor.get(usuarioId) ?? []).map((h) => h.id),
        reunidos: miembrosPorCuenta.get(usuarioId),
        dibujado: (learnerId) => aprendizPorId.has(learnerId),
        cuentaDe: (learnerId) => {
          const personId = aprendizPorId.get(learnerId)?.personId;
          return personId ? (usuarioPorPersona.get(personId)?.id ?? null) : null;
        },
      })) {
        const miembro = aprendizPorId.get(rama.learnerId);
        if (!miembro) continue;
        hijos.push(construirDesdeAprendiz(miembro, visitados, rama.porQue));
      }
    }

    if (aprendiz) emitidos.add(aprendiz.id);

    return armar(
      {
        learnerId: aprendiz?.id ?? null,
        userId: usuarioId,
        nombre,
        rol,
        fase: aprendiz?.phase ?? null,
        estado: aprendiz?.status ?? null,
        alertas: aprendiz ? alertasDe(aprendiz) : [],
        reune: reunePorCuenta.get(usuarioId) ?? [],
        // Los grupos a los que VA cuelgan del expediente, no de la cuenta: un
        // líder puede estar inscrito en la Casa de Fe de otro.
        enElGrupoDe: aprendiz
          ? (vaAlGrupoPorAprendiz.get(aprendiz.id) ?? [])
          : [],
        giACargo: giACargoPorCuenta.get(usuarioId) ?? 0,
        porQue,
      },
      aprendiz ? propios(aprendiz) : indicadoresVacios(),
      hijos,
    );
  }

  function construirDesdeAprendiz(
    aprendiz: Aprendiz,
    visitados: Set<string>,
    porQue: MotivoDeLaRama = SIN_MOTIVO,
  ): NodoDeRed {
    const comoLider = usuarioPorPersona.get(aprendiz.personId);

    if (comoLider) {
      return construirDesdeUsuario(
        comoLider.id,
        comoLider.fullName,
        comoLider.role,
        aprendiz,
        visitados,
        porQue,
      );
    }

    emitidos.add(aprendiz.id);

    return armar(
      {
        learnerId: aprendiz.id,
        userId: null,
        nombre: nombreCompleto(aprendiz.person),
        rol: null,
        fase: aprendiz.phase,
        estado: aprendiz.status,
        alertas: alertasDe(aprendiz),
        // Sin cuenta no se puede llevar ningún grupo: los grupos se asignan a
        // cuentas, no a expedientes.
        reune: [],
        enElGrupoDe: vaAlGrupoPorAprendiz.get(aprendiz.id) ?? [],
        giACargo: 0,
        porQue,
      },
      propios(aprendiz),
      [],
    );
  }

  /// **Los expedientes DISTINTOS de cada subárbol.**
  ///
  /// Vive aparte del nodo a propósito: un `Set` no sobrevive al viaje al
  /// navegador, y esto solo sirve para armar los indicadores en el servidor.
  const idsDelSubarbol = new Map<NodoDeRed, Set<string>>();

  function armar(
    base: Omit<NodoDeRed, "aCargo" | "enLaRed" | "indicadores" | "hijos">,
    propio: IndicadoresDeRed,
    hijos: NodoDeRed[],
  ): NodoDeRed {
    // Los expedientes distintos que hay aquí abajo, el propio incluido.
    const ids = expedientesDelSubarbol(
      base.learnerId,
      hijos.map((hijo) => idsDelSubarbol.get(hijo) ?? new Set<string>()),
    );

    // ⚠️ **Los indicadores se recalculan sobre esos ids, NO sumando los de los
    // hijos** (7-dic-2026). Desde que alguien puede colgar de su mentor **y**
    // de quien lleva su grupo, sumar los hijos contaría dos veces a 31
    // personas, y «¿a cuántos alcanzo?» dejaría de cuadrar con la lista de
    // abajo — que es justo el fallo que ya nos costó la pantalla de Oración
    // (§12.6).
    const indicadores = indicadoresVacios();
    for (const id of ids) {
      const suyos = id === base.learnerId ? propio : propiosPorLearner.get(id);
      if (suyos) sumar(indicadores, suyos);
    }

    const nodo: NodoDeRed = {
      ...base,
      // Renglones directos: una persona que cumple las dos cosas es uno solo.
      aCargo: hijos.length,
      // **Personas distintas** aquí abajo, sin contarse a sí misma.
      enLaRed: ids.size - (base.learnerId ? 1 : 0),
      indicadores,
      hijos,
    };
    idsDelSubarbol.set(nodo, ids);
    return nodo;
  }

  const aprendizPorUsuario = new Map<string, Aprendiz>();
  for (const aprendiz of aprendices) {
    const comoLider = usuarioPorPersona.get(aprendiz.personId);
    if (comoLider) aprendizPorUsuario.set(comoLider.id, aprendiz);
  }

  // La administración y quien coordina la consolidación ven todo: las raíces
  // son los líderes que no cuelgan de nadie. Cualquier otro —el pastor
  // incluido— ve su propia rama y nada más (§9.2).
  const esVistaCompleta = veTodaLaRed(usuario);

  if (!esVistaCompleta) {
    const propio = aprendizPorUsuario.get(usuario.id) ?? null;
    return {
      raices: [
        construirDesdeUsuario(
          usuario.id,
          usuario.fullName,
          usuario.role,
          propio,
          new Set(),
        ),
      ],
      esVistaCompleta,
    };
  }

  const visitados = new Set<string>();
  const raices: NodoDeRed[] = [];

  const ordenados = [...usuarios].sort(
    (a, b) => ORDEN_DE_ROL.indexOf(a.role) - ORDEN_DE_ROL.indexOf(b.role),
  );

  for (const candidato of ordenados) {
    if (candidato.role === Role.APRENDIZ) continue;
    if (visitados.has(candidato.id)) continue;

    // Si esta persona es acompañada por alguien más, no es raíz: colgará de su
    // propio mentor cuando se recorra esa rama.
    const comoAprendiz = aprendizPorUsuario.get(candidato.id);
    if (comoAprendiz?.mentorRelationships.length) continue;

    raices.push(
      construirDesdeUsuario(
        candidato.id,
        candidato.fullName,
        candidato.role,
        comoAprendiz ?? null,
        visitados,
      ),
    );
  }

  // Segunda pasada: un líder cuyo propio mentor está inactivo no fue alcanzado
  // por ninguna rama. Se cuelga como raíz antes que desaparecer del árbol.
  for (const candidato of ordenados) {
    if (candidato.role === Role.APRENDIZ) continue;
    if (visitados.has(candidato.id)) continue;
    raices.push(
      construirDesdeUsuario(
        candidato.id,
        candidato.fullName,
        candidato.role,
        aprendizPorUsuario.get(candidato.id) ?? null,
        visitados,
      ),
    );
  }

  // Quien no quedó en ninguna rama: sin mentor, o colgando de un líder
  // inactivo. Se listan aparte en vez de desaparecer.
  const huerfanos = aprendices.filter((aprendiz) => !emitidos.has(aprendiz.id));

  return {
    raices,
    sinMentor: huerfanos.map((aprendiz) => construirDesdeAprendiz(aprendiz, new Set())),
    esVistaCompleta,
  };
}

const ORDEN_DE_ROL: Role[] = [
  Role.ADMIN,
  Role.PASTOR,
  Role.MENTOR,
  Role.LIDER_ALPHA,
  Role.CONSOLIDADOR,
  Role.APRENDIZ,
];

export type ArbolDeRed = Awaited<ReturnType<typeof cargarArbol>>;
