// ============================================================
// Role Utilities
// ============================================================

interface RoleItem {
  id: string | number;
  name: string;
}

/**
 * Resolves the backend role ID for a given user type.
 * Fallbacks to standard IDs if not found in the dynamic roles list.
 */
export const resolveRoleId = (
  userType: string,
  userRoles: RoleItem[] = []
): string => {
  const roleMap: Record<string, string> = {
    student: "student",
    teacher: "teacher",
    parent: "parent",
  };

  const roleName = roleMap[userType] ?? userType;
  const found = userRoles.find((r) => r.name === roleName);

  if (!found) {
    if (userType === "teacher") return "2";
    if (userType === "parent") return "5";
    return "1"; // Default to student
  }

  return String(found.id);
};

const ROLE_LABELS_BY_ID: Record<number, { ar: string; en: string }> = {
  1: { ar: "طالب", en: "Student" },
  2: { ar: "معلم", en: "Teacher" },
  3: { ar: "ابن", en: "Child" },
  4: { ar: "مديرة", en: "Admin" },
  5: { ar: "ولي أمر", en: "Parent" },
};

function normalizeArabicText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ");
}

const ROLE_LABELS_BY_NAME: Record<string, { ar: string; en: string }> = {
  student: ROLE_LABELS_BY_ID[1],
  "طالب": ROLE_LABELS_BY_ID[1],
  "طالبه": ROLE_LABELS_BY_ID[1],
  teacher: ROLE_LABELS_BY_ID[2],
  "معلم": ROLE_LABELS_BY_ID[2],
  "معلمه": ROLE_LABELS_BY_ID[2],
  son: ROLE_LABELS_BY_ID[3],
  child: ROLE_LABELS_BY_ID[3],
  "ابن": ROLE_LABELS_BY_ID[3],
  "طفل": ROLE_LABELS_BY_ID[3],
  admin: ROLE_LABELS_BY_ID[4],
  manager: ROLE_LABELS_BY_ID[4],
  principal: ROLE_LABELS_BY_ID[4],
  director: ROLE_LABELS_BY_ID[4],
  "مدير": { ar: "مدير", en: "Admin" },
  "مديره": ROLE_LABELS_BY_ID[4],
  "ادمن": ROLE_LABELS_BY_ID[4],
  parent: ROLE_LABELS_BY_ID[5],
  "ولي امر": ROLE_LABELS_BY_ID[5],
};

/**
 * Returns a localized display label for a role returned by the API.
 * Falls back to the raw role name when no translation matches.
 */
export function formatRoleLabel(
  role: { id?: string | number; name?: string | null },
  locale: string
): string {
  const lang = locale === "ar" ? "ar" : "en";
  const numericId = role.id !== undefined && role.id !== "" ? Number(role.id) : NaN;

  if (!Number.isNaN(numericId) && ROLE_LABELS_BY_ID[numericId]) {
    // Keep Arabic wording from API when available so exact gender/spelling is preserved
    if (lang === "ar" && role.name?.trim()) return role.name.trim();
    return ROLE_LABELS_BY_ID[numericId][lang];
  }

  const rawName = role.name?.trim() ?? "";
  if (!rawName) return "";

  const matched = ROLE_LABELS_BY_NAME[normalizeArabicText(rawName)];
  if (matched) {
    return lang === "ar" ? rawName : matched.en;
  }

  return rawName;
}
