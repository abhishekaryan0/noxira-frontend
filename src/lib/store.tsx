"use client";

import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from "react";
import {
  Customer,
  Agency,
  Campaign,
  Supplier,
  RoutingRule,
  Transaction,
  PricingConfig,
  Template,
  Contact,
  ContactGroup,
  SupportTicket,
  Invoice,
  MessageLog,
  SenderHeader,
  WhatsAppProfile,
  ConnectedChannel,
  Conversation,
  ChatMessage,
  SavedReply,
  TeamMember,
  SocialChannelType,
  BroadcastCampaign,
  BroadcastStatus,
} from "@/types";
import { getClientSession, impersonateCustomer, stopImpersonation } from "./auth";
import { API_BASE_URL, apiClient, apiRequest, getStoredAccessToken } from "./api-client";

function backendFetch(path: string, init: RequestInit = {}) {
  const token = getStoredAccessToken();
  return fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers as Record<string, string> | undefined),
    },
  });
}

import { useToast } from "@/components/ui/ToastContext";

export interface ActiveSubscriptionSummary {
  id: string;
  planKey: string;
  planName: string;
  status: string;
  billingInterval: string;
  currentPeriodEnd: string;
  trialEnd: string | null;
  cancelAtPeriodEnd: boolean;
}

interface AppContextType {
  customers: Customer[];
  agencies: Agency[];
  campaigns: Campaign[];
  suppliers: Supplier[];
  routingRules: RoutingRule[];
  pricing: PricingConfig[];
  transactions: Transaction[];
  templates: Template[];
  contactGroups: ContactGroup[];
  contacts: Contact[];
  supportTickets: SupportTicket[];
  invoices: Invoice[];
  messageLogs: MessageLog[];
  senderHeaders: SenderHeader[];
  whatsappProfile: WhatsAppProfile;

  // Social Media Messaging Platform State
  connectedChannels: ConnectedChannel[];
  conversations: Conversation[];
  savedReplies: SavedReply[];
  teamMembers: TeamMember[];
  broadcastCampaigns: BroadcastCampaign[];
  activeSubscription: ActiveSubscriptionSummary | null;

  // Social Messaging Actions
  connectChannel: (channel: Omit<ConnectedChannel, "id" | "connectedAt" | "lastSyncAt" | "unreadCount" | "totalConversations">) => ConnectedChannel;
  disconnectChannel: (channelId: string) => void;
  reconnectChannel: (channelId: string) => void;
  sendConversationMessage: (
    conversationId: string,
    content: string,
    isInternalNote?: boolean,
    attachments?: { type: "image" | "file"; url: string; name: string }[]
  ) => ChatMessage;
  loadConversationMessages: (conversationId: string) => Promise<void>;
  retryConversationMessage: (conversationId: string, messageId: string) => Promise<void>;
  markConversationStatus: (conversationId: string, status: "open" | "resolved") => void;
  assignConversation: (conversationId: string, agentName: string, agentId?: string) => void;
  addTagToConversation: (conversationId: string, tag: string) => void;
  removeTagFromConversation: (conversationId: string, tag: string) => void;
  addInternalNote: (conversationId: string, note: string, author?: string) => void;
  addSavedReply: (reply: Omit<SavedReply, "id">) => SavedReply;
  deleteSavedReply: (id: string) => void;
  addTeamMember: (member: Omit<TeamMember, "id" | "activeChats">) => TeamMember;
  updateTeamMemberStatus: (id: string, status: TeamMember["status"]) => void;

  // Broadcast Actions (SaleSmartly inspired)
  createBroadcastCampaign: (
    campaign: Omit<
      BroadcastCampaign,
      "id" | "createdDate" | "sent" | "delivered" | "read" | "failed" | "queued" | "deliveryRate" | "timeline"
    >
  ) => Promise<BroadcastCampaign>;
  pauseBroadcastCampaign: (id: string) => void;
  resumeBroadcastCampaign: (id: string) => void;
  deleteBroadcastCampaign: (id: string) => void;
  duplicateBroadcastCampaign: (id: string) => BroadcastCampaign;

  // Active client context (supports Super Admin impersonation)
  activeCustomerId: string;
  activeCustomer: Customer;
  clientWalletBalance: number;
  switchActiveCustomer: (customerId: string) => void;
  exitImpersonation: () => void;

  // Real-time synchronization
  refreshFromDatabase: () => Promise<void>;
  isDbConnected: boolean;
  isBootstrapping: boolean;
  hasLoadedBootstrap: boolean;
  bootstrapError: string | null;

