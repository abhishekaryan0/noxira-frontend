"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { ClientLayout } from "@/components/client/ClientLayout";
import { useAppStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastContext";
import { formatNumber, formatDate } from "@/lib/utils";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import {
  FolderTree,
  Plus,
  Users,
  Inbox,
  MessageCircle,
  Trash2,
  Search,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

export default function ContactGroupsPage() {
  const { contactGroups, addGroup, deleteGroup, contacts, activeCustomer } = useAppStore();
  const { toast } = useToast();

  const [showAddModal, setShowAddModal] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [groupDescription, setGroupDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deletingGroupId, setDeletingGroupId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "name" | "contacts">("newest");
  const [page, setPage] = useState(1);
  const PAGE_LIMIT = 10;

  // Scope groups and contacts strictly to the active client
  const clientGroups = useMemo(
    () => contactGroups.filter((g) => g.customerId === activeCustomer.id),
    [contactGroups, activeCustomer.id]
  );
  const clientContacts = useMemo(
    () => contacts.filter((c) => c.customerId === activeCustomer.id),
    [contacts, activeCustomer.id]
  );

  const enrichedGroups = useMemo(() => {
    return clientGroups
      .map((g) => {
        const liveCount = clientContacts.filter((c) => c.group === g.name).length;
        return {
          ...g,
          displayCount: Math.max(g.contactCount || 0, liveCount),
        };
      })
      .filter((g) => {
        if (!searchQuery.trim()) return true;
        const q = searchQuery.toLowerCase();
        return (
          g.name.toLowerCase().includes(q) ||
          (g.description || "").toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === "name") return a.name.localeCompare(b.name);
        if (sortBy === "contacts") return b.displayCount - a.displayCount;
        return (b.createdDate || "").localeCompare(a.createdDate || "");
      });
  }, [clientGroups, clientContacts, searchQuery, sortBy]);

  const totalCount = enrichedGroups.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_LIMIT));
  const currentPage = Math.min(page, totalPages);
  const paginatedGroups = enrichedGroups.slice(
    (currentPage - 1) * PAGE_LIMIT,
    currentPage * PAGE_LIMIT
  );

  const startIdx = totalCount === 0 ? 0 : (currentPage - 1) * PAGE_LIMIT + 1;
  const endIdx = Math.min(currentPage * PAGE_LIMIT, totalCount);

  const handleCreateGroup = (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    if (!groupName.trim()) {
      toast({ title: "Name Required", message: "Please provide a group name", type: "error" });
      return;
    }

    setSubmitting(true);
    try {
      addGroup({
        name: groupName.trim(),
        description: groupDescription.trim() || "Target marketing group",
      });

      toast({
        title: "Group Created",
        message: `Group "${groupName.trim()}" is ready for broadcasts.`,
        type: "success",
      });

      setGroupName("");
      setGroupDescription("");
      setShowAddModal(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = () => {
    if (deletingGroupId) {
      deleteGroup(deletingGroupId);
      toast({ title: "Group Deleted", message: "The group was removed.", type: "success" });
      setDeletingGroupId(null);
    }
  };

  const deletingGroupObj = clientGroups.find((g) => g.id === deletingGroupId);

  return (
    <ClientLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600 dark:bg-blue-950/50 dark:text-blue-400">
                <FolderTree className="w-5 h-5" />
              </span>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                Contact Groups
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Organize customer lists by purchase history, location, and targeted campaigns.
            </p>
          </div>

          <Button
            onClick={() => {
              setGroupName("");
              setGroupDescription("");
              setShowAddModal(true);
            }}
            className="bg-blue-600 hover:bg-blue-700 text-white gap-2 shadow-subtle"
          >
            <Plus className="w-4 h-4" />
            <span>Create New Group</span>
          </Button>
        </div>

        {/* Modern Search & Filter Toolbar */}
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200/90 dark:border-slate-800 shadow-subtle flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder="Search groups by name or description..."
              className="w-full pl-9 pr-8 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setPage(1);
                }}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                title="Clear search"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
            >
              <option value="newest">Newest Created</option>
              <option value="name">Name (A-Z)</option>
              <option value="contacts">Most Contacts</option>
            </select>
          </div>
        </div>

        {/* Empty / Table State */}
        {enrichedGroups.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center shadow-subtle">
            <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto mb-4">
              <FolderTree className="w-7 h-7" />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              {searchQuery ? "No groups match your search" : "No Contact Groups Yet"}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto mt-1 mb-5">
              {searchQuery
                ? "Try a different keyword or clear the search filter."
                : "Create segmented groups (like VIP Customers, Leads, Festive Offers) to target your campaigns effectively."}
            </p>
            {searchQuery ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setPage(1);
                }}
              >
                Clear Search
              </Button>
            ) : (
              <Button
                onClick={() => setShowAddModal(true)}
                className="bg-blue-600 hover:bg-blue-700 text-white gap-2 text-xs"
              >
                <Plus className="w-4 h-4" />
                <span>Create First Group</span>
              </Button>
            )}
          </div>
        ) : (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-subtle overflow-hidden">
            {/* Desktop & Tablet Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <th className="py-3.5 px-5">Group Name</th>
                    <th className="py-3.5 px-4">Description</th>
                    <th className="py-3.5 px-4">Recipients</th>
                    <th className="py-3.5 px-4">Created</th>
                    <th className="py-3.5 px-4">Quick Launch</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-xs">
                  {paginatedGroups.map((g) => (
                    <tr
                      key={g.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 border border-blue-100 dark:border-blue-900/60 flex items-center justify-center shrink-0">
                            <FolderTree className="w-4 h-4" />
                          </div>
                          <span className="text-sm font-bold text-slate-900 dark:text-white truncate max-w-[200px]">
                            {g.name}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 max-w-xs">
                        <p className="text-slate-600 dark:text-slate-300 truncate" title={g.description}>
                          {g.description || "—"}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                          <Users className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                          <span>{formatNumber(g.displayCount)} contacts</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-500 dark:text-slate-400">
                        {g.createdDate ? formatDate(g.createdDate) : "—"}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href="/inbox"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 hover:bg-blue-100 dark:hover:bg-blue-900/50 text-blue-700 dark:text-blue-300 text-[11px] font-semibold border border-blue-200 dark:border-blue-800 transition-colors"
                          >
                            <Inbox className="w-3 h-3" />
                            <span>Inbox</span>
                          </Link>
                          <Link
                            href={`/whatsapp?group=${g.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E8F8EE] dark:bg-emerald-950/40 hover:bg-[#d8f4e2] dark:hover:bg-emerald-900/50 text-[#075E54] dark:text-emerald-300 text-[11px] font-semibold border border-[#b5e7c8] dark:border-emerald-800 transition-colors"
                          >
                            <MessageCircle className="w-3 h-3 text-[#25D366]" />
                            <span>WhatsApp</span>
                          </Link>
                        </div>
                      </td>
                      <td className="py-3.5 px-5 whitespace-nowrap text-right">
                        <button
                          type="button"
                          onClick={() => setDeletingGroupId(g.id)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:text-rose-400 dark:hover:bg-rose-950/40 transition-colors"
                          title="Delete Group"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile Compact List */}
            <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
              {paginatedGroups.map((g) => (
                <div key={g.id} className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <FolderTree className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          {g.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatNumber(g.displayCount)} contacts
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeletingGroupId(g.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600"
                      title="Delete Group"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  {g.description && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                      {g.description}
                    </p>
                  )}
                  <div className="flex items-center gap-2 pt-1">
                    <Link
                      href="/inbox"
                      className="flex-1 py-1.5 px-2 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 text-[11px] font-semibold flex items-center justify-center gap-1 border border-blue-200 dark:border-blue-800"
                    >
                      <Inbox className="w-3 h-3" /> Inbox
                    </Link>
                    <Link
                      href={`/whatsapp?group=${g.id}`}
                      className="flex-1 py-1.5 px-2 rounded-lg bg-[#E8F8EE] dark:bg-emerald-950/40 text-[#075E54] dark:text-emerald-300 text-[11px] font-semibold flex items-center justify-center gap-1 border border-[#b5e7c8] dark:border-emerald-800"
                    >
                      <MessageCircle className="w-3 h-3 text-[#25D366]" /> WhatsApp
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination Footer */}
            <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
              <div>
                Showing <span className="font-semibold text-slate-800 dark:text-slate-200">{startIdx}</span> to{" "}
                <span className="font-semibold text-slate-800 dark:text-slate-200">{endIdx}</span> of{" "}
                <span className="font-semibold text-slate-800 dark:text-slate-200">{totalCount}</span> groups
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-2.5 text-xs gap-1"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Previous
                </Button>
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300 px-1">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={currentPage >= totalPages}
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

      {/* Modern Create Group Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => !submitting && setShowAddModal(false)}
        size="md"
        title="Create Contact Group"
        description="Segment your audience for targeted broadcasts and personalized messaging."
      >
        <form onSubmit={handleCreateGroup} className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              Group Name *
            </label>
            <Input
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder="e.g. VIP Customers, Diwali Offers 2026"
              maxLength={80}
              required
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                Description
              </label>
              <span className="text-[10px] text-slate-400 tabular-nums">
                {groupDescription.length} / 250
              </span>
            </div>
            <textarea
              value={groupDescription}
              onChange={(e) => setGroupDescription(e.target.value)}
              rows={3}
              maxLength={250}
              placeholder="e.g. High-spending repeat buyers eligible for priority seasonal offers"
              className="w-full p-2.5 text-xs text-slate-900 dark:text-white bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              type="button"
              disabled={submitting}
              onClick={() => setShowAddModal(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {submitting ? "Creating..." : "Create Group"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Confirm Delete */}
      <ConfirmDialog
        isOpen={!!deletingGroupId}
        onClose={() => setDeletingGroupId(null)}
        onConfirm={handleDelete}
        title="Delete Contact Group?"
        description={
          deletingGroupObj
            ? `Are you sure you want to delete "${deletingGroupObj.name}"? Contacts in this group will remain in your general directory.`
            : "Are you sure you want to delete this group? The contacts themselves will remain in your general database."
        }
        variant="destructive"
        confirmText="Delete Group"
      />
    </ClientLayout>
  );
}
