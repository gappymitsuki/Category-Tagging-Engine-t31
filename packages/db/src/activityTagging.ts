/**
 * Activity Tagging Database Helpers
 * アクティビティタグ付けデータベースヘルパー
 *
 * Provides CRUD operations for ActivityTagging:
 * - Fetch draft data for tagging
 * - Auto-generate tagging using LLM
 * - Update editor-approved tagging
 * - List and filter taggings
 */

import { prisma } from "./index";
import {
  ActivityDraftForTagging,
  generateTaggingForDraft,
  type GenerateTaggingOptions,
} from "@gappy/core/activityTaggingEngine";

// ========================================
// Fetch Draft for Tagging
// タグ付け用のドラフト取得
// ========================================

/**
 * Get ActivityDraft data formatted for tagging engine
 * タグ付けエンジン用にフォーマットされたActivityDraftデータを取得
 *
 * @param activityDraftId Draft ID to fetch
 * @returns Activity draft data or null if not found
 */
export async function getActivityDraftForTagging(
  activityDraftId: string
): Promise<ActivityDraftForTagging | null> {
  const draft = await prisma.activityDraft.findUnique({
    where: { id: activityDraftId },
    select: {
      id: true,
      titleEn: true,
      shortDescriptionEn: true,
      longDescriptionEn: true,
      howToEnjoyEn: true,
      idealDurationMin: true,
      bestTimeOfDayEn: true,
      bestSeasonEn: true,
      whoItIsForEn: true,
      importantNotesEn: true,
      tagsEn: true,
      category: true,
    },
  });

  if (!draft) {
    return null;
  }

  return draft;
}

// ========================================
// Auto-Tagging (LLM-powered)
// 自動タグ付け（LLM使用）
// ========================================

export interface AutoTaggingOptions {
  promptVersion?: string;
  overwriteApproved?: boolean; // If true, re-tag even if status is APPROVED (default: false)
}

/**
 * Generate and save auto-tagging for an ActivityDraft
 * ActivityDraftの自動タグ付けを生成・保存
 *
 * Process:
 * 1. Fetch ActivityDraft data
 * 2. Call LLM to generate tagging
 * 3. Upsert ActivityTagging record with suggested* fields
 * 4. Preserve final* fields if already approved (unless overwriteApproved=true)
 *
 * @param activityDraftId Draft to tag
 * @param options Optional config (prompt version, overwrite behavior)
 * @returns Created/updated ActivityTagging record
 */
export async function autoTagActivityDraft(
  activityDraftId: string,
  options?: AutoTaggingOptions
) {
  // Step 1: Load draft
  // ドラフトを読み込む
  const draft = await getActivityDraftForTagging(activityDraftId);
  if (!draft) {
    throw new Error(`ActivityDraft not found: ${activityDraftId}`);
  }

  // Step 2: Generate tagging using LLM
  // LLMでタグ付けを生成
  const llmOptions: GenerateTaggingOptions = {
    promptVersion: options?.promptVersion,
  };
  const result = await generateTaggingForDraft(draft, llmOptions);

  // Step 3: Check if tagging already exists
  // 既存のタグ付けがあるかチェック
  const existing = await prisma.activityTagging.findUnique({
    where: { activityDraftId },
  });

  // Determine if we should preserve final* fields
  // final*フィールドを保持すべきか判定
  // If status is APPROVED and overwriteApproved is false, keep final* fields
  const shouldPreserveFinal =
    existing &&
    existing.status === "APPROVED" &&
    !options?.overwriteApproved;

  // Step 4: Upsert ActivityTagging
  // ActivityTaggingをupsert（作成または更新）
  const tagging = await prisma.activityTagging.upsert({
    where: { activityDraftId },
    create: {
      activityDraftId,
      // Suggested fields from LLM
      suggestedCategory: result.payload.category,
      suggestedTags: result.payload.tags,
      suggestedPersonas: result.payload.personas,
      suggestedPriceBand: result.payload.priceBand,
      suggestedSeasonality: result.payload.seasonality,
      suggestedConfidence: result.payload.confidence,
      // Metadata
      rawJson: result.rawJson,
      modelName: result.modelName,
      promptVersion: result.promptVersion,
      // Status: default to UNREVIEWED on creation
      status: "UNREVIEWED",
    },
    update: {
      // Always update suggested* fields
      suggestedCategory: result.payload.category,
      suggestedTags: result.payload.tags,
      suggestedPersonas: result.payload.personas,
      suggestedPriceBand: result.payload.priceBand,
      suggestedSeasonality: result.payload.seasonality,
      suggestedConfidence: result.payload.confidence,
      // Update metadata
      rawJson: result.rawJson,
      modelName: result.modelName,
      promptVersion: result.promptVersion,
      // Only reset status to UNREVIEWED if we're overwriting approved tagging
      // 承認済みを上書きする場合のみステータスをUNREVIEWEDにリセット
      ...(shouldPreserveFinal
        ? {} // Keep existing status and final* fields
        : {
            status: "UNREVIEWED",
            // Clear final* fields to force re-review
            finalCategory: null,
            finalTags: null,
            finalPersonas: null,
            finalPriceBand: null,
            finalSeasonality: null,
          }
      ),
    },
  });

  return tagging;
}

