// Test-first port of the upscale noise-filter recipe (see
// /home/jmon/tesoc/INFORME-para-agente-motor.md). The filter is a pure port of
// TesseractAnomi.filter_noise; must-not-eat cases are pinned here because the
// earlier bench showed over-aggressive filters destroying real field labels.
import test from "node:test";
import assert from "node:assert/strict";

const box = (x1, y1, x2, y2) => [x1, y1, x2, y2];
const tok = (text, b, conf = 90) => ({ text, box: b, conf });

test("filters must-eat and must-not-eat cases exactly like the bench recipe", async (t) => {
  const { filterNoise } = await import("../src/ocr-noise-filter.js");

  // rimas de tabla/bordes: se van
  assert.deepEqual(
    filterNoise([tok("|", box(63, 222, 65, 264), 84)]),
    [],
    "table border glyph is noise",
  );
  assert.deepEqual(
    filterNoise([tok("[", box(10, 10, 14, 30), 60)]),
    [],
    "opening bracket is noise",
  );
  assert.deepEqual(
    filterNoise([tok("—", box(10, 10, 40, 13), 70)]),
    [],
    "dash stroke is noise",
  );

  // astillas geométricas de líneas punteadas: cajas muy elongadas
  assert.deepEqual(
    filterNoise([tok("·", box(10, 10, 120, 11), 80)]),
    [],
    "horizontal dotted-line sliver is noise",
  );
  assert.deepEqual(
    filterNoise([tok("1", box(11, 10, 12, 110), 80)]),
    [],
    "vertical elongated sliver is noise",
  );

  // MUST NOT EAT: palabras cortas legítimas
  assert.deepEqual(
    filterNoise([tok("de", box(10, 10, 20, 20)), tok("y", box(30, 10, 40, 20)), tok("a", box(50, 10, 60, 20))]),
    [tok("de", box(10, 10, 20, 20)), tok("y", box(30, 10, 40, 20)), tok("a", box(50, 10, 60, 20))],
  );

  // MUST NOT EAT: símbolos semánticos con confianza suficiente — el propio bench
  // filtra el punto a conf<50 porque la última regla corta 1-2 chars no dígito.
  assert.deepEqual(
    filterNoise([tok("1", box(10, 10, 20, 20), 80), tok("7", box(30, 10, 40, 20), 80), tok("€", box(50, 10, 60, 20), 70), tok(".", box(70, 10, 80, 20), 60)]),
    [tok("1", box(10, 10, 20, 20), 80), tok("7", box(30, 10, 40, 20), 80), tok("€", box(50, 10, 60, 20), 70), tok(".", box(70, 10, 80, 20), 60)],
  );

  // MUST NOT EAT: errata de baja confianza con contenido (o18sos06 tipo) — 3+ chars
  const erratum = tok("o18sos06", box(10, 10, 60, 20), 20);
  assert.deepEqual(filterNoise([erratum]), [erratum]);

  // MUST NOT EAT: C/I.F. (3 chars, no box elongation, no noise-str chars)
  const cif = tok("C/I", box(10, 10, 40, 20), 30);
  assert.deepEqual(filterNoise([cif]), [cif]);

  // filtra conf muy baja en 1-2 chars alfanuméricos que NO empiezan con dígito
  assert.deepEqual(
    filterNoise([tok("ab", box(10, 10, 20, 20), 40)]),
    [],
    "2-letter at conf<55 is noise unless it starts with a digit",
  );
  // un dígito inicial la salva
  const twoDigit = tok("7c", box(10, 10, 20, 20), 40);
  assert.deepEqual(filterNoise([twoDigit]), [twoDigit]);

  // tokens de punto/dash aislados con caja diminuta de ligadura
  assert.deepEqual(
    filterNoise([tok("-", box(10, 10, 13, 12), 90)]),
    [],
    "ligature dash with tiny box is noise",
  );
});

test("accents normalize for target comparison (acceptance helper)", async (t) => {
  const { normalizeAccents } = await import("../src/ocr-noise-filter.js");
  assert.equal(normalizeAccents("Teléfono"), "Telefono");
  assert.equal(normalizeAccents("Nº 7 — €"), "No 7 - EUR");
  assert.ok(normalizeAccents === normalizeAccents, "stable reference");
});
