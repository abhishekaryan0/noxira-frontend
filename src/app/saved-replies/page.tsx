"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ClientLayout } from "@/components/client/ClientLayout";
import { useAppStore } from "@/lib/store";
import { useAuth } from "@/lib/auth-context";
import { apiClient } from "@/lib/api-client";
import { useToast } from "@/components/ui/ToastContext";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { TableSkeleton, ErrorRetryState } from "@/components/shared/Skeletons";
import { formatDate } from "@/lib/utils";
import { SavedReply } from "@/types";
import {
  MessageSquareQuote,
  Plus,
  Search,
  Copy,
  Trash2,
  Eye,
  Edit2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  X,
} from "lucide-react";

const CATEGORIES: Array<SavedReply["category"]> = [
  "Greeting",
  "Support",
  "Billing",
  "Sales",
  "FAQ",
];

const CATEGORY_BADGE_CLASSES: Record<SavedReply["category"], string> = {
  Greeting:
    "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/60",
  Support:
    "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800/60",
  Billing:
    "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/60",
  Sales:
    "bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800/60",
  FAQ: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
};

function normalizeCategory(raw: string): SavedReply["category"] {
  const upper = (raw || "GREETING").toUpperCase();
  if (upper === "SUPPORT") return "Support";
  if (upper === "BILLING") return "Billing";
  if (upper === "SALES") return "Sales";
  if (upper === "FAQ") return "FAQ";
  return "Greeting";
}