// ========================================
// Editor Updates
// エディター更新
// ========================================

/**
 * Input for updating ActivityTagging (editor changes)
 * ActivityTagging更新用の入力（エディターの変更）
 */
export interface UpdateActivityTaggingInput {
  finalCategory?: string | null;
  finalTags?: string[] | null;
  finalPersonas?: string[] | null;
  finalPriceBand?: string | null;
  finalSeasonality?: string[] | null;
  status?: string; // "UNREVIEWED" | "IN_REVIEW" | "APPROVED"
}

/**
 * Update ActivityTagging with editor-approved values
 * エディター承認値でActivityTaggingを更新
 *
 * This function:
 * - Updates only the final* fields (does not touch suggested* fields)
 * - Allows editors to override AI suggestions
 * - Updates workflow status
 *
 * @param activityDraftId Draft ID
 * @param input Fields to update
 * @returns Updated ActivityTagging record
 */
export async function updateActivityTagging(
  activityDraftId: string,
  input: UpdateActivityTaggingInput
) {
  // Check if tagging exists
  const existing = await prisma.activityTagging.findUnique({
    where: { activityDraftId },
  });

  if (!existing) {
    throw new Error(`ActivityTagging not found for draft: ${activityDraftId}`);
  }

  // Build update data (only include fields that are provided)
  // 更新データを構築（提供されたフィールドのみ含める）
  const updateData: any = {};

  if (input.finalCategory !== undefined) {
    updateData.finalCategory = input.finalCategory;
  }
  if (input.finalTags !== undefined) {
    updateData.finalTags = input.finalTags;
  }
  if (input.finalPersonas !== undefined) {
    updateData.finalPersonas = input.finalPersonas;
  }
  if (input.finalPriceBand !== undefined) {
    updateData.finalPriceBand = input.finalPriceBand;
  }
  if (input.finalSeasonality !== undefined) {
    updateData.finalSeasonality = input.finalSeasonality;
  }
  if (input.status !== undefined) {
    updateData.status = input.status;
  }

  // Update record
  const updated = await prisma.activityTagging.update({
    where: { activityDraftId },
    data: updateData,
  });

  return updated;
}

// ========================================
// Listing & Filtering
// 一覧取得とフィルタリング
// ========================================

/**
 * Query parameters for listing taggings
 * タグ付け一覧取得のクエリパラメータ
 */
export interface ActivityTaggingListQuery {
  status?: string; // Filter by workflow status
  category?: string; // Filter by category (checks both suggested and final)
  persona?: string; // Filter by persona (checks both suggested and final)
  search?: string; // Search in ActivityDraft.titleEn
  limit?: number; // Max results (default: 50)
  offset?: number; // Pagination offset (default: 0)
}

/**
 * Summary item for tagging list
 * タグ付け一覧用のサマリーアイテム
 */
