const SOLVER_URL = process.env.SOLVER_URL || "http://localhost:8000";

export async function solveCaptcha(imageBuffer: Buffer): Promise<string> {
  const formData = new FormData();
  formData.append("file", new Blob([new Uint8Array(imageBuffer)]), "captcha.png");

  const resp = await fetch(`${SOLVER_URL}/solve`, {
    method: "POST",
    body: formData,
  });
  if (!resp.ok) throw new Error(`Solver error: ${resp.status}`);
  const data = await resp.json();
  return data.code;
}
