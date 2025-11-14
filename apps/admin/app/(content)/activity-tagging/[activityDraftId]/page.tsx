/**
 * Activity Tagging Detail/Edit Page
 * アクティビティタグ付け詳細・編集ページ
 *
 * Allows editors to:
 * - View activity draft content
 * - See AI-suggested tagging vs final tagging
 * - Edit final tagging (category, tags, personas, price band, seasonality)
 * - Re-run auto-tagging
 * - Approve tagging
 */

"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Card, CardHeader, CardContent, CardFooter } from "@gappy/ui/card";
import { Button } from "@gappy/ui/button";
import { Badge } from "@gappy/ui/badge";

// ========================================
// Types
// ========================================

interface ActivityDraft {
  id: string;
  titleEn: string;
  shortDescriptionEn: string;
  longDescriptionEn: string;
  howToEnjoyEn: string;
  idealDurationMin?: number;
  bestTimeOfDayEn?: string;
  bestSeasonEn?: string;
  whoItIsForEn?: string;
  importantNotesEn?: string;
  sourceVenue: {
    name: string;
    address?: string;
  };
}

interface ActivityTagging {
  id: string;
  activityDraftId: string;
  suggestedCategory: string | null;
  suggestedTags: string[];
  suggestedPersonas: string[];
  suggestedPriceBand: string | null;
  suggestedSeasonality: string[];
  suggestedConfidence: number | null;
  finalCategory: string | null;
  finalTags: string[] | null;
  finalPersonas: string[] | null;
  finalPriceBand: string | null;
  finalSeasonality: string[] | null;
  status: string;
  activityDraft: ActivityDraft;
}

interface DetailResponse {
  success: boolean;
  data: ActivityTagging;
}

// ========================================
// Constants
// ========================================

const CATEGORY_OPTIONS = [
  "FOOD",
  "CAFE",
  "NIGHTLIFE",
  "CULTURE",
  "SHOPPING",
  "NATURE",
  "WELLNESS",
  "FAMILY",
  "OTHER",
];

const PERSONA_OPTIONS = [
  "SOLO",
  "COUPLE",
  "FRIENDS",
  "FAMILY_WITH_KIDS",
  "DIGITAL_NOMAD",
  "ELDERLY_FRIENDLY",
];

const PRICE_BAND_OPTIONS = ["FREE", "BUDGET", "STANDARD", "PREMIUM"];

const SEASONALITY_OPTIONS = [
  "ALL_YEAR",
  "SPRING",
  "SUMMER",
  "AUTUMN",
  "WINTER",
  "RAINY_DAY_OK",
];

// ========================================
// Main Component
// ========================================

