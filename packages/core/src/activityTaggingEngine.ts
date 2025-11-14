/**
 * Activity Tagging Engine - Core Module
 * アクティビティタグ付けエンジン - コアモジュール
 *
 * This module provides LLM-powered classification for Gappy activities:
 * - Category (top-level: Food, Nightlife, Culture, etc.)
 * - Tags (flexible keywords: "yakitori", "rooftop", "local-only", etc.)
 * - Personas (target travelers: Solo, Couple, Family, etc.)
 * - Price band (Free, Budget, Standard, Premium)
 * - Seasonality (All year, Spring only, Rainy day OK, etc.)
 *
 * LLMを使ってGappyアクティビティを自動分類：
 * カテゴリ、タグ、ペルソナ、価格帯、季節性を提案する
 */

// ========================================
// Taxonomy Definition (Single Source of Truth)
// タクソノミー定義（唯一の正解）
// ========================================

/**
 * Top-level activity categories
 * These are the main filters users will use to browse activities
 * ユーザーが閲覧時に使う主要フィルター
 */
export const CATEGORY_OPTIONS = [
  "FOOD",           // Restaurants, dining experiences
  "CAFE",           // Coffee shops, tea houses, dessert cafes
  "NIGHTLIFE",      // Bars, izakaya, clubs, late-night venues
  "CULTURE",        // Museums, temples, traditional experiences
  "SHOPPING",       // Retail, markets, specialty shops
  "NATURE",         // Parks, gardens, outdoor activities
  "WELLNESS",       // Spas, onsen, meditation, yoga
  "FAMILY",         // Kid-friendly activities, family entertainment
  "OTHER",          // Catchall for unique experiences
] as const;

export type Category = typeof CATEGORY_OPTIONS[number];

/**
 * Target traveler personas
 * Who is this activity best suited for?
 * このアクティビティは誰に最適か？
 */
export const PERSONA_OPTIONS = [
  "SOLO",              // Solo travelers, independent explorers
  "COUPLE",            // Romantic couples, pairs
  "FRIENDS",           // Friend groups, social gatherings
  "FAMILY_WITH_KIDS",  // Families with children
  "DIGITAL_NOMAD",     // Remote workers, laptop-friendly
  "ELDERLY_FRIENDLY",  // Senior-friendly, accessible
] as const;

export type Persona = typeof PERSONA_OPTIONS[number];

/**
 * Price band (approximate per-person cost, excluding transport)
 * 価格帯（交通費を除く一人当たりの概算）
 */
export const PRICE_BAND_OPTIONS = [
  "FREE",      // No cost (parks, free museums, window shopping)
  "BUDGET",    // ~¥1000-2000 (casual meals, cheap drinks, budget cafes)
  "STANDARD",  // ~¥2000-5000 (standard dining, regular bars, paid attractions)
  "PREMIUM",   // ¥5000+ (fine dining, premium experiences, luxury)
] as const;

export type PriceBand = typeof PRICE_BAND_OPTIONS[number];

/**
 * Seasonality / when is this activity best or available?
 * 季節性・いつがベストか／利用可能か
 */
export const SEASONALITY_OPTIONS = [
  "ALL_YEAR",      // Available and good all year round
  "SPRING",        // Best in spring (cherry blossoms, mild weather)
  "SUMMER",        // Best in summer (festivals, outdoor)
  "AUTUMN",        // Best in autumn (foliage, pleasant temps)
  "WINTER",        // Best in winter (snow, winter illuminations)
  "RAINY_DAY_OK",  // Good even when raining (indoor activities)
] as const;

export type Seasonality = typeof SEASONALITY_OPTIONS[number];

// ========================================
// Types and Interfaces
// ========================================

/**
 * Minimal ActivityDraft data needed for tagging
 * タグ付けに必要な最小限のActivityDraftデータ
 */
export interface ActivityDraftForTagging {
  id: string;
  titleEn: string;
  shortDescriptionEn: string;
  longDescriptionEn: string;
  howToEnjoyEn: string;
  idealDurationMin?: number | null;
  bestTimeOfDayEn?: string | null;
  bestSeasonEn?: string | null;
  whoItIsForEn?: string | null;
  importantNotesEn?: string | null;
  tagsEn?: string | null;
  category?: string | null; // legacy field, may provide hints
}

/**
 * Structured tagging payload returned by LLM
 * LLMが返す構造化されたタグ付けデータ
 */
export interface TaggingPayload {
  category: string;           // Must be one of CATEGORY_OPTIONS
  tags: string[];             // Free-text tags (3-8 items, lowercase, hyphen-separated)
  personas: string[];         // Must be from PERSONA_OPTIONS (1-3 items)
  priceBand: string;          // Must be one of PRICE_BAND_OPTIONS
  seasonality: string[];      // Must be from SEASONALITY_OPTIONS (1-3 items)
  confidence: number;         // 0-100, overall confidence in classification
}

