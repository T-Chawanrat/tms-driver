import { readFile, access } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
import { createWorker, PSM } from "tesseract.js";

const root = dirname(fileURLToPath(import.meta.url));
const manifestPath = resolve(root, "samples", "manifest.json");

async function main() {
  let samples;
  try {
    samples = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch (error) {
    throw new Error(`อ่าน manifest ไม่ได้: ${manifestPath} (${error.message})`);
  }

  if (!Array.isArray(samples) || samples.length === 0) {
    throw new Error("manifest ต้องเป็นรายการรูปอย่างน้อย 1 รูป");
  }

  const sampleDir = dirname(manifestPath);
  const inputs = await Promise.all(samples.map(async (sample, index) => {
    if (!sample || typeof sample.image !== "string" || !sample.image.trim() || typeof sample.expected !== "string" || !/^\d+(?:\.\d+)?$/.test(sample.expected)) {
      throw new Error(`รายการที่ ${index + 1}: ต้องระบุ image และ expected เป็นข้อความตัวเลข`);
    }
    const imagePath = resolve(sampleDir, sample.image);
    const relativePath = relative(sampleDir, imagePath);
    if (isAbsolute(sample.image) || relativePath === ".." || relativePath.startsWith(`..${process.platform === "win32" ? "\\" : "/"}`)) {
      throw new Error(`รายการที่ ${index + 1}: รูปต้องอยู่ในโฟลเดอร์ samples`);
    }
    await access(imagePath);
    return { ...sample, imagePath };
  }));

  const integerInputs = inputs.filter((sample) => !sample.expected.includes("."));
  const decimalInputs = inputs.filter((sample) => sample.expected.includes("."));
  for (const sample of decimalInputs) {
    console.log(`ข้าม | ${sample.image} | เฉลย ${sample.expected} เป็นเลขทศนิยม`);
  }
  if (integerInputs.length === 0) {
    console.log("ไม่มีรูปเลขไมล์จำนวนเต็มสำหรับทดสอบ");
    return;
  }

  const worker = await createWorker("eng", undefined, { cachePath: sampleDir });
  let correct = 0;
  let totalMs = 0;
  try {
    await worker.setParameters({ tessedit_char_whitelist: "0123456789,.", tessedit_pageseg_mode: PSM.SINGLE_LINE });
    for (const sample of integerInputs) {
      const started = performance.now();
      const { data } = await worker.recognize(sample.imagePath);
      const elapsed = performance.now() - started;
      totalMs += elapsed;
      const raw = data.text.trim();
      const actual = /^\d[\d,]*$/.test(raw) ? raw.replace(/,/g, "") : null;
      const matches = actual !== null && actual === sample.expected;
      if (matches) correct += 1;
      console.log(`${matches ? "ถูก" : "ผิด"} | ${sample.image} | เฉลย ${sample.expected} | OCR ${raw || "อ่านไม่ได้"} | ${Math.round(elapsed)} ms`);
    }
  } finally {
    await worker.terminate();
  }
  console.log(`\nอ่านตรงทั้งชุด ${correct}/${integerInputs.length} รูป (${(correct / integerInputs.length * 100).toFixed(1)}%) ข้ามเลขทศนิยม ${decimalInputs.length} รูป`);
  console.log(`เวลาเฉลี่ย ${Math.round(totalMs / integerInputs.length)} ms/รูป (ไม่รวมโหลดโมเดลครั้งแรก)`);
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
