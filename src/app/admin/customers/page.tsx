"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AdminLayout } from "@/components/admin/AdminLayout";
import { useAppStore } from "@/lib/store";
import { useToast } from "@/components/ui/ToastContext";
import { formatINR, formatNumber, formatDate, formatIndianMobile } from "@/lib/utils";
import { DataTable, Column } from "@/components/shared/DataTable";
import { SelectFilter } from "@/components/shared/FilterControls";
import { useServerTable } from "@/hooks/useServerTable";
import { StatusBadge } from "@/components/shared/StatusBadge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { billingApi, type PlanDto } from "@/lib/billing-api";
import { Customer } from "@/types";
import {
  Users,
  UserPlus,
  Eye,
  EyeOff,
  Wallet,
  CheckCircle2,
  XCircle,
  LogIn,
  Lock,
  KeyRound,
  Sparkles,
  Copy,
  Check,
  Building2,
  CreditCard,
  AlertCircle,
} from "lucide-react";

export default function AdminCustomersPage() {
  const router = useRouter();
  const { customers, updateCustomerStatus, manualCustomerWalletAdjustment, switchActiveCustomer, addCustomer } =
    useAppStore();
  const { toast } = useToast();

  const customersTable = useServerTable<Customer>({
    endpoint: "/customers",
    defaultSortBy: "createdAt",
    defaultSortOrder: "desc",
    defaultLimit: 10,
    initialFilters: { category: "all", status: "all" },
  });

  const categoryFilter = customersTable.filters.category || "all";
  const statusFilter = customersTable.filters.status || "all";

  // Wallet adjustment modal
  const [walletCust, setWalletCust] = useState<Customer | null>(null);
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustType, setAdjustType] = useState<"credit" | "debit">("credit");
  const [adjustNote, setAdjustNote] = useState("");

  // Onboard Customer modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [availablePlans, setAvailablePlans] = useState<PlanDto[]>([]);
  const [newCust, setNewCust] = useState({
    businessName: "",
    ownerName: "",
    email: "",
    mobile: "",
    password: "",
    businessCategory: "Retail & Apparel",
    city: "Mumbai",
    state: "Maharashtra",
    gstin: "",
    planKey: "starter",
    billingInterval: "MONTHLY" as "MONTHLY" | "ANNUAL" | "CUSTOM",
    subscriptionMode: "TRIAL" as "TRIAL" | "ACTIVE" | "COMPLIMENTARY",
    initialWallet: "0",
  });

  React.useEffect(() => {
    billingApi.adminListPlans().then((res) => {
      if (res.success && Array.isArray(res.data)) {
        setAvailablePlans(res.data.filter((p) => p.status !== "ARCHIVED"));
      }
    });
  }, []);

  // Success credentials modal
  const [createdCredentials, setCreatedCredentials] = useState<{
    businessName: string;
    ownerName: string;
    email: string;
    password: string;
    mobile: string;
    loginUrl: string;
    id: string;
    walletBalance: number;
  } | null>(null);
  const [hasCopiedCreds, setHasCopiedCreds] = useState(false);

  const [statusTarget, setStatusTarget] = useState<{
    cust: Customer;
    nextStatus: "active" | "suspended";
  } | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const handleToggleStatus = (cust: Customer) => {
    const nextStatus = cust.accountStatus === "active" ? "suspended" : "active";
    setStatusError(null);
    setStatusTarget({ cust, nextStatus });
  };

  const confirmToggleStatus = async () => {
    if (!statusTarget || statusLoading) return;
    setStatusLoading(true);
    setStatusError(null);
    try {
      const res = await updateCustomerStatus(statusTarget.cust.id, statusTarget.nextStatus);
      if (res.success) {
        setStatusTarget(null);
        await customersTable.refetch();
      } else {
        setStatusError(res.error || "Unable to update customer status. Please try again.");
      }
    } finally {
      setStatusLoading(false);
    }
  };

  const handleLoginAsCustomer = (cust: Customer) => {
    switchActiveCustomer(cust.id);
    toast({
      title: "Workspace Activated",
      message: `Impersonating ${cust.businessName}. Redirecting to client dashboard...`,
      type: "success",
    });
    router.push("/dashboard");
  };

  const handleGeneratePassword = () => {
    const prefixes = ["Biz", "Market", "Growth", "Noxira", "Client", "Store"];
    const randomPrefix = prefixes[Math.floor(Math.random() * prefixes.length)];
    const randomDigits = Math.floor(1000 + Math.random() * 9000);
    const generated = `${randomPrefix}@${randomDigits}`;
    setNewCust((prev) => ({ ...prev, password: generated }));
    toast({
      title: "Strong Password Generated",
      message: `Assigned: ${generated}`,
      type: "info",
    });
  };

  const handleCreateCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCust.businessName || !newCust.ownerName || !newCust.email || !newCust.mobile) {
      setCreateError("Please fill all required business, owner, email, and mobile fields.");
      toast({ title: "Missing Fields", message: "Please fill all required fields", type: "error" });
      return;
    }

    setIsSubmitting(true);
    setCreateError(null);
    const passwordToUse = newCust.password.trim() || `Client@${Math.floor(1000 + Math.random() * 9000)}`;

    try {
      const res = await addCustomer({
        businessName: newCust.businessName.trim(),
        ownerName: newCust.ownerName.trim(),
        email: newCust.email.trim(),
        mobile: newCust.mobile.trim(),
        password: passwordToUse,
        businessCategory: newCust.businessCategory,
        city: newCust.city.trim() || "Mumbai",
        state: newCust.state.trim() || "Maharashtra",
        gstin: newCust.gstin.trim() || undefined,
        dltEntityId: `17011${Math.floor(1000000000 + Math.random() * 9000000000)}`,
        walletBalance: parseFloat(newCust.initialWallet) || 0,
        initialWallet: parseFloat(newCust.initialWallet) || 0,
        planKey: newCust.planKey,
        billingInterval: newCust.billingInterval,
        subscriptionMode: newCust.subscriptionMode,
        accountStatus: "active",
      });

      if (!res.success || !res.customer?.id || !res.credentials?.verifiedReady) {
        setCreateError(res.error || "Unable to provision customer workspace. Please check details and retry.");
        return;
      }

      setShowAddModal(false);
      setTimeout(() => customersTable.refetch(), 300);

      // Pop up the credentials card only after backend DB & auth readiness verification
      setCreatedCredentials({
        businessName: newCust.businessName.trim(),
        ownerName: newCust.ownerName.trim(),
        email: res.credentials.email,
        password: res.credentials.password,
        mobile: res.credentials.mobile,
        loginUrl: res.credentials.loginUrl || "/login",
        id: res.customer.id,
        walletBalance: res.customer.walletBalance,
      });

      setNewCust({
        businessName: "",
        ownerName: "",
        email: "",
        mobile: "",
        password: "",
        businessCategory: "Retail & Apparel",
        city: "Mumbai",
        state: "Maharashtra",
        gstin: "",
        planKey: "starter",
        billingInterval: "MONTHLY",
        subscriptionMode: "TRIAL",
        initialWallet: "0",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCredentials = () => {
    if (!createdCredentials) return;
    const origin = typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    const text = `🎉 Welcome to Noxira!

Your business workspace has been provisioned:
🏢 Business: ${createdCredentials.businessName}
👤 Account Owner: ${createdCredentials.ownerName}
🌐 Client Portal: ${origin}/login
📧 Login Email: ${createdCredentials.email}
📱 Login Mobile: ${formatIndianMobile(createdCredentials.mobile)}
🔑 Temporary Password: ${createdCredentials.password}
💰 Initial Wallet Balance: ₹${createdCredentials.walletBalance.toFixed(2)}

Please sign in and connect your messaging channels.`;

    navigator.clipboard.writeText(text);
    setHasCopiedCreds(true);
    setTimeout(() => setHasCopiedCreds(false), 2500);
    toast({
      title: "Credentials Copied!",
      message: "Ready to share with the customer via WhatsApp or Email.",
      type: "success",
    });
  };

  const handleApplyWalletAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!walletCust) return;
    const amt = parseFloat(adjustAmount);
    if (!amt || amt <= 0) {
      toast({ title: "Invalid Amount", message: "Enter valid adjustment amount", type: "error" });
      return;
    }

    manualCustomerWalletAdjustment(
      walletCust.id,
      amt,
      adjustType,
      adjustNote.trim() || "Admin Balance Adjustment"
    );
    setTimeout(() => customersTable.refetch(), 300);

    toast({
      title: `Wallet Adjusted (${adjustType.toUpperCase()})`,
      message: `${formatINR(amt)} ${
        adjustType === "credit" ? "credited to" : "debited from"
      } ${walletCust.businessName}.`,
      type: "success",
    });

    setWalletCust(null);
    setAdjustAmount("");
    setAdjustNote("");
  };

  const columns: Column<Customer>[] = [
    {
      header: "Customer & Owner",
      accessorKey: "businessName",
      sortable: true,
      sortKey: "businessName",
      className: "min-w-[220px]",
      cell: (row) => (
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-xs font-bold text-slate-700 dark:text-slate-200 shrink-0">
            {(row.businessName || "N").slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0">
            <Link
              href={`/admin/customers/${row.id}`}
              className="font-semibold text-sm text-slate-900 dark:text-white hover:text-blue-600 dark:hover:text-blue-400 hover:underline truncate block"
            >
              {row.businessName}
            </Link>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {row.ownerName} · {row.email}
            </div>
          </div>
        </div>
      ),
    },
    {
      header: "Contact & Category",
      accessorKey: "mobile",
      className: "whitespace-nowrap",
      cell: (row) => (
        <div className="space-y-1">
          <div className="font-mono text-slate-800 dark:text-slate-200 text-xs">
            {formatIndianMobile(row.mobile)}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800/80 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700">
              {row.businessCategory}
            </span>
            <span className="text-[10px] text-slate-400 dark:text-slate-500">
              {row.city}
            </span>
          </div>
        </div>
      ),
    },
    {
      header: "Wallet",
      accessorKey: "walletBalance",
      sortable: true,
      sortKey: "walletBalance",
      className: "whitespace-nowrap",
      cell: (row) => (
        <div className="flex items-center gap-1.5">
          <span className="font-semibold tabular-nums text-slate-900 dark:text-white">
            {formatINR(row.walletBalance)}
          </span>
          <button
            type="button"
            onClick={() => setWalletCust(row)}
            className="p-1 rounded-md text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-slate-800 transition-colors"
            title="Adjust Wallet Balance"
            aria-label={`Adjust wallet balance for ${row.businessName}`}
          >
            <Wallet className="w-3.5 h-3.5" />
          </button>
        </div>
      ),
    },
    {
      header: "Messages",
      accessorKey: "totalMessages",
      sortable: true,
      sortKey: "totalMessages",
      className: "whitespace-nowrap",
      cell: (row) => (
        <span className="font-medium tabular-nums text-slate-700 dark:text-slate-300">
          {formatNumber(row.totalMessages)}
        </span>
      ),
    },
    {
      header: "Status",
      accessorKey: "registrationDate",
      sortable: true,
      sortKey: "createdAt",
      className: "whitespace-nowrap",
      cell: (row) => (
        <div className="space-y-1">
          <StatusBadge status={row.accountStatus} />
          <div className="text-[10px] text-slate-400 dark:text-slate-500">
            Joined {formatDate(row.registrationDate, false)}
          </div>
        </div>
      ),
    },
    {
      header: "Actions",
      className: "text-right whitespace-nowrap",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1.5 whitespace-nowrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleLoginAsCustomer(row)}
            className="h-7 px-2.5 text-[11px] bg-amber-50/80 hover:bg-amber-100/90 text-amber-900 border-amber-300/80 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-700/60 dark:hover:bg-amber-900/50 font-medium gap-1 whitespace-nowrap shrink-0 shadow-none transition-colors"
            title="Open workspace as this customer"
          >
            <LogIn className="w-3 h-3 text-amber-700 dark:text-amber-400 shrink-0" />
            <span>Workspace</span>
          </Button>

          <Link href={`/admin/customers/${row.id}`} className="inline-flex shrink-0">
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2.5 text-[11px] text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 gap-1 whitespace-nowrap shrink-0 shadow-none transition-colors"
            >
              <Eye className="w-3 h-3 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>View</span>
            </Button>
          </Link>

          <Button
            variant="outline"
            size="sm"
            onClick={() => handleToggleStatus(row)}
            className={`h-7 px-2.5 text-[11px] font-medium gap-1 whitespace-nowrap shrink-0 shadow-none transition-colors ${
              row.accountStatus === "active"
                ? "border-rose-200 dark:border-rose-800/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 hover:border-rose-300 dark:hover:border-rose-700"
                : "border-emerald-200 dark:border-emerald-800/60 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:border-emerald-300 dark:hover:border-emerald-700"
            }`}
            title={row.accountStatus === "active" ? "Suspend Customer Account" : "Activate Customer Account"}
          >
            {row.accountStatus === "active" ? (
              <XCircle className="w-3 h-3 text-rose-500 dark:text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-3 h-3 text-emerald-500 dark:text-emerald-400 shrink-0" />
            )}
            <span>{row.accountStatus === "active" ? "Suspend" : "Activate"}</span>
          </Button>
        </div>
      ),
    },
  ];

  return (
    <AdminLayout>
      {/* Page header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            Customer Directory
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Manage customer workspaces, owner accounts, prepaid wallet balances, and account status
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            onClick={() => {
              setCreateError(null);
              setShowAddModal(true);
            }}
            size="sm"
          >
            <UserPlus className="w-3.5 h-3.5 mr-1.5" />
            Onboard New Customer
          </Button>
        </div>
      </div>

      <DataTable
        data={customersTable.data}
        columns={columns}
        searchPlaceholder="Search customer, business, mobile..."
        tableClassName="w-full"
        pagination={customersTable.pagination}
        onPageChange={customersTable.setPage}
        onPageSizeChange={customersTable.setLimit}
        searchValue={customersTable.search}
        onSearchChange={customersTable.setSearch}
        sortBy={customersTable.sortBy}
        sortOrder={customersTable.sortOrder}
        onSortChange={customersTable.toggleSort}
        isLoading={customersTable.isLoading}
        loadingText="Loading customer directory..."
        error={customersTable.error}
        onRetry={customersTable.refetch}
        onClearAllFilters={customersTable.clearFilters}
        activeFilterChips={[
          ...(categoryFilter !== "all"
            ? [{ key: "category", label: `Category: ${categoryFilter}`, onRemove: () => customersTable.setFilter("category", "all") }]
            : []),
          ...(statusFilter !== "all"
            ? [{ key: "status", label: `Status: ${statusFilter}`, onRemove: () => customersTable.setFilter("status", "all") }]
            : []),
        ]}
        filters={
          <div className="flex flex-wrap items-center gap-2">
            <SelectFilter
              value={categoryFilter}
              onChange={(val) => customersTable.setFilter("category", val)}
              searchable
              ariaLabel="Category filter"
              options={[
                { value: "all", label: "All Categories" },
                { value: "E-Commerce & Retail", label: "E-Commerce & Retail" },
                { value: "Retail & Apparel", label: "Retail & Apparel" },
                { value: "Consumer Electronics", label: "Consumer Electronics" },
                { value: "Education & Coaching", label: "Education & Coaching" },
                { value: "Hospitality & Dining", label: "Hospitality & Dining" },
                { value: "Real Estate", label: "Real Estate" },
                { value: "Digital Marketing Agency", label: "Digital Marketing Agency" },
                { value: "Healthcare & Labs", label: "Healthcare & Labs" },
                { value: "F&B & Retail", label: "F&B & Retail" },
              ]}
            />

            <SelectFilter
              value={statusFilter}
              onChange={(val) => customersTable.setFilter("status", val)}
              ariaLabel="Account status filter"
              options={[
                { value: "all", label: "All Status" },
                { value: "active", label: "Active Only" },
                { value: "suspended", label: "Suspended Only" },
              ]}
            />
          </div>
        }
      />

      {/* Onboard Customer Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => {
          if (!isSubmitting) setShowAddModal(false);
        }}
        size="lg"
        title="Onboard New Business Customer"
        description="Create a multi-tenant Noxira workspace with verified owner credentials, subscription plan, and initial wallet balance."
      >
        <form onSubmit={handleCreateCustomer} className="space-y-5 text-xs">
          {/* Section 1: Business & Owner Details */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-slate-900/40 p-4 space-y-3.5">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
              <Building2 className="w-3.5 h-3.5" />
              <span>Business &amp; Owner Details</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Business / Legal Name *
                </label>
                <Input
                  placeholder="e.g. Verma Retail Pvt. Ltd."
                  value={newCust.businessName}
                  disabled={isSubmitting}
                  onChange={(e) => setNewCust({ ...newCust, businessName: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Owner / Authorized Person *
                </label>
                <Input
                  placeholder="e.g. Vikram Verma"
                  value={newCust.ownerName}
                  disabled={isSubmitting}
                  onChange={(e) => setNewCust({ ...newCust, ownerName: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Login Email Address *
                </label>
                <Input
                  type="email"
                  placeholder="owner@business.com"
                  value={newCust.email}
                  disabled={isSubmitting}
                  onChange={(e) => setNewCust({ ...newCust, email: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Mobile Number (+91) *
                </label>
                <Input
                  type="tel"
                  placeholder="9812345678"
                  value={newCust.mobile}
                  disabled={isSubmitting}
                  onChange={(e) => setNewCust({ ...newCust, mobile: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Industry Category
                </label>
                <select
                  value={newCust.businessCategory}
                  disabled={isSubmitting}
                  onChange={(e) => setNewCust({ ...newCust, businessCategory: e.target.value })}
                  className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  <option value="Retail & Apparel">Retail &amp; Apparel</option>
                  <option value="E-Commerce & Retail">E-Commerce &amp; Retail</option>
                  <option value="Consumer Electronics">Consumer Electronics</option>
                  <option value="Education & Coaching">Education &amp; Coaching</option>
                  <option value="Hospitality & Dining">Hospitality &amp; Dining</option>
                  <option value="Real Estate">Real Estate</option>
                  <option value="Digital Marketing Agency">Digital Marketing Agency</option>
                  <option value="Healthcare & Labs">Healthcare &amp; Labs</option>
                  <option value="F&B & Retail">F&amp;B &amp; Retail</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  City
                </label>
                <Input
                  placeholder="Mumbai"
                  value={newCust.city}
                  disabled={isSubmitting}
                  onChange={(e) => setNewCust({ ...newCust, city: e.target.value })}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  State
                </label>
                <Input
                  placeholder="Maharashtra"
                  value={newCust.state}
                  disabled={isSubmitting}
                  onChange={(e) => setNewCust({ ...newCust, state: e.target.value })}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                GSTIN (Optional)
              </label>
              <Input
                placeholder="e.g. 27AABCU9603R1ZM"
                value={newCust.gstin}
                disabled={isSubmitting}
                onChange={(e) => setNewCust({ ...newCust, gstin: e.target.value })}
              />
            </div>
          </div>

          {/* Section 2: Client Portal Authentication Credentials */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700/70 bg-slate-50/80 dark:bg-slate-800/40 p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-800 dark:text-white">
                <KeyRound className="w-3.5 h-3.5 text-[#2563EB] shrink-0" />
                <span>Owner Login Credentials</span>
              </div>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleGeneratePassword}
                className="text-[11px] font-semibold text-[#2563EB] dark:text-blue-400 hover:underline inline-flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" />
                <span>Auto-Generate Password</span>
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Temporary Login Password
              </label>
              <div className="relative">
                <Input
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter password or click Auto-Generate"
                  value={newCust.password}
                  disabled={isSubmitting}
                  onChange={(e) => setNewCust({ ...newCust, password: e.target.value })}
                  leftIcon={<Lock className="w-3.5 h-3.5 text-slate-400" />}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 p-1"
                  tabIndex={-1}
                  title={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                The owner can sign in at <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">/login</span> using email or mobile. If left blank, a random secure password is generated automatically.
              </p>
            </div>
          </div>

          {/* Section 3: Subscription Plan & Initial Wallet */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-700/70 bg-slate-50/60 dark:bg-slate-900/50 p-4 space-y-3.5">
            <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#0D9488]">
              <CreditCard className="w-3.5 h-3.5" />
              <span>Subscription &amp; Initial Wallet</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Subscription Plan
                </label>
                <select
                  className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  value={newCust.planKey}
                  disabled={isSubmitting}
                  onChange={(e) => setNewCust({ ...newCust, planKey: e.target.value })}
                >
                  {availablePlans.length > 0 ? (
                    availablePlans.map((p) => (
                      <option key={p.key} value={p.key}>
                        {p.name}
                      </option>
                    ))
                  ) : (
                    <>
                      <option value="starter">Starter</option>
                      <option value="growth">Growth</option>
                      <option value="professional">Professional</option>
                      <option value="business">Business</option>
                      <option value="enterprise">Enterprise</option>
                    </>
                  )}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Billing Cycle
                </label>
                <select
                  className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  value={newCust.billingInterval}
                  disabled={isSubmitting}
                  onChange={(e) => setNewCust({ ...newCust, billingInterval: e.target.value as any })}
                >
                  <option value="MONTHLY">Monthly</option>
                  <option value="ANNUAL">Annual</option>
                  <option value="CUSTOM">Custom Contract</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Activation Mode
                </label>
                <select
                  className="w-full h-9 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white px-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  value={newCust.subscriptionMode}
                  disabled={isSubmitting}
                  onChange={(e) => setNewCust({ ...newCust, subscriptionMode: e.target.value as any })}
                >
                  <option value="TRIAL">Free Trial</option>
                  <option value="ACTIVE">Active (Paid)</option>
                  <option value="COMPLIMENTARY">Complimentary (₹0)</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Initial Communication Wallet Credit (₹)
                </label>
                <div className="flex items-center gap-1">
                  {["0", "500", "1000", "5000"].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => setNewCust({ ...newCust, initialWallet: amt })}
                      className={`px-2 py-0.5 rounded border text-[10px] font-semibold transition-colors ${
                        newCust.initialWallet === amt
                          ? "bg-[#2563EB] text-white border-[#2563EB]"
                          : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      ₹{Number(amt).toLocaleString("en-IN")}
                    </button>
                  ))}
                </div>
              </div>
              <Input
                type="number"
                min={0}
                placeholder="0"
                value={newCust.initialWallet}
                disabled={isSubmitting}
                onChange={(e) => setNewCust({ ...newCust, initialWallet: e.target.value })}
                leftIcon={<span className="text-xs font-bold text-slate-500">₹</span>}
              />
            </div>
          </div>

          {createError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 dark:border-rose-800/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
              <span>{createError}</span>
            </div>
          )}

          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              type="button"
              disabled={isSubmitting}
              onClick={() => setShowAddModal(false)}
              className="border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={isSubmitting}
              disabled={isSubmitting}
              className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5 font-semibold"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Onboard &amp; Provision Account</span>
            </Button>
          </div>
        </form>
      </Modal>

      {/* Onboarding Success & Credentials Card Modal */}
      <Modal
        isOpen={!!createdCredentials}
        onClose={() => setCreatedCredentials(null)}
        size="md"
        title="Customer Provisioned & Credentials Ready"
        description="Login credentials have been created in the database and are ready to be shared with the client."
      >
        {createdCredentials && (
          <div className="space-y-4 text-xs">
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/80 rounded-xl p-3.5 flex items-start gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="font-bold text-emerald-950 dark:text-emerald-200 text-sm">
                  {createdCredentials.businessName} is Active!
                </h4>
                <p className="text-emerald-800 dark:text-emerald-300 text-xs mt-0.5">
                  Authorized Owner: <span className="font-semibold">{createdCredentials.ownerName}</span> • Initial Balance: <span className="font-semibold">{formatINR(createdCredentials.walletBalance)}</span>
                </p>
              </div>
            </div>

            <div className="bg-slate-900 text-slate-100 rounded-xl p-4 space-y-3 font-mono text-xs border border-slate-800">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <span className="text-slate-400 font-sans text-[11px] uppercase tracking-wider font-semibold">
                  Client Portal Access
                </span>
                <span className="bg-emerald-950 text-emerald-400 border border-emerald-800/80 px-2 py-0.5 rounded text-[10px] font-sans font-semibold">
                  Active in DB
                </span>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Portal URL:</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-slate-200 select-all font-semibold">
                      {typeof window !== "undefined" ? `${window.location.origin}/login` : "http://localhost:3000/login"}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const url = typeof window !== "undefined" ? `${window.location.origin}/login` : "http://localhost:3000/login";
                        navigator.clipboard.writeText(url);
                        toast({ title: "Copied", message: "Portal URL copied", type: "success" });
                      }}
                      className="p-1 text-slate-400 hover:text-white"
                      title="Copy URL"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Login Email:</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-amber-400 select-all font-semibold">{createdCredentials.email}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(createdCredentials.email);
                        toast({ title: "Copied", message: "Email copied", type: "success" });
                      }}
                      className="p-1 text-slate-400 hover:text-white"
                      title="Copy Email"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-slate-400">Login Mobile:</span>
                  <span className="text-slate-200 select-all font-semibold">
                    {formatIndianMobile(createdCredentials.mobile)}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                  <span className="text-slate-400">Password:</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-emerald-400 font-bold select-all text-sm tracking-wider">
                      {createdCredentials.password}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(createdCredentials.password);
                        toast({ title: "Copied", message: "Password copied", type: "success" });
                      }}
                      className="p-1 text-slate-400 hover:text-white"
                      title="Copy Password"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyCredentials}
                className="gap-1.5 text-xs font-semibold border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300"
              >
                {hasCopiedCreds ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Copied Welcome Msg!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" />
                    <span>Copy Full Welcome Message</span>
                  </>
                )}
              </Button>

              <div className="flex items-center gap-2 justify-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setCreatedCredentials(null)}
                  className="text-xs border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
                >
                  Close
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    switchActiveCustomer(createdCredentials.id);
                    setCreatedCredentials(null);
                    router.push("/dashboard");
                  }}
                  className="bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/40 dark:hover:bg-amber-900/50 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700/60 font-semibold gap-1.5"
                >
                  <LogIn className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                  <span>Login as Client Now</span>
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Manual Wallet Adjustment Modal */}
      <Modal
        isOpen={!!walletCust}
        onClose={() => setWalletCust(null)}
        size="sm"
        title="Manual Wallet Adjustment"
        description={`Customer: ${walletCust?.businessName} (${formatINR(
          walletCust?.walletBalance || 0
        )})`}
      >
        <form onSubmit={handleApplyWalletAdjustment} className="space-y-4 text-xs">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Adjustment Type
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setAdjustType("credit")}
                className={`py-2 px-3 rounded-lg border font-semibold transition-all ${
                  adjustType === "credit"
                    ? "bg-emerald-600 text-white border-emerald-600"
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700"
                }`}
              >
                + Credit Balance
              </button>
              <button
                type="button"
                onClick={() => setAdjustType("debit")}
                className={`py-2 px-3 rounded-lg border font-semibold transition-all ${
                  adjustType === "debit"
                    ? "bg-rose-600 text-white border-rose-600"
                    : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700"
                }`}
              >
                - Debit Balance
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Amount (INR) *
            </label>
            <Input
              type="number"
              placeholder="e.g. 500"
              value={adjustAmount}
              onChange={(e) => setAdjustAmount(e.target.value)}
              leftIcon={<span className="text-xs font-bold text-slate-500">₹</span>}
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Audit Note / Reference *
            </label>
            <Input
              placeholder="e.g. DLT registration refund or promo voucher"
              value={adjustNote}
              onChange={(e) => setAdjustNote(e.target.value)}
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            <Button
              variant="outline"
              type="button"
              onClick={() => setWalletCust(null)}
              className="border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300"
            >
              Cancel
            </Button>
            <Button type="submit" className="bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white">
              Apply Adjustment
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!statusTarget}
        onClose={() => setStatusTarget(null)}
        onConfirm={confirmToggleStatus}
        isLoading={statusLoading}
        error={statusError}
        variant={statusTarget?.nextStatus === "suspended" ? "destructive" : "warning"}
        title={
          statusTarget?.nextStatus === "suspended"
            ? "Suspend Customer Account?"
            : "Activate Customer Account?"
        }
        description={
          statusTarget
            ? statusTarget.nextStatus === "suspended"
              ? `Are you sure you want to suspend ${statusTarget.cust.businessName} (${statusTarget.cust.email})?`
              : `Are you sure you want to reactivate ${statusTarget.cust.businessName} (${statusTarget.cust.email})?`
            : ""
        }
        consequence={
          statusTarget?.nextStatus === "suspended"
            ? "The customer owner and workspace team members will be blocked from logging in and active sessions will be revoked immediately."
            : "The customer owner and workspace team members will regain login access according to their workspace permissions."
        }
        confirmText={
          statusTarget?.nextStatus === "suspended" ? "Suspend Customer" : "Activate Customer"
        }
      />
    </AdminLayout>
  );
}
