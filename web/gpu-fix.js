// 行列のかけ算が一部の GPU で壊れる問題の回避。
// 実行ソフト（karume 0.25.0）は、作業用の vec4 に switch で 1 成分ずつ書き込む。
// Mac（M1 Pro、macOS 27.2、Chrome 159）では z 成分だけが壊れ、合成した声が震えた。
// そこで、作業用の配列を 1 要素ずつの並びに置き換える。計算の内容は変わらない。

/** 直す必要のないプログラムは、そのまま返す */
export function fixShader(code) {
  if (!/switch\s+wsl\d/.test(code)) return code;
  let fixed = code;
  for (const [all, name, type, size] of code.matchAll(/var<workgroup>\s+(\w+):\s*array<vec4<(\w+)>,\s*(\d+)>;/g)) {
    const at = `\\b${name}\\[([^\\]]+)\\]`;
    if (!new RegExp(`${at}\\.[xyzw]\\s*=(?!=)`).test(code)) continue;
    const item = (index, k) => `${name}[(${index}) * 4u + ${k}u]`;
    fixed = fixed
      .replace(new RegExp(`${at}(?:\\.([xyzw])(\\s*=(?!=)))?`, "g"), (_, index, part, assign) =>
        part ? item(index, "xyzw".indexOf(part)) + assign : `vec4<${type}>(${[0, 1, 2, 3].map((k) => item(index, k)).join(", ")})`)
      .replace(all, `var<workgroup> ${name}: array<${type}, ${size * 4}>;`);
  }
  // 実行ソフトの書き方が変わったら、震える声を出すより止める
  if (fixed === code) throw new Error("音声合成のプログラムが想定と違います");
  return fixed;
}

let installed = false;

export function installGpuFix() {
  if (installed) return;
  installed = true;
  const create = GPUDevice.prototype.createShaderModule;
  GPUDevice.prototype.createShaderModule = function (descriptor) {
    return create.call(this, { ...descriptor, code: fixShader(descriptor.code) });
  };
}
