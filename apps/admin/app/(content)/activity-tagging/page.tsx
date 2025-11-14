/**
 * Activity Tagging List Page
 * アクティビティタグ付け一覧ページ
 *
 * Main admin interface for viewing and managing activity tagging
 * - Filter by status, category, persona
 * - Search by title
 * - Trigger bulk auto-tagging
 * - Navigate to detail/edit view
 */

"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Card, CardHeader, CardContent } from "@gappy/ui/card";
import { Button } from "@gappy/ui/button";
import { Badge } from "@gappy/ui/badge";

// ========================================
// Types
// ========================================

interface TaggingSummary {
  taggingId: string;
  activityDraftId: string;
  activityTitleEn: string;
  sourceVenueName: string;
  sourceVenueAddress?: string;
  category: string | null;
  personas: string[];
  priceBand: string | null;
  seasonality: string[];
  tags: string[];
  confidence: number | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}

interface ListResponse {
  success: boolean;
  data: TaggingSummary[];
  total: number;
}

// ========================================
// Status Badge Helper
// ========================================

function StatusBadge({ status }: { status: string }) {
  const variants: Record<string, "default" | "warning" | "success"> = {
    UNREVIEWED: "default",
    IN_REVIEW: "warning",
    APPROVED: "success",
  };

  return (
    <Badge variant={variants[status] || "default"}>
      {status.replace("_", " ")}
    </Badge>
  );
}

// ========================================
// Confidence Badge Helper
// ========================================

function ConfidenceBadge({ confidence }: { confidence: number | null }) {
  if (confidence === null) return <span className="text-gray-400">—</span>;

  let variant: "success" | "warning" | "danger" = "success";
  if (confidence < 50) variant = "danger";
  else if (confidence < 70) variant = "warning";

  return <Badge variant={variant}>{confidence}%</Badge>;
}

// ========================================
// Main Component
// ========================================

export default function ActivityTaggingPage() {
  // State
  const [taggings, setTaggings] = useState<TaggingSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Pagination
  const [limit] = useState(50);
  const [offset, setOffset] = useState(0);

  // ========================================
  // Fetch Taggings
  // ========================================

  const fetchTaggings = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set("status", statusFilter);
      if (categoryFilter) params.set("category", categoryFilter);
      if (searchQuery) params.set("search", searchQuery);
      params.set("limit", limit.toString());
      params.set("offset", offset.toString());

      const response = await fetch(`/api/activity-tagging?${params.toString()}`);
      const result: ListResponse = await response.json();

      if (!result.success) {
        throw new Error("Failed to fetch taggings");
      }

      setTaggings(result.data);
      setTotal(result.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch on mount and when filters change
  useEffect(() => {
    fetchTaggings();
  }, [statusFilter, categoryFilter, searchQuery, offset]);

  // ========================================
  // Render
  // ========================================

  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">
          Category & Tagging Engine
        </h1>
        <p className="text-gray-600">
          Auto-classify activities and fine-tune categories, tags, personas, price band, and seasonality.
        </p>
        <p className="text-sm text-gray-500 mt-1">
          自動付与されたカテゴリ・タグ・ペルソナ・価格帯・季節性を、人が微調整できる画面
        </p>
      </div>

      {/* Filters */}
      <Card className="mb-6">
        <CardHeader>
          <h2 className="text-lg font-semibold">Filters</h2>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Status Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Status
              </label>
              <select
                className="w-full border border-gray-300 rounded-md px-3 py-2"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="">All</option>
                <option value="UNREVIEWED">Unreviewed</option>
                <option value="IN_REVIEW">In Review</option>
                <option value="APPROVED">Approved</option>
              </select>
            </div>

            {/* Category Filter */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Category
              </label>
              <select
                className="w-full border border-gray-300 rounded-md px-3 py-2"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="">All</option>
                <option value="FOOD">Food</option>
                <option value="CAFE">Cafe</option>
                <option value="NIGHTLIFE">Nightlife</option>
                <option value="CULTURE">Culture</option>
                <option value="SHOPPING">Shopping</option>
                <option value="NATURE">Nature</option>
                <option value="WELLNESS">Wellness</option>
                <option value="FAMILY">Family</option>
                <option value="OTHER">Other</option>
              </select>
            </div>

            {/* Search */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Search Title
              </label>
              <input
                type="text"
                className="w-full border border-gray-300 rounded-md px-3 py-2"
                placeholder="Search activity title..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <div className="text-sm text-gray-600">
              {total} total {total === 1 ? "tagging" : "taggings"}
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={fetchTaggings}
              isLoading={isLoading}
            >
              Refresh
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Error Display */}
      {error && (
        <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-md">
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {/* Taggings Table */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">Activity Taggings</h2>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-8 text-center text-gray-500">
              Loading taggings...
            </div>
          ) : taggings.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              No taggings found. Try adjusting your filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Activity
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Venue
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Category
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Tags
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Confidence
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {taggings.map((tagging) => (
                    <tr key={tagging.taggingId} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="text-sm font-medium text-gray-900">
                          {tagging.activityTitleEn}
                        </div>
                        <div className="text-xs text-gray-500">
                          {new Date(tagging.createdAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-gray-900">
                          {tagging.sourceVenueName}
                        </div>
                        {tagging.sourceVenueAddress && (
                          <div className="text-xs text-gray-500">
                            {tagging.sourceVenueAddress}
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {tagging.category ? (
                          <Badge variant="info" size="sm">
                            {tagging.category}
                          </Badge>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1">
                          {tagging.tags.slice(0, 3).map((tag, i) => (
                            <Badge key={i} variant="default" size="sm">
                              {tag}
                            </Badge>
                          ))}
                          {tagging.tags.length > 3 && (
                            <Badge variant="default" size="sm">
                              +{tagging.tags.length - 3}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <ConfidenceBadge confidence={tagging.confidence} />
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge status={tagging.status} />
                      </td>
                      <td className="px-6 py-4">
                        <Link
                          href={`/activity-tagging/${tagging.activityDraftId}`}
                        >
                          <Button variant="ghost" size="sm">
                            Review
                          </Button>
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {total > limit && (
        <div className="mt-6 flex items-center justify-between">
          <Button
            variant="secondary"
            disabled={offset === 0}
            onClick={() => setOffset(Math.max(0, offset - limit))}
          >
            Previous
          </Button>
          <span className="text-sm text-gray-600">
            Showing {offset + 1} - {Math.min(offset + limit, total)} of {total}
          </span>
          <Button
            variant="secondary"
            disabled={offset + limit >= total}
            onClick={() => setOffset(offset + limit)}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