export interface ActivityTaggingSummary {
  taggingId: string;
  activityDraftId: string;
  activityTitleEn: string;
  sourceVenueName: string;
  sourceVenueAddress?: string;
  // Use final if available, fallback to suggested
  category: string | null;
  personas: string[];
  priceBand: string | null;
  seasonality: string[];
  tags: string[];
  confidence: number | null;
  status: string;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * List ActivityTaggings with filtering and pagination
 * フィルタリングとページネーションでActivityTaggingを一覧取得
 *
 * @param query Filter and pagination parameters
 * @returns Array of tagging summaries and total count
 */
export async function listActivityTaggings(
  query: ActivityTaggingListQuery = {}
): Promise<{ items: ActivityTaggingSummary[]; total: number }> {
  const {
    status,
    category,
    persona,
    search,
    limit = 50,
    offset = 0,
  } = query;

  // Build where clause
  // where条件を構築
  const where: any = {};

  // Filter by status
  if (status) {
    where.status = status;
  }

  // Filter by category (check both final and suggested)
  if (category) {
    where.OR = [
      { finalCategory: category },
      { suggestedCategory: category },
    ];
  }

  // Filter by persona (check both final and suggested JSON arrays)
  // Note: Prisma JSON filtering can be complex; this is a simplified approach
  // For production, consider using raw SQL or separate persona relation table
  if (persona) {
    // This is a limitation: Prisma doesn't easily filter JSON arrays
    // For v1, we'll fetch all and filter in memory (not ideal for large datasets)
    // Production recommendation: add a separate ActivityTaggingPersona relation table
  }

  // Filter by title search in ActivityDraft
  if (search) {
    where.activityDraft = {
      titleEn: {
        contains: search,
        mode: "insensitive",
      },
    };
  }

  // Fetch taggings with related data
  // 関連データと一緒にタグ付けを取得
  const [taggings, total] = await Promise.all([
    prisma.activityTagging.findMany({
      where,
      include: {
        activityDraft: {
          include: {
            sourceVenue: {
              select: {
                name: true,
                address: true,
              },
            },
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
      take: limit,
      skip: offset,
    }),
    prisma.activityTagging.count({ where }),
  ]);

  // Filter by persona in memory if needed
  // メモリ内でペルソナフィルタリング（必要な場合）
  let filteredTaggings = taggings;
  if (persona) {
    filteredTaggings = taggings.filter((t) => {
      const finalPersonas = Array.isArray(t.finalPersonas) ? t.finalPersonas : [];
      const suggestedPersonas = Array.isArray(t.suggestedPersonas) ? t.suggestedPersonas : [];
      const allPersonas = [...finalPersonas, ...suggestedPersonas];
      return allPersonas.includes(persona);
    });
  }

  // Map to summary format
  // サマリー形式にマッピング
  const items: ActivityTaggingSummary[] = filteredTaggings.map((t) => {
    // Use final* fields if available, otherwise fallback to suggested*
    // final*があれば使用、なければsuggested*にフォールバック
    const finalCategory = t.finalCategory || t.suggestedCategory;
    const finalPersonas = (t.finalPersonas as string[]) || (t.suggestedPersonas as string[]) || [];
    const finalPriceBand = t.finalPriceBand || t.suggestedPriceBand;
    const finalSeasonality = (t.finalSeasonality as string[]) || (t.suggestedSeasonality as string[]) || [];
    const finalTags = (t.finalTags as string[]) || (t.suggestedTags as string[]) || [];

    return {
      taggingId: t.id,
      activityDraftId: t.activityDraftId,
      activityTitleEn: t.activityDraft.titleEn,
      sourceVenueName: t.activityDraft.sourceVenue.name,
      sourceVenueAddress: t.activityDraft.sourceVenue.address || undefined,
      category: finalCategory,
      personas: finalPersonas,
      priceBand: finalPriceBand,
      seasonality: finalSeasonality,
      tags: finalTags,
      confidence: t.suggestedConfidence,
      status: t.status,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    };
  });

  return {
    items,
    total: persona ? filteredTaggings.length : total, // Adjust total if filtered in memory
  };
}

// ========================================
// Get Single Tagging with Full Details
// 詳細付きで単一のタグ付けを取得
// ========================================

/**
 * Get full ActivityTagging details for editing UI
 * 編集UI用の完全なActivityTagging詳細を取得
 *
 * @param activityDraftId Draft ID
 * @returns Full tagging with draft and venue data, or null if not found
 */
export async function getActivityTaggingDetails(activityDraftId: string) {
  const tagging = await prisma.activityTagging.findUnique({
    where: { activityDraftId },
    include: {
      activityDraft: {
        include: {
          sourceVenue: true,
        },
      },
    },
  });

  return tagging;
}

// ========================================
// Bulk Operations
// 一括操作
// ========================================

/**
 * Auto-tag all drafts that don't have tagging yet
 * まだタグ付けされていないすべてのドラフトを自動タグ付け
 *
 * Useful for initial bulk processing or catching up on new drafts
 * 初期の一括処理や新しいドラフトのキャッチアップに便利
 *
 * @param options Tagging options
 * @returns Number of drafts tagged
 */
export async function autoTagAllUntaggedDrafts(
  options?: AutoTaggingOptions
): Promise<{ tagged: number; errors: number }> {
  // Find all drafts without tagging
  const draftsWithoutTagging = await prisma.activityDraft.findMany({
    where: {
      tagging: null,
      status: {
        not: "ARCHIVED", // Don't tag archived drafts
      },
    },
    select: {
      id: true,
    },
  });

  let tagged = 0;
  let errors = 0;

  // Tag each draft
  for (const draft of draftsWithoutTagging) {
    try {
      await autoTagActivityDraft(draft.id, options);
      tagged++;
    } catch (error) {
      console.error(`Failed to auto-tag draft ${draft.id}:`, error);
      errors++;
    }
  }

  return { tagged, errors };
}
