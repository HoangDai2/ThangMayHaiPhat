"use client";
import { useState, useEffect, useCallback, useMemo } from 'react';
import api from '../../../lib/api';
import { Plus, Pencil, Trash2, Shield, X, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { usePermissions } from '../../../hooks/usePermissions';
import { DbPermission, DbRole, DbUser } from '../../../lib/types';
import { useRouter } from 'next/navigation';

export default function UsersManagement() {
  const { isAdmin, currentUserId, hasPermission, loading: permissionsLoading } = usePermissions();
  const [users, setUsers] = useState<DbUser[]>([]);
  const [rolesList, setRolesList] = useState<DbRole[]>([]);
  const [permissionsList, setPermissionsList] = useState<DbPermission[]>([]);
  const [pageLoading, setPageLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<DbUser | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    roles: [] as string[],
    permissions: [] as string[],
  });

  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const router = useRouter();
  const canManageUsers = hasPermission('manage-users');

  const fetchData = useCallback(async () => {
    setPageLoading(true);
    try {
      const [usersRes, permsRes, rolesRes] = await Promise.all([
        api.get('/users'),
        api.get('/permissions'),
        api.get('/roles'),
      ]);
      setUsers(Array.isArray(usersRes.data) ? usersRes.data : []);
      setPermissionsList(Array.isArray(permsRes.data) ? permsRes.data : []);
      setRolesList(Array.isArray(rolesRes.data) ? rolesRes.data : []);
    } catch (error) {
      console.error('Lỗi khi tải dữ liệu:', error);
      setFeedback({ type: 'error', message: 'Không thể tải danh sách tài khoản và phân quyền.' });
    } finally {
      setPageLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!permissionsLoading && !canManageUsers) {
      router.replace('/haiphat/403');
    }
  }, [permissionsLoading, canManageUsers, router]);

  useEffect(() => {
    if (!permissionsLoading && canManageUsers) {
      fetchData();
    }
  }, [permissionsLoading, canManageUsers, fetchData]);

  const adminRoleId = useMemo(
    () => rolesList.find((r) => r.name === 'Admin')?.id || null,
    [rolesList]
  );

  const selectableRoles = useMemo(
    () => (isAdmin ? rolesList : rolesList.filter((r) => r.name !== 'Admin')),
    [isAdmin, rolesList]
  );

  const inheritedPermissionIds = useMemo(() => {
    const ids = new Set<string>();
    rolesList
      .filter((r) => formData.roles.includes(r.id))
      .forEach((r) => {
        (r.permissions || []).forEach((p) => ids.add(p.id));
      });
    return ids;
  }, [rolesList, formData.roles]);

  const isSelectedAdminRole = adminRoleId ? formData.roles.includes(adminRoleId) : false;

  if (permissionsLoading || !canManageUsers) return null;

  const openModal = (user: DbUser | null = null) => {
    setModalError('');
    if (user) {
      setEditingUser(user);
      setFormData({
        name: user.name,
        email: user.email,
        password: '',
        roles: user.roles?.map((r) => r.id) || [],
        permissions: user.permissions?.map((p) => p.id) || [],
      });
    } else {
      setEditingUser(null);
      setFormData({
        name: '',
        email: '',
        password: '',
        roles: [],
        permissions: [],
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingUser(null);
    setModalError('');
  };

  const handleRoleChange = (roleId: string) => {
    setFormData((prev) => {
      const exists = prev.roles.includes(roleId);
      return {
        ...prev,
        roles: exists ? prev.roles.filter((id) => id !== roleId) : [...prev.roles, roleId],
      };
    });
  };

  const handlePermissionChange = (permId: string) => {
    setFormData((prev) => {
      const exists = prev.permissions.includes(permId);
      return {
        ...prev,
        permissions: exists
          ? prev.permissions.filter((id) => id !== permId)
          : [...prev.permissions, permId],
      };
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setModalError('');
    setFeedback(null);

    try {
      const payload: any = {
        name: formData.name,
        email: formData.email,
        roles: formData.roles,
        permissions: formData.permissions,
      };
      if (formData.password) {
        payload.password = formData.password;
      }

      if (editingUser) {
        await api.put(`/users/${editingUser.id}`, payload);
        setFeedback({ type: 'success', message: `Đã cập nhật tài khoản "${formData.name}".` });
      } else {
        await api.post('/users', payload);
        setFeedback({ type: 'success', message: `Đã tạo tài khoản "${formData.name}".` });
      }
      await fetchData();
      closeModal();
    } catch (error: any) {
      const errors = error.response?.data?.errors;
      const firstFieldErr = errors ? Object.values(errors).flat()[0] : null;
      setModalError(
        (typeof firstFieldErr === 'string' && firstFieldErr) ||
          error.response?.data?.message ||
          'Có lỗi xảy ra khi lưu tài khoản.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (user: DbUser) => {
    if (!confirm(`Bạn có chắc chắn muốn xóa tài khoản "${user.name}"?`)) {
      return;
    }
    setFeedback(null);
    try {
      await api.delete(`/users/${user.id}`);
      setFeedback({ type: 'success', message: `Đã xóa tài khoản "${user.name}".` });
      await fetchData();
    } catch (error: any) {
      setFeedback({
        type: 'error',
        message: error.response?.data?.message || 'Không thể xóa tài khoản này.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Quản lý Tài Khoản & Phân Quyền</h1>
          <p className="text-slate-500 text-sm mt-1">
            Quản lý tài khoản nhân viên, gán vai trò và cấp quyền bổ sung cho từng chức năng.
          </p>
        </div>
        <button
          onClick={() => openModal()}
          className="bg-[#285c9a] hover:bg-[#1e4a80] text-white px-4 py-2.5 rounded-xl font-semibold flex items-center gap-2 transition-colors shadow-sm"
        >
          <Plus className="w-5 h-5" />
          Thêm Nhân Viên
        </button>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-3 text-sm ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <span className="font-medium">{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="p-1 opacity-70 hover:opacity-100">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        {pageLoading ? (
          <div className="flex items-center justify-center py-16 text-slate-500 gap-2 text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-[#285c9a]" />
            <span>Đang tải danh sách tài khoản...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-6 py-4 text-xs font-semibold text-slate-600 uppercase tracking-wider">Họ tên</th>
                  <th className="px-6 py-4 text-xs font-semibold text-slate-600 uppercase tracking-wider">Email</th>
                  <th className="px-6 py-4 text-xs font-semibold text-slate-600 uppercase tracking-wider">Vai trò</th>
                  <th className="px-6 py-4 text-xs font-semibold text-slate-600 uppercase tracking-wider">Quyền hạn (Chức năng)</th>
                  <th className="px-6 py-4 text-xs font-semibold text-slate-600 uppercase tracking-wider text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {users.map((user) => {
                  const userRoles = user.roles || [];
                  const isUserAdmin = userRoles.some((r) => r.name === 'Admin');
                  const isSelf = currentUserId !== null && String(user.id) === String(currentUserId);
                  const canEditRow = isAdmin || !isUserAdmin;
                  const canDeleteRow = !isSelf && (isAdmin ? !isUserAdmin : !isUserAdmin);

                  // Merge permissions from roles + direct permissions
                  const mergedMap = new Map<string, { perm: DbPermission; source: 'role' | 'direct' | 'both' }>();
                  userRoles.forEach((r) => {
                    (r.permissions || []).forEach((p) => {
                      mergedMap.set(p.id, { perm: p, source: 'role' });
                    });
                  });
                  (user.permissions || []).forEach((p) => {
                    const existing = mergedMap.get(p.id);
                    mergedMap.set(p.id, {
                      perm: p,
                      source: existing ? 'both' : 'direct',
                    });
                  });
                  const effectivePermissions = Array.from(mergedMap.values());

                  return (
                    <tr key={user.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="font-medium text-slate-800 flex items-center gap-2">
                          <span>{user.name}</span>
                          {isSelf && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-100 text-emerald-700">
                              Bạn
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-slate-600 text-sm">
                        {user.email}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {userRoles.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {userRoles.map((r) =>
                              r.name === 'Admin' ? (
                                <span
                                  key={r.id}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-100 text-rose-700"
                                >
                                  <Shield className="w-3.5 h-3.5" /> Admin
                                </span>
                              ) : (
                                <span
                                  key={r.id}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700"
                                >
                                  {r.name}
                                </span>
                              )
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                            Nhân viên
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        {isUserAdmin ? (
                          <span className="text-sm text-slate-500 italic">Toàn quyền</span>
                        ) : effectivePermissions.length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {effectivePermissions.map(({ perm, source }) => (
                              <span
                                key={perm.id}
                                title={source === 'role' ? 'Kế thừa từ vai trò' : source === 'both' ? 'Từ vai trò & cấp riêng' : 'Cấp riêng'}
                                className={`px-2 py-0.5 rounded text-xs border ${
                                  source === 'role'
                                    ? 'bg-blue-50 text-[#285c9a] border-blue-200'
                                    : 'bg-slate-100 text-slate-700 border-slate-200'
                                }`}
                              >
                                {perm.description}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-sm text-slate-400 italic">Chưa cấp quyền</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <div className="flex items-center justify-end gap-2">
                          {canEditRow && (
                            <button
                              onClick={() => openModal(user)}
                              className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                              title="Chỉnh sửa & Cấp quyền"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          )}
                          {canDeleteRow && (
                            <button
                              onClick={() => handleDelete(user)}
                              className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                              title="Xóa tài khoản"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10">
              <h2 className="text-lg font-bold text-slate-800">
                {editingUser ? 'Chỉnh sửa & Phân quyền' : 'Thêm Nhân Viên Mới'}
              </h2>
              <button onClick={closeModal} className="p-2 text-slate-400 hover:bg-slate-100 rounded-full transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-6">
              {modalError && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-slate-800 uppercase tracking-wider">Thông tin cơ bản</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Họ tên *</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#285c9a] outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Email *</label>
                    <input
                      type="email"
                      required
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#285c9a] outline-none"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Mật khẩu {editingUser ? '(Để trống nếu không muốn đổi)' : '*'}
                    </label>
                    <input
                      type="password"
                      required={!editingUser}
                      value={formData.password}
                      onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                      className="w-full px-4 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:ring-2 focus:ring-[#285c9a] outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-800 uppercase tracking-wider">Vai trò</h3>
                  <span className="text-xs text-slate-500">Tài khoản tự động kế thừa toàn bộ quyền của vai trò được chọn</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                  {selectableRoles.map((role) => {
                    const isChecked = formData.roles.includes(role.id);
                    const isSelfAdminLock =
                      Boolean(editingUser && currentUserId !== null && String(editingUser.id) === String(currentUserId) && role.name === 'Admin' && isChecked);
                    return (
                      <label
                        key={role.id}
                        className={`flex items-start gap-3 p-2.5 rounded-lg border transition-colors ${
                          isChecked ? 'bg-blue-50/70 border-blue-200' : 'border-transparent hover:bg-slate-100'
                        } ${isSelfAdminLock ? 'opacity-70 cursor-not-allowed' : 'cursor-pointer'}`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={isSelfAdminLock}
                          onChange={() => handleRoleChange(role.id)}
                          className="mt-0.5 w-4 h-4 text-[#285c9a] border-slate-300 rounded focus:ring-[#285c9a]"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-800">{role.name}</div>
                          <div className="text-xs text-slate-500">
                            {role.name === 'Admin'
                              ? 'Toàn quyền hệ thống'
                              : `${role.permissions?.length || 0} quyền${role.description ? ` · ${role.description}` : ''}`}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                  {selectableRoles.length === 0 && (
                    <div className="text-xs text-slate-400 italic col-span-2">Chưa có vai trò nào được tạo ở mục Phân quyền.</div>
                  )}
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-800 uppercase tracking-wider">
                    Cấp quyền bổ sung (Chức năng)
                  </h3>
                </div>

                {isSelectedAdminRole ? (
                  <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                    Tài khoản đang được gán vai trò <strong>Admin</strong> nên mặc định có toàn quyền trên hệ thống.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-200">
                    {permissionsList.map((perm) => {
                      const isDirect = formData.permissions.includes(perm.id);
                      const isInherited = inheritedPermissionIds.has(perm.id);
                      return (
                        <label
                          key={perm.id}
                          className={`flex items-start gap-3 p-2.5 rounded-lg transition-colors cursor-pointer ${
                            isDirect || isInherited ? 'bg-white border border-blue-100' : 'hover:bg-slate-100'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isDirect}
                            onChange={() => handlePermissionChange(perm.id)}
                            className="mt-0.5 w-4 h-4 text-[#285c9a] border-slate-300 rounded focus:ring-[#285c9a]"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-slate-800 flex flex-wrap items-center gap-1.5">
                              <span>{perm.description}</span>
                              {isInherited && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-100 text-[#285c9a]">
                                  Từ vai trò
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 font-mono">{perm.name}</div>
                            {perm.name === 'manage-images' && (
                              <div className="text-[11px] text-amber-700 mt-0.5">
                                Cần thiết để tải/chọn ảnh trong Bài viết, Sản phẩm, Dự án, Khuyến mãi
                              </div>
                            )}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-5 py-2.5 text-slate-600 font-medium hover:bg-slate-100 rounded-xl transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 bg-[#285c9a] hover:bg-[#1e4a80] text-white font-medium rounded-xl transition-colors shadow-sm disabled:opacity-70 inline-flex items-center gap-2"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  {submitting ? 'Đang lưu...' : 'Lưu lại'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
