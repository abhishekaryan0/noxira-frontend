"use client";

import React, { useState, useMemo, useRef, useEffect, useCallback } from "react";
import { ClientLayout } from "@/components/client/ClientLayout";
import { useAppStore } from "@/lib/store";
import { useAuth } from "@/lib/auth-context";
import { apiClient } from "@/lib/api-client";
import { teamApi, type TeamItem } from "@/lib/team-api";
import { useToast } from "@/components/ui/ToastContext";
import { Button } from "@/components/ui/Button";
import {
  cn,
  formatDateTime,
  formatMessageDateSeparator,
  formatMessageTimestamp,
  formatRelativeTime,
  formatTime,
  getDateKeyInTimeZone,
} from "@/lib/utils";
import { SocialChannelType } from "@/types";
import {
  WhatsAppIcon,
  MessengerIcon,
  InstagramIcon,
  TelegramIcon,
  WebsiteChatIcon,
} from "@/components/shared/ChannelIcons";
import {
  Search,
  CheckCircle2,
  Paperclip,
  Smile,
  Send,
  Lock,
  MessageSquare,
  ChevronDown,
  Check,
  CheckCheck,
  X,
  FileText,
  UserCheck,
  Sparkles,
  Phone,
  Mail,
  MapPin,
  Calendar,
  PanelRightClose,
  PanelRightOpen,
  ArrowLeft,
  ArrowRight,
  Edit2,
  Trash2,
  Clock,
  Copy,
  Flag,
  Users,
} from "lucide-react";

