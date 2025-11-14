/**
 * Activity Tagging Detail API Route
 * アクティビティタグ付け詳細APIルート
 *
 * GET /api/activity-tagging/[activityDraftId] - Get tagging details
 * PATCH /api/activity-tagging/[activityDraftId] - Update tagging
 */

import { NextRequest, NextResponse } from "next/server";
import {
  getActivityTaggingDetails,
  updateActivityTagging,
  type UpdateActivityTaggingInput,
} from "@gappy/db/activityTagging";

/**
 * GET /api/activity-tagging/[activityDraftId]
 * Get full tagging details for an activity draft
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { activityDraftId: string } }
) {
  try {
    const { activityDraftId } = params;

    // Fetch tagging details
    const tagging = await getActivityTaggingDetails(activityDraftId);

    if (!tagging) {
      return NextResponse.json(
        { error: "Tagging not found for this activity draft" },
        { status: 404 }
      );
    }

    // Return tagging with draft and venue data
    return NextResponse.json({
      success: true,
      data: tagging,
    });
  } catch (error) {
    console.error("Get tagging error:", error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error occurred",
      },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/activity-tagging/[activityDraftId]
 * Update editor-approved tagging fields
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { activityDraftId: string } }
) {
  try {
    const { activityDraftId } = params;

    // Parse request body
    const body: UpdateActivityTaggingInput = await request.json();

    // Update tagging
    const updated = await updateActivityTagging(activityDraftId, body);

    return NextResponse.json({
      success: true,
      data: updated,
      message: "Tagging updated successfully",
    });
  } catch (error) {
    console.error("Update tagging error:", error);

    // Handle specific error cases
    if (error instanceof Error && error.message.includes("not found")) {
      return NextResponse.json(
        {
          success: false,
          error: "Tagging not found for this activity draft",
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Unknown error occurred",
      },
      { status: 500 }
    );
  }
}
