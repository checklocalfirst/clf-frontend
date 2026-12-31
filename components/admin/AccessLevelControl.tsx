"use client";

import { useState } from "react";
import { useToken } from "@/lib/auth";
import { ApiError } from "@/lib/api";
import { setAdminUserAccess, type AccessLevel } from "@/lib/admin/users";
import { useToast } from "@/components/dashboard/ToastProvider";

const LEVELS: { value: AccessLevel; label: string; about: string }[] = [
  { value: "user", label: "Member", about: "An ordinary account: favorites and their membership." },
  { value: "team", label: "Team", about: "Staff and interns: the team pages only. No owners' private details, no money." },
  { value: "admin", label: "Admin", about: "Everything, including users, money and the live site." },
];

/**
 * Lets an admin choose what part of the website someone can use. Business owner accounts
 * don't get this (the page doesn't show it), because they'd lose their business dashboard.
 */
export default function AccessLevelControl({
  userId,
  current,
  onChanged,
}: {
  userId: string;
  current: AccessLevel;
  onChanged: () => void;
}) {
  const token = useToken();
  const toast = useToast();
  const [choice, setChoice] = useState<AccessLevel>(current);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const about = LEVELS.find((level) => level.value === choice)?.about;

  async function save() {
    if (!token) return;
    setSaving(true);
    setProblem(null);
    try {
      await setAdminUserAccess(token, userId, choice);
      toast.success("Access saved.");
      onChanged();
    } catch (error) {
      setProblem(error instanceof ApiError ? error.message : "That didn't save. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-col gap-2 border-t border-[#dbe0d9] pt-4">
      <label htmlFor="access-level" className="font-display font-bold text-[14px] text-[#423926]">
        Access
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <select
          id="access-level"
          value={choice}
          onChange={(event) => setChoice(event.target.value as AccessLevel)}
          className="border border-[#dbe0d9] rounded-[8px] px-3 py-2 font-body text-[14px] text-[#423926] bg-white"
        >
          {LEVELS.map((level) => (
            <option key={level.value} value={level.value}>
              {level.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={save}
          disabled={saving || choice === current}
          className="bg-[#2c4a34] text-white rounded-[8px] px-5 py-[10px] font-display font-bold text-[13px] uppercase hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 disabled:cursor-default"
        >
          {saving ? "Saving…" : "Save access"}
        </button>
      </div>
      {about && <p className="font-body text-[13px] text-[#596155]">{about}</p>}
      {problem && (
        <p role="alert" className="font-body text-[13px] text-red-600">
          {problem}
        </p>
      )}
    </div>
  );
}