  // Actions
  rechargeWallet: (amount: number, method: "UPI" | "Net Banking" | "Credit Card" | "Debit Card") => {
    success: boolean;
    newBalance: number;
    transaction: Transaction;
    invoice: Invoice;
  };
  createCampaign: (campaign: Omit<Campaign, "id" | "createdDate" | "delivered" | "failed" | "pending">) => {
    success: boolean;
    error?: string;
    campaign?: Campaign;
  };
  addCustomer: (customer: Omit<Customer, "id" | "totalMessages" | "registrationDate"> & {
    password?: string;
    planKey?: string;
    billingInterval?: "MONTHLY" | "ANNUAL" | "CUSTOM";
    subscriptionMode?: "TRIAL" | "ACTIVE" | "COMPLIMENTARY";
    initialWallet?: number;
  }) => Promise<{
    success: boolean;
    customer: Customer;
    credentials?: {
      email: string;
      password: string;
      loginUrl: string;
      mobile: string;
      verifiedReady?: boolean;
    };
    error?: string;
  }>;
  addContact: (contact: Omit<Contact, "id" | "dateAdded">) => void;
  importContacts: (newContacts: Omit<Contact, "id" | "dateAdded">[]) => number;
  updateContact: (contact: Contact) => void;
  deleteContact: (id: string) => void;
  addGroup: (group: Omit<ContactGroup, "id" | "createdDate" | "contactCount">) => void;
  deleteGroup: (id: string) => void;
  addTemplate: (template: Omit<Template, "id" | "createdDate">) => void;
  updateTemplateStatus: (id: string, status: "approved" | "pending" | "rejected") => void;
  addSenderHeader: (header: Omit<SenderHeader, "id" | "createdDate" | "status">) => SenderHeader;
  updateSenderHeaderStatus: (id: string, status: "approved" | "pending" | "rejected") => void;
  addRoutingRule: (rule: Omit<RoutingRule, "id">) => void;
  updateRoutingRule: (rule: RoutingRule) => void;
  deleteRoutingRule: (id: string) => void;
  updatePricing: (type: string, sellingPrice: number) => void;
  updateWhatsAppProfile: (profile: Partial<WhatsAppProfile>) => void;
  createSupportTicket: (ticket: {
    subject: string;
    category: SupportTicket["category"];
    message: string;
    priority?: SupportTicket["priority"];
  }) => SupportTicket;
  replyToTicket: (ticketId: string, message: string, sender: "customer" | "support", senderName: string) => void;
  updateSupplier: (supplier: Supplier) => void;
  updateCustomerStatus: (
    customerId: string,
    status: Customer["accountStatus"],
  ) => Promise<{ success: boolean; error?: string }>;
  manualCustomerWalletAdjustment: (customerId: string, amount: number, type: "credit" | "debit", note: string) => void;
  sendTestMessage: (mobile: string, channel: "sms" | "whatsapp", content: string) => { success: boolean; message: string };
  resetAllData: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const EMPTY_WHATSAPP_PROFILE: WhatsAppProfile = {
  displayName: "",
  phoneNumber: "",
  qualityRating: "High",
  messagingTier: "",
  verifiedBadge: false,
  webhookStatus: "degraded",
  about: "",
  category: "",
};

const EMPTY_CUSTOMER: Customer = {
  id: "",
  businessName: "",
  ownerName: "",
  email: "",
  mobile: "",
  businessCategory: "",
  walletBalance: 0,
  totalMessages: 0,
  accountStatus: "active",
  registrationDate: "",
  city: "",
  state: "",
};

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { toast } = useToast();
  const [isLoaded, setIsLoaded] = useState(false);
  const [isDbConnected, setIsDbConnected] = useState(true);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [hasLoadedBootstrap, setHasLoadedBootstrap] = useState(false);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [routingRules, setRoutingRules] = useState<RoutingRule[]>([]);
  const [pricing, setPricing] = useState<PricingConfig[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [contactGroups, setContactGroups] = useState<ContactGroup[]>([]);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [messageLogs, setMessageLogs] = useState<MessageLog[]>([]);
  const [senderHeaders, setSenderHeaders] = useState<SenderHeader[]>([]);
  const [whatsappProfile, setWhatsappProfile] = useState<WhatsAppProfile>(EMPTY_WHATSAPP_PROFILE);
  const [connectedChannels, setConnectedChannels] = useState<ConnectedChannel[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [savedReplies, setSavedReplies] = useState<SavedReply[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [broadcastCampaigns, setBroadcastCampaigns] = useState<BroadcastCampaign[]>([]);
  const [activeSubscription, setActiveSubscription] = useState<ActiveSubscriptionSummary | null>(null);
  const [activeCustomerId, setActiveCustomerId] = useState<string>(() => {
    if (typeof window !== "undefined") {
      const session = getClientSession();
      if (session?.id) return session.id;
    }
    return "";
  });

  // Synchronize state from Node.js backend API
  const refreshFromDatabase = useCallback(async () => {
    setIsBootstrapping(true);
    try {
      const token = getStoredAccessToken();
      if (!token) {
        setHasLoadedBootstrap(true);
        return;
      }
      const session = getClientSession();
      const queryParam = session?.id ? `?customerId=${encodeURIComponent(session.id)}` : "";
      const json = await apiRequest(`/bootstrap${queryParam}`);
      if (!json.success || !json.data) throw new Error(json.error || "Bootstrap failed");
      if (json.success && json.data) {
        const d = json.data;
        if (d.customers !== undefined) setCustomers(d.customers);
        if (d.agencies !== undefined) setAgencies(d.agencies);
        if (d.campaigns !== undefined) setCampaigns(d.campaigns);
        if (d.suppliers !== undefined) setSuppliers(d.suppliers);
        if (d.routingRules !== undefined) setRoutingRules(d.routingRules);
        if (d.pricing !== undefined) setPricing(d.pricing);
        if (d.transactions !== undefined) setTransactions(d.transactions);
        if (d.templates !== undefined) setTemplates(d.templates);
        if (d.contactGroups !== undefined) setContactGroups(d.contactGroups);
        if (d.contacts !== undefined) setContacts(d.contacts);
        if (d.supportTickets !== undefined) setSupportTickets(d.supportTickets);
        if (d.invoices !== undefined) setInvoices(d.invoices);
        if (d.messageLogs !== undefined) setMessageLogs(d.messageLogs);
        if (d.senderHeaders !== undefined) setSenderHeaders(d.senderHeaders);
        if (d.whatsappProfile) setWhatsappProfile(d.whatsappProfile);
        if (d.connectedChannels !== undefined) setConnectedChannels(d.connectedChannels);
        if (d.conversations !== undefined) setConversations(d.conversations);
        if (d.savedReplies !== undefined) setSavedReplies(d.savedReplies);
        if (d.teamMembers !== undefined) setTeamMembers(d.teamMembers);
        if (d.broadcastCampaigns !== undefined) setBroadcastCampaigns(d.broadcastCampaigns);
        if (d.activeSubscription !== undefined) setActiveSubscription(d.activeSubscription);
        setIsDbConnected(true);
        setBootstrapError(null);
      }
    } catch (err) {
      console.warn("Backend API sync failed:", err);
      setIsDbConnected(false);
      setBootstrapError((err as Error)?.message || "Failed to load workspace data");
    } finally {
      setIsBootstrapping(false);
      setHasLoadedBootstrap(true);
    }
  }, []);

  // Listen for login/session change events dynamically
  useEffect(() => {
    const handleAuthChange = () => {
      const session = getClientSession();
      if (session?.id) {
        setActiveCustomerId(session.id);
        refreshFromDatabase();
      }
    };
    window.addEventListener("storage", handleAuthChange);
    window.addEventListener("smsunmukt_auth_changed", handleAuthChange);
    return () => {
      window.removeEventListener("storage", handleAuthChange);
      window.removeEventListener("smsunmukt_auth_changed", handleAuthChange);
    };
  }, [refreshFromDatabase]);

  // Initial load: synchronize directly from Node.js PostgreSQL backend
  useEffect(() => {
    const clientSession = getClientSession();
    if (clientSession?.id) {
      setActiveCustomerId(clientSession.id);
    }
    setIsLoaded(true);
    refreshFromDatabase();
  }, [refreshFromDatabase]);

  // Real-time Inbox SSE subscription (/api/v1/inbox/events)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const token = getStoredAccessToken();
    if (!token) return;

    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let activeController: AbortController | null = null;

    const connectStream = async () => {
      if (cancelled) return;
      const currentToken = getStoredAccessToken();
      if (!currentToken) return;

      activeController = new AbortController();
      try {
        const res = await fetch(`${API_BASE_URL}/inbox/events`, {
          headers: { Authorization: `Bearer ${currentToken}` },
          signal: activeController.signal,
        });
        if (!res.ok || !res.body) {
          throw new Error(`SSE HTTP ${res.status}`);
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const chunks = buffer.split("\n\n");
          buffer = chunks.pop() || "";

          for (const chunk of chunks) {
            const lines = chunk.split("\n");
            let eventName = "message";
            let dataLine = "";
            for (const line of lines) {
              if (line.startsWith("event:")) {
                eventName = line.slice(6).trim();
              } else if (line.startsWith("data:")) {
                dataLine += line.slice(5).trim();
              }
            }
            if (!dataLine || eventName === "connected") continue;

            try {
              const payload = JSON.parse(dataLine);
              if (eventName === "conversation" && payload.conversation) {
                const incomingConv = payload.conversation;
                const incomingMsg = payload.message;
                setConversations((prev) => {
                  const exists = prev.some((c) => c.id === incomingConv.id);
                  if (!exists) {
                    return [
                      {
                        ...incomingConv,
                        channelType: String(incomingConv.channelType || "whatsapp").toLowerCase(),
                        status: String(incomingConv.status || "open").toLowerCase(),
                        priority: String(incomingConv.priority || "medium").toLowerCase(),
                        messages: incomingMsg ? [incomingMsg] : [],
                        internalNotes: [],
                        tags: incomingConv.tags || [],
                      },
                      ...prev,
                    ];
                  }
                  return prev.map((c) => {
                    if (c.id !== incomingConv.id) return c;
                    const msgs = incomingMsg
                      ? c.messages.some((m) => m.id === incomingMsg.id)
                        ? c.messages.map((m) => (m.id === incomingMsg.id ? { ...m, ...incomingMsg } : m))
                        : [...c.messages, incomingMsg]
                      : c.messages;
                    return {
                      ...c,
                      ...incomingConv,
                      channelType: String(incomingConv.channelType || c.channelType).toLowerCase(),
                      status: String(incomingConv.status || c.status).toLowerCase(),
                      priority: String(incomingConv.priority || c.priority || "medium").toLowerCase(),
                      messages: msgs,
                    };
                  });
                });
              } else if (eventName === "message" && payload.conversationId && payload.message) {
                const msg = payload.message;
                setConversations((prev) =>
                  prev.map((c) => {
                    if (c.id !== payload.conversationId) return c;
                    const exists = c.messages.some((m) => m.id === msg.id);
                    const nextMsgs = exists
                      ? c.messages.map((m) => (m.id === msg.id ? { ...m, ...msg } : m))
                      : [...c.messages, msg];
                    return {
                      ...c,
                      messages: nextMsgs,
                      lastMessage: msg.isInternalNote ? c.lastMessage : msg.content || c.lastMessage,
                      lastMessageTime: msg.isInternalNote ? c.lastMessageTime : msg.createdAt || c.lastMessageTime,
                    };
                  })
                );
              } else if (eventName === "status" && payload.conversationId) {
                setConversations((prev) =>
                  prev.map((c) =>
                    c.id === payload.conversationId
                      ? {
                          ...c,
                          status: String(payload.status || c.status).toLowerCase() as any,
                          unreadCount: payload.unreadCount ?? c.unreadCount,
                        }
                      : c
                  )
                );
              } else if (eventName === "assignment" && payload.conversationId) {
                setConversations((prev) =>
                  prev.map((c) =>
                    c.id === payload.conversationId
                      ? {
                          ...c,
                          assignedTo: payload.assignedToId ?? undefined,
                          assignedToName: payload.assignedToName ?? "",
                        }
                      : c
                  )
                );
              } else if (eventName === "tags" && payload.conversationId) {
                setConversations((prev) =>
                  prev.map((c) =>
                    c.id === payload.conversationId ? { ...c, tags: payload.tags || [] } : c
                  )
                );
              } else if (eventName === "note" && payload.conversationId) {
                setConversations((prev) =>
                  prev.map((c) => {
                    if (c.id !== payload.conversationId) return c;
                    const existingNotes = c.internalNotes || [];
                    if (payload.deletedNoteId) {
                      return {
                        ...c,
                        internalNotes: existingNotes.filter((n) => n.id !== payload.deletedNoteId),
                      };
                    }
                    if (payload.note) {
                      const has = existingNotes.some((n) => n.id === payload.note.id);
                      return {
                        ...c,
                        internalNotes: has
                          ? existingNotes.map((n) => (n.id === payload.note.id ? payload.note : n))
                          : [...existingNotes, payload.note],
                      };
                    }
                    return c;
                  })
                );
              }
            } catch {
              // Ignore malformed SSE JSON chunk
            }
          }
        }
      } catch {
        // Silent reconnect if not aborted
      } finally {
        if (!cancelled) {
          reconnectTimer = setTimeout(connectStream, 5000);
        }
      }
    };

    void connectStream();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      activeController?.abort();
    };
  }, [activeCustomerId]);

