"use client";
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePermissions } from '../../hooks/usePermissions';
import { 
  LayoutDashboard, 
  FolderKanban, 
  Box, 
  FileText, 
  Star, 
  ImageIcon, 
  ArrowRight, 
  Loader2, 
  Layers, 
  Sparkles,
  TrendingUp,
  Clock,
  MapPin,
  Tag,
  Ruler,
  ExternalLink
} from 'lucide-react';
import { DbProject } from '../../lib/types';
import { useSiteSettings } from '../../hooks/useSiteSettings';
import api from '../../lib/api';

export default function AdminDashboard() {
  const { hasPermission, loading: permissionsLoading } = usePermissions();
  const { drawingToolEnabled, mutate: mutateSettings } = useSiteSettings();
  const [togglingDrawing, setTogglingDrawing] = useState(false);
  const [counts, setCounts] = useState({ projects: 0, products: 0, articles: 0, reviews: 0 });
  const [recentProjects, setRecentProjects] = useState<DbProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [backupSecret, setBackupSecret] = useState('');
  const [backupLoading, setBackupLoading] = useState(false);
  const [backupError, setBackupError] = useState('');
  const [, setSecretTapCount] = useState(0);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        setBackupError('');
        setBackupModalOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSecretTap = () => {
    setSecretTapCount((prev) => {
      const next = prev + 1;
      if (next >= 5) {
        setBackupError('');
        setBackupModalOpen(true);
        return 0;
      }
      return next;
    });
  };

  const handleDownloadBackup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!backupSecret.trim() || backupLoading) return;
    setBackupLoading(true);
    setBackupError('');
    try {
      const res = await api.post(
        '/admin/database-backup',
        { secret: backupSecret.trim() },
        { responseType: 'blob' }
      );
      const disposition = res.headers?.['content-disposition'] || '';
      const match = disposition.match(/filename="?([^"]+)"?/);
      const filename = match ? match[1] : `backup_db_${new Date().toISOString().slice(0, 10)}.sql.gz`;

      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      setBackupModalOpen(false);
      setBackupSecret('');
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      setBackupError(
        status === 403
          ? 'Mã bí mật không đúng hoặc chưa được cấu hình trên server.'
          : 'Không thể tải database. Vui lòng thử lại.'
      );
    } finally {
      setBackupLoading(false);
    }
  };

  const canManageProjects = hasPermission('manage-projects');
  const canManageProducts = hasPermission('manage-products');
  const canManageArticles = hasPermission('manage-articles');
  const canManageReviews = hasPermission('manage-reviews');
  const canManageSettings = hasPermission('manage-settings');

  useEffect(() => {
    if (permissionsLoading) return;

    (async () => {
      setLoading(true);
      try {
        const [proj, prod, art, rev] = await Promise.all([
          canManageProjects
            ? api.get('/projects', { skipForbiddenRedirect: true }).catch(() => ({ data: [] }))
            : Promise.resolve({ data: [] }),
          canManageProducts
            ? api.get('/products', { skipForbiddenRedirect: true }).catch(() => ({ data: [] }))
            : Promise.resolve({ data: [] }),
          canManageArticles
            ? api.get('/articles', { skipForbiddenRedirect: true }).catch(() => ({ data: [] }))
            : Promise.resolve({ data: [] }),
          canManageReviews
            ? api.get('/reviews', { skipForbiddenRedirect: true }).catch(() => ({ data: [] }))
            : Promise.resolve({ data: [] }),
        ]);
        const projData = Array.isArray(proj.data) ? proj.data : [];
        setCounts({
          projects: projData.length,
          products: Array.isArray(prod.data) ? prod.data.length : 0,
          articles: Array.isArray(art.data) ? art.data.length : 0,
          reviews: Array.isArray(rev.data) ? rev.data.length : 0,
        });
        setRecentProjects(projData.slice(0, 5));
      } catch (err) {
        console.error('Error fetching dashboard counts:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, [permissionsLoading, canManageProjects, canManageProducts, canManageArticles, canManageReviews]);

  const handleToggleDrawingTool = async () => {
    if (togglingDrawing || !canManageSettings) return;
    const nextValue = !drawingToolEnabled;
    setTogglingDrawing(true);
    try {
      await api.put('/settings', { drawing_tool_enabled: nextValue });
      await mutateSettings({ drawing_tool_enabled: nextValue }, false);
    } catch (err) {
      console.error('Error updating drawing tool setting:', err);
    } finally {
      setTogglingDrawing(false);
    }
  };

  const statCards = [
    { title: 'Dự án thang máy', count: counts.projects, code: 'PRJ.COUNT', icon: FolderKanban, href: '/haiphat/projects', permission: 'manage-projects' },
    { title: 'Sản phẩm & Linh kiện', count: counts.products, code: 'PRD.COUNT', icon: Box, href: '/haiphat/products', permission: 'manage-products' },
    { title: 'Bài viết tin tức', count: counts.articles, code: 'ART.COUNT', icon: FileText, href: '/haiphat/articles', permission: 'manage-articles' },
    { title: 'Đánh giá khách hàng', count: counts.reviews, code: 'REV.COUNT', icon: Star, href: '/haiphat/reviews', permission: 'manage-reviews' },
  ];

  const visibleStatCards = statCards.filter(stat => hasPermission(stat.permission));

  return (
    <div className="space-y-8">
      {/* Blueprint Control Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0d1f35] via-[#142e50] to-[#1e4a80] p-6 sm:p-8 text-white shadow-xl border border-slate-800">
        <div className="absolute inset-0 bg-grid-blueprint opacity-15 pointer-events-none" />
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20" />
        
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-blue-200 text-xs font-mono font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span onClick={handleSecretTap} className="select-none cursor-default">
                HẢI PHÁT ELEVATOR CMS // CONTROL CENTER
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Bảng Điều Khiển Tổng Quan
            </h1>
            <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
              Quản trị toàn bộ dữ liệu dự án, hệ thống danh mục thang máy tải khách, bài viết tin tức và phản hồi khách hàng theo thời gian thực.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#0d1f35] text-xs font-bold hover:bg-blue-50 transition-all shadow-md group"
            >
              <span>Xem trang chủ</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
        </div>
      </div>

      {/* Feature Toggle Card */}
      {canManageSettings && (
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0 text-[#285c9a]">
            <Ruler className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Công cụ Bản vẽ thang máy (/ban-ve-thang-may)
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  drawingToolEnabled
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    drawingToolEnabled ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
                {drawingToolEnabled ? 'Đang hiển thị' : 'Đang tắt'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Bật để hiển thị mục &ldquo;Bản vẽ&rdquo; trên thanh menu và cho phép khách hàng truy cập trang tạo bản vẽ kỹ thuật.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 self-end sm:self-center">
          {drawingToolEnabled && (
            <Link
              href="/ban-ve-thang-may"
              target="_blank"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
            >
              <span>Xem trang</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          )}
          <button
            type="button"
            role="switch"
            aria-checked={drawingToolEnabled}
            aria-label="Bật tắt hiển thị chức năng bản vẽ"
            disabled={togglingDrawing}
            onClick={handleToggleDrawingTool}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-[#285c9a]/30 disabled:opacity-60 ${
              drawingToolEnabled ? 'bg-emerald-500' : 'bg-slate-300'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                drawingToolEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>
      )}

      {/* Telemetry Stats Cards */}
      {visibleStatCards.length > 0 && (
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#285c9a]" />
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">Thống Kê Dữ Liệu</h2>
          </div>
          <span className="text-[11px] font-mono text-slate-500 font-medium">REALTIME SYNC ACTIVE</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {visibleStatCards.map((stat) => {
            const Icon = stat.icon;
            return (
              <Link 
                key={stat.title}
                href={stat.href}
                className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm hover:shadow-md hover:border-[#285c9a]/50 transition-all group flex flex-col justify-between relative overflow-hidden"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-mono text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                      {stat.code}
                    </span>
                    <p className="text-slate-700 text-xs font-semibold">{stat.title}</p>
                  </div>
                  <div className="bg-blue-50/80 border border-blue-100 text-[#285c9a] p-3 rounded-xl group-hover:bg-[#285c9a] group-hover:text-white transition-all shadow-xs">
                    <Icon className="w-5 h-5" />
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-baseline justify-between">
                  <span className="text-3xl font-black font-mono text-slate-900 group-hover:text-[#285c9a] transition-colors">
                    {loading ? (
                      <span className="inline-block w-12 h-8 bg-slate-100 rounded-lg animate-pulse" />
                    ) : (
                      stat.count
                    )}
                  </span>
                  <span className="text-[11px] font-medium text-slate-400 group-hover:text-[#285c9a] flex items-center gap-1 transition-colors">
                    Chi tiết <ArrowRight className="w-3 h-3 group-hover:translate-x-0.5 transition-transform" />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
      )}

      {/* Quick Actions Grid */}
      {(canManageProjects || canManageProducts || canManageArticles || canManageReviews) && (
      <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Layers className="w-4 h-4 text-[#285c9a]" />
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">Thao Tác Nhanh</h2>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {canManageProjects && (
            <Link 
              href="/haiphat/projects" 
              className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl hover:bg-blue-50/60 hover:border-blue-200 transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-100/70 text-[#285c9a] flex items-center justify-center font-bold">
                  <FolderKanban className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-slate-800 group-hover:text-[#285c9a]">Quản lý dự án</span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#285c9a] group-hover:translate-x-0.5 transition-all" />
            </Link>
          )}

          {canManageProducts && (
            <Link 
              href="/haiphat/products" 
              className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl hover:bg-blue-50/60 hover:border-blue-200 transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-100/70 text-[#285c9a] flex items-center justify-center font-bold">
                  <Box className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-slate-800 group-hover:text-[#285c9a]">Quản lý sản phẩm</span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#285c9a] group-hover:translate-x-0.5 transition-all" />
            </Link>
          )}

          {canManageArticles && (
            <Link 
              href="/haiphat/articles" 
              className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl hover:bg-blue-50/60 hover:border-blue-200 transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-100/70 text-[#285c9a] flex items-center justify-center font-bold">
                  <FileText className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-slate-800 group-hover:text-[#285c9a]">Quản lý bài viết</span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#285c9a] group-hover:translate-x-0.5 transition-all" />
            </Link>
          )}

          {canManageReviews && (
            <Link 
              href="/haiphat/reviews" 
              className="flex items-center justify-between p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl hover:bg-blue-50/60 hover:border-blue-200 transition-all group"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-blue-100/70 text-[#285c9a] flex items-center justify-center font-bold">
                  <Star className="w-4 h-4" />
                </div>
                <span className="text-xs font-bold text-slate-800 group-hover:text-[#285c9a]">Quản lý đánh giá</span>
              </div>
              <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-[#285c9a] group-hover:translate-x-0.5 transition-all" />
            </Link>
          )}
        </div>
      </div>
      )}

      {/* Recent Projects Telemetry Table */}
      {canManageProjects && (
        <div className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm">
          <div className="flex items-center justify-between mb-5">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#285c9a]" />
                <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800">Dự Án Mới Nhất</h2>
              </div>
              <p className="text-xs text-slate-500 mt-1">Danh sách công trình thang máy vừa được cập nhật tiến độ vào hệ thống</p>
            </div>
            <Link 
              href="/haiphat/projects" 
              className="inline-flex items-center gap-1.5 text-[#285c9a] hover:text-[#1e4a80] text-xs font-bold transition-colors bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-100"
            >
              <span>Xem toàn bộ</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <Loader2 className="w-7 h-7 animate-spin text-[#285c9a]" />
              <span className="text-xs font-mono text-slate-500">SYS.FETCH // LOADING RECENT DATA</span>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 font-mono text-[11px] font-bold uppercase tracking-wider border-b border-slate-200">
                    <th className="py-3.5 px-4">Dự Án / Thông Số</th>
                    <th className="py-3.5 px-4">Địa Điểm</th>
                    <th className="py-3.5 px-4">Phân Loại</th>
                    <th className="py-3.5 px-4 text-right">Hoàn Thành</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {recentProjects.map((project) => (
                    <tr key={project.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {project.image ? (
                            <img 
                              src={project.image} 
                              alt={project.title} 
                              className="w-12 h-12 rounded-xl object-cover border border-slate-200 shrink-0" 
                            />
                          ) : (
                            <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                              <FolderKanban className="w-5 h-5" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 line-clamp-1">{project.title}</p>
                            <p className="font-mono text-xs text-slate-500 line-clamp-1 mt-0.5">{project.specs || 'Chưa cập nhật specs'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600 text-xs font-medium">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[180px]">{project.location}</span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-blue-50 text-[#285c9a] border border-blue-100 rounded-lg text-xs font-semibold">
                          <Tag className="w-3 h-3" />
                          <span>{project.category}</span>
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <span className="font-mono text-xs font-bold text-slate-700 bg-slate-100 px-2.5 py-1 rounded-md border border-slate-200">
                          {project.completion_date || 'N/A'}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {recentProjects.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-slate-400 text-xs font-mono">
                        KHÔNG CÓ DỰ ÁN NÀO ĐƯỢC TÌM THẤY
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {backupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <form
            onSubmit={handleDownloadBackup}
            className="w-full max-w-sm bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900">Tải Database Backup</h3>
            <p className="text-xs text-slate-500">
              Nhập mã bí mật (DB_BACKUP_SECRET) để xuất và tải toàn bộ cơ sở dữ liệu MySQL.
            </p>
            <input
              type="password"
              value={backupSecret}
              onChange={(e) => setBackupSecret(e.target.value)}
              placeholder="Nhập mã bí mật..."
              autoFocus
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#285c9a]"
            />
            {backupError && <p className="text-xs text-red-600 font-medium">{backupError}</p>}
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setBackupModalOpen(false);
                  setBackupSecret('');
                  setBackupError('');
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={backupLoading || !backupSecret.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-[#0d1f35] text-white hover:bg-[#1a365d] disabled:opacity-50"
              >
                {backupLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{backupLoading ? 'Đang xuất...' : 'Tải về (.sql.gz)'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
