"use client";

import Banner from "@/components/admin/look/Banner";
import { use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useToken } from "@/lib/auth";
import { useApiResource } from "@/lib/useApiResource";
import { getAdminUser, deleteAdminUser } from "@/lib/admin/users";
import { useConfirm } from "@/components/dashboard/ConfirmDialog";
import { useToast } from "@/components/dashboard/ToastProvider";
import UserDetails from "@/components/admin/UserDetails";
import AccessLevelControl from "@/components/admin/AccessLevelControl";

export default function AdminUserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const token = useToken();
  const router = useRouter();
  const toast = useToast();
  const confirm = useConfirm();

  const { data: user, loading, error, refetch } = useApiResource((t) => getAdminUser(t, id), [id]);

  function handleDelete() {
    confirm.ask({
      title: "Delete this user?",
      body: "This permanently removes their account and login. This can't be undone.",
      confirmLabel: "Delete user",
      onConfirm: async () => {
        if (!token) return;
        await deleteAdminUser(token, id);
        toast.success("User deleted.");
        router.push("/admin/users");
      },
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/admin/users"
        className="font-body text-[13px] text-[#b7a78c] hover:text-[#423926] transition-colors w-fit"
      >
        ← Back to People
      </Link>

      {loading && <p className="font-body text-[14px] text-[#596155]">Loading…</p>}
      {error && <p className="font-body text-[14px] text-red-600">{error}</p>}

      {user && (
        <>
          <Banner compact title={`${user.first_name ?? ""} ${user.last_name ?? ""}`.trim() || "No name yet"} script="One of our neighbors." />
          <div className="bg-white border border-[#dbe0d9] rounded-[16px] p-6 md:p-8 flex flex-col gap-4 max-w-[640px]">
            <UserDetails user={user} />
            {user.account_type !== "business" && (
              <AccessLevelControl key={user.account_type} userId={user.user_id} current={user.account_type} onChanged={refetch} />
            )}
            <button
              type="button"
              onClick={handleDelete}
              className="self-start border border-red-300 text-red-600 rounded-[8px] px-5 py-[10px] font-display font-bold text-[13px] uppercase hover:bg-red-50 transition-colors cursor-pointer"
            >
              Delete user
            </button>
          </div>
        </>
      )}

      {confirm.dialog}
    </div>
  );
}