/**
 * LLM client configuration
 */
export interface LlmClientConfig {
  apiUrl: string;
  apiKey: string;
  modelName: string;
}

/**
 * Options for generating tagging
 */
export interface GenerateTaggingOptions {
  promptVersion?: string;
  llmConfig?: Partial<LlmClientConfig>;
}

/**
 * Result of tagging generation
 */
export interface GenerateTaggingResult {
  payload: TaggingPayload;
  rawJson: any;
  modelName: string;
  promptVersion: string;
}

// ========================================
// Prompt Builder
// プロンプト構築
// ========================================

/**
 * Build a comprehensive prompt for LLM to classify an activity
 * LLMにアクティビティを分類させるための包括的なプロンプトを構築
 *
 * The prompt includes:
 * - Context about Gappy and user needs
 * - Taxonomy definitions (categories, personas, price bands, seasonality)
 * - Activity content (title, descriptions, etc.)
 * - Strict instructions for JSON output format
 * - Guidelines to avoid hallucinations
 */
export function buildTaggingPrompt(
  draft: ActivityDraftForTagging,
  options?: { promptVersion?: string }
): string {
  const promptVersion = options?.promptVersion || "v1.0";

  // Build taxonomy lists for the prompt
  const categoryList = CATEGORY_OPTIONS.map(c => `"${c}"`).join(", ");
  const personaList = PERSONA_OPTIONS.map(p => `"${p}"`).join(", ");
  const priceBandList = PRICE_BAND_OPTIONS.map(pb => `"${pb}"`).join(", ");
  const seasonalityList = SEASONALITY_OPTIONS.map(s => `"${s}"`).join(", ");

  return `You are a classification assistant for Gappy, an AI-powered "gap-time things-to-do" platform for inbound travelers in Japan.

**About Gappy:**
- Gappy helps travelers fill 15-120 minute gaps in their schedule with curated local activities
- Users are primarily international travelers exploring Japan
- Users want quick, relevant recommendations they can filter by category, vibe, budget, and who it's for

**Your task:**
Analyze the activity below and assign structured taxonomy tags. These tags will be used for:
- Search filters (category, personas, price, seasonality)
- Personalized recommendations
- Content organization for editors

**Activity Data:**
${JSON.stringify({
  titleEn: draft.titleEn,
  shortDescriptionEn: draft.shortDescriptionEn,
  longDescriptionEn: draft.longDescriptionEn,
  howToEnjoyEn: draft.howToEnjoyEn,
  idealDurationMin: draft.idealDurationMin,
  bestTimeOfDayEn: draft.bestTimeOfDayEn,
  bestSeasonEn: draft.bestSeasonEn,
  whoItIsForEn: draft.whoItIsForEn,
  importantNotesEn: draft.importantNotesEn,
  tagsEn: draft.tagsEn,
}, null, 2)}

**Taxonomy Rules:**

1. **category** (choose exactly 1):
   Available options: ${categoryList}
   - FOOD: Restaurants, dining experiences
   - CAFE: Coffee shops, tea houses, dessert spots
   - NIGHTLIFE: Bars, izakaya, clubs, late-night venues
   - CULTURE: Museums, temples, shrines, traditional experiences
   - SHOPPING: Retail, markets, specialty shops
   - NATURE: Parks, gardens, outdoor activities
   - WELLNESS: Spas, onsen, meditation, yoga
   - FAMILY: Kid-friendly activities, family entertainment
   - OTHER: Unique experiences that don't fit above

2. **personas** (choose 1-3):
   Available options: ${personaList}
   - SOLO: Solo travelers, independent explorers
   - COUPLE: Romantic couples
   - FRIENDS: Friend groups
   - FAMILY_WITH_KIDS: Families with children
   - DIGITAL_NOMAD: Remote workers, laptop-friendly spaces
   - ELDERLY_FRIENDLY: Senior-friendly, accessible

3. **priceBand** (choose exactly 1):
   Available options: ${priceBandList}
   - FREE: No cost (parks, window shopping, free museums)
   - BUDGET: ~¥1000-2000 (casual meals, budget cafes)
   - STANDARD: ~¥2000-5000 (standard dining, regular bars, paid attractions)
   - PREMIUM: ¥5000+ (fine dining, premium experiences)

   **Important:** Base this on typical per-person cost excluding transport. If unclear, default to STANDARD.

4. **seasonality** (choose 1-3):
   Available options: ${seasonalityList}
   - ALL_YEAR: Good all year round
   - SPRING: Best in spring (cherry blossoms, mild weather)
   - SUMMER: Best in summer (festivals, outdoor activities)
   - AUTUMN: Best in autumn (fall foliage)
   - WINTER: Best in winter (snow, illuminations)
   - RAINY_DAY_OK: Indoor, good even when raining

   **Important:** If no specific season mentioned or it's indoor, use ["ALL_YEAR"]. Indoor venues should also include "RAINY_DAY_OK".

5. **tags** (generate 3-8 tags):
   - Short phrases in English (lowercase, use hyphens or spaces)
   - Examples: "yakitori", "rooftop-bar", "local-only", "counter-seats", "craft-beer", "specialty-coffee", "instagram-worthy", "hidden-gem"
   - Prefer reusing common, meaningful tags rather than inventing unique ones
   - NO duplicates
   - Focus on atmosphere, specialties, unique features

6. **confidence** (0-100):
   - How confident are you in this classification overall?
   - 90-100: Very clear category, personas, price
   - 70-89: Mostly clear but some ambiguity
   - 50-69: Multiple possible interpretations
   - 0-49: Unclear or insufficient information

**Critical Instructions:**
- Do NOT hallucinate information not present in the activity data
- Do NOT use values outside the specified taxonomy options for category, personas, priceBand, or seasonality
- If information is unclear, make reasonable inferences but mark lower confidence
- Return ONLY a JSON object, no explanation, no markdown formatting

**Output Format:**
Return ONLY this JSON structure (no markdown, no backticks, no extra text):

{
  "category": "FOOD",
  "tags": ["yakitori", "local-bar", "counter-seats"],
  "personas": ["SOLO", "COUPLE"],
  "priceBand": "STANDARD",
  "seasonality": ["ALL_YEAR", "RAINY_DAY_OK"],
  "confidence": 82
}

Prompt version: ${promptVersion}`;
}

