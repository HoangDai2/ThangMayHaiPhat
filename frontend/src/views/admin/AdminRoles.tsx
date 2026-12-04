"use client";
import { useState, useEffect, useCallback } from 'react';
import { DbRole, DbPermission } from '../../lib/types';
import api from '../../lib/api';
import { Shield, Plus, Trash2, Check, X, Save, Loader2, CheckCircle2, AlertCircle, Pencil } from 'lucide-react';
import { usePermissions } from '../../hooks/usePermissions';
import { useRouter } from 'next/navigation';

export default function AdminRoles() {
  const { hasPermission, loading: permissionsLoading } = usePermissions();
  const [roles, setRoles] = useState<DbRole[]>([]);
  const [permissions, setPermissions] = useState<DbPermission[]>([]);
  const [rolePermissions, setRolePermissions] = useState<Record<string, string[]>>({});
  const [loading, setLoading] = useState(true);

  const [isAddingRole, setIsAddingRole] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDescription, setNewRoleDescription] = useState('');
  const [newRolePermissions, setNewRolePermissions] = useState<string[]>([]);
  const [creatingRole, setCreatingRole] = useState(false);

  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [editRoleName, setEditRoleName] = useState('');
  const [editRoleDescription, setEditRoleDescription] = useState('');
  const [savingRole, setSavingRole] = useState(false);

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const router = useRouter();
  const canManageUsers = hasPermission('manage-users');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [rolesRes, permsRes] = await Promise.all([
        api.get('/roles'),
        api.get('/permissions')
      ]);

      const fetchedRoles: DbRole[] = Array.isArray(rolesRes.data) ? rolesRes.data : [];
      const fetchedPerms: DbPermission[] = Array.isArray(permsRes.data) ? permsRes.data : [];

      setRoles(fetchedRoles);
      setPermissions(fetchedPerms);

      const permMap: Record<string, string[]> = {};
      fetchedRoles.forEach((role) => {
        permMap[role.id] = Array.isArray(role.permissions)
          ? role.permissions.map((p) => p.id)
          : [];
      });
      setRolePermissions(permMap);
    } catch (error) {
      console.error('Error fetching roles:', error);
      setFeedback({ type: 'error', message: 'Không thể tải danh sách vai trò và quyền hạn.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!permissionsLoading && !canManageUsers) {
      router.replace('/haiphat/403');
    }
  }, [canManageUsers, permissionsLoading, router]);

  useEffect(() => {
    if (!permissionsLoading && canManageUsers) {
      fetchData();
    }
  }, [permissionsLoading, canManageUsers, fetchData]);

  if (permissionsLoading || !canManageUsers) return null;

  const openEditRole = (role: DbRole) => {
    if (editingRoleId === role.id) {
      setEditingRoleId(null);
      return;
    }
    setEditingRoleId(role.id);
    setEditRoleName(role.name);
    setEditRoleDescription(role.description || '');
    setRolePermissions((prev) => ({
      ...prev,
      [role.id]: Array.isArray(role.permissions) ? role.permissions.map((p) => p.id) : [],
    }));
    setFeedback(null);
  };

  const handleAddRole = async () => {
    if (!newRoleName.trim()) {
      setFeedback({ type: 'error', message: 'Vui lòng nhập tên vai trò.' });
      return;
    }
    setCreatingRole(true);
    setFeedback(null);
    try {
      const res = await api.post('/roles', {
        name: newRoleName.trim(),
        description: newRoleDescription.trim() || null,
        permissions: newRolePermissions,
      });
      const created: DbRole = res.data;
      setRoles((prev) => [...prev, created]);
      setRolePermissions((prev) => ({
        ...prev,
        [created.id]: Array.isArray(created.permissions) ? created.permissions.map((p) => p.id) : [],
      }));
      setIsAddingRole(false);
      setNewRoleName('');
      setNewRoleDescription('');
      setNewRolePermissions([]);
      setFeedback({ type: 'success', message: `Đã tạo vai trò "${created.name}" thành công.` });
    } catch (error: any) {
      console.error('Error adding role:', error);
      setFeedback({
        type: 'error',
        message: error.response?.data?.message || 'Có lỗi xảy ra khi thêm vai trò.',
      });
    } finally {
      setCreatingRole(false);
    }
  };

  const handleSaveRoleConfig = async () => {
    if (!editingRoleId) return;
    const targetRole = roles.find((r) => r.id === editingRoleId);
    if (!targetRole) return;

    if (!editRoleName.trim()) {
      setFeedback({ type: 'error', message: 'Tên vai trò không được để trống.' });
      return;
    }

    setSavingRole(true);
    setFeedback(null);
    try {
      const payload: { name?: string; description: string | null; permissions?: string[] } = {
        description: editRoleDescription.trim() || null,
      };

      if (targetRole.name !== 'Admin') {
        payload.name = editRoleName.trim();
        payload.permissions = rolePermissions[editingRoleId] || [];
      }

      const res = await api.put(`/roles/${editingRoleId}`, payload);
      const updatedRole: DbRole = res.data;

      setRoles((prev) => prev.map((r) => (r.id === updatedRole.id ? updatedRole : r)));
      setRolePermissions((prev) => ({
        ...prev,
        [updatedRole.id]: Array.isArray(updatedRole.permissions)
          ? updatedRole.permissions.map((p) => p.id)
          : [],
      }));
      setFeedback({
        type: 'success',
        message: `Đã lưu cấu hình phân quyền cho vai trò "${updatedRole.name}".`,
      });
    } catch (error: any) {
      console.error('Error updating role:', error);
      setFeedback({
        type: 'error',
        message: error.response?.data?.message || 'Có lỗi xảy ra khi lưu cấu hình quyền.',
      });
    } finally {
      setSavingRole(false);
    }
  };

  const handleDeleteRole = async (role: DbRole) => {
    if (role.name === 'Admin') return;
    if (!confirm(`Bạn có chắc chắn muốn xóa vai trò "${role.name}"? Các tài khoản đang gắn vai trò này sẽ mất quyền từ vai trò này.`)) {
      return;
    }
    setFeedback(null);
    try {
      await api.delete(`/roles/${role.id}`);
      setRoles((prev) => prev.filter((r) => r.id !== role.id));
      if (editingRoleId === role.id) {
        setEditingRoleId(null);
      }
      setFeedback({ type: 'success', message: `Đã xóa vai trò "${role.name}".` });
    } catch (error: any) {
      console.error('Error deleting role:', error);
      setFeedback({
        type: 'error',
        message: error.response?.data?.message || 'Có lỗi xảy ra khi xóa vai trò.',
      });
    }
  };

  const handleTogglePermission = (roleId: string, permissionId: string) => {
    setRolePermissions((prev) => {
      const current = prev[roleId] || [];
      const exists = current.includes(permissionId);
      const updated = exists ? current.filter((id) => id !== permissionId) : [...current, permissionId];
      return { ...prev, [roleId]: updated };
    });
  };

  const handleToggleNewRolePermission = (permissionId: string) => {
    setNewRolePermissions((prev) =>
      prev.includes(permissionId) ? prev.filter((id) => id !== permissionId) : [...prev, permissionId]
    );
  };

  const editingRole = roles.find((r) => r.id === editingRoleId) || null;
  const isEditingAdmin = editingRole?.name === 'Admin';
  const currentEditingPerms = editingRoleId ? rolePermissions[editingRoleId] || [] : [];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-slate-500 gap-2 text-sm">
        <Loader2 className="w-5 h-5 animate-spin text-[#285c9a]" />
        <span>Đang tải dữ liệu phân quyền...</span>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Shield className="w-6 h-6 text-[#285c9a]" />
            Quản Lý Phân Quyền Theo Vai Trò
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Tạo vai trò và cấu hình bộ quyền chức năng để gán nhanh cho nhân viên.
          </p>
        </div>
        <button
          onClick={() => {
            setIsAddingRole(true);
            setFeedback(null);
          }}
          className="bg-[#285c9a] text-white px-5 py-2.5 rounded-xl font-medium text-sm flex items-center gap-2 hover:bg-[#1e4a80] shadow-md shadow-blue-900/10 transition-all"
        >
          <Plus className="w-4 h-4" />
          Thêm Vai Trò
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

      {isAddingRole && (
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-800">Thêm Vai Trò Mới</h2>
            <button onClick={() => setIsAddingRole(false)} className="p-1 text-slate-400 hover:text-slate-600">
              <X className="w-5 h-5" />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Tên Vai Trò *</label>
              <input
                type="text"
                value={newRoleName}
                onChange={(e) => setNewRoleName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-[#285c9a] outline-none transition-all"
                placeholder="VD: Biên tập viên"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Mô tả</label>
              <input
                type="text"
                value={newRoleDescription}
                onChange={(e) => setNewRoleDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-[#285c9a] outline-none transition-all"
                placeholder="VD: Quản lý nội dung bài viết và hình ảnh"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
                Quyền hạn của vai trò ({newRolePermissions.length}/{permissions.length})
              </label>
              <button
                type="button"
                onClick={() =>
                  setNewRolePermissions(
                    newRolePermissions.length === permissions.length ? [] : permissions.map((p) => p.id)
                  )
                }
                className="text-xs font-semibold text-[#285c9a] hover:underline"
              >
                {newRolePermissions.length === permissions.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {permissions.map((permission) => {
                const checked = newRolePermissions.includes(permission.id);
                return (
                  <div
                    key={permission.id}
                    onClick={() => handleToggleNewRolePermission(permission.id)}
                    className={`p-3.5 border rounded-xl flex items-center justify-between cursor-pointer transition-all ${
                      checked
                        ? 'border-[#285c9a] bg-blue-50/60 shadow-2xs'
                        : 'border-slate-200/80 hover:border-slate-300'
                    }`}
                  >
                    <div>
                      <div className={`font-semibold text-xs ${checked ? 'text-[#285c9a]' : 'text-slate-800'}`}>
                        {permission.description}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 font-mono">{permission.name}</div>
                    </div>
                    {checked && <Check className="w-4 h-4 text-[#285c9a] shrink-0" />}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex gap-2 pt-2 border-t border-slate-100">
            <button
              onClick={handleAddRole}
              disabled={creatingRole}
              className="bg-[#285c9a] hover:bg-[#1e4a80] text-white px-5 py-2.5 rounded-xl text-xs font-semibold shadow-sm transition-all flex items-center gap-2 disabled:opacity-60"
            >
              {creatingRole && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Lưu vai trò
            </button>
            <button
              onClick={() => setIsAddingRole(false)}
              className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-5 py-2.5 rounded-xl text-xs font-semibold transition-all"
            >
              Hủy
            </button>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold uppercase tracking-wider text-slate-600">
              <tr>
                <th className="px-6 py-4">Vai trò</th>
                <th className="px-6 py-4">Mô tả</th>
                <th className="px-6 py-4">Quyền được gán</th>
                <th className="px-6 py-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {roles.map((role) => {
                const isRoleAdmin = role.name === 'Admin';
                const assignedPerms = role.permissions || [];
                const isSelected = editingRoleId === role.id;

                return (
                  <tr key={role.id} className={`transition-colors ${isSelected ? 'bg-blue-50/40' : 'hover:bg-slate-50/60'}`}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-800">{role.name}</span>
                        {isRoleAdmin && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-rose-100 text-rose-700">
                            Mặc định
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 text-slate-600 text-xs max-w-xs">
                      {role.description || <span className="text-slate-400 italic">Không có mô tả</span>}
                    </td>
                    <td className="px-6 py-4">
                      {isRoleAdmin ? (
                        <span className="text-xs font-medium text-rose-600 italic">Toàn quyền hệ thống</span>
                      ) : assignedPerms.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {assignedPerms.map((p) => (
                            <span
                              key={p.id}
                              className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-xs border border-slate-200"
                            >
                              {p.description}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400 italic">Chưa gán quyền</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => openEditRole(role)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                            isSelected
                              ? 'bg-[#285c9a] text-white'
                              : 'text-[#285c9a] bg-blue-50 hover:bg-blue-100'
                          }`}
                          title="Cấu hình quyền"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>{isSelected ? 'Đang cấu hình' : 'Cấu hình quyền'}</span>
                        </button>
                        {!isRoleAdmin && (
                          <button
                            onClick={() => handleDeleteRole(role)}
                            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                            title="Xóa vai trò"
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
      </div>

      {editingRole && (
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200/90 mt-6 space-y-5">
          <div className="flex justify-between items-center border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-bold text-slate-800">
                Cấu hình vai trò: <span className="text-[#285c9a]">{editingRole.name}</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {isEditingAdmin
                  ? 'Vai trò Admin luôn có toàn bộ quyền quản trị và không thể đổi tên hoặc xóa.'
                  : 'Chọn các quyền chức năng bên dưới rồi bấm Lưu phân quyền để áp dụng.'}
              </p>
            </div>
            <button onClick={() => setEditingRoleId(null)} className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Tên Vai Trò</label>
              <input
                type="text"
                value={editRoleName}
                disabled={isEditingAdmin}
                onChange={(e) => setEditRoleName(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-[#285c9a] outline-none transition-all disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Mô tả</label>
              <input
                type="text"
                value={editRoleDescription}
                onChange={(e) => setEditRoleDescription(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-[#285c9a] outline-none transition-all"
              />
            </div>
          </div>

          {!isEditingAdmin && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                  Danh sách quyền ({currentEditingPerms.length}/{permissions.length})
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setRolePermissions((prev) => ({
                      ...prev,
                      [editingRole.id]:
                        currentEditingPerms.length === permissions.length ? [] : permissions.map((p) => p.id),
                    }))
                  }
                  className="text-xs font-semibold text-[#285c9a] hover:underline"
                >
                  {currentEditingPerms.length === permissions.length ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {permissions.map((permission) => {
                  const hasPerm = currentEditingPerms.includes(permission.id);
                  return (
                    <div
                      key={permission.id}
                      className={`p-4 border rounded-xl flex items-center justify-between cursor-pointer transition-all ${
                        hasPerm
                          ? 'border-[#285c9a] bg-blue-50/60 shadow-2xs'
                          : 'border-slate-200/80 hover:border-slate-300'
                      }`}
                      onClick={() => handleTogglePermission(editingRole.id, permission.id)}
                    >
                      <div>
                        <div className={`font-semibold text-xs ${hasPerm ? 'text-[#285c9a]' : 'text-slate-800'}`}>
                          {permission.description}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 font-mono">{permission.name}</div>
                      </div>
                      {hasPerm && <Check className="w-4 h-4 text-[#285c9a] shrink-0" />}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setEditingRoleId(null)}
              className="px-4 py-2.5 text-slate-600 text-xs font-semibold hover:bg-slate-100 rounded-xl transition-colors"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={handleSaveRoleConfig}
              disabled={savingRole}
              className="px-5 py-2.5 bg-[#285c9a] hover:bg-[#1e4a80] text-white text-xs font-semibold rounded-xl transition-colors shadow-sm inline-flex items-center gap-2 disabled:opacity-60"
            >
              {savingRole ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {savingRole ? 'Đang lưu...' : 'Lưu phân quyền'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
