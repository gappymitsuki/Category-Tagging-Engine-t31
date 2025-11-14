/**
 * Activity Tagging List API Route
 * アクティビティタグ付け一覧APIルート
 *
 * GET /api/activity-tagging - List and filter taggings
 */

import { NextRequest, NextResponse } from "next/server";
import {
  listActivityTaggings,
  type ActivityTaggingListQuery,
} from "@gappy/db/activityTagging";

/**
 * GET /api/activity-tagging
 * List activity taggings with filtering and pagination
 *
 * Query parameters:
 * - status: Filter by workflow status (UNREVIEWED, IN_REVIEW, APPROVED)
 * - category: Filter by category (FOOD, CAFE, NIGHTLIFE, etc.)
 * - persona: Filter by persona (SOLO, COUPLE, etc.)
 * - search: Search in activity title
 * - limit: Max results (default: 50)
 * - offset: Pagination offset (default: 0)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    // Build query from search params
    const query: ActivityTaggingListQuery = {};

    if (searchParams.has("status")) {
      query.status = searchParams.get("status")!;
    }
    if (searchParams.has("category")) {
      query.category = searchParams.get("category")!;
    }
    if (searchParams.has("persona")) {
      query.persona = searchParams.get("persona")!;
    }
    if (searchParams.has("search")) {
      query.search = searchParams.get("search")!;
    }
    if (searchParams.has("limit")) {
      query.limit = parseInt(searchParams.get("limit")!, 10);
    }
    if (searchParams.has("offset")) {
      query.offset = parseInt(searchParams.get("offset")!, 10);
    }

    // Fetch taggings
    const result = await listActivityTaggings(query);

    return NextResponse.json({
      success: true,
      data: result.items,
      total: result.total,
      query,
    });
  } catch (error) {
    console.error("List taggings error:", error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error occurred",
      },
      { status: 500 }
    );
  }
}
