/**
 * Auto-Tagging API Route
 * 自動タグ付けAPIルート
 *
 * POST /api/activity-tagging/auto
 * Trigger LLM-powered auto-tagging for an ActivityDraft
 */

import { NextRequest, NextResponse } from "next/server";
import { autoTagActivityDraft } from "@gappy/db/activityTagging";

/**
 * Request body for auto-tagging
 */
interface AutoTagRequest {
  activityDraftId: string;
  promptVersion?: string;
  overwriteApproved?: boolean;
}

/**
 * Response body for auto-tagging
 */
interface AutoTagResponse {
  success: boolean;
  activityDraftId: string;
  taggingId: string;
  message?: string;
}

/**
 * POST /api/activity-tagging/auto
 * Trigger auto-tagging for an activity draft
 */
export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const body: AutoTagRequest = await request.json();

    const { activityDraftId, promptVersion, overwriteApproved } = body;

    // Validate required fields
    if (!activityDraftId) {
      return NextResponse.json(
        { success: false, error: "activityDraftId is required" },
        { status: 400 }
      );
    }

    // Call auto-tagging function
    const tagging = await autoTagActivityDraft(activityDraftId, {
      promptVersion,
      overwriteApproved,
    });

    // Return success response
    const response: AutoTagResponse = {
      success: true,
      activityDraftId,
      taggingId: tagging.id,
      message: "Auto-tagging completed successfully",
    };

    return NextResponse.json(response, { status: 200 });
  } catch (error) {
    console.error("Auto-tagging error:", error);

    // Return error response
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error occurred",
      },
      { status: 500 }
    );
  }
}