export default function UnifiedInboxPage() {
  const {
    conversations,
    connectedChannels,
    teamMembers,
    savedReplies,
    sendConversationMessage,
    loadConversationMessages,
    retryConversationMessage,
    markConversationStatus,
    assignConversation,
    addTagToConversation,
    removeTagFromConversation,
    addInternalNote,
    refreshFromDatabase,
  } = useAppStore();

  const { user } = useAuth();
  const { toast } = useToast();

  // Filters & Active Selection
  const [selectedChannel, setSelectedChannel] = useState<SocialChannelType | "all">("all");
  const [selectedChannelId, setSelectedChannelId] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "unread" | "resolved" | "unassigned" | "mine">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedConvId, setSelectedConvId] = useState<string>(() => {
    return conversations[0]?.id || "";
  });

  // Composer State
  const [composerMode, setComposerMode] = useState<"reply" | "note">("reply");
  const [inputText, setInputText] = useState("");
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showSavedReplies, setShowSavedReplies] = useState(false);
  const [savedReplySearch, setSavedReplySearch] = useState("");
  const [attachedFiles, setAttachedFiles] = useState<
    { name: string; size: string; type: "image" | "file"; url: string }[]
  >([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Right Panel, Mobile Navigation & Metadata Inputs
  const [showRightPanel, setShowRightPanel] = useState(true);
  const [rightTab, setRightTab] = useState<"details" | "notes">("details");
  const [mobileView, setMobileView] = useState<"list" | "chat" | "profile">("list");
  const [newTagInput, setNewTagInput] = useState("");
  const [newNoteInput, setNewNoteInput] = useState("");
  const [teams, setTeams] = useState<TeamItem[]>([]);
  const [convDetails, setConvDetails] = useState<any>(null);
  const [editingContact, setEditingContact] = useState(false);
  const [contactForm, setContactForm] = useState({ name: "", email: "", city: "" });
  const [savingContact, setSavingContact] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [editingNoteText, setEditingNoteText] = useState("");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const targetId = params.get("conversationId");
      if (targetId && targetId !== selectedConvId) {
        setSelectedConvId(targetId);
        setMobileView("chat");
        return;
      }
    }
    if (!selectedConvId && conversations.length > 0) {
      setSelectedConvId(conversations[0].id);
    }
  }, [conversations, selectedConvId]);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat stream to bottom
  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [selectedConvId, conversations]);

  const authorizedPlatforms = useMemo(() => {
    const set = new Set<SocialChannelType>();
    connectedChannels.forEach((c) => set.add(c.channelType));
    conversations.forEach((c) => set.add(c.channelType));
    return set;
  }, [connectedChannels, conversations]);

  // Filter conversations
  const filteredConversations = useMemo(() => {
    return conversations.filter((conv) => {
      if (selectedChannel !== "all" && conv.channelType !== selectedChannel) return false;
      if (selectedChannelId !== "all" && conv.channelId !== selectedChannelId) return false;
      if (statusFilter === "open" && conv.status !== "open" && conv.status !== "unread")
        return false;
      if (statusFilter === "unread" && conv.status !== "unread" && conv.unreadCount === 0)
        return false;
      if (statusFilter === "resolved" && conv.status !== "resolved") return false;
      if (statusFilter === "unassigned" && (conv.assignedTo || conv.assignedToName)) return false;
      if (
        statusFilter === "mine" &&
        conv.assignedTo !== user?.id &&
        conv.assignedToName !== user?.name
      ) {
        return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = conv.customerName.toLowerCase().includes(q);
        const matchesMsg = conv.lastMessage.toLowerCase().includes(q);
        const matchesId = conv.customerIdentifier.toLowerCase().includes(q);
        const matchesTag = conv.tags.some((t) => t.toLowerCase().includes(q));
        if (!matchesName && !matchesMsg && !matchesId && !matchesTag) {
          return false;
        }
      }
      return true;
    });
  }, [conversations, selectedChannel, selectedChannelId, statusFilter, searchQuery, user?.id, user?.name]);

  // Active Selected Conversation
  const activeConversation = useMemo(() => {
    return (
      conversations.find((c) => c.id === selectedConvId) ||
      filteredConversations[0] ||
      conversations[0]
    );
  }, [conversations, selectedConvId, filteredConversations]);

  const fetchDetails = useCallback(async (convId: string) => {
    try {
      const res: any = await apiClient.getConversationDetails(convId);
      setConvDetails(res?.data ?? res);
    } catch {
      setConvDetails(null);
    }
  }, []);

  useEffect(() => {
    teamApi
      .listTeams()
      .then((res: any) => setTeams(Array.isArray(res) ? res : res?.teams || []))
      .catch(() => setTeams([]));
  }, []);

  // Sync persisted messages & details from PostgreSQL whenever active conversation changes
  useEffect(() => {
    if (activeConversation?.id) {
      void loadConversationMessages(activeConversation.id);
      void fetchDetails(activeConversation.id);
      setEditingContact(false);
      setContactForm({
        name: activeConversation.customerName || "",
        email: activeConversation.customerEmail || "",
        city: activeConversation.customerCity || "",
      });
    }
  }, [activeConversation?.id, loadConversationMessages, fetchDetails]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const maxBytes = 10 * 1024 * 1024;
    for (const file of files) {
      if (file.size > maxBytes) {
        toast({
          title: "File Too Large",
          message: `"${file.name}" exceeds the 10 MB attachment limit.`,
          type: "error",
        });
        continue;
      }

      const reader = new FileReader();
      reader.onload = () => {
        const resultUrl = typeof reader.result === "string" ? reader.result : "";
        const sizeLabel =
          file.size >= 1024 * 1024
            ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
            : `${Math.max(1, Math.round(file.size / 1024))} KB`;
        setAttachedFiles((prev) => [
          ...prev,
          {
            name: file.name,
            size: sizeLabel,
            type: file.type.startsWith("image/") ? "image" : "file",
            url: resultUrl,
          },
        ]);
      };
      reader.readAsDataURL(file);
    }

    e.target.value = "";
  };

  // Handle Send message / note
  const handleSendMessage = () => {
    if (!inputText.trim() && attachedFiles.length === 0) return;
    if (!activeConversation) return;

    sendConversationMessage(
      activeConversation.id,
      inputText,
      composerMode === "note",
      attachedFiles.length > 0 ? attachedFiles : undefined
    );

    setInputText("");
    setAttachedFiles([]);
    setShowEmojiPicker(false);
    setShowSavedReplies(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleInsertSavedReply = (content: string) => {
    setInputText((prev) => (prev ? `${prev}\n${content}` : content));
    setShowSavedReplies(false);
    setSavedReplySearch("");
  };

  const quickEmojis = ["👍", "🙏", "❤️", "😊", "🎉", "📦", "✨", "🔥"];
  const popularTags = ["VIP Client", "Order Inquiry", "Urgent", "Exchange", "Billing"];

  return (
    <ClientLayout>
      {/* Container: Full workspace card constrained to viewport height */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-subtle overflow-hidden flex flex-col flex-1 h-full min-h-0">
        {/* Top Control Bar: Channel Switcher Pills */}
        <div className="h-13 px-4 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1.5 overflow-x-auto py-1.5 no-scrollbar">
            <button
              onClick={() => {
                setSelectedChannel("all");
                setSelectedChannelId("all");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 shrink-0 ${
                selectedChannel === "all"
                  ? "bg-slate-900 dark:bg-blue-600 text-white shadow-subtle"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700"
              }`}
            >
              <span>All Channels</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  selectedChannel === "all" ? "bg-white/20 text-white" : "bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
                }`}
              >
                {conversations.length}
              </span>
            </button>

            {authorizedPlatforms.has("whatsapp") && (
            <button
              onClick={() => {
                setSelectedChannel("whatsapp");
                setSelectedChannelId("all");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 shrink-0 ${
                selectedChannel === "whatsapp"
                  ? "bg-[#25D366] text-white shadow-subtle"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700"
              }`}
            >
              <WhatsAppIcon
                className={`w-3.5 h-3.5 ${
                  selectedChannel === "whatsapp" ? "text-white" : "text-[#25D366]"
                }`}
              />
              <span>WhatsApp</span>
            </button>
            )}

            {authorizedPlatforms.has("instagram") && (
            <button
              onClick={() => {
                setSelectedChannel("instagram");
                setSelectedChannelId("all");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 shrink-0 ${
                selectedChannel === "instagram"
                  ? "bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-subtle"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700"
              }`}
            >
              <InstagramIcon
                className={`w-3.5 h-3.5 ${
                  selectedChannel === "instagram" ? "text-white" : "text-pink-600"
                }`}
              />
              <span>Instagram</span>
            </button>
            )}

            {authorizedPlatforms.has("messenger") && (
            <button
              onClick={() => {
                setSelectedChannel("messenger");
                setSelectedChannelId("all");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 shrink-0 ${
                selectedChannel === "messenger"
                  ? "bg-[#0084FF] text-white shadow-subtle"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700"
              }`}
            >
              <MessengerIcon
                className={`w-3.5 h-3.5 ${
                  selectedChannel === "messenger" ? "text-white" : "text-[#0084FF]"
                }`}
              />
              <span>Messenger</span>
            </button>
            )}

            {authorizedPlatforms.has("telegram") && (
            <button
              onClick={() => {
                setSelectedChannel("telegram");
                setSelectedChannelId("all");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 shrink-0 ${
                selectedChannel === "telegram"
                  ? "bg-[#0088cc] text-white shadow-subtle"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700"
              }`}
            >
              <TelegramIcon
                className={`w-3.5 h-3.5 ${
                  selectedChannel === "telegram" ? "text-white" : "text-[#0088cc]"
                }`}
              />
              <span>Telegram</span>
            </button>
            )}

            {authorizedPlatforms.has("website_chat") && (
            <button
              onClick={() => {
                setSelectedChannel("website_chat");
                setSelectedChannelId("all");
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 shrink-0 ${
                selectedChannel === "website_chat"
                  ? "bg-indigo-600 text-white shadow-subtle"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border border-slate-200 dark:border-slate-700"
              }`}
            >
              <WebsiteChatIcon
                className={`w-3.5 h-3.5 ${
                  selectedChannel === "website_chat" ? "text-white" : "text-indigo-600"
                }`}
              />
              <span>Website Chat</span>
            </button>
            )}

            {connectedChannels.length > 1 && (
              <select
                value={selectedChannelId}
                onChange={(e) => setSelectedChannelId(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 shrink-0"
              >
                <option value="all">All Accounts ({connectedChannels.length})</option>
                {connectedChannels
                  .filter((c) => selectedChannel === "all" || c.channelType === selectedChannel)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.channelType})
                    </option>
                  ))}
              </select>
            )}
          </div>

          <button
            onClick={() => setShowRightPanel(!showRightPanel)}
            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            title={showRightPanel ? "Hide Details Sidebar" : "Show Details Sidebar"}
          >
            {showRightPanel ? (
              <PanelRightClose className="w-4 h-4" />
            ) : (
              <PanelRightOpen className="w-4 h-4" />
            )}
          </button>
        </div>

        {/* 3-Pane Workspace Body */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* ============================================================== */}
          {/* 1. LEFT PANE: Conversation List, Search, Filters               */}
          {/* ============================================================== */}
          <div
            className={cn(
              "w-full md:w-72 lg:w-80 border-r border-slate-200/90 dark:border-slate-800 flex-col shrink-0 min-h-0 overflow-hidden bg-white dark:bg-slate-900",
              mobileView === "list" ? "flex" : "hidden md:flex"
            )}
          >
            {/* Search Input */}
            <div className="p-3 border-b border-slate-100 dark:border-slate-800 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search chats, contacts, tags..."
                  className="w-full pl-9 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800 transition-colors"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Status Segment Tabs */}
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-1 mt-2.5 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-[10px]">
                {(["all", "open", "unread", "resolved", "unassigned", "mine"] as const).map((filter) => {
                  const isActive = statusFilter === filter;
                  return (
                    <button
                      key={filter}
                      onClick={() => setStatusFilter(filter)}
                      className={`py-1 rounded-md font-semibold capitalize text-center transition-all ${
                        isActive
                          ? "bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-subtle"
                          : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      }`}
                    >
                      {filter}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Conversation List Scroll Area */}
            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {filteredConversations.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400">
                  <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-700 mx-auto mb-2" />
                  <p>No conversations found.</p>
                </div>
              ) : (
                filteredConversations.map((conv) => {
                  const isSelected = activeConversation?.id === conv.id;
                  const isUnread = conv.status === "unread" || conv.unreadCount > 0;
                  const isResolved = conv.status === "resolved";

                  return (
                    <div
                      key={conv.id}
                      onClick={() => {
                        setSelectedConvId(conv.id);
                        setMobileView("chat");
                        if (isUnread) {
                          markConversationStatus(conv.id, "open");
                          apiClient.markConversationRead(conv.id).catch(() => {});
                        }
                      }}
                      className={`p-3.5 cursor-pointer transition-all border-l-[3px] ${
                        isSelected
                          ? "bg-blue-50/70 dark:bg-blue-950/40 border-blue-600"
                          : "hover:bg-slate-50/80 dark:hover:bg-slate-800/60 border-transparent"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        {/* Avatar + Channel Logo Badge */}
                        <div className="relative shrink-0">
                          <div className="w-10 h-10 rounded-full bg-slate-800 text-white flex items-center justify-center text-xs font-bold ring-2 ring-white dark:ring-slate-900">
                            {conv.customerName
                              .split(" ")
                              .map((n) => n[0])
                              .slice(0, 2)
                              .join("")
                              .toUpperCase()}
                          </div>

                          <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-white dark:bg-slate-800 flex items-center justify-center shadow-subtle border border-slate-200 dark:border-slate-700">
                            {conv.channelType === "whatsapp" && (
                              <WhatsAppIcon className="w-3 h-3 text-[#25D366]" />
                            )}
                            {conv.channelType === "messenger" && (
                              <MessengerIcon className="w-3 h-3 text-[#0084FF]" />
                            )}
                            {conv.channelType === "instagram" && (
                              <InstagramIcon className="w-3 h-3 text-pink-600" />
                            )}
                            {conv.channelType === "telegram" && (
                              <TelegramIcon className="w-3 h-3 text-[#0088cc]" />
                            )}
                          </div>
                        </div>

                        {/* Customer & Message Info */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`text-xs truncate ${
                                isUnread
                                  ? "font-bold text-slate-900 dark:text-white"
                                  : "font-semibold text-slate-800 dark:text-slate-200"
                              }`}
                            >
                              {conv.customerName}
                            </span>
                            <span
                              className="text-[10px] text-slate-400 dark:text-slate-500 shrink-0 font-medium"
                              title={formatDateTime(conv.lastMessageTime)}
                            >
                              {formatMessageTimestamp(conv.lastMessageTime)}
                            </span>
                          </div>

                          <p
                            className={`text-xs mt-0.5 truncate ${
                              isUnread ? "font-semibold text-slate-900 dark:text-white" : "text-slate-500 dark:text-slate-400"
                            }`}
                          >
                            {conv.lastMessage}
                          </p>

                          <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                            {conv.tags.slice(0, 2).map((tag) => (
                              <span
                                key={tag}
                                className="text-[10px] px-1.5 py-0.2 rounded font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                              >
                                {tag}
                              </span>
                            ))}

                            {isResolved && (
                              <span className="text-[10px] px-1.5 py-0.2 rounded font-medium bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                                Resolved
                              </span>
                            )}

                            {isUnread && (
                              <span className="ml-auto w-4 h-4 rounded-full bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center">
                                {conv.unreadCount || 1}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* ============================================================== */}
          {/* 2. MIDDLE PANE: Active Chat Thread & Rich Composer             */}
          {/* ============================================================== */}
          <div
            className={cn(
              "flex-1 min-w-0 min-h-0 flex-col bg-slate-50/50 dark:bg-slate-950/40 overflow-hidden",
              mobileView === "chat" ? "flex" : "hidden md:flex"
            )}
          >
            {activeConversation ? (
              <>
                {/* Chat Header: High-End, Spacious, Overlap-Proof & Perfectly Aligned */}
                <div className="h-16 px-3.5 sm:px-5 border-b border-slate-200/90 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-2.5 sm:gap-4 shrink-0">
                  {/* Left Identity: Mobile Back + Customer Avatar, Name & Channel Info */}
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1 overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setMobileView("list")}
                      className="md:hidden p-1.5 -ml-1 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                      aria-label="Back to conversations"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="relative shrink-0">
                      <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-slate-900 text-white flex items-center justify-center text-xs font-bold ring-2 ring-slate-100 dark:ring-slate-800 shadow-sm">
                        {activeConversation.customerName
                          .split(" ")
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join("")
                          .toUpperCase()}
                      </div>
                      <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-slate-900" />
                    </div>

                    <div className="min-w-0 flex-1 overflow-hidden">
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <h2 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate max-w-[120px] sm:max-w-[200px]">
                          {activeConversation.customerName}
                        </h2>
                        {activeConversation.status === "resolved" ? (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 shrink-0">
                            Resolved
                          </span>
                        ) : activeConversation.status === "unread" || activeConversation.unreadCount > 0 ? (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800 shrink-0">
                            Unread
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 border border-blue-200 dark:border-blue-800 shrink-0">
                            Open
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 sm:gap-2 mt-0.5 text-xs text-slate-500 dark:text-slate-400 overflow-hidden">
                        {/* Channel Badge Pill */}
                        {activeConversation.channelType === "whatsapp" && (
                          <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-[#075E54] bg-[#E8F8EE] dark:bg-emerald-950/50 dark:text-emerald-300 px-1.5 py-0.5 rounded border border-[#b5e7c8] dark:border-emerald-800 shrink-0">
                            <WhatsAppIcon className="w-3 h-3 text-[#25D366]" />
                            <span>WhatsApp</span>
                          </span>
                        )}
                        {activeConversation.channelType === "instagram" && (
                          <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-pink-700 bg-pink-50 dark:bg-pink-950/50 dark:text-pink-300 px-1.5 py-0.5 rounded border border-pink-200 dark:border-pink-800 shrink-0">
                            <InstagramIcon className="w-3 h-3 text-pink-600" />
                            <span>Instagram</span>
                          </span>
                        )}
                        {activeConversation.channelType === "messenger" && (
                          <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-blue-700 bg-blue-50 dark:bg-blue-950/50 dark:text-blue-300 px-1.5 py-0.5 rounded border border-blue-200 dark:border-blue-800 shrink-0">
                            <MessengerIcon className="w-3 h-3 text-[#0084FF]" />
                            <span>Messenger</span>
                          </span>
                        )}
                        {activeConversation.channelType === "telegram" && (
                          <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold text-sky-700 bg-sky-50 dark:bg-sky-950/50 dark:text-sky-300 px-1.5 py-0.5 rounded border border-sky-200 dark:border-sky-800 shrink-0">
                            <TelegramIcon className="w-3 h-3 text-[#0088cc]" />
                            <span>Telegram</span>
                          </span>
                        )}

                        <span className="truncate font-mono text-[11px] max-w-[100px] sm:max-w-[140px]">
                          {activeConversation.customerIdentifier}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right Header Actions: Agent Assignment & Resolve Button */}
                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    {/* Compact Agent Assignment Dropdown */}
                    <div className="relative shrink-0">
                      <div className="flex items-center gap-1 px-2 sm:px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors shadow-subtle">
                        <UserCheck className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" />
                        <select
                          value={activeConversation.assignedTo || ""}
                          onChange={(e) => {
                            const selectedId = e.target.value;
                            const member = teamMembers.find((m) => m.id === selectedId);
                            assignConversation(
                              activeConversation.id,
                              member?.name || "",
                              selectedId || undefined
                            );
                          }}
                          className="bg-transparent text-xs font-semibold text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer max-w-[85px] sm:max-w-[125px] truncate pr-0.5"
                          title={`Assigned agent: ${activeConversation.assignedToName || "Unassigned"}`}
                        >
                          <option value="" className="dark:bg-slate-900 dark:text-white">Unassigned</option>
                          {teamMembers.map((m) => (
                            <option key={m.id} value={m.id} className="dark:bg-slate-900 dark:text-white">
                              {m.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Resolve Toggle Button */}
                    {activeConversation.status === "resolved" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => markConversationStatus(activeConversation.id, "open")}
                        className="h-8 text-xs gap-1 sm:gap-1.5 px-2 sm:px-3 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 font-semibold shrink-0"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                        <span>Resolved</span>
                        <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 font-normal underline hidden lg:inline">(Reopen)</span>
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => markConversationStatus(activeConversation.id, "resolved")}
                        className="h-8 text-xs gap-1 sm:gap-1.5 px-2 sm:px-3 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-slate-700 dark:text-slate-200 shrink-0"
                      >
                        <Check className="w-3.5 h-3.5 text-slate-500" />
                        <span>Mark Resolved</span>
                      </Button>
                    )}
                  </div>
                </div>

                {/* Messages Stream Scroll Area */}
                <div className="flex-1 min-h-0 overflow-y-auto p-5 sm:p-6 space-y-4">
                  {/* Date separator */}
                  <div className="flex items-center justify-center my-2">
                    <span className="text-[10px] font-bold tracking-wider text-slate-400 dark:text-slate-500 uppercase bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full border border-slate-200/60 dark:border-slate-700">
                      Today • Encrypted Cloud Gateway
                    </span>
                  </div>

                  {activeConversation.messages.map((msg, msgIdx) => {
                    const isCustomer = msg.sender === "customer";
                    const isAgent = msg.sender === "agent";
                    const isNote = msg.isInternalNote;
                    const curDateKey = getDateKeyInTimeZone(msg.timestamp);
                    const prevDateKey =
                      msgIdx > 0
                        ? getDateKeyInTimeZone(activeConversation.messages[msgIdx - 1].timestamp)
                        : "";
                    const showDateSeparator = Boolean(curDateKey && curDateKey !== prevDateKey);

                    if (isNote) {
                      return (
                        <React.Fragment key={msg.id}>
                          {showDateSeparator && (
                            <div className="flex justify-center my-3">
                              <span className="px-3 py-0.5 rounded-full text-[11px] font-medium bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                {formatMessageDateSeparator(msg.timestamp)}
                              </span>
                            </div>
                          )}
                          <div className="bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 rounded-xl p-3.5 my-3 max-w-lg mx-auto shadow-subtle">
                            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 mb-1">
                              <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                              <span>Internal Team Note (Private)</span>
                              <span
                                className="text-[10px] text-amber-600 dark:text-amber-400 font-normal ml-auto"
                                title={formatDateTime(msg.timestamp)}
                              >
                                {formatDateTime(msg.timestamp)}
                              </span>
                            </div>
                            <p className="text-xs text-slate-900 dark:text-amber-100 leading-relaxed font-normal">{msg.content}</p>
                            <div className="text-[10px] text-amber-700 dark:text-amber-400 font-medium mt-1">
                              By {msg.senderName}
                            </div>
                          </div>
                        </React.Fragment>
                      );
                    }

                    return (
                      <React.Fragment key={msg.id}>
                        {showDateSeparator && (
                          <div className="flex justify-center my-3">
                            <span className="px-3 py-0.5 rounded-full text-[11px] font-medium bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                              {formatMessageDateSeparator(msg.timestamp)}
                            </span>
                          </div>
                        )}
                        <div
                          className={`flex items-end gap-2.5 ${
                            isAgent ? "justify-end" : "justify-start"
                          }`}
                        >
                        {isCustomer && (
                          <div className="w-7 h-7 rounded-full bg-slate-800 text-white flex items-center justify-center text-[10px] font-bold shrink-0 mb-0.5">
                            {msg.senderName[0]}
                          </div>
                        )}

                        <div className="max-w-[80%] sm:max-w-[70%] space-y-1">
                          <div
                            className={`rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-subtle ${
                              isAgent
                                ? "bg-blue-600 text-white rounded-br-none"
                                : "bg-white dark:bg-slate-800 text-slate-900 dark:text-white border border-slate-200/90 dark:border-slate-700 rounded-bl-none"
                            }`}
                          >
                            <p className="whitespace-pre-wrap">{msg.content}</p>

                            {/* Attachments */}
                            {msg.attachments && msg.attachments.length > 0 && (
                              <div className="mt-2 space-y-1">
                                {msg.attachments.map((att, idx) => (
                                  <div
                                    key={idx}
                                    className={`flex items-center gap-2 p-1.5 rounded-lg text-[11px] ${
                                      isAgent
                                        ? "bg-blue-700/60 text-white"
                                        : "bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200"
                                    }`}
                                  >
                                    <FileText className="w-3.5 h-3.5" />
                                    <span className="truncate">{att.name}</span>
                                    {att.size && <span className="opacity-75">({att.size})</span>}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>

                          <div
                            className={`flex items-center gap-1.5 text-[10px] text-slate-400 px-1 ${
                              isAgent ? "justify-end" : "justify-start"
                            }`}
                          >
                            <span title={formatDateTime(msg.timestamp)}>{formatTime(msg.timestamp)}</span>
                            {isAgent && msg.status === "sending" && (
                              <span className="text-[10px] text-slate-400">Sending...</span>
                            )}
                            {isAgent && msg.status === "sent" && (
                              <Check className="w-3.5 h-3.5 text-slate-400" />
                            )}
                            {isAgent && (msg.status === "delivered" || msg.status === "read" || !msg.status) && (
                              <CheckCheck className="w-3.5 h-3.5 text-blue-600" />
                            )}
                            {isAgent && msg.status === "failed" && (
                              <span className="inline-flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-semibold">
                                <span title={msg.errorReason || "Delivery failed"}>Failed</span>
                                {!msg.id.startsWith("temp-") && (
                                  <button
                                    type="button"
                                    onClick={() => retryConversationMessage(activeConversation.id, msg.id)}
                                    className="underline hover:text-rose-700"
                                  >
                                    Retry
                                  </button>
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      </React.Fragment>
                    );
                  })}

                  <div ref={messagesEndRef} />
                </div>

                {/* Rich Message Composer */}
                <div className="p-4 bg-white dark:bg-slate-900 border-t border-slate-200/90 dark:border-slate-800 shrink-0">
                  {/* Mode Selector Tabs: Customer Reply vs Internal Note */}
                  <div className="flex items-center justify-between mb-2.5">
                    <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-xs">
                      <button
                        type="button"
                        onClick={() => setComposerMode("reply")}
                        className={`px-3 py-1 rounded-md font-semibold transition-colors flex items-center gap-1.5 ${
                          composerMode === "reply"
                            ? "bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-subtle"
                            : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                        }`}
                      >
                        <Send className="w-3 h-3" />
                        <span>Reply to Customer</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setComposerMode("note")}
                        className={`px-3 py-1 rounded-md font-semibold transition-colors flex items-center gap-1.5 ${
                          composerMode === "note"
                            ? "bg-amber-100 dark:bg-amber-950/80 text-amber-800 dark:text-amber-300 shadow-subtle"
                            : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                        }`}
                      >
                        <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                        <span>Internal Note</span>
                      </button>
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 font-medium">
                      <span>Via</span>
                      <strong className="text-slate-800 dark:text-slate-200 capitalize font-bold">
                        {activeConversation.channelType}
                      </strong>
                    </div>
                  </div>

                  {/* Attached Files Previews */}
                  {attachedFiles.length > 0 && (
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      {attachedFiles.map((file, idx) => (
                        <div
                          key={idx}
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                        >
                          <Paperclip className="w-3 h-3 text-slate-500 dark:text-slate-400" />
                          <span className="truncate max-w-xs">{file.name}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setAttachedFiles((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="text-slate-400 hover:text-rose-600 ml-1"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Textarea Box */}
                  <div
                    className={`rounded-xl border transition-all ${
                      composerMode === "note"
                        ? "border-amber-300 dark:border-amber-700 bg-amber-50/30 dark:bg-amber-950/30 ring-1 ring-amber-300 dark:ring-amber-800"
                        : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus-within:border-blue-500 focus-within:ring-1 focus-within:ring-blue-500"
                    }`}
                  >
                    <textarea
                      value={inputText}
                      onChange={(e) => setInputText(e.target.value)}
                      onKeyDown={handleKeyDown}
                      rows={2}
                      placeholder={
                        composerMode === "note"
                          ? "Write a private team note (only visible to support agents)..."
                          : `Type a reply to ${activeConversation.customerName}... (Press Enter to send)`
                      }
                      className="w-full p-3 text-xs text-slate-900 dark:text-white bg-transparent resize-none focus:outline-none placeholder:text-slate-400 dark:placeholder:text-slate-500"
                    />

                    {/* Toolbar */}
                    <div className="px-3 pb-2.5 flex items-center justify-between">
                      <div className="flex items-center gap-2 relative">
                        {/* Emoji Picker */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setShowEmojiPicker(!showEmojiPicker)}
                            className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                            title="Insert Emoji"
                          >
                            <Smile className="w-4 h-4" />
                          </button>

                          {showEmojiPicker && (
                            <div className="absolute bottom-8 left-0 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-2 z-50 flex items-center gap-1.5">
                              {quickEmojis.map((emoji) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => {
                                    setInputText((prev) => prev + emoji);
                                    setShowEmojiPicker(false);
                                  }}
                                  className="w-7 h-7 text-sm hover:bg-slate-100 dark:hover:bg-slate-700 rounded flex items-center justify-center transition-colors text-slate-800 dark:text-slate-100"
                                >
                                  {emoji}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>

                        {/* Attachments */}
                        <input
                          ref={fileInputRef}
                          type="file"
                          multiple
                          accept="image/*,.pdf,.doc,.docx,.txt,.csv,.xls,.xlsx"
                          onChange={handleFileChange}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          title="Attach Document or Image (max 10 MB)"
                        >
                          <Paperclip className="w-4 h-4" />
                        </button>

                        {/* Saved Replies Shortcut */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setShowSavedReplies(!showSavedReplies)}
                            className="px-2 py-1 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1 text-[11px] font-semibold"
                            title="Insert Saved Canned Response"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                            <span>Saved Replies</span>
                          </button>

                          {showSavedReplies && (
                            <div className="absolute bottom-8 left-0 w-80 bg-white dark:bg-slate-800 rounded-xl shadow-xl border border-slate-200 dark:border-slate-700 p-2 z-50 text-xs space-y-1.5">
                              <div className="px-2 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                                Quick Canned Responses
                              </div>
                              <input
                                type="text"
                                value={savedReplySearch}
                                onChange={(e) => setSavedReplySearch(e.target.value)}
                                placeholder="Search name, /shortcut, or text..."
                                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px] text-slate-900 dark:text-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                              />
                              <div className="max-h-56 overflow-y-auto space-y-1">
                                {(() => {
                                  const q = savedReplySearch.trim().toLowerCase();
                                  const filtered = savedReplies.filter((r) => {
                                    if (!q) return true;
                                    return (
                                      r.title.toLowerCase().includes(q) ||
                                      r.shortcut.toLowerCase().includes(q) ||
                                      r.content.toLowerCase().includes(q)
                                    );
                                  });
                                  if (filtered.length === 0) {
                                    return (
                                      <div className="px-2 py-4 text-center text-[11px] text-slate-400">
                                        No saved replies found.
                                      </div>
                                    );
                                  }
                                  return filtered.map((r) => (
                                    <button
                                      key={r.id}
                                      type="button"
                                      onClick={() => handleInsertSavedReply(r.content)}
                                      className="w-full p-2 text-left hover:bg-blue-50 dark:hover:bg-slate-700 rounded-lg transition-colors group"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="font-bold text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 truncate">
                                          {r.title}
                                        </span>
                                        <span className="text-[10px] font-mono text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 shrink-0">
                                          {r.shortcut}
                                        </span>
                                      </div>
                                      <div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
                                        {r.content}
                                      </div>
                                    </button>
                                  ));
                                })()}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>

                      {/* Send Button */}
                      <Button
                        size="sm"
                        onClick={handleSendMessage}
                        disabled={!inputText.trim() && attachedFiles.length === 0}
                        className={`text-xs gap-1.5 font-semibold ${
                          composerMode === "note"
                            ? "bg-amber-600 hover:bg-amber-700 text-white"
                            : "bg-blue-600 hover:bg-blue-700 text-white"
                        }`}
                      >
                        {composerMode === "note" ? (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            <span>Save Note</span>
                          </>
                        ) : (
                          <>
                            <Send className="w-3.5 h-3.5" />
                            <span>Send Reply</span>
                          </>
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-slate-400 text-xs text-center">
                <MessageSquare className="w-12 h-12 text-slate-300 mb-3" />
                <h3 className="text-sm font-bold text-slate-800">Select a Conversation</h3>
                <p className="max-w-xs mt-1">
                  Choose an active chat from the left panel to review messages and reply.
                </p>
              </div>
            )}
          </div>

          {/* ============================================================== */}
          {/* 3. RIGHT PANE: Customer Details, Tags, Assignment & Notes      */}
          {/* ============================================================== */}
          {(showRightPanel || mobileView === "profile") && activeConversation && (
            <div
              className={cn(
                "w-full md:w-72 lg:w-80 border-l border-slate-200/90 dark:border-slate-800 flex-col shrink-0 min-h-0 overflow-hidden bg-white dark:bg-slate-900",
                mobileView === "profile" ? "flex" : showRightPanel ? "hidden md:flex" : "hidden"
              )}
            >
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 text-center shrink-0 relative">
                <button
                  type="button"
                  onClick={() => setMobileView("chat")}
                  className="md:hidden absolute left-3 top-3 p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  aria-label="Back to chat"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <div className="w-14 h-14 rounded-full bg-slate-900 text-white flex items-center justify-center text-base font-bold mx-auto mb-2.5 shadow-subtle ring-2 ring-slate-100 dark:ring-slate-800">
                  {activeConversation.customerName
                    .split(" ")
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join("")
                    .toUpperCase()}
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {activeConversation.customerName}
                </h3>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                  {activeConversation.customerIdentifier}
                </div>

                {/* Right Pane Section Tabs */}
                <div className="grid grid-cols-2 gap-1 mt-3 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-[11px]">
                  <button
                    type="button"
                    onClick={() => setRightTab("details")}
                    className={`py-1 rounded-md font-semibold transition-all ${
                      rightTab === "details"
                        ? "bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-xs"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    Details
                  </button>
                  <button
                    type="button"
                    onClick={() => setRightTab("notes")}
                    className={`py-1 rounded-md font-semibold transition-all ${
                      rightTab === "notes"
                        ? "bg-white dark:bg-slate-700 text-blue-700 dark:text-blue-300 shadow-xs"
                        : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    Notes &amp; Activity
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto">
              {rightTab === "details" ? (
                <>
              {/* Contact Information */}
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Contact Information
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingContact(!editingContact)}
                    className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                  >
                    <Edit2 className="w-3 h-3" />
                    {editingContact ? "Cancel" : "Edit"}
                  </button>
                </div>

                {editingContact ? (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (savingContact || !contactForm.name.trim()) return;
                      setSavingContact(true);
                      try {
                        await apiClient.updateConversationContact(activeConversation.id, {
                          customerName: contactForm.name.trim(),
                          customerEmail: contactForm.email.trim() || null,
                          customerCity: contactForm.city.trim() || null,
                        });
                        toast({ title: "Contact Updated", message: "Customer details saved.", type: "success" });
                        setEditingContact(false);
                        await Promise.all([fetchDetails(activeConversation.id), refreshFromDatabase()]);
                      } catch (err: any) {
                        toast({ title: "Update Failed", message: err?.message || "Failed to save contact.", type: "error" });
                      } finally {
                        setSavingContact(false);
                      }
                    }}
                    className="space-y-2"
                  >
                    <input
                      type="text"
                      value={contactForm.name}
                      onChange={(e) => setContactForm((p) => ({ ...p, name: e.target.value }))}
                      placeholder="Customer Name"
                      required
                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                    />
                    <input
                      type="email"
                      value={contactForm.email}
                      onChange={(e) => setContactForm((p) => ({ ...p, email: e.target.value }))}
                      placeholder="Email address"
                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                    />
                    <input
                      type="text"
                      value={contactForm.city}
                      onChange={(e) => setContactForm((p) => ({ ...p, city: e.target.value }))}
                      placeholder="City"
                      className="w-full px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white"
                    />
                    <Button type="submit" size="sm" disabled={savingContact} className="w-full text-xs">
                      {savingContact ? "Saving..." : "Save Contact"}
                    </Button>
                  </form>
                ) : (
                  <>
                    <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
                      <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="font-mono text-slate-900 dark:text-white">
                        {activeConversation.customerIdentifier}
                      </span>
                    </div>

                    {activeConversation.customerEmail && (
                      <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{activeConversation.customerEmail}</span>
                      </div>
                    )}

                    {activeConversation.customerCity && (
                      <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{activeConversation.customerCity}</span>
                      </div>
                    )}

                    <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>Started: {formatDateTime(activeConversation.createdAt)}</span>
                    </div>
                  </>
                )}

                {activeConversation.channelType === "website_chat" && activeConversation.metadata && (
                  <div className="mt-2 pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-[11px]">
                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Website Source
                    </div>
                    {activeConversation.metadata.widgetName && (
                      <div className="text-slate-700 dark:text-slate-300">
                        <span className="text-slate-400">Widget:</span>{" "}
                        <span className="font-semibold">{activeConversation.metadata.widgetName}</span>
                      </div>
                    )}
                    {activeConversation.metadata.pageUrl && (
                      <div className="text-slate-700 dark:text-slate-300 truncate" title={activeConversation.metadata.pageUrl}>
                        <span className="text-slate-400">Page:</span>{" "}
                        <span>{activeConversation.metadata.pageUrl}</span>
                      </div>
                    )}
                    {activeConversation.metadata.referrerUrl && (
                      <div className="text-slate-700 dark:text-slate-300 truncate" title={activeConversation.metadata.referrerUrl}>
                        <span className="text-slate-400">Referrer:</span>{" "}
                        <span>{activeConversation.metadata.referrerUrl}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Conversation Metadata & Assignment */}
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-3 text-xs">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                  Conversation Details
                </div>

                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">Conversation ID</span>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(activeConversation.id);
                      toast({ title: "Copied", message: "Conversation ID copied.", type: "info" });
                    }}
                    className="inline-flex items-center gap-1 font-mono text-slate-700 dark:text-slate-300 hover:text-blue-600"
                    title={activeConversation.id}
                  >
                    <span>{activeConversation.id.slice(0, 8)}...</span>
                    <Copy className="w-3 h-3" />
                  </button>
                </div>

                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-500">Channel</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate max-w-[160px]">
                    {convDetails?.channel?.name || activeConversation.channelType}
                  </span>
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-500 flex items-center gap-1">
                    <Flag className="w-3 h-3" /> Priority
                  </span>
                  <select
                    value={String(convDetails?.priority || activeConversation.priority || "MEDIUM").toUpperCase()}
                    onChange={async (e) => {
                      const nextPriority = e.target.value as "LOW" | "MEDIUM" | "HIGH";
                      try {
                        await apiClient.updateConversationPriority(activeConversation.id, nextPriority);
                        toast({ title: "Priority Updated", message: `Set to ${nextPriority}`, type: "success" });
                        await fetchDetails(activeConversation.id);
                      } catch (err: any) {
                        toast({ title: "Error", message: err?.message || "Failed to update priority", type: "error" });
                      }
                    }}
                    className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                  </select>
                </div>

                <div className="space-y-1.5 pt-1">
                  <label className="text-[11px] text-slate-500 flex items-center gap-1">
                    <Users className="w-3 h-3" /> Assigned Team
                  </label>
                  <select
                    value={convDetails?.assignedTeamId || ""}
                    onChange={async (e) => {
                      const teamId = e.target.value || null;
                      const teamObj = teams.find((t) => t.id === teamId);
                      try {
                        await apiClient.assignConversation(activeConversation.id, {
                          agentId: activeConversation.assignedTo || null,
                          agentName: activeConversation.assignedToName || null,
                          teamId,
                          teamName: teamObj?.name || null,
                        });
                        toast({ title: "Team Updated", message: teamObj ? `Assigned to ${teamObj.name}` : "Team cleared", type: "success" });
                        await fetchDetails(activeConversation.id);
                      } catch (err: any) {
                        toast({ title: "Error", message: err?.message || "Failed to assign team", type: "error" });
                      }
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200"
                  >
                    <option value="">No team assigned</option>
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] text-slate-500 flex items-center gap-1">
                    <UserCheck className="w-3 h-3" /> Assigned Agent
                  </label>
                  <select
                    value={activeConversation.assignedTo || ""}
                    onChange={(e) => {
                      const selectedId = e.target.value;
                      const member = teamMembers.find((m) => m.id === selectedId);
                      assignConversation(activeConversation.id, member?.name || "", selectedId || undefined);
                      void fetchDetails(activeConversation.id);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200"
                  >
                    <option value="">Unassigned</option>
                    {teamMembers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Conversation Tags */}
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                    Tags
                  </span>
                  <span className="text-[10px] text-slate-400 font-medium">
                    {activeConversation.tags.length} active
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {activeConversation.tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800"
                    >
                      <span>{tag}</span>
                      <button
                        type="button"
                        onClick={() => removeTagFromConversation(activeConversation.id, tag)}
                        className="text-blue-400 hover:text-blue-900 dark:hover:text-white ml-0.5"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>

                {/* Add Tag Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (newTagInput.trim()) {
                      addTagToConversation(activeConversation.id, newTagInput);
                      setNewTagInput("");
                    }
                  }}
                  className="flex items-center gap-1.5 mt-2"
                >
                  <input
                    type="text"
                    value={newTagInput}
                    onChange={(e) => setNewTagInput(e.target.value)}
                    placeholder="New tag..."
                    className="flex-1 px-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 text-slate-900 dark:text-white"
                  />
                  <Button type="submit" size="sm" variant="outline" className="px-2 text-xs border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                    + Add
                  </Button>
                </form>

                {/* Popular Tags */}
                <div className="pt-1">
                  <span className="text-[10px] text-slate-400 block mb-1">Quick Add:</span>
                  <div className="flex flex-wrap gap-1">
                    {popularTags
                      .filter((t) => !activeConversation.tags.includes(t))
                      .slice(0, 4)
                      .map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => addTagToConversation(activeConversation.id, t)}
                          className="text-[10px] px-1.5 py-0.2 rounded border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:border-blue-400 transition-colors"
                        >
                          + {t}
                        </button>
                      ))}
                  </div>
                </div>
              </div>
              </>
              ) : (
                <>
              {/* Internal Notes History */}
              <div className="p-4 border-b border-slate-100 dark:border-slate-800 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                    <Lock className="w-3 h-3 text-amber-600" />
                    <span>Internal Notes Log</span>
                  </span>
                </div>

                <div className="space-y-2">
                  {!activeConversation.internalNotes ||
                  activeConversation.internalNotes.length === 0 ? (
                    <div className="text-[11px] text-slate-400 italic">No notes recorded yet.</div>
                  ) : (
                    activeConversation.internalNotes.map((note) => (
                      <div
                        key={note.id}
                        className="p-3 rounded-xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/80 text-xs shadow-xs"
                      >
                        {editingNoteId === note.id ? (
                          <div className="space-y-1.5">
                            <textarea
                              value={editingNoteText}
                              onChange={(e) => setEditingNoteText(e.target.value)}
                              rows={2}
                              className="w-full p-1.5 text-xs bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded text-slate-900 dark:text-white"
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingNoteId(null)}
                                className="px-2 py-0.5 text-[10px] rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  if (!editingNoteText.trim()) return;
                                  try {
                                    await apiClient.updateConversationNote(
                                      activeConversation.id,
                                      note.id,
                                      editingNoteText.trim()
                                    );
                                    setEditingNoteId(null);
                                    await refreshFromDatabase();
                                    toast({ title: "Note Updated", message: "Internal note saved.", type: "success" });
                                  } catch (err: any) {
                                    toast({ title: "Error", message: err?.message || "Failed to update note", type: "error" });
                                  }
                                }}
                                className="px-2 py-0.5 text-[10px] rounded bg-amber-600 text-white font-semibold"
                              >
                                Save
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="leading-relaxed text-slate-900 dark:text-amber-100 font-normal text-xs whitespace-pre-wrap">
                              {note.content}
                            </p>
                            <div className="mt-2 flex items-center justify-between text-[11px] text-amber-800 dark:text-amber-300 font-medium pt-1.5 border-t border-amber-200/50 dark:border-amber-800/40">
                              <span className="font-semibold">{note.author}</span>
                              <div className="flex items-center gap-2">
                                <span
                                  className="text-amber-700 dark:text-amber-400 text-[10px]"
                                  title={formatDateTime(note.createdAt)}
                                >
                                  {formatRelativeTime(note.createdAt)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingNoteId(note.id);
                                    setEditingNoteText(note.content);
                                  }}
                                  className="text-amber-700 dark:text-amber-300 hover:text-amber-900"
                                  title="Edit Note"
                                >
                                  <Edit2 className="w-3 h-3" />
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await apiClient.deleteConversationNote(activeConversation.id, note.id);
                                      await refreshFromDatabase();
                                      toast({ title: "Note Deleted", message: "Internal note removed.", type: "info" });
                                    } catch (err: any) {
                                      toast({ title: "Error", message: err?.message || "Failed to delete note", type: "error" });
                                    }
                                  }}
                                  className="text-rose-600 dark:text-rose-400 hover:text-rose-800"
                                  title="Delete Note"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    ))
                  )}
                </div>

                {/* Quick Add Note Form */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (newNoteInput.trim()) {
                      addInternalNote(activeConversation.id, newNoteInput);
                      setNewNoteInput("");
                    }
                  }}
                  className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800"
                >
                  <textarea
                    value={newNoteInput}
                    onChange={(e) => setNewNoteInput(e.target.value)}
                    rows={2}
                    placeholder="Add private note for team..."
                    className="w-full p-2 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-500 resize-none text-slate-900 dark:text-white placeholder:text-slate-400"
                  />
                  <Button
                    type="submit"
                    size="sm"
                    className="w-full mt-1.5 text-xs bg-amber-600 hover:bg-amber-700 text-white font-semibold"
                  >
                    Save Private Note
                  </Button>
                </form>
              </div>

              {/* Customer Activity Timeline */}
              <div className="p-4 space-y-2.5 text-xs">
                <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>Customer Activity</span>
                </div>

                <div className="space-y-2 border-l-2 border-slate-200 dark:border-slate-700 pl-3 ml-1">
                  {(convDetails?.assignmentHistory || []).map((evt: any) => (
                    <div key={evt.id} className="text-[11px] space-y-0.5">
                      <div className="font-medium text-slate-800 dark:text-slate-200">
                        {evt.reason || (evt.newAssigneeName ? `Assigned to ${evt.newAssigneeName}` : "Assignment updated")}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {evt.assignedByName || "System"} · {formatRelativeTime(evt.createdAt)}
                      </div>
                    </div>
                  ))}
                  <div className="text-[11px] space-y-0.5">
                    <div className="font-medium text-slate-800 dark:text-slate-200">Conversation started</div>
                    <div className="text-[10px] text-slate-400">
                      {formatDateTime(activeConversation.createdAt)}
                    </div>
                  </div>
                </div>
              </div>
              </>
              )}
              </div>
            </div>
          )}
        </div>
      </div>
    </ClientLayout>
  );
}
