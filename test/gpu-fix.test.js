import test from "node:test";
import assert from "node:assert/strict";
import { fixShader } from "../web/gpu-fix.js";

const shader = `var<workgroup> sa: array<f32, 256>;
var<workgroup> sb: array<vec4<f32>, 64>;
switch wsl0 {
  case 0u: { sb[base].x = v.x; sb[base + 4u].x = v.y; }
  default: { sb[base + 8u].z = v.z; }
}
let b = sb[kk * 4u + lid.x];
let a = sa[kk];`;

test("vec4 への成分ごとの書き込みを、1 要素ずつの書き込みに直す", () => {
  const fixed = fixShader(shader);
  assert.match(fixed, /var<workgroup> sb: array<f32, 256>;/);
  assert.ok(fixed.includes("sb[(base) * 4u + 0u] = v.x;"));
  assert.ok(fixed.includes("sb[(base + 8u) * 4u + 2u] = v.z;"));
  assert.ok(fixed.includes("let b = vec4<f32>(sb[(kk * 4u + lid.x) * 4u + 0u], "));
  assert.ok(fixed.includes("let a = sa[kk];"));
  assert.doesNotMatch(fixed, /sb\[[^\]]+\]\.[xyzw]/);
});

test("関係のないプログラムは変えず、想定外の書き方なら止める", () => {
  assert.equal(fixShader("let a = 1;"), "let a = 1;");
  assert.throws(() => fixShader("switch wsl0 { default: {} }"));
});