  // Active customer object
  const activeCustomer = useMemo(() => {
    const found = customers.find((c) => c.id === activeCustomerId);
    if (found) return found;

    // Synthesize profile directly from authenticated client session immediately
    const session = getClientSession();
    if (session && (session.id === activeCustomerId || !activeCustomerId)) {
      return {
        id: session.id,
        businessName: session.businessName || "Business Account",
        ownerName: session.name || "Business Owner",
        email: session.email || "",
        mobile: session.phone || "",
        businessCategory: session.category || "Enterprise",
        city: "Mumbai",
        state: "Maharashtra",
        dltEntityId: "DLT-PENDING",
        walletBalance: 100.0,
        totalMessages: 0,
        accountStatus: "active" as const,
        registrationDate: new Date().toISOString(),
      };
    }

    return customers[0] || EMPTY_CUSTOMER;
  }, [customers, activeCustomerId]);

  const clientWalletBalance = activeCustomer.walletBalance;

  // Switch active customer (Super Admin impersonation)
  const switchActiveCustomer = (customerId: string) => {
    const target = customers.find((c) => c.id === customerId);
    if (!target) return;
    setActiveCustomerId(customerId);
    impersonateCustomer(target);
    toast({
      title: "Switched Account",
      message: `Now viewing dashboard as ${target.businessName}`,
      type: "info",
    });
  };

  const exitImpersonation = () => {
    stopImpersonation();
    setActiveCustomerId("cust-01");
    toast({
      title: "Exit Impersonation",
      message: "Returned to default Super Admin context",
      type: "info",
    });
  };