export default function SavedRepliesPage() {
  const { refreshFromDatabase } = useAppStore();
  const { user } = useAuth();
  const { toast } = useToast();

  const perms = user?.permissions || [];
  const canManage =
    user?.workspaceRole === "CLIENT_OWNER" ||
    user?.workspaceRole === "SUPERADMIN" ||
    perms.includes("inbox.assign") ||
    perms.includes("organization.manage") ||
    perms.includes("campaigns.manage");

  // Table & Filter State
  const [replies, setReplies] = useState<SavedReply[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [sortOption, setSortOption] = useState<string>("updatedAt:desc");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const PAGE_LIMIT = 10;

  // Modal & Form State
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingReply, setEditingReply] = useState<SavedReply | null>(null);
  const [viewingReply, setViewingReply] = useState<SavedReply | null>(null);
  const [deletingReply, setDeletingReply] = useState<SavedReply | null>(null);

  const [title, setTitle] = useState("");
  const [shortcut, setShortcut] = useState("");
  const [category, setCategory] = useState<SavedReply["category"]>("Greeting");
  const [content, setContent] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Debounce search query
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchSavedReplies = useCallback(
    async (background = false) => {
      if (background && hasLoaded) {
        setIsRefreshing(true);
      } else if (!hasLoaded) {
        setLoading(true);
      }
      setLoadError(null);

      try {
        const [sortBy, sortDir] = sortOption.split(":") as [string, "asc" | "desc"];
        const res: any = await apiClient.listSavedReplies({
          search: debouncedSearch || undefined,
          category: selectedCategory !== "all" ? selectedCategory : undefined,
          sortBy,
          sortDir,
          page,
          limit: PAGE_LIMIT,
        });

        const rawItems: any[] = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        const normalized: SavedReply[] = rawItems.map((r) => ({
          id: r.id,
          customerId: r.customerId,
          title: r.title,
          shortcut: r.shortcut,
          content: r.content,
          category: normalizeCategory(r.category),
          createdAt: r.createdAt,
          updatedAt: r.updatedAt,
        }));

        setReplies(normalized);
        setTotalCount(res?.meta?.total ?? normalized.length);
        setTotalPages(res?.meta?.totalPages ?? 1);
      } catch (err: any) {
        setLoadError(err?.message || "Failed to load saved replies.");
      } finally {
        setLoading(false);
        setIsRefreshing(false);
        setHasLoaded(true);
      }
    },
    [debouncedSearch, selectedCategory, sortOption, page, hasLoaded]
  );

  useEffect(() => {
    void fetchSavedReplies(hasLoaded);
  }, [fetchSavedReplies, hasLoaded]);

  const hasActiveFilters = Boolean(debouncedSearch) || selectedCategory !== "all";

  const clearFilters = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setSelectedCategory("all");
    setSortOption("updatedAt:desc");
    setPage(1);
  };

  const openCreateModal = () => {
    setEditingReply(null);
    setTitle("");
    setShortcut("/");
    setCategory("Greeting");
    setContent("");
    setFormError(null);
    setShowFormModal(true);
  };

  const openEditModal = (reply: SavedReply) => {
    setViewingReply(null);
    setEditingReply(reply);
    setTitle(reply.title);
    setShortcut(reply.shortcut);
    setCategory(reply.category);
    setContent(reply.content);
    setFormError(null);
    setShowFormModal(true);
  };

  const handleCopy = (text: string, shortcutText: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: "Copied to Clipboard",
      message: `Shortcut "${shortcutText}" copied. You can paste it into any chat.`,
      type: "success",
    });
  };

  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFormError(null);

    const trimmedTitle = title.trim();
    const trimmedContent = content.trim();
    const rawShortcut = shortcut.trim().replace(/\s+/g, "");
    const cleanShortcut = (rawShortcut.startsWith("/") ? rawShortcut : `/${rawShortcut}`).toLowerCase();

    if (!trimmedTitle) {
      setFormError("Reply name is required.");
      return;
    }
    if (cleanShortcut.length < 2) {
      setFormError("Shortcut must include at least 1 character after '/'.");
      return;
    }
    if (!trimmedContent) {
      setFormError("Message body is required.");
      return;
    }

    setSubmitting(true);
    try {
      if (editingReply) {
        await apiClient.updateSavedReply(editingReply.id, {
          title: trimmedTitle,
          shortcut: cleanShortcut,
          category,
          content: trimmedContent,
        });
        toast({
          title: "Saved Reply Updated",
          message: `"${trimmedTitle}" (${cleanShortcut}) updated successfully.`,
          type: "success",
        });
      } else {
        await apiClient.createSavedReply({
          title: trimmedTitle,
          shortcut: cleanShortcut,
          category,
          content: trimmedContent,
        });
        toast({
          title: "Saved Reply Created",
          message: `"${trimmedTitle}" (${cleanShortcut}) is now ready for your team.`,
          type: "success",
        });
      }

      setShowFormModal(false);
      await Promise.all([fetchSavedReplies(true), refreshFromDatabase()]);
    } catch (err: any) {
      const msg = err?.message || "Unable to save reply template.";
      setFormError(msg);
      toast({
        title: "Save Failed",
        message: msg,
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingReply || deleting) return;
    setDeleting(true);
    try {
      await apiClient.deleteSavedReply(deletingReply.id);
      toast({
        title: "Reply Deleted",
        message: `"${deletingReply.title}" has been removed.`,
        type: "success",
      });
      setDeletingReply(null);
      if (replies.length === 1 && page > 1) {
        setPage((p) => p - 1);
      }
      await Promise.all([fetchSavedReplies(true), refreshFromDatabase()]);
    } catch (err: any) {
      toast({
        title: "Delete Failed",
        message: err?.message || "Unable to delete saved reply.",
        type: "error",
      });
    } finally {
      setDeleting(false);
    }
  };

  const startIdx = totalCount === 0 ? 0 : (page - 1) * PAGE_LIMIT + 1;
  const endIdx = Math.min(page * PAGE_LIMIT, totalCount);

  return (
    <ClientLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                <MessageSquareQuote className="w-5 h-5" />
              </span>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Saved Canned Replies
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Create quick response templates and keyboard shortcuts for your agents to resolve customer chats faster.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => fetchSavedReplies(true)}
              disabled={loading || isRefreshing}
              className="gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </Button>
            {canManage && (
              <Button
                onClick={openCreateModal}
                className="bg-blue-600 hover:bg-blue-700 text-white gap-2 shadow-subtle"
              >
                <Plus className="w-4 h-4" />
                <span>Create Saved Reply</span>
              </Button>
            )}
          </div>
        </div>

        {/* Modern Table Toolbar */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Category Filter Pills */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
              {["all", ...CATEGORIES].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize whitespace-nowrap transition-colors ${
                    selectedCategory === cat
                      ? "bg-slate-900 dark:bg-blue-600 text-white"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  {cat === "all" ? "All Categories" : cat}
                </button>
              ))}
            </div>

            {/* Search, Sort & Clear Filters */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 sm:w-64 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search name, shortcut, or message..."
                  className="w-full pl-9 pr-8 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => setSearchInput("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <select
                value={sortOption}
                onChange={(e) => {
                  setSortOption(e.target.value);
                  setPage(1);
                }}
                aria-label="Sort saved replies"
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="updatedAt:desc">Recently Updated</option>
                <option value="createdAt:desc">Newest Created</option>
                <option value="title:asc">Name (A-Z)</option>
                <option value="shortcut:asc">Shortcut (A-Z)</option>
              </select>

              {hasActiveFilters && (
                <Button variant="outline" size="sm" onClick={clearFilters} className="text-xs h-8">
                  Clear Filters
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* Table / Loading / Empty / Error States */}
        {loading && !hasLoaded ? (
          <TableSkeleton rows={6} cols={6} />
        ) : loadError && replies.length === 0 ? (
          <ErrorRetryState message={loadError} onRetry={() => fetchSavedReplies(false)} />
        ) : replies.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center shadow-subtle">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-4">
              <MessageSquareQuote className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {hasActiveFilters ? "No saved replies match your filters" : "No saved replies yet"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 mb-5">
              {hasActiveFilters
                ? "Try adjusting your search query or category filter to find the reply template you need."
                : "Create canned response templates with keyboard shortcuts so your team can answer common customer questions in one click."}
            </p>
            {hasActiveFilters ? (
              <Button variant="outline" size="sm" onClick={clearFilters}>
                Clear Filters
              </Button>
            ) : canManage ? (
              <Button onClick={openCreateModal} className="bg-blue-600 hover:bg-blue-700 text-white gap-2 text-xs">
                <Plus className="w-4 h-4" />
                <span>Create Saved Reply</span>
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-subtle overflow-hidden">
            {/* Desktop & Tablet Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3.5 px-5">Reply Name</th>
                    <th className="py-3.5 px-4">Shortcut</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4">Message</th>
                    <th className="py-3.5 px-4">Updated</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {replies.map((reply) => (
                    <tr
                      key={reply.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3.5 px-5 font-semibold text-slate-900 dark:text-white whitespace-nowrap max-w-[200px] truncate">
                        {reply.title}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center font-mono text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-md border border-blue-200/80 dark:border-blue-800/60">
                          {reply.shortcut}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                            CATEGORY_BADGE_CLASSES[reply.category]
                          }`}
                        >
                          {reply.category}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 max-w-md">
                        <p
                          className="text-slate-600 dark:text-slate-300 truncate"
                          title={reply.content}
                        >
                          {reply.content}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-500 dark:text-slate-400">
                        {reply.updatedAt ? formatDate(reply.updatedAt) : "—"}
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => handleCopy(reply.content, reply.shortcut)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:text-slate-400 dark:hover:text-blue-400 dark:hover:bg-blue-950/40 transition-colors"
                            title="Copy Message"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setViewingReply(reply)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors"
                            title="View Full Reply"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canManage && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(reply)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 dark:text-slate-400 dark:hover:text-blue-400 dark:hover:bg-blue-950/40 transition-colors"
                                title="Edit Reply"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeletingReply(reply)}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:text-slate-400 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors"
                                title="Delete Reply"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Responsive Compact List */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {replies.map((reply) => (
                <div key={reply.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {reply.title}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-mono text-[10px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 px-1.5 py-0.5 rounded border border-blue-200 dark:border-blue-800">
                          {reply.shortcut}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                            CATEGORY_BADGE_CLASSES[reply.category]
                          }`}
                        >
                          {reply.category}
                        </span>
                      </div>
                    </div>
                    {reply.updatedAt && (
                      <span className="text-[10px] text-slate-400 shrink-0">
                        {formatDate(reply.updatedAt)}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                    {reply.content}
                  </p>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <Button variant="outline" size="sm" onClick={() => handleCopy(reply.content, reply.shortcut)} className="h-7 px-2 text-[11px] gap-1">
                      <Copy className="w-3 h-3" /> Copy
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setViewingReply(reply)} className="h-7 px-2 text-[11px] gap-1">
                      <Eye className="w-3 h-3" /> View
                    </Button>
                    {canManage && (
                      <>
                        <Button variant="outline" size="sm" onClick={() => openEditModal(reply)} className="h-7 px-2 text-[11px] gap-1">
                          <Edit2 className="w-3 h-3" /> Edit
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDeletingReply(reply)}
                          className="h-7 px-2 text-[11px] text-rose-600 border-rose-200 hover:bg-rose-50 dark:border-rose-900/60 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-3 h-3" />
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination Footer */}
            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <div>
                Showing <span className="font-semibold text-slate-800 dark:text-slate-200">{startIdx}</span> to{" "}
                <span className="font-semibold text-slate-800 dark:text-slate-200">{endIdx}</span> of{" "}
                <span className="font-semibold text-slate-800 dark:text-slate-200">{totalCount}</span> replies
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1 || isRefreshing}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-2.5 text-xs gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Previous
                </Button>
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300 px-1">
                  Page {page} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page >= totalPages || isRefreshing}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="h-8 px-2.5 text-xs gap-1"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={showFormModal}
        onClose={() => !submitting && setShowFormModal(false)}
        title={editingReply ? "Edit Saved Reply" : "Create Saved Reply"}
        size="md"
      >
        <form onSubmit={handleSubmitForm} className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs text-rose-700 dark:text-rose-300">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Reply Name *
            </label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Product Information"
              maxLength={100}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Shortcut *
              </label>
              <Input
                value={shortcut}
                onChange={(e) => setShortcut(e.target.value)}
                placeholder="/product"
                maxLength={40}
                required
              />
              <p className="text-[10px] text-slate-400 mt-1">Starts with &apos;/&apos; with no spaces</p>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                Category *
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SavedReply["category"])}
                className="w-full h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat} className="dark:bg-slate-900 dark:text-white">
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Message Content *
              </label>
              <span className="text-[10px] text-slate-400 tabular-nums">{content.length} / 2000</span>
            </div>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={5}
              maxLength={2000}
              placeholder="Type the response template here. Line breaks are preserved."
              className="w-full p-2.5 text-xs text-slate-900 dark:text-white bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 resize-y"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              type="button"
              disabled={submitting}
              onClick={() => setShowFormModal(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? "Saving..." : editingReply ? "Update Reply" : "Save Reply"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* View Modal */}
      <Modal
        isOpen={Boolean(viewingReply)}
        onClose={() => setViewingReply(null)}
        title="Saved Reply Details"
        size="md"
      >
        {viewingReply && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {viewingReply.title}
                </h3>
                <div className="flex items-center gap-2 mt-1.5">
                  <span className="font-mono text-[11px] font-semibold bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800">
                    {viewingReply.shortcut}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                      CATEGORY_BADGE_CLASSES[viewingReply.category]
                    }`}
                  >
                    {viewingReply.category}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                Message Body
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                {viewingReply.content}
              </div>
            </div>

            {(viewingReply.createdAt || viewingReply.updatedAt) && (
              <div className="grid grid-cols-2 gap-3 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-slate-400">Created</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {viewingReply.createdAt ? formatDate(viewingReply.createdAt) : "—"}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] uppercase tracking-wider text-slate-400">Last Updated</span>
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {viewingReply.updatedAt ? formatDate(viewingReply.updatedAt) : "—"}
                  </span>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                variant="outline"
                type="button"
                onClick={() => handleCopy(viewingReply.content, viewingReply.shortcut)}
                className="gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy Text
              </Button>
              {canManage && (
                <Button type="button" onClick={() => openEditModal(viewingReply)} className="gap-1.5">
                  <Edit2 className="w-3.5 h-3.5" />
                  Edit Reply
                </Button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={Boolean(deletingReply)}
        onClose={() => !deleting && setDeletingReply(null)}
        onConfirm={handleConfirmDelete}
        isLoading={deleting}
        title="Delete Saved Reply?"
        description={
          deletingReply
            ? `Are you sure you want to delete "${deletingReply.title}" (${deletingReply.shortcut})? Agents will no longer be able to insert this template in Unified Inbox.`
            : ""
        }
        confirmText="Delete Reply"
        variant="destructive"
      />
    </ClientLayout>
  );
}
