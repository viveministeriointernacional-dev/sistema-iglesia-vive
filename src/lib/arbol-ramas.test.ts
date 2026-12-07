import assert from "node:assert/strict";
import test from "node:test";

import {
  elGrupoCuelgaEnLaRed,
  expedientesDelSubarbol,
  ramasDeUnPadre,
  type TipoDeGrupoEnLaRed,
} from "@/lib/arbol-ramas";

test("⚠️ SOLO Casa de Fe cuelga en la red, y los otros tres NO", () => {
  // El `Record` es el guardián: el día que aparezca un quinto tipo de grupo
  // este archivo **no compila** hasta que alguien decida si cuelga. Es la
  // lección que el sistema ya pagó dos veces con `faith_house_group` (§12.6).
  const esperado: Record<TipoDeGrupoEnLaRed, boolean> = {
    CASA_DE_FE: true,
    // Jairo y Yuli son de la mesa ministerial: que Juan Felipe acompañe a la
    // pareja no los pone en su línea.
    RESTAURADOS: false,
    MENTORIA: false,
    ALPHA: false,
  };
  for (const [tipo, cuelga] of Object.entries(esperado)) {
    assert.equal(
      elGrupoCuelgaEnLaRed(tipo as TipoDeGrupoEnLaRed),
      cuelga,
      `${tipo} debería ${cuelga ? "" : "NO "}colgar`,
    );
  }
});

const CASA = { id: "casa-1", nombre: "Casa de Fé Harver & Krystel" };
const ALFA = { id: "alfa-1", nombre: "Alpha de los martes" };

/// Por defecto: todos dibujados, nadie con cuenta.
const TODO_VALE = {
  dibujado: () => true,
  cuentaDe: () => null,
};

test("sin grupos, cuelga lo mismo que hoy: solo la mentoría", () => {
  const ramas = ramasDeUnPadre({
    cuenta: "u-juanfelipe",
    porMentoria: ["lp-ana", "lp-carlos"],
    ...TODO_VALE,
  });
  assert.deepEqual(
    ramas.map((r) => [r.learnerId, r.porQue.mentoria, r.porQue.grupos.length]),
    [
      ["lp-ana", true, 0],
      ["lp-carlos", true, 0],
    ],
  );
});

test("el caso de Hárold: los que reúne cuelgan de él aunque su mentor sea otro", () => {
  const ramas = ramasDeUnPadre({
    cuenta: "u-harold",
    porMentoria: [],
    reunidos: new Map([
      ["lp-harver", [CASA]],
      ["lp-krystel", [CASA]],
    ]),
    ...TODO_VALE,
  });
  assert.equal(ramas.length, 2);
  for (const rama of ramas) {
    assert.equal(rama.porQue.mentoria, false);
    assert.deepEqual(rama.porQue.grupos, [CASA]);
  }
});

test("⚠️ quien cumple las DOS cosas sale UNA vez, con los dos motivos", () => {
  // Es la trampa del conteo: si saliera dos veces, «a cuántos alcanzo» diría
  // un número que no cuadra con la lista de abajo.
  const ramas = ramasDeUnPadre({
    cuenta: "u-paola",
    porMentoria: ["lp-luisa"],
    reunidos: new Map([["lp-luisa", [CASA]]]),
    ...TODO_VALE,
  });
  assert.equal(ramas.length, 1);
  assert.equal(ramas[0].porQue.mentoria, true);
  assert.deepEqual(ramas[0].porQue.grupos, [CASA]);
});

test("la mentoría va primero, y después los que solo cuelgan por el grupo", () => {
  const ramas = ramasDeUnPadre({
    cuenta: "u-jf",
    porMentoria: ["lp-ana"],
    reunidos: new Map([["lp-joiner", [CASA]]]),
    ...TODO_VALE,
  });
  assert.deepEqual(ramas.map((r) => r.learnerId), ["lp-ana", "lp-joiner"]);
});

test("⚠️ NADIE cuelga de sí mismo, ni estando en su propio grupo", () => {
  // Sin esto el líder inscrito en su propia casa se vuelve su propio hijo, y
  // sus indicadores se cuentan dos veces.
  const ramas = ramasDeUnPadre({
    cuenta: "u-harold",
    porMentoria: [],
    reunidos: new Map([
      ["lp-harold", [CASA]],
      ["lp-harver", [CASA]],
    ]),
    dibujado: () => true,
    cuentaDe: (id) => (id === "lp-harold" ? "u-harold" : null),
  });
  assert.deepEqual(ramas.map((r) => r.learnerId), ["lp-harver"]);
});

test("⚠️ un miembro dado de baja NO reaparece por la puerta del grupo", () => {
  // El árbol deja fuera a los retirados; el grupo no puede colarlos de vuelta.
  const ramas = ramasDeUnPadre({
    cuenta: "u-harold",
    porMentoria: [],
    reunidos: new Map([
      ["lp-retirado", [CASA]],
      ["lp-harver", [CASA]],
    ]),
    dibujado: (id) => id !== "lp-retirado",
    cuentaDe: () => null,
  });
  assert.deepEqual(ramas.map((r) => r.learnerId), ["lp-harver"]);
});

test("varios grupos de la misma cuenta se juntan en UN renglón", () => {
  const ramas = ramasDeUnPadre({
    cuenta: "u-jf",
    porMentoria: [],
    reunidos: new Map([["lp-ana", [CASA, ALFA]]]),
    ...TODO_VALE,
  });
  assert.equal(ramas.length, 1);
  assert.deepEqual(ramas[0].porQue.grupos, [CASA, ALFA]);
});

test("un expediente repetido en la lista de mentoría no duplica el renglón", () => {
  const ramas = ramasDeUnPadre({
    cuenta: "u-jf",
    porMentoria: ["lp-ana", "lp-ana"],
    ...TODO_VALE,
  });
  assert.deepEqual(ramas.map((r) => r.learnerId), ["lp-ana"]);
});

test("los grupos devueltos son una COPIA: tocarlos no toca el mapa de entrada", () => {
  const reunidos = new Map([["lp-ana", [CASA]]]);
  const ramas = ramasDeUnPadre({
    cuenta: "u-jf",
    porMentoria: ["lp-ana"],
    reunidos,
    ...TODO_VALE,
  });
  ramas[0].porQue.grupos.push(ALFA);
  assert.deepEqual(reunidos.get("lp-ana"), [CASA]);
});

test("⚠️ el subárbol cuenta PERSONAS distintas, no renglones", () => {
  // Harver cuelga de Juan Felipe (su mentor) y de Hárold (que lo reúne): son
  // dos renglones y UNA persona.
  const ids = expedientesDelSubarbol("lp-jf", [
    new Set(["lp-harold", "lp-harver"]),
    new Set(["lp-harver"]),
  ]);
  assert.equal(ids.size, 3);
  assert.deepEqual([...ids].sort(), ["lp-harold", "lp-harver", "lp-jf"].sort());
});

test("un nodo sin expediente propio no se cuenta a sí mismo", () => {
  // El pastor fundador, que nunca fue registrado como aprendiz.
  const ids = expedientesDelSubarbol(null, [new Set(["lp-ana"])]);
  assert.deepEqual([...ids], ["lp-ana"]);
});
