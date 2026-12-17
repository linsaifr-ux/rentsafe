import { normalizeCity } from "../cities.js";
import { generateJson, type Llm } from "./llm.js";
import { CLASSIFY_SYSTEM, classifySchema, classifyUserPrompt, type ClassifyResult, type PreviousTurn } from "./prompts/classify.v2.js";

export { CLASSIFY_PROMPT_VERSION, type PreviousTurn } from "./prompts/classify.v2.js";

/** 情境、縣市、房東類型判斷，以及是否接續上一輪反問（一次 LLM 呼叫，JSON 輸出） */
export async function classify(
  llm: Llm,
  question: string,
  knownCity: string | null,
  previous: PreviousTurn | null = null,
): Promise<ClassifyResult> {
  const out = await generateJson(
    llm,
    { system: CLASSIFY_SYSTEM, user: classifyUserPrompt(question, knownCity, previous), temperature: 0 },
    classifySchema,
  );
  // 縣市一律正規化；認不得就當成沒提到
  const continuesPrevious = previous !== null && out.continuesPrevious;
  // 已經反問過一次就不再反問（SPEC 5.1 反問後的接續）
  return { ...out, city: normalizeCity(out.city), continuesPrevious, needsClarification: continuesPrevious ? null : out.needsClarification };
}