// ========================================
// LLM Client
// LLMクライアント
// ========================================

/**
 * Call LLM API to generate classification
 * LLM APIを呼び出して分類を生成
 *
 * Uses environment variables for default configuration:
 * - LLM_API_URL: LLM endpoint URL
 * - LLM_API_KEY: API authentication key
 * - LLM_MODEL_NAME: Model identifier (e.g., "gpt-4")
 */
export async function callLlmForTagging(
  prompt: string,
  config?: Partial<LlmClientConfig>
): Promise<string> {
  // Merge config with environment defaults
  // 環境変数のデフォルト設定とマージ
  const finalConfig: LlmClientConfig = {
    apiUrl: config?.apiUrl || process.env.LLM_API_URL || "https://api.openai.com/v1/chat/completions",
    apiKey: config?.apiKey || process.env.LLM_API_KEY || "",
    modelName: config?.modelName || process.env.LLM_MODEL_NAME || "gpt-4",
  };

  if (!finalConfig.apiKey) {
    throw new Error("LLM API key is required. Set LLM_API_KEY environment variable or pass apiKey in config.");
  }

  // Build request payload
  // OpenAI-compatible API format
  const requestBody = {
    model: finalConfig.modelName,
    messages: [
      {
        role: "user",
        content: prompt,
      },
    ],
    temperature: 0.3, // Low temperature for consistent, deterministic output
    max_tokens: 1000,
  };

  // Call LLM API
  const response = await fetch(finalConfig.apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${finalConfig.apiKey}`,
    },
    body: JSON.stringify(requestBody),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`LLM API request failed: ${response.status} ${response.statusText}\n${errorText}`);
  }

  const data = await response.json();

  // Extract response text
  // OpenAI format: data.choices[0].message.content
  const content = data.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("LLM API response missing content");
  }

  return content.trim();
}

// ========================================
// JSON Parser & Validator
// JSON解析とバリデーション
// ========================================

/**
 * Parse and validate LLM output as TaggingPayload
 * LLM出力をTaggingPayloadとして解析・検証
 *
 * Validates that:
 * - category is one of CATEGORY_OPTIONS
 * - personas contains only PERSONA_OPTIONS values
 * - priceBand is one of PRICE_BAND_OPTIONS
 * - seasonality contains only SEASONALITY_OPTIONS values
 * - tags are unique, non-empty strings
 * - confidence is 0-100
 */
export function parseTaggingJson(raw: string): TaggingPayload {
  let trimmed = raw.trim();

  // Strip markdown code fences if present
  // マークダウンのコードブロックがあれば削除
  if (trimmed.startsWith("```")) {
    const lines = trimmed.split("\n");
    // Remove first and last lines if they're fence markers
    if (lines.length >= 2 && lines[lines.length - 1].startsWith("```")) {
      trimmed = lines.slice(1, -1).join("\n").trim();
    }
  }

  // Strip "json" language identifier if present
  if (trimmed.startsWith("json")) {
    trimmed = trimmed.substring(4).trim();
  }

  // Parse JSON
  let parsed: any;
  try {
    parsed = JSON.parse(trimmed);
  } catch (error) {
    throw new Error(`Failed to parse LLM output as JSON: ${error instanceof Error ? error.message : String(error)}\n\nRaw output:\n${raw}`);
  }

  // Validate and normalize
  // 検証と正規化

  // Category: must be one of CATEGORY_OPTIONS
  const category = parsed.category?.toString().toUpperCase();
  if (!category || !CATEGORY_OPTIONS.includes(category as Category)) {
    throw new Error(`Invalid category "${parsed.category}". Must be one of: ${CATEGORY_OPTIONS.join(", ")}`);
  }

  // Price band: must be one of PRICE_BAND_OPTIONS
  const priceBand = parsed.priceBand?.toString().toUpperCase();
  if (!priceBand || !PRICE_BAND_OPTIONS.includes(priceBand as PriceBand)) {
    throw new Error(`Invalid priceBand "${parsed.priceBand}". Must be one of: ${PRICE_BAND_OPTIONS.join(", ")}`);
  }

  // Personas: array, each must be from PERSONA_OPTIONS
  const personas = Array.isArray(parsed.personas) ? parsed.personas : [];
  const invalidPersonas = personas.filter((p: any) => {
    const normalized = p?.toString().toUpperCase();
    return !PERSONA_OPTIONS.includes(normalized as Persona);
  });
  if (invalidPersonas.length > 0) {
    throw new Error(`Invalid personas: ${invalidPersonas.join(", ")}. Must be from: ${PERSONA_OPTIONS.join(", ")}`);
  }
  const normalizedPersonas = personas.map((p: any) => p.toString().toUpperCase());

  // Seasonality: array, each must be from SEASONALITY_OPTIONS
  const seasonality = Array.isArray(parsed.seasonality) ? parsed.seasonality : [];
  const invalidSeasonality = seasonality.filter((s: any) => {
    const normalized = s?.toString().toUpperCase();
    return !SEASONALITY_OPTIONS.includes(normalized as Seasonality);
  });
  if (invalidSeasonality.length > 0) {
    throw new Error(`Invalid seasonality: ${invalidSeasonality.join(", ")}. Must be from: ${SEASONALITY_OPTIONS.join(", ")}`);
  }
  const normalizedSeasonality = seasonality.map((s: any) => s.toString().toUpperCase());

  // Tags: array of unique, non-empty strings
  const tags = Array.isArray(parsed.tags) ? parsed.tags : [];
  const cleanedTags = tags
    .map((t: any) => t?.toString().trim().toLowerCase())
    .filter((t: string) => t.length > 0);

  // Remove duplicates
  const uniqueTags = Array.from(new Set(cleanedTags));

  // Confidence: 0-100
  let confidence = parseInt(parsed.confidence, 10);
  if (isNaN(confidence)) {
    confidence = 50; // Default to medium confidence if invalid
  }
  confidence = Math.max(0, Math.min(100, confidence)); // Clamp to 0-100

  // Return validated payload
  return {
    category,
    tags: uniqueTags,
    personas: normalizedPersonas,
    priceBand,
    seasonality: normalizedSeasonality,
    confidence,
  };
}