export default function ActivityTaggingDetailPage({
  params,
}: {
  params: { activityDraftId: string };
}) {
  const router = useRouter();
  const { activityDraftId } = params;

  // State
  const [tagging, setTagging] = useState<ActivityTagging | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isAutoTagging, setIsAutoTagging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Form state (final values)
  const [finalCategory, setFinalCategory] = useState<string>("");
  const [finalTags, setFinalTags] = useState<string[]>([]);
  const [finalPersonas, setFinalPersonas] = useState<string[]>([]);
  const [finalPriceBand, setFinalPriceBand] = useState<string>("");
  const [finalSeasonality, setFinalSeasonality] = useState<string[]>([]);
  const [newTag, setNewTag] = useState<string>("");

  // ========================================
  // Fetch Tagging Details
  // ========================================

  const fetchTagging = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/activity-tagging/${activityDraftId}`);
      const result: DetailResponse = await response.json();

      if (!result.success) {
        throw new Error("Failed to fetch tagging details");
      }

      const data = result.data;
      setTagging(data);

      // Initialize form with final values (or fallback to suggested)
      setFinalCategory(data.finalCategory || data.suggestedCategory || "");
      setFinalTags(data.finalTags || data.suggestedTags || []);
      setFinalPersonas(data.finalPersonas || data.suggestedPersonas || []);
      setFinalPriceBand(data.finalPriceBand || data.suggestedPriceBand || "");
      setFinalSeasonality(data.finalSeasonality || data.suggestedSeasonality || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTagging();
  }, [activityDraftId]);

  // ========================================
  // Save Changes
  // ========================================

  const handleSave = async (newStatus?: string) => {
    setIsSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const payload = {
        finalCategory: finalCategory || null,
        finalTags: finalTags.length > 0 ? finalTags : null,
        finalPersonas: finalPersonas.length > 0 ? finalPersonas : null,
        finalPriceBand: finalPriceBand || null,
        finalSeasonality: finalSeasonality.length > 0 ? finalSeasonality : null,
        ...(newStatus && { status: newStatus }),
      };

      const response = await fetch(`/api/activity-tagging/${activityDraftId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "Failed to save changes");
      }

      setSuccessMessage("Changes saved successfully!");
      await fetchTagging(); // Refresh data
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsSaving(false);
    }
  };

  // ========================================
  // Re-run Auto-Tagging
  // ========================================

  const handleAutoTag = async () => {
    setIsAutoTagging(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const response = await fetch("/api/activity-tagging/auto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activityDraftId,
          overwriteApproved: false,
        }),
      });

      const result = await response.json();

      if (!result.success) {
        throw new Error(result.error || "Auto-tagging failed");
      }

      setSuccessMessage("Auto-tagging completed! Refreshing...");
      await fetchTagging(); // Refresh to show new suggestions
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsAutoTagging(false);
    }
  };

  // ========================================
  // Tag Management
  // ========================================

  const handleAddTag = () => {
    const trimmed = newTag.trim().toLowerCase();
    if (trimmed && !finalTags.includes(trimmed)) {
      setFinalTags([...finalTags, trimmed]);
      setNewTag("");
    }
  };

  const handleRemoveTag = (tag: string) => {
    setFinalTags(finalTags.filter((t) => t !== tag));
  };

  // ========================================
  // Persona Toggle
  // ========================================

  const handleTogglePersona = (persona: string) => {
    if (finalPersonas.includes(persona)) {
      setFinalPersonas(finalPersonas.filter((p) => p !== persona));
    } else {
      setFinalPersonas([...finalPersonas, persona]);
    }
  };

  // ========================================
  // Seasonality Toggle
  // ========================================

  const handleToggleSeasonality = (season: string) => {
    if (finalSeasonality.includes(season)) {
      setFinalSeasonality(finalSeasonality.filter((s) => s !== season));
    } else {
      setFinalSeasonality([...finalSeasonality, season]);
    }
  };

  // ========================================
  // Render
  // ========================================

  if (isLoading) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center text-gray-500">Loading...</div>
      </div>
    );
  }

  if (error && !tagging) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="p-4 bg-red-50 border border-red-200 rounded-md">
          <p className="text-red-800">{error}</p>
        </div>
      </div>
    );
  }

  if (!tagging) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center text-gray-500">Tagging not found</div>
      </div>
    );
  }

  const draft = tagging.activityDraft;

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-6">
        <Link href="/activity-tagging">
          <Button variant="ghost" size="sm">
            ← Back to List
          </Button>
        </Link>
        <h1 className="text-3xl font-bold text-gray-900 mt-4 mb-2">
          Activity Tagging Editor
        </h1>
        <p className="text-gray-600">
          Review AI suggestions and finalize tagging
        </p>
      </div>

      {/* Messages */}
      {successMessage && (
        <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-md">
          <p className="text-green-800">{successMessage}</p>
        </div>
      )}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md">
          <p className="text-red-800">{error}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Column: Activity Preview */}
        <div>
          <Card>
            <CardHeader>
              <h2 className="text-xl font-semibold">Activity Preview</h2>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <h3 className="text-2xl font-bold text-gray-900">
                    {draft.titleEn}
                  </h3>
                  <p className="text-sm text-gray-500 mt-1">
                    {draft.sourceVenue.name}
                  </p>
                  {draft.sourceVenue.address && (
                    <p className="text-xs text-gray-400">
                      {draft.sourceVenue.address}
                    </p>
                  )}
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-1">
                    Short Description
                  </h4>
                  <p className="text-gray-800">{draft.shortDescriptionEn}</p>
                </div>

                <div>
                  <h4 className="text-sm font-semibold text-gray-700 mb-1">
                    How to Enjoy
                  </h4>
                  <p className="text-gray-800">{draft.howToEnjoyEn}</p>
                </div>

                {draft.idealDurationMin && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-700 mb-1">
                      Duration
                    </h4>
                    <p className="text-gray-800">{draft.idealDurationMin} min</p>
                  </div>
                )}

                {draft.whoItIsForEn && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-700 mb-1">
                      Who It's For
                    </h4>
                    <p className="text-gray-800">{draft.whoItIsForEn}</p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Tagging Editor */}
        <div className="space-y-6">
          {/* AI Suggestions vs Final */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold">AI Suggestions</h2>
                <Badge variant="info">
                  {tagging.suggestedConfidence || 0}% confident
                </Badge>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-3 text-sm">
                <div>
                  <span className="font-medium text-gray-700">Category:</span>{" "}
                  <Badge variant="default">
                    {tagging.suggestedCategory || "None"}
                  </Badge>
                </div>
                <div>
                  <span className="font-medium text-gray-700">Personas:</span>{" "}
                  {tagging.suggestedPersonas.map((p, i) => (
                    <Badge key={i} variant="default" className="mr-1">
                      {p}
                    </Badge>
                  ))}
                </div>
                <div>
                  <span className="font-medium text-gray-700">
                    Price Band:
                  </span>{" "}
                  <Badge variant="default">
                    {tagging.suggestedPriceBand || "None"}
                  </Badge>
                </div>
                <div>
                  <span className="font-medium text-gray-700">Tags:</span>{" "}
                  {tagging.suggestedTags.map((t, i) => (
                    <Badge key={i} variant="default" className="mr-1">
                      {t}
                    </Badge>
                  ))}
                </div>
              </div>
            </CardContent>
            <CardFooter>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleAutoTag}
                isLoading={isAutoTagging}
                className="w-full"
              >
                Re-run Auto-Tagging
              </Button>
            </CardFooter>
          </Card>

          {/* Category Editor */}
          <Card>
            <CardHeader>
              <h3 className="text-lg font-semibold">Category</h3>
            </CardHeader>
            <CardContent>
              <select
                className="w-full border border-gray-300 rounded-md px-3 py-2"
                value={finalCategory}
                onChange={(e) => setFinalCategory(e.target.value)}
              >
                <option value="">Select category...</option>
                {CATEGORY_OPTIONS.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </CardContent>
          </Card>

          {/* Price Band Editor */}
          <Card>
            <CardHeader>
              <h3 className="text-lg font-semibold">Price Band</h3>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {PRICE_BAND_OPTIONS.map((pb) => (
                  <label key={pb} className="flex items-center">
                    <input
                      type="radio"
                      name="priceBand"
                      value={pb}
                      checked={finalPriceBand === pb}
                      onChange={(e) => setFinalPriceBand(e.target.value)}
                      className="mr-2"
                    />
                    <span className="text-sm">{pb}</span>
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Personas Editor */}
          <Card>
            <CardHeader>
              <h3 className="text-lg font-semibold">Personas</h3>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {PERSONA_OPTIONS.map((persona) => (
                  <label key={persona} className="flex items-center">
                    <input
                      type="checkbox"
                      checked={finalPersonas.includes(persona)}
                      onChange={() => handleTogglePersona(persona)}
                      className="mr-2"
                    />
                    <span className="text-sm">{persona}</span>
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Seasonality Editor */}
          <Card>
            <CardHeader>
              <h3 className="text-lg font-semibold">Seasonality</h3>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {SEASONALITY_OPTIONS.map((season) => (
                  <label key={season} className="flex items-center">
                    <input
                      type="checkbox"
                      checked={finalSeasonality.includes(season)}
                      onChange={() => handleToggleSeasonality(season)}
                      className="mr-2"
                    />
                    <span className="text-sm">{season}</span>
                  </label>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Tags Editor */}
          <Card>
            <CardHeader>
              <h3 className="text-lg font-semibold">Tags</h3>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2 mb-3">
                {finalTags.map((tag, i) => (
                  <Badge
                    key={i}
                    variant="default"
                    className="cursor-pointer"
                    onClick={() => handleRemoveTag(tag)}
                  >
                    {tag} ×
                  </Badge>
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  className="flex-1 border border-gray-300 rounded-md px-3 py-2 text-sm"
                  placeholder="Add tag..."
                  value={newTag}
                  onChange={(e) => setNewTag(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                />
                <Button variant="secondary" size="sm" onClick={handleAddTag}>
                  Add
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <Button
              variant="primary"
              onClick={() => handleSave()}
              isLoading={isSaving}
              className="flex-1"
            >
              Save Draft
            </Button>
            <Button
              variant="primary"
              onClick={() => handleSave("APPROVED")}
              isLoading={isSaving}
              className="flex-1"
            >
              Save & Approve
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