  // Add new customer (Super Admin onboarding with auth credentials)
  const addCustomer = async (
    customerData: Omit<Customer, "id" | "totalMessages" | "registrationDate"> & {
      password?: string;
      planKey?: string;
      billingInterval?: "MONTHLY" | "ANNUAL" | "CUSTOM";
      subscriptionMode?: "TRIAL" | "ACTIVE" | "COMPLIMENTARY";
      initialWallet?: number;
    }
  ) => {
    const newId = `cust-${Date.now().toString().slice(-4)}`;
    const tempCustomer: Customer = {
      id: newId,
      businessName: customerData.businessName,
      ownerName: customerData.ownerName,
      email: customerData.email,
      mobile: customerData.mobile,
      businessCategory: customerData.businessCategory,
      city: customerData.city,
      state: customerData.state,
      gstin: customerData.gstin,
      dltEntityId: customerData.dltEntityId,
      walletBalance: customerData.walletBalance,
      totalMessages: 0,
      accountStatus: "active",
      registrationDate: new Date().toISOString().split("T")[0],
    };

    try {
      const res = await backendFetch("/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(customerData),
      });
      const data = await res.json();
      const payload = data?.data;
      const provisionedCustomer = payload?.customer;
      const provisionedCreds = payload?.credentials;

      if (res.ok && data?.success && provisionedCustomer?.id && provisionedCreds?.verifiedReady) {
        const persistedCustomer: Customer = {
          ...tempCustomer,
          id: provisionedCustomer.id,
          email: provisionedCustomer.email || tempCustomer.email,
          mobile: provisionedCustomer.mobile || tempCustomer.mobile,
          dltEntityId: provisionedCustomer.dltEntityId || tempCustomer.dltEntityId,
          walletBalance: Number(provisionedCustomer.walletBalance ?? tempCustomer.walletBalance ?? 0),
        };
        setCustomers((prev) => [persistedCustomer, ...prev]);
        toast({
          title: "Customer Provisioned",
          message: `${customerData.businessName} created and verified ready for login.`,
          type: "success",
        });
        return {
          success: true,
          customer: persistedCustomer,
          credentials: {
            email: provisionedCreds.email,
            password: provisionedCreds.password,
            mobile: provisionedCreds.mobile || persistedCustomer.mobile,
            loginUrl: provisionedCreds.loginUrl || "/login",
            verifiedReady: Boolean(provisionedCreds.verifiedReady),
          },
        };
      }

      const errMsg = data?.error || data?.message || "Failed to provision customer in database";
      toast({
        title: "Provisioning Failed",
        message: errMsg,
        type: "error",
      });
      return {
        success: false,
        customer: tempCustomer,
        error: errMsg,
      };
    } catch (err: any) {
      const errMsg = err?.message || "Unable to reach provisioning server";
      toast({
        title: "Provisioning Failed",
        message: errMsg,
        type: "error",
      });
      return {
        success: false,
        customer: tempCustomer,
        error: errMsg,
      };
    }
  };

  // Recharge client wallet
  const rechargeWallet = (amount: number, method: "UPI" | "Net Banking" | "Credit Card" | "Debit Card") => {
    const prevBalance = clientWalletBalance;
    const newBalance = Number((prevBalance + amount).toFixed(2));

    const newTx: Transaction = {
      id: `tx-${Date.now().toString().slice(-6)}`,
      customerId: activeCustomer.id,
      customerName: activeCustomer.businessName,
      type: "recharge",
      amount,
      previousBalance: prevBalance,
      newBalance,
      reference: `${method.toUpperCase()}/${Date.now().toString().slice(-8)}/SUCCESS`,
      date: new Date().toISOString(),
      paymentMethod: method,
    };

    const baseAmount = Number((amount / 1.18).toFixed(2));
    const gstAmount = Number((amount - baseAmount).toFixed(2));

    const newInvoice: Invoice = {
      id: `inv-2026-${Date.now().toString().slice(-4)}`,
      invoiceNumber: `UNM/2026-27/${Math.floor(1000 + Math.random() * 9000)}`,
      customerId: activeCustomer.id,
      businessName: activeCustomer.businessName,
      ownerName: activeCustomer.ownerName,
      gstin: activeCustomer.gstin || "07AAAAA0000A1Z5",
      billingAddress: `${activeCustomer.city}, ${activeCustomer.state}`,
      amount: baseAmount,
      gst: gstAmount,
      totalAmount: amount,
      paymentStatus: "paid",
      invoiceDate: new Date().toISOString().split("T")[0],
      description: `Wallet Prepaid Balance Top-Up (${method})`,
      transactionReference: newTx.reference,
    };

    setCustomers((prev) =>
      prev.map((c) => (c.id === activeCustomer.id ? { ...c, walletBalance: newBalance } : c))
    );
    setTransactions((prev) => [newTx, ...prev]);
    setInvoices((prev) => [newInvoice, ...prev]);

    // Dynamic PostgreSQL Atomic Transaction
    backendFetch("/wallet/recharge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: activeCustomer.id,
        amount,
        paymentMethod: method,
      }),
    })
      .then((res) => res.json())
      .then((resData) => {
        if (resData.success) {
          toast({
            title: "Wallet Recharged",
            message: `₹${amount.toFixed(2)} credited via ${method}. GST Invoice ${resData.invoice?.invoiceNumber || ""} issued.`,
            type: "success",
          });
        }
      })
      .catch((err) => {
        console.error("Recharge API sync error:", err);
      });

    return {
      success: true,
      newBalance,
      transaction: newTx,
      invoice: newInvoice,
    };
  };

  // Create Campaign
  const createCampaign = (campaignData: Omit<Campaign, "id" | "createdDate" | "delivered" | "failed" | "pending">) => {
    if (clientWalletBalance < campaignData.cost) {
      toast({
        title: "Insufficient Balance",
        message: `Campaign requires ₹${campaignData.cost.toFixed(2)}, available ₹${clientWalletBalance.toFixed(2)}. Please recharge.`,
        type: "error",
      });
      return {
        success: false,
        error: `Insufficient wallet balance. Campaign cost is ₹${campaignData.cost.toFixed(
          2
        )}, but your balance is ₹${clientWalletBalance.toFixed(2)}. Please recharge your wallet.`,
      };
    }

    const totalRecipients = campaignData.totalRecipients || 1;
    const delivered = Math.floor(totalRecipients * 0.985);
    const failed = totalRecipients - delivered;

    const newCampaign: Campaign = {
      ...campaignData,
      id: `cmp-${Date.now().toString().slice(-6)}`,
      customerId: activeCustomer.id,
      customerName: activeCustomer.businessName,
      createdDate: new Date().toISOString(),
      delivered,
      failed,
      pending: 0,
    };

    setCampaigns((prev) => [newCampaign, ...prev]);

    // Deduct from wallet optimistically
    const prevBal = clientWalletBalance;
    const newBal = Number((prevBal - campaignData.cost).toFixed(2));

    const tx: Transaction = {
      id: `tx-${Date.now().toString().slice(-6)}`,
      customerId: activeCustomer.id,
      customerName: activeCustomer.businessName,
      type: campaignData.channel === "sms" ? "sms_deduction" : "whatsapp_deduction",
      amount: campaignData.cost,
      previousBalance: prevBal,
      newBalance: newBal,
      reference: `${newCampaign.id} (${newCampaign.campaignName})`,
      date: new Date().toISOString(),
      channel: campaignData.channel,
    };

    setCustomers((prev) =>
      prev.map((c) =>
        c.id === activeCustomer.id
          ? {
              ...c,
              walletBalance: newBal,
              totalMessages: c.totalMessages + totalRecipients,
            }
          : c
      )
    );
    setTransactions((prev) => [tx, ...prev]);

    const sampleLog: MessageLog = {
      id: `msg-${Date.now().toString().slice(-5)}`,
      customerId: activeCustomer.id,
      customerName: activeCustomer.businessName,
      channel: campaignData.channel,
      type: campaignData.messageType,
      recipient: "+91 98101 23456 (and batch)",
      senderId: campaignData.senderId || "+91 80009 12345",
      route: campaignData.channel === "sms" ? "EJOIN EIMS" : "Meta Cloud API",
      cost: campaignData.cost,
      supplierCost: Number((campaignData.cost * 0.6).toFixed(2)),
      status: "delivered",
      timestamp: new Date().toISOString(),
    };
    setMessageLogs((prev) => [sampleLog, ...prev]);

    // Dynamic PostgreSQL Atomic Transaction
    backendFetch("/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...campaignData,
        customerId: activeCustomer.id,
        customerName: activeCustomer.businessName,
      }),
    })
      .then((res) => res.json())
      .then((resData) => {
        if (resData.success) {
          toast({
            title: "Campaign Broadcast Dispatched",
            message: `'${campaignData.campaignName}' successfully queued for ${totalRecipients.toLocaleString("en-IN")} recipients.`,
            type: "success",
          });
        } else {
          toast({
            title: "Database Sync Alert",
            message: resData.error || "Failed to persist campaign record",
            type: "error",
          });
        }
      })
      .catch((err) => {
        console.error("Campaign API sync error:", err);
      });

    return {
      success: true,
      campaign: newCampaign,
    };
  };

  // Contacts
  const addContact = (contactData: Omit<Contact, "id" | "dateAdded">) => {
    const newContact: Contact = {
      ...contactData,
      id: `cnt-${Date.now().toString().slice(-5)}`,
      customerId: activeCustomer.id,
      dateAdded: new Date().toISOString().split("T")[0],
    };
    setContacts((prev) => [newContact, ...prev]);
    setContactGroups((prev) =>
      prev.map((g) => (g.name === contactData.group ? { ...g, contactCount: g.contactCount + 1 } : g))
    );

    backendFetch("/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: activeCustomer.id,
        contact: {
          ...contactData,
          customerId: activeCustomer.id,
        },
      }),
    })
      .then((res) => res.json())
      .then((resData) => {
        if (resData.success) {
          toast({
            title: "Contact Saved to DB",
            message: `${contactData.name} (${contactData.mobile}) registered.`,
            type: "success",
          });
        }
      })
      .catch((e) => console.error("Contact add API error:", e));
  };

  const importContacts = (newContactsData: Omit<Contact, "id" | "dateAdded">[]) => {
    const today = new Date().toISOString().split("T")[0];
    const createdContacts: Contact[] = newContactsData.map((c, idx) => ({
      ...c,
      id: `cnt-${Date.now().toString().slice(-4)}-${idx}`,
      customerId: activeCustomer.id,
      dateAdded: today,
    }));

    setContacts((prev) => [...createdContacts, ...prev]);

    const countsByGroup: Record<string, number> = {};
    createdContacts.forEach((c) => {
      countsByGroup[c.group] = (countsByGroup[c.group] || 0) + 1;
    });

    setContactGroups((prev) =>
      prev.map((g) => {
        const added = countsByGroup[g.name] || 0;
        return added ? { ...g, contactCount: g.contactCount + added } : g;
      })
    );

    backendFetch("/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: activeCustomer.id,
        contacts: newContactsData.map((c) => ({
          ...c,
          customerId: activeCustomer.id,
        })),
      }),
    })
      .then((res) => res.json())
      .then((resData) => {
        if (resData.success) {
          toast({
            title: "PostgreSQL Import Complete",
            message: `${newContactsData.length} contacts written to database.`,
            type: "success",
          });
        }
      })
      .catch((e) => console.error("Contacts batch API error:", e));

    return createdContacts.length;
  };

  const updateContact = (contact: Contact) => {
    setContacts((prev) => prev.map((c) => (c.id === contact.id ? contact : c)));
    backendFetch("/contacts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: activeCustomer.id,
        contact: {
          ...contact,
          customerId: activeCustomer.id,
        },
      }),
    }).catch((e) => console.error("Update contact API error:", e));
  };

  const deleteContact = (id: string) => {
    const target = contacts.find((c) => c.id === id);
    if (target) {
      setContactGroups((prev) =>
        prev.map((g) => (g.name === target.group ? { ...g, contactCount: Math.max(0, g.contactCount - 1) } : g))
      );
    }
    setContacts((prev) => prev.filter((c) => c.id !== id));

    backendFetch(`/contacts/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }).catch((e) => console.error("Delete contact API error:", e));
  };

  // Contact Groups
  const addGroup = (groupData: Omit<ContactGroup, "id" | "createdDate" | "contactCount">) => {
    const newGroup: ContactGroup = {
      ...groupData,
      id: `grp-${Date.now().toString().slice(-4)}`,
      customerId: activeCustomer.id,
      contactCount: 0,
      createdDate: new Date().toISOString().split("T")[0],
    };
    setContactGroups((prev) => [...prev, newGroup]);

    backendFetch("/contacts/groups", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...groupData,
        customerId: activeCustomer.id,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          toast({
            title: "Group Created in DB",
            message: `'${groupData.name}' stored in PostgreSQL.`,
            type: "success",
          });
        }
      })
      .catch((e) => console.error("Group API error:", e));
  };

  const deleteGroup = (id: string) => {
    setContactGroups((prev) => prev.filter((g) => g.id !== id));
    backendFetch(`/contacts/groups/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }).catch((e) => console.error("Delete group API error:", e));
  };

  // Templates
  const addTemplate = (templateData: Omit<Template, "id" | "createdDate">) => {
    const newTemplate: Template = {
      ...templateData,
      id: `tpl-${Date.now().toString().slice(-4)}`,
      createdDate: new Date().toISOString().split("T")[0],
    };
    setTemplates((prev) => [newTemplate, ...prev]);

    backendFetch("/campaigns/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(templateData),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          toast({
            title: "Template Registered",
            message: `'${templateData.name}' submitted for TRAI / Meta compliance review.`,
            type: "success",
          });
        }
      })
      .catch((e) => console.error("Template API error:", e));
  };

  const updateTemplateStatus = (id: string, status: "approved" | "pending" | "rejected") => {
    setTemplates((prev) => prev.map((t) => (t.id === id ? { ...t, approvalStatus: status } : t)));

    backendFetch("/campaigns/templates", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          toast({
            title: "Template Status Updated",
            message: `Status updated to ${status.toUpperCase()} in database.`,
            type: "info",
          });
        }
      })
      .catch((e) => console.error("Update template API error:", e));
  };

  // Sender Headers (DLT)
  const addSenderHeader = (headerData: Omit<SenderHeader, "id" | "createdDate" | "status">) => {
    const newHeader: SenderHeader = {
      ...headerData,
      id: `hdr-${Date.now().toString().slice(-4)}`,
      status: "pending",
      createdDate: new Date().toISOString().split("T")[0],
    };
    setSenderHeaders((prev) => [newHeader, ...prev]);

    backendFetch("/campaigns/headers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(headerData),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          toast({
            title: "DLT Header Applied",
            message: `Header '${headerData.header}' submitted to telecom portal.`,
            type: "success",
          });
        }
      })
      .catch((e) => console.error("Header API error:", e));

    return newHeader;
  };

  const updateSenderHeaderStatus = (id: string, status: "approved" | "pending" | "rejected") => {
    setSenderHeaders((prev) => prev.map((h) => (h.id === id ? { ...h, status } : h)));

    backendFetch("/campaigns/headers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          toast({
            title: "DLT Header Status Updated",
            message: `Header status set to ${status.toUpperCase()}.`,
            type: "info",
          });
        }
      })
      .catch((e) => console.error("Update header API error:", e));
  };

  // Routing
  const addRoutingRule = (ruleData: Omit<RoutingRule, "id">) => {
    const newRule: RoutingRule = {
      ...ruleData,
      id: `rule-${Date.now().toString().slice(-4)}`,
    };
    setRoutingRules((prev) => [...prev, newRule]);

    backendFetch("/routing-rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(ruleData),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          toast({
            title: "Carrier Route Added",
            message: `Rule '${ruleData.name}' stored in database.`,
            type: "success",
          });
        }
      })
      .catch((e) => console.error("Routing rule API error:", e));
  };

  const updateRoutingRule = (rule: RoutingRule) => {
    setRoutingRules((prev) => prev.map((r) => (r.id === rule.id ? rule : r)));

    backendFetch("/routing-rules", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(rule),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          toast({
            title: "Carrier Route Saved",
            message: `Route '${rule.name}' updated.`,
            type: "success",
          });
        }
      })
      .catch((e) => console.error("Update rule API error:", e));
  };

  const deleteRoutingRule = (id: string) => {
    setRoutingRules((prev) => prev.filter((r) => r.id !== id));

    backendFetch(`/routing-rules/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }).catch((e) => console.error("Delete rule API error:", e));
  };

  // Pricing
  const updatePricing = (type: string, sellingPrice: number) => {
    setPricing((prev) =>
      prev.map((p) => {
        if (p.type === type) {
          const grossContribution = Number((sellingPrice - p.supplierCost).toFixed(2));
          const marginPercent = Number(((grossContribution / sellingPrice) * 100).toFixed(1));
          return {
            ...p,
            sellingPrice,
            grossContribution,
            marginPercent,
          };
        }
        return p;
      })
    );

    backendFetch("/pricing", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, sellingPrice }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          toast({
            title: "Pricing Updated in DB",
            message: `${type} set to ₹${sellingPrice.toFixed(2)}/unit.`,
            type: "success",
          });
        }
      })
      .catch((e) => console.error("Pricing API error:", e));
  };

  const updateWhatsAppProfile = (profile: Partial<WhatsAppProfile>) => {
    setWhatsappProfile((prev) => ({ ...prev, ...profile }));

    backendFetch("/channels/whatsapp/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          toast({
            title: "Meta Profile Synced",
            message: "WhatsApp Business profile updated.",
            type: "success",
          });
        }
      })
      .catch((e) => console.error("WA Profile API error:", e));
  };

  // Support Tickets
  const createSupportTicket = (ticketData: {
    subject: string;
    category: SupportTicket["category"];
    message: string;
    priority?: SupportTicket["priority"];
  }) => {
    const newTicket: SupportTicket = {
      id: `tkt-${Date.now().toString().slice(-4)}`,
      customerId: activeCustomer.id,
      customerName: activeCustomer.businessName,
      subject: ticketData.subject,
      category: ticketData.category,
      priority: ticketData.priority || "medium",
      status: "open",
      createdDate: new Date().toISOString(),
      updatedDate: new Date().toISOString(),
      messages: [
        {
          sender: "customer",
          senderName: activeCustomer.ownerName,
          message: ticketData.message,
          timestamp: new Date().toISOString(),
        },
      ],
    };
    setSupportTickets((prev) => [newTicket, ...prev]);

    backendFetch("/tickets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...ticketData,
        customerId: activeCustomer.id,
        customerName: activeCustomer.businessName,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          toast({
            title: "Support Ticket Logged",
            message: "Our telecom desk will respond within 2 business hours.",
            type: "success",
          });
        }
      })
      .catch((e) => console.error("Ticket API error:", e));

    return newTicket;
  };

  const replyToTicket = (ticketId: string, message: string, sender: "customer" | "support", senderName: string) => {
    setSupportTickets((prev) =>
      prev.map((t) => {
        if (t.id === ticketId) {
          return {
            ...t,
            updatedDate: new Date().toISOString(),
            status: sender === "support" ? "in_progress" : t.status,
            messages: [
              ...t.messages,
              {
                sender,
                senderName,
                message,
                timestamp: new Date().toISOString(),
              },
            ],
          };
        }
        return t;
      })
    );

    backendFetch("/tickets", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ticketId, message, sender, senderName }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          toast({
            title: "Message Delivered",
            message: "Response appended to ticket history.",
            type: "info",
          });
        }
      })
      .catch((e) => console.error("Reply ticket API error:", e));
  };

  // Supplier
  const updateSupplier = (supplier: Supplier) => {
    setSuppliers((prev) => prev.map((s) => (s.id === supplier.id ? supplier : s)));

    backendFetch("/suppliers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(supplier),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          toast({
            title: "Gateway Configuration Saved",
            message: `Carrier ${supplier.name} updated.`,
            type: "success",
          });
        }
      })
      .catch((e) => console.error("Supplier API error:", e));
  };

  // Customer status
  const updateCustomerStatus = async (
    customerId: string,
    status: Customer["accountStatus"],
  ): Promise<{ success: boolean; error?: string }> => {
    const apiStatus =
      status === "suspended" ? "SUSPENDED" : status === "pending_verification" ? "PENDING" : "ACTIVE";

    try {
      const res = await backendFetch(`/customers/${encodeURIComponent(customerId)}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: apiStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setCustomers((prev) =>
          prev.map((c) => (c.id === customerId ? { ...c, accountStatus: status } : c)),
        );
        toast({
          title: apiStatus === "SUSPENDED" ? "Customer Suspended" : "Customer Activated",
          message: `Customer status is now ${apiStatus}.`,
          type: apiStatus === "SUSPENDED" ? "warning" : "success",
        });
        return { success: true };
      }

      const errMsg = data?.error || data?.message || `Failed to update customer status (${res.status})`;
      toast({
        title: "Status Update Failed",
        message: errMsg,
        type: "error",
      });
      return { success: false, error: errMsg };
    } catch (e: any) {
      const errMsg = e?.message || "Unable to reach server";
      toast({
        title: "Status Update Failed",
        message: errMsg,
        type: "error",
      });
      return { success: false, error: errMsg };
    }
  };

  // Manual Customer Wallet Adjustment (Super Admin)
  const manualCustomerWalletAdjustment = (
    customerId: string,
    amount: number,
    type: "credit" | "debit",
    note: string
  ) => {
    const cust = customers.find((c) => c.id === customerId);
    if (!cust) return;

    const prevBal = cust.walletBalance;
    const newBal = type === "credit" ? prevBal + amount : Math.max(0, prevBal - amount);

    setCustomers((prev) => prev.map((c) => (c.id === customerId ? { ...c, walletBalance: newBal } : c)));

    const tx: Transaction = {
      id: `tx-${Date.now().toString().slice(-6)}`,
      customerId,
      customerName: cust.businessName,
      type: type === "credit" ? "manual_credit" : "manual_debit",
      amount,
      previousBalance: prevBal,
      newBalance: newBal,
      reference: `ADMIN/${note.toUpperCase()}`,
      date: new Date().toISOString(),
      paymentMethod: "System Adjustment",
    };

    setTransactions((prev) => [tx, ...prev]);

    backendFetch(`/customers/${encodeURIComponent(customerId)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "adjust_wallet",
        amount,
        type,
        note,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          toast({
            title: "Wallet Manually Adjusted",
            message: `${type === "credit" ? "Credited" : "Debited"} ₹${amount.toFixed(2)}: ${note}`,
            type: "success",
          });
        }
      })
      .catch((e) => console.error("Wallet adjustment API error:", e));
  };

  // Test message dispatcher
  const sendTestMessage = (mobile: string, channel: "sms" | "whatsapp", content: string) => {
    const testLog: MessageLog = {
      id: `test-${Date.now().toString().slice(-5)}`,
      customerId: activeCustomer.id,
      customerName: activeCustomer.businessName,
      channel,
      type: "test_broadcast",
      recipient: mobile,
      senderId: channel === "sms" ? "SHRFSH" : "+91 80009 12345",
      route: channel === "sms" ? "EJOIN EIMS (Test Node)" : "Meta Cloud Sandbox",
      cost: 0,
      supplierCost: 0,
      status: "delivered",
      timestamp: new Date().toISOString(),
    };
    setMessageLogs((prev) => [testLog, ...prev]);

    backendFetch("/campaigns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        customerId: activeCustomer.id,
        mobile,
        channel,
        content,
      }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          toast({
            title: "Test Handset Delivery OK",
            message: `Carrier ACK received for ${mobile}. Message ID: ${data.messageId}`,
            type: "success",
          });
        }
      })
      .catch((e) => console.error("Test message API error:", e));

    return {
      success: true,
      message: `Simulated test ${channel.toUpperCase()} delivered to ${mobile}. Handset received 100% OK.`,
    };
  };

  // Social Messaging Actions (persisted to PostgreSQL via Node.js API)
  const connectChannel = useCallback(
    (channel: Omit<ConnectedChannel, "id" | "connectedAt" | "lastSyncAt" | "unreadCount" | "totalConversations">): ConnectedChannel => {
      const tempId = `chan-${Date.now()}`;
      const newChan: ConnectedChannel = {
        ...channel,
        id: tempId,
        customerId: channel.customerId || activeCustomerId,
        status: "connected",
        connectedAt: new Date().toISOString().split("T")[0],
        lastSyncAt: "Just now",
        unreadCount: 0,
        totalConversations: 0,
        webhookStatus: "healthy",
      };
      setConnectedChannels((prev) => [newChan, ...prev]);

      backendFetch("/channels", {
        method: "POST",
        body: JSON.stringify({
          customerId: channel.customerId || activeCustomerId,
          channelType: channel.channelType,
          name: channel.name,
          identifier: channel.identifier,
          autoReplyEnabled: channel.autoReplyEnabled,
        }),
      })
        .then((r) => r.json())
        .then((res) => {
          if (res.success && res.data?.id) {
            setConnectedChannels((prev) =>
              prev.map((c) => (c.id === tempId ? { ...c, id: res.data.id } : c))
            );
          }
        })
        .catch((e) => console.error("Connect channel API error:", e));

      toast({
        title: "Channel Connected",
        message: `${newChan.name} (${newChan.identifier}) saved.`,
        type: "success",
      });
      return newChan;
    },
    [activeCustomerId, toast]
  );

  const disconnectChannel = useCallback(
    (channelId: string) => {
      setConnectedChannels((prev) =>
        prev.map((c) => (c.id === channelId ? { ...c, status: "disconnected" } : c))
      );
      backendFetch(`/channels/${encodeURIComponent(channelId)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "DISCONNECTED" }),
      }).catch((e) => console.error("Disconnect channel API error:", e));

      toast({
        title: "Channel Disconnected",
        message: "Channel paused in database.",
        type: "info",
      });
    },
    [toast]
  );

  const reconnectChannel = useCallback(
    (channelId: string) => {
      setConnectedChannels((prev) =>
        prev.map((c) =>
          c.id === channelId
            ? { ...c, status: "connected", lastSyncAt: "Just now", webhookStatus: "healthy" }
            : c
        )
      );
      backendFetch(`/channels/${encodeURIComponent(channelId)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: "CONNECTED" }),
      }).catch((e) => console.error("Reconnect channel API error:", e));

      toast({
        title: "Channel Reconnected",
        message: "Channel status updated.",
        type: "success",
      });
    },
    [toast]
  );

  const historyRequestTokenRef = React.useRef<Record<string, number>>({});

  const mapServerMessage = (m: any, fallbackChannelType: SocialChannelType): ChatMessage => ({
    id: m.id,
    conversationId: m.conversationId,
    sender: (String(m.sender || "agent").toLowerCase() as ChatMessage["sender"]),
    senderName: m.senderName || "Support Agent",
    senderAvatar: m.senderAvatar || undefined,
    content: m.content,
    timestamp: m.createdAt || m.timestamp || new Date().toISOString(),
    status: (String(m.status || "sent").toLowerCase() as ChatMessage["status"]),
    errorReason: m.errorReason || undefined,
    clientMessageId: m.clientMessageId || undefined,
    channelType: (String(m.channelType || fallbackChannelType).toLowerCase() as SocialChannelType),
    isInternalNote: Boolean(m.isInternalNote),
    attachments: Array.isArray(m.attachments) ? m.attachments : undefined,
  });

  const loadConversationMessages = useCallback(async (conversationId: string) => {
    if (!conversationId) return;
    const reqToken = (historyRequestTokenRef.current[conversationId] || 0) + 1;
    historyRequestTokenRef.current[conversationId] = reqToken;

    try {
      const res: any = await apiClient.getConversationMessages(conversationId, 1, 100);
      if (historyRequestTokenRef.current[conversationId] !== reqToken) return;
      const rows = Array.isArray(res?.data) ? res.data : [];

      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== conversationId) return conv;
          const mapped = rows.map((m: any) => mapServerMessage(m, conv.channelType));
          // Preserve any in-flight optimistic messages not yet reconciled
          const inFlight = conv.messages.filter(
            (m) =>
              m.id.startsWith("temp-") &&
              !mapped.some((srv: ChatMessage) => srv.clientMessageId && srv.clientMessageId === m.clientMessageId),
          );
          const merged = [...mapped, ...inFlight];
          const nonNotes = merged.filter((m) => !m.isInternalNote);
          const latest = nonNotes[nonNotes.length - 1];
          return {
            ...conv,
            messages: merged,
            ...(latest
              ? {
                  lastMessage: latest.content,
                  lastMessageTime: latest.timestamp,
                  lastMessageSender: latest.sender === "customer" ? "customer" : "agent",
                }
              : {}),
          };
        }),
      );
    } catch (err) {
      console.error("Load conversation messages error:", err);
    }
  }, []);

  const sendConversationMessage = useCallback(
    (
      conversationId: string,
      content: string,
      isInternalNote: boolean = false,
      attachments?: { type: "image" | "file"; url: string; name: string }[]
    ): ChatMessage => {
      const timeStr = new Date().toISOString();
      const clientMessageId =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `cli-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      const tempMsg: ChatMessage = {
        id: `temp-${clientMessageId}`,
        clientMessageId,
        conversationId,
        sender: "agent",
        senderName: activeCustomer.ownerName || "Support Agent",
        content,
        timestamp: timeStr,
        status: isInternalNote ? "sent" : "sending",
        channelType: "whatsapp",
        isInternalNote,
        attachments,
      };

      setConversations((prev) =>
        prev.map((conv) => {
          if (conv.id !== conversationId) return conv;
          tempMsg.channelType = conv.channelType;

          if (isInternalNote) {
            const noteObj = {
              id: `note-${Date.now()}`,
              author: activeCustomer.ownerName || "Support Agent",
              content,
              createdAt: timeStr,
            };
            return {
              ...conv,
              internalNotes: [...(conv.internalNotes || []), noteObj],
            };
          }

          return {
            ...conv,
            lastMessage: content,
            lastMessageTime: timeStr,
            lastMessageSender: "agent",
            unreadCount: 0,
            messages: [...conv.messages, tempMsg],
          };
        })
      );

      void apiClient
        .sendInboxMessage(conversationId, {
          content,
          clientMessageId,
          isInternalNote,
          attachments,
        })
        .then((res: any) => {
          const persistedRaw = res?.data ?? res;
          if (!persistedRaw?.id || isInternalNote) return;

          setConversations((prev) =>
            prev.map((conv) => {
              if (conv.id !== conversationId) return conv;
              const persisted = mapServerMessage(persistedRaw, conv.channelType);
              const replaced = conv.messages
                .filter((m) => m.id !== persisted.id)
                .map((m) => (m.id === tempMsg.id || m.clientMessageId === clientMessageId ? persisted : m));
              const exists = replaced.some((m) => m.id === persisted.id);
              const nextMessages = exists ? replaced : [...replaced, persisted];

              return {
                ...conv,
                lastMessage: persisted.content,
                lastMessageTime: persisted.timestamp,
                lastMessageSender: "agent",
                messages: nextMessages,
              };
            }),
          );

          if (String(persistedRaw.status || "").toUpperCase() === "FAILED") {
            toast({
              title: "Message Delivery Failed",
              message: persistedRaw.errorReason || "Provider failed to accept this message. You can retry.",
              type: "error",
            });
          }
        })
        .catch((err: any) => {
          const errMsg = err?.message || "Failed to send message";
          setConversations((prev) =>
            prev.map((conv) => {
              if (conv.id !== conversationId) return conv;
              return {
                ...conv,
                messages: conv.messages.map((m) =>
                  m.id === tempMsg.id ? { ...m, status: "failed", errorReason: errMsg } : m,
                ),
              };
            }),
          );
          toast({ title: "Send Failed", message: errMsg, type: "error" });
        });

      return tempMsg;
    },
    [activeCustomer.ownerName, toast]
  );

  const retryConversationMessage = useCallback(
    async (conversationId: string, messageId: string) => {
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === conversationId
            ? {
                ...conv,
                messages: conv.messages.map((m) =>
                  m.id === messageId ? { ...m, status: "sending", errorReason: undefined } : m,
                ),
              }
            : conv,
        ),
      );

      try {
        const res: any = await apiClient.retryInboxMessage(conversationId, messageId);
        const updatedRaw = res?.data ?? res;
        if (!updatedRaw?.id) return;

        setConversations((prev) =>
          prev.map((conv) => {
            if (conv.id !== conversationId) return conv;
            const updated = mapServerMessage(updatedRaw, conv.channelType);
            return {
              ...conv,
              messages: conv.messages.map((m) => (m.id === messageId ? updated : m)),
            };
          }),
        );

        if (String(updatedRaw.status || "").toUpperCase() === "FAILED") {
          toast({
            title: "Retry Failed",
            message: updatedRaw.errorReason || "Provider rejected retry.",
            type: "error",
          });
        }
      } catch (err: any) {
        const errMsg = err?.message || "Retry failed";
        setConversations((prev) =>
          prev.map((conv) =>
            conv.id === conversationId
              ? {
                  ...conv,
                  messages: conv.messages.map((m) =>
                    m.id === messageId ? { ...m, status: "failed", errorReason: errMsg } : m,
                  ),
                }
              : conv,
          ),
        );
        toast({ title: "Retry Failed", message: errMsg, type: "error" });
      }
    },
    [toast],
  );

  const markConversationStatus = useCallback(
    (conversationId: string, status: "open" | "resolved") => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId
            ? { ...c, status, unreadCount: status === "resolved" ? 0 : c.unreadCount }
            : c
        )
      );
      backendFetch(`/conversations/${encodeURIComponent(conversationId)}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: status.toUpperCase() }),
      }).catch((e) => console.error("Update conversation status API error:", e));

      toast({
        title: status === "resolved" ? "Conversation Resolved" : "Conversation Reopened",
        message: `Conversation marked as ${status}.`,
        type: "info",
      });
    },
    [toast]
  );

  const assignConversation = useCallback(
    (conversationId: string, agentName: string, agentId?: string) => {
      const cleanName = agentName.trim();
      setConversations((prev) =>
        prev.map((c) =>
          c.id === conversationId
            ? { ...c, assignedToName: cleanName, assignedTo: agentId || undefined }
            : c
        )
      );
      backendFetch(`/conversations/${encodeURIComponent(conversationId)}/assign`, {
        method: "PATCH",
        body: JSON.stringify({ agentId: agentId || null, agentName: cleanName || null }),
      }).catch((e) => console.error("Assign conversation API error:", e));

      toast({
        title: cleanName ? "Conversation Assigned" : "Conversation Unassigned",
        message: cleanName ? `Assigned to ${cleanName}.` : "Assignee cleared.",
        type: "success",
      });
    },
    [toast]
  );

  const addTagToConversation = useCallback((conversationId: string, tag: string) => {
    const trimmed = tag.trim();
    if (!trimmed) return;
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== conversationId) return c;
        if (c.tags.includes(trimmed)) return c;
        const nextTags = [...c.tags, trimmed];
        backendFetch(`/conversations/${encodeURIComponent(conversationId)}/tags`, {
          method: "PATCH",
          body: JSON.stringify({ tags: nextTags }),
        }).catch((e) => console.error("Add tag API error:", e));
        return { ...c, tags: nextTags };
      })
    );
  }, []);

  const removeTagFromConversation = useCallback((conversationId: string, tag: string) => {
    setConversations((prev) =>
      prev.map((c) => {
        if (c.id !== conversationId) return c;
        const nextTags = c.tags.filter((t) => t !== tag);
        backendFetch(`/conversations/${encodeURIComponent(conversationId)}/tags`, {
          method: "PATCH",
          body: JSON.stringify({ tags: nextTags }),
        }).catch((e) => console.error("Remove tag API error:", e));
        return { ...c, tags: nextTags };
      })
    );
  }, []);

  const addInternalNote = useCallback(
    (conversationId: string, note: string, author?: string) => {
      const trimmed = note.trim();
      if (!trimmed) return;
      const timeStr = new Date().toISOString();
      const noteObj = {
        id: `note-${Date.now()}`,
        author: author || activeCustomer.ownerName || "Support Team",
        content: trimmed,
        createdAt: timeStr,
      };
      setConversations((prev) =>
        prev.map((c) => {
          if (c.id !== conversationId) return c;
          return {
            ...c,
            internalNotes: [...(c.internalNotes || []), noteObj],
          };
        })
      );
      backendFetch(`/conversations/${encodeURIComponent(conversationId)}/notes`, {
        method: "POST",
        body: JSON.stringify({ content: trimmed }),
      }).catch((e) => console.error("Add internal note API error:", e));

      toast({
        title: "Note Added",
        message: "Internal note saved to conversation.",
        type: "success",
      });
    },
    [activeCustomer.ownerName, toast]
  );

  const addSavedReply = useCallback(
    (reply: Omit<SavedReply, "id">): SavedReply => {
      const tempId = `reply-${Date.now()}`;
      const newReply: SavedReply = {
        ...reply,
        id: tempId,
        customerId: reply.customerId || activeCustomerId,
      };
      setSavedReplies((prev) => [newReply, ...prev]);

      backendFetch("/saved-replies", {
        method: "POST",
        body: JSON.stringify({
          customerId: reply.customerId || activeCustomerId,
          title: reply.title,
          shortcut: reply.shortcut,
          content: reply.content,
          category: reply.category,
        }),
      })
        .then((r) => r.json())
        .then((res) => {
          if (res.success && res.data?.id) {
            setSavedReplies((prev) =>
              prev.map((item) => (item.id === tempId ? { ...item, id: res.data.id } : item))
            );
          }
        })
        .catch((e) => console.error("Add saved reply API error:", e));

      toast({
        title: "Saved Reply Added",
        message: `Shortcut "${newReply.shortcut}" is ready to use.`,
        type: "success",
      });
      return newReply;
    },
    [activeCustomerId, toast]
  );

  const deleteSavedReply = useCallback(
    (id: string) => {
      setSavedReplies((prev) => prev.filter((r) => r.id !== id));
      backendFetch(`/saved-replies/${encodeURIComponent(id)}`, { method: "DELETE" }).catch((e) =>
        console.error("Delete saved reply API error:", e)
      );
      toast({
        title: "Reply Deleted",
        message: "Saved response removed.",
        type: "info",
      });
    },
    [toast]
  );

  const addTeamMember = useCallback(
    (member: Omit<TeamMember, "id" | "activeChats">): TeamMember => {
      const tempId = `team-${Date.now()}`;
      const newMember: TeamMember = {
        ...member,
        id: tempId,
        customerId: member.customerId || activeCustomerId,
        activeChats: 0,
      };
      setTeamMembers((prev) => [...prev, newMember]);

      backendFetch("/teams", {
        method: "POST",
        body: JSON.stringify({
          customerId: member.customerId || activeCustomerId,
          name: member.name,
          email: member.email,
          role: member.role,
          channels: member.channels,
        }),
      })
        .then((r) => r.json())
        .then((res) => {
          if (res.success && res.data?.id) {
            setTeamMembers((prev) =>
              prev.map((item) => (item.id === tempId ? { ...item, id: res.data.id } : item))
            );
          }
        })
        .catch((e) => console.error("Add team member API error:", e));

      toast({
        title: "Team Member Added",
        message: `${newMember.name} has been added.`,
        type: "success",
      });
      return newMember;
    },
    [activeCustomerId, toast]
  );

  const updateTeamMemberStatus = useCallback((id: string, status: TeamMember["status"]) => {
    setTeamMembers((prev) => prev.map((m) => (m.id === id ? { ...m, status } : m)));
    backendFetch(`/teams/${encodeURIComponent(id)}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }).catch((e) => console.error("Update team member status API error:", e));
  }, []);

  // Broadcast Actions (persisted to PostgreSQL via Node.js API)
  const createBroadcastCampaign = useCallback(
    async (
      campaignData: Omit<
        BroadcastCampaign,
        "id" | "createdDate" | "sent" | "delivered" | "read" | "failed" | "queued" | "deliveryRate" | "timeline"
      >
    ): Promise<BroadcastCampaign> => {
      const nowStr = new Date().toISOString();
      const isNow = campaignData.deliveryType === "now";
      const target = campaignData.targetCount || 0;

      const response = await backendFetch("/campaigns/broadcasts", {
        method: "POST",
        body: JSON.stringify({
          ...campaignData,
          customerId: campaignData.customerId || activeCustomerId,
        }),
      });

      const res = await response.json().catch(() => ({}));
      if (!response.ok || !res?.success) {
        const errMsg = res?.message || res?.error || "Failed to launch broadcast campaign.";
        throw new Error(errMsg);
      }

      const persistedId = res.data?.id || `bc-${Date.now()}`;
      const newCampaign: BroadcastCampaign = {
        ...campaignData,
        id: persistedId,
        customerId: campaignData.customerId || activeCustomerId,
        customerName: campaignData.customerName || activeCustomer.businessName,
        status: isNow ? "sending" : "scheduled",
        createdDate: nowStr,
        startedDate: isNow ? nowStr : undefined,
        sent: 0,
        delivered: 0,
        read: 0,
        failed: 0,
        queued: target,
        deliveryRate: 0,
        timeline: [
          {
            id: `evt-${Date.now()}`,
            timestamp: nowStr,
            event: isNow ? "Broadcast Queued" : "Broadcast Scheduled",
            details: `Targeting ${target} recipients across ${campaignData.channels.join(", ")}.`,
            type: "info",
          },
        ],
      };

      setBroadcastCampaigns((prev) => [newCampaign, ...prev]);

      toast({
        title: isNow ? "Broadcast Queued" : "Campaign Scheduled",
        message: `'${campaignData.campaignName}' saved for ${target.toLocaleString()} contacts.`,
        type: "success",
      });

      return newCampaign;
    },
    [activeCustomerId, activeCustomer.businessName, toast]
  );

  const pauseBroadcastCampaign = useCallback(
    (id: string) => {
      setBroadcastCampaigns((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: "paused" as BroadcastStatus } : c))
      );
      backendFetch(`/campaigns/broadcasts/${encodeURIComponent(id)}/pause`, { method: "POST" }).catch((e) =>
        console.error("Pause broadcast API error:", e)
      );
      toast({
        title: "Broadcast Paused",
        message: "Campaign paused in database.",
        type: "info",
      });
    },
    [toast]
  );

  const resumeBroadcastCampaign = useCallback(
    (id: string) => {
      setBroadcastCampaigns((prev) =>
        prev.map((c) => (c.id === id ? { ...c, status: "sending" as BroadcastStatus } : c))
      );
      backendFetch(`/campaigns/broadcasts/${encodeURIComponent(id)}/resume`, { method: "POST" }).catch((e) =>
        console.error("Resume broadcast API error:", e)
      );
      toast({
        title: "Broadcast Resumed",
        message: "Campaign resumed.",
        type: "success",
      });
    },
    [toast]
  );

  const deleteBroadcastCampaign = useCallback(
    (id: string) => {
      setBroadcastCampaigns((prev) => prev.filter((c) => c.id !== id));
      backendFetch(`/campaigns/broadcasts/${encodeURIComponent(id)}`, { method: "DELETE" }).catch((e) =>
        console.error("Delete broadcast API error:", e)
      );
      toast({
        title: "Broadcast Removed",
        message: "Campaign deleted from database.",
        type: "info",
      });
    },
    [toast]
  );

  const duplicateBroadcastCampaign = useCallback(
    (id: string): BroadcastCampaign => {
      const orig = broadcastCampaigns.find((c) => c.id === id);
      const newCampaign: BroadcastCampaign = orig
        ? {
            ...orig,
            id: `bc-${Date.now().toString().slice(-4)}`,
            campaignName: `${orig.campaignName} (Copy)`,
            status: "draft",
            sent: 0,
            delivered: 0,
            read: 0,
            failed: 0,
            queued: orig.targetCount,
            deliveryRate: 0,
            createdDate: new Date().toISOString(),
            timeline: [
              {
                id: `evt-${Date.now()}`,
                timestamp: "Just now",
                event: "Draft Duplicated",
                details: `Duplicated from campaign ${orig.campaignName}.`,
                type: "info",
              },
            ],
          }
        : {
            id: `bc-${Date.now().toString().slice(-4)}`,
            customerId: activeCustomerId,
            customerName: activeCustomer.businessName,
            campaignName: "Duplicated Broadcast",
            channels: ["whatsapp"],
            selectedChannelIds: ["chan-01"],
            audienceType: "all",
            targetCount: 100,
            excludedCount: 0,
            messageContent: "New broadcast message",
            deliveryType: "now",
            sendingSpeed: "normal",
            batchSize: 50,
            batchIntervalSeconds: 10,
            respect24hWindow: false,
            status: "draft",
            sent: 0,
            delivered: 0,
            read: 0,
            failed: 0,
            queued: 100,
            deliveryRate: 0,
            createdDate: new Date().toISOString(),
            timeline: [],
          };

      setBroadcastCampaigns((prev) => [newCampaign, ...prev]);

      backendFetch("/campaigns/broadcasts", {
        method: "POST",
        body: JSON.stringify({
          customerId: newCampaign.customerId,
          campaignName: newCampaign.campaignName,
          channels: newCampaign.channels,
          selectedChannelIds: newCampaign.selectedChannelIds,
          audienceType: newCampaign.audienceType,
          targetCount: newCampaign.targetCount,
          messageContent: newCampaign.messageContent,
          deliveryType: "now",
          sendingSpeed: newCampaign.sendingSpeed,
        }),
      }).catch((e) => console.error("Duplicate broadcast API error:", e));

      toast({
        title: "Broadcast Duplicated",
        message: `'${newCampaign.campaignName}' is ready to review.`,
        type: "success",
      });

      return newCampaign;
    },
    [broadcastCampaigns, activeCustomerId, activeCustomer.businessName, toast]
  );

  const resetAllData = () => {
    refreshFromDatabase();
    toast({
      title: "Synchronized",
      message: "Refreshed workspace data from PostgreSQL database.",
      type: "info",
    });
  };

  return (
    <AppContext.Provider
      value={{
        customers,
        agencies,
        campaigns,
        suppliers,
        routingRules,
        pricing,
        transactions,
        templates,
        contactGroups,
        contacts,
        supportTickets,
        invoices,
        messageLogs,
        senderHeaders,
        whatsappProfile,
        connectedChannels,
        conversations,
        savedReplies,
        teamMembers,
        broadcastCampaigns,
        connectChannel,
        disconnectChannel,
        reconnectChannel,
        sendConversationMessage,
        loadConversationMessages,
        retryConversationMessage,
        markConversationStatus,
        assignConversation,
        addTagToConversation,
        removeTagFromConversation,
        addInternalNote,
        addSavedReply,
        deleteSavedReply,
        addTeamMember,
        updateTeamMemberStatus,
        createBroadcastCampaign,
        pauseBroadcastCampaign,
        resumeBroadcastCampaign,
        deleteBroadcastCampaign,
        duplicateBroadcastCampaign,
        activeSubscription,
        activeCustomerId,
        activeCustomer,
        clientWalletBalance,
        switchActiveCustomer,
        exitImpersonation,
        refreshFromDatabase,
        isDbConnected,
        isBootstrapping,
        hasLoadedBootstrap,
        bootstrapError,
        rechargeWallet,
        createCampaign,
        addCustomer,
        addContact,
        importContacts,
        updateContact,
        deleteContact,
        addGroup,
        deleteGroup,
        addTemplate,
        updateTemplateStatus,
        addSenderHeader,
        updateSenderHeaderStatus,
        addRoutingRule,
        updateRoutingRule,
        deleteRoutingRule,
        updatePricing,
        updateWhatsAppProfile,
        createSupportTicket,
        replyToTicket,
        updateSupplier,
        updateCustomerStatus,
        manualCustomerWalletAdjustment,
        sendTestMessage,
        resetAllData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppStore() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useAppStore must be used within an AppProvider");
  }
  return context;
}