// ========================================
// Orchestrator
// オーケストレーター（全体の流れを制御）
// ========================================

/**
 * Generate tagging for an ActivityDraft (end-to-end)
 * ActivityDraftのタグ付けを生成（エンドツーエンド）
 *
 * Steps:
 * 1. Build prompt from draft data
 * 2. Call LLM
 * 3. Parse and validate JSON response
 * 4. Return structured result
 *
 * @param draft Activity draft to classify
 * @param options Optional configuration (prompt version, LLM config)
 * @returns Structured tagging result with payload and metadata
 */
export async function generateTaggingForDraft(
  draft: ActivityDraftForTagging,
  options?: GenerateTaggingOptions
): Promise<GenerateTaggingResult> {
  const promptVersion = options?.promptVersion || "v1.0";

  // Step 1: Build prompt
  // プロンプト構築
  const prompt = buildTaggingPrompt(draft, { promptVersion });

  // Step 2: Call LLM
  // LLM呼び出し
  const rawResponse = await callLlmForTagging(prompt, options?.llmConfig);

  // Step 3: Parse and validate
  // 解析と検証
  const payload = parseTaggingJson(rawResponse);

  // Step 4: Return result
  return {
    payload,
    rawJson: rawResponse, // Store raw for debugging
    modelName: options?.llmConfig?.modelName || process.env.LLM_MODEL_NAME || "gpt-4",
    promptVersion,
  };
}
