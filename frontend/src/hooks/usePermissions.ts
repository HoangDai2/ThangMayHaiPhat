import { useState, useEffect, useCallback } from 'react';
import api from '../lib/api';
import Cookies from 'js-cookie';
import { DbRole } from '../lib/types';

export function usePermissions() {
  const [permissions, setPermissions] = useState<string[]>([]);
  const [roles, setRoles] = useState<DbRole[]>([]);
  const [role, setRole] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<number | string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchUser = useCallback(async () => {
    const token = Cookies.get('admin_token');
    if (!token) {
      setLoading(false);
      return;
    }

    try {
      const response = await api.get('/user');
      const user = response.data;

      setCurrentUserId(user.id ?? null);
      const userRoles: DbRole[] = Array.isArray(user.roles) ? user.roles : [];
      setRoles(userRoles);

      const hasAdminRole = userRoles.some((r) => r.name === 'Admin');
      setIsAdmin(hasAdminRole);

      if (hasAdminRole) {
        setRole('Admin');
      } else if (userRoles.length > 0) {
        setRole(userRoles.map((r) => r.name).join(', '));
      } else {
        setRole('Nhân viên');
      }

      const directPermissions: string[] = Array.isArray(user.permissions)
        ? user.permissions.map((p: any) => p.name)
        : [];
      const rolePermissions: string[] = userRoles.flatMap((r) =>
        Array.isArray(r.permissions) ? r.permissions.map((p) => p.name) : []
      );

      setPermissions(Array.from(new Set([...directPermissions, ...rolePermissions])));
    } catch (error: any) {
      if (error.response?.status !== 401) {
        console.error('Lỗi khi tải thông tin user:', error);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  const hasPermission = useCallback(
    (permission: string) => {
      if (isAdmin) return true;
      return permissions.includes(permission);
    },
    [isAdmin, permissions]
  );

  return {
    permissions,
    roles,
    role,
    isAdmin,
    currentUserId,
    hasPermission,
    loading,
    refreshPermissions: fetchUser,
  };
}
