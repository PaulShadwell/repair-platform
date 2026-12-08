import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Save, Power, KeyRound, Trash2, Pencil, X, Check } from "lucide-react";
import { api } from "../api";
import { useAppContext, ROLE_OPTIONS } from "../context/AppContext";
import { FormField } from "../components/FormField";
import { Spinner } from "../components/Spinner";
import type { UserRoleKey } from "../types";

export function ManageRepairers() {
  const { t } = useTranslation();
  const {
    repairers,
    newRepairer,
    setNewRepairer,
    roleDrafts,
    toggleDraftRole,
    busyActions,
    createRepairer,
    saveUserRoles,
    setRepairerStatus,
    resetRepairerPassword,
    deleteUser,
    adminTab,
    setAdminTab,
    loadRepairers,
    showToast,
    isAdmin,
  } = useAppContext();

  // Only admins may grant the ADMIN role or touch an admin (break-glass) account; the API enforces this too
  const isLocked = (target: { roles: UserRoleKey[] }) => !isAdmin && target.roles.includes("ADMIN");
  const grantableRoles = isAdmin ? ROLE_OPTIONS : ROLE_OPTIONS.filter((role) => role !== "ADMIN");

  // Inline editing of a user's name and recovery email (admin).
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState({ fullName: "", recoveryEmail: "" });
  const [savingProfile, setSavingProfile] = useState(false);

  const startEdit = useCallback((user: { id: string; fullName: string; recoveryEmail?: string | null }) => {
    setEditingId(user.id);
    setEditDraft({ fullName: user.fullName, recoveryEmail: user.recoveryEmail ?? "" });
  }, []);

  const saveProfile = useCallback(async () => {
    if (!editingId) return;
    const fullName = editDraft.fullName.trim();
    const recoveryEmail = editDraft.recoveryEmail.trim();
    if (fullName.length < 2) {
      showToast(t("fieldRequired"), "error");
      return;
    }
    if (recoveryEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recoveryEmail)) {
      showToast(t("invalidEmailAddress"), "error");
      return;
    }
    setSavingProfile(true);
    try {
      await api.patch(`/users/${editingId}/profile`, { fullName, recoveryEmail });
      await loadRepairers();
      setEditingId(null);
      showToast(t("userProfileUpdated"));
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      showToast(status === 409 ? t("recoveryEmailInUse") : t("userProfileUpdateFailed"), "error");
    } finally {
      setSavingProfile(false);
    }
  }, [editingId, editDraft, loadRepairers, showToast, t]);

  const [addUserErrors, setAddUserErrors] = useState<Record<string, string>>({});
  const [addUserTouched, setAddUserTouched] = useState<Record<string, boolean>>({});

  const validateAddUserField = useCallback(
    (field: string, value: string): string => {
      if (["username", "fullName", "password"].includes(field) && !value.trim()) {
        return t("fieldRequired");
      }
      return "";
    },
    [t],
  );

  const handleAddUserBlur = useCallback(
    (field: string) => {
      setAddUserTouched((prev) => ({ ...prev, [field]: true }));
      const value = (newRepairer as Record<string, string>)[field] ?? "";
      const error = validateAddUserField(field, value);
      setAddUserErrors((prev) => ({ ...prev, [field]: error }));
    },
    [newRepairer, validateAddUserField],
  );

  const handleAddUserChange = useCallback(
    (field: string, value: string) => {
      setNewRepairer((prev) => ({ ...prev, [field]: value }));
      if (addUserTouched[field]) {
        const error = validateAddUserField(field, value);
        setAddUserErrors((prev) => ({ ...prev, [field]: error }));
      }
    },
    [setNewRepairer, addUserTouched, validateAddUserField],
  );

  const handleCreateUser = useCallback(() => {
    const requiredFields = ["username", "fullName", "password"];
    const newErrors: Record<string, string> = {};
    const newTouched: Record<string, boolean> = {};
    for (const field of requiredFields) {
      newTouched[field] = true;
      const value = (newRepairer as Record<string, string>)[field] ?? "";
      const error = validateAddUserField(field, value);
      if (error) newErrors[field] = error;
    }
    setAddUserTouched((prev) => ({ ...prev, ...newTouched }));
    setAddUserErrors((prev) => ({ ...prev, ...newErrors }));
    if (Object.values(newErrors).some(Boolean)) return;
    void createRepairer();
  }, [newRepairer, validateAddUserField, createRepairer]);

  // Show the "Add User" form
  if (adminTab === "addRepairer") {
    return (
      <div className="admin-tab-content">
        <h3>{t("addUser")}</h3>
        <form
          className="add-user-grid"
          autoComplete="off"
          onSubmit={(event) => {
            event.preventDefault();
            if (busyActions.createUser) return;
            handleCreateUser();
          }}
        >
          <FormField
            label={t("username")}
            required
            error={addUserTouched.username ? addUserErrors.username : undefined}
          >
            <input
              name="new-user-username"
              autoComplete="new-username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={newRepairer.username}
              onChange={(e) => handleAddUserChange("username", e.target.value)}
              onBlur={() => handleAddUserBlur("username")}
            />
          </FormField>
          <FormField
            label={t("fullName")}
            required
            error={addUserTouched.fullName ? addUserErrors.fullName : undefined}
          >
            <input
              name="new-user-fullname"
              autoComplete="off"
              value={newRepairer.fullName}
              onChange={(e) => handleAddUserChange("fullName", e.target.value)}
              onBlur={() => handleAddUserBlur("fullName")}
            />
          </FormField>
          <FormField
            label={t("password")}
            required
            error={addUserTouched.password ? addUserErrors.password : undefined}
          >
            <input
              name="new-user-password"
              type="password"
              autoComplete="new-password"
              value={newRepairer.password}
              onChange={(e) => handleAddUserChange("password", e.target.value)}
              onBlur={() => handleAddUserBlur("password")}
            />
          </FormField>
          <FormField label={t("role")}>
            <select
              name="new-user-role"
              autoComplete="off"
              value={newRepairer.role}
              onChange={(e) => setNewRepairer((prev) => ({ ...prev, role: e.target.value as UserRoleKey }))}
            >
              {grantableRoles.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </FormField>
        </form>
        <p className="field-help">{t("passwordHint")}</p>
        <button
          className="add-user-submit"
          type="button"
          disabled={busyActions.createUser}
          onClick={handleCreateUser}
        >
          {busyActions.createUser ? (
            <Spinner size={14} />
          ) : (
            <Plus size={14} />
          )}{" "}
          {busyActions.createUser ? t("loadingAddUser") : t("addUser")}
        </button>
      </div>
    );
  }

  // Show the "Manage Users" table
  return (
    <div className="admin-tab-content">
      <div className="admin-tab-header">
        <h3>{t("manageUsers")}</h3>
        <button onClick={() => setAdminTab("addRepairer")}>{t("addUser")}</button>
      </div>
      <table className="repairs-table">
        <thead>
          <tr>
            <th>{t("username")}</th>
            <th>{t("name")}</th>
            <th>{t("customerEmail")}</th>
            <th>{t("role")}</th>
            <th>{t("status")}</th>
            <th>{t("actions")}</th>
          </tr>
        </thead>
        <tbody>
          {repairers.map((repairer) => (
            <tr key={repairer.id}>
              <td>{repairer.username}</td>
              {editingId === repairer.id ? (
                <>
                  <td>
                    <input
                      aria-label={t("fullName")}
                      value={editDraft.fullName}
                      onChange={(e) => setEditDraft((d) => ({ ...d, fullName: e.target.value }))}
                    />
                  </td>
                  <td>
                    <input
                      type="email"
                      inputMode="email"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      aria-label={t("recoveryEmail")}
                      placeholder={t("recoveryEmail")}
                      value={editDraft.recoveryEmail}
                      onChange={(e) => setEditDraft((d) => ({ ...d, recoveryEmail: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void saveProfile();
                        if (e.key === "Escape") setEditingId(null);
                      }}
                    />
                  </td>
                </>
              ) : (
                <>
                  <td>{repairer.fullName}</td>
                  <td>{repairer.recoveryEmail ?? "-"}</td>
                </>
              )}
              <td>
                <div className="role-pill-list">
                  {ROLE_OPTIONS.map((role) => (
                    <label key={`${repairer.id}-${role}`}>
                      <input
                        type="checkbox"
                        checked={(roleDrafts[repairer.id] ?? repairer.roles).includes(role)}
                        disabled={!isAdmin && (role === "ADMIN" || isLocked(repairer))}
                        onChange={() => toggleDraftRole(repairer.id, role)}
                      />
                      {role}
                    </label>
                  ))}
                </div>
              </td>
              <td>{repairer.isActive ? t("active") : t("inactive")}</td>
              <td>
                {isLocked(repairer) ? null : (<>
                {editingId === repairer.id ? (
                  <>
                    <button
                      className="manage-user-action-button"
                      title={t("save")}
                      aria-label={t("save")}
                      disabled={savingProfile}
                      onClick={() => void saveProfile()}
                    >
                      {savingProfile ? <Spinner size={14} /> : <Check size={14} />}
                    </button>
                    <button
                      className="manage-user-action-button"
                      title={t("cancel")}
                      aria-label={t("cancel")}
                      disabled={savingProfile}
                      onClick={() => setEditingId(null)}
                    >
                      <X size={14} />
                    </button>
                  </>
                ) : (
                  <button
                    className="manage-user-action-button"
                    title={t("editUser")}
                    aria-label={t("editUser")}
                    onClick={() => startEdit(repairer)}
                  >
                    <Pencil size={14} />
                  </button>
                )}
                <button
                  className="manage-user-action-button"
                  title={busyActions.saveRoles ? t("loadingSaveRoles") : t("saveRoles")}
                  aria-label={busyActions.saveRoles ? t("loadingSaveRoles") : t("saveRoles")}
                  disabled={busyActions.saveRoles}
                  onClick={() => void saveUserRoles(repairer.id)}
                >
                  {busyActions.saveRoles ? <Spinner size={14} /> : <Save size={14} />}
                </button>
                <button
                  className="manage-user-action-button"
                  title={repairer.isActive ? t("deactivate") : t("activate")}
                  aria-label={repairer.isActive ? t("deactivate") : t("activate")}
                  onClick={() => void setRepairerStatus(repairer.id, !repairer.isActive)}
                >
                  <Power size={14} />
                </button>
                <button
                  className="manage-user-action-button"
                  title={t("resetPassword")}
                  aria-label={t("resetPassword")}
                  onClick={() => void resetRepairerPassword(repairer.id)}
                >
                  <KeyRound size={14} />
                </button>
                {!repairer.isActive && (
                  <button
                    className="manage-user-action-button danger"
                    title={t("deleteUser")}
                    aria-label={t("deleteUser")}
                    onClick={() => void deleteUser(repairer.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                )}
                </>)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
