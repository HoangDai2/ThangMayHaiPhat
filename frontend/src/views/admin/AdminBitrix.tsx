"use client";
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Search, Loader2, Folder, Briefcase, User, Calendar, MessageSquare,
  Paperclip, ArrowLeft, X, ChevronDown, Settings, RefreshCw, Phone,
  Mail, Users, CheckCircle2, Check, Copy, ExternalLink, ZoomIn, AlertCircle, FileText, Download
} from 'lucide-react';
import api from '../../lib/api';

interface BitrixCustomer {
  id: number;
  bitrix_id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
}

interface BitrixProject {
  id: number;
  bitrix_id: string;
  name: string;
  description: string;
  owner_id: string;
  start_date?: string | null;
  end_date?: string | null;
  project_date_start: string | null;
  project_date_finish: string | null;
  customer?: BitrixCustomer;
}

interface BitrixTaskFile {
  id: number;
  bitrix_id: string;
  file_name: string;
  url: string;
  local_path: string;
  file_size?: number;
  file_type?: string;
}

interface BitrixTaskComment {
  id: number;
  bitrix_id: string;
  post_message: string;
  author_id: string;
  author_name: string;
  created_at: string;
  files?: BitrixTaskFile[];
}

interface BitrixUser {
  id: number;
  bitrix_id: string;
  name: string;
}

interface BitrixTaskUserData {
  id?: string | number;
  name?: string;
  icon?: string;
}

interface BitrixCustomerData {
  id?: number;
  bitrix_id?: string;
  name?: string;
  phone?: string | null;
  email?: string | null;
}

interface BitrixAuditorData {
  id?: string | number;
  name?: string;
  icon?: string;
  workPosition?: string;
}

interface BitrixTask {
  id: number;
  bitrix_id: string;
  project_id: number | null;
  title: string;
  description: string;
  status: string;
  created_by: string;
  responsible_id: string;
  deadline: string | null;
  created_at?: string;
  created_date?: string | null;
  activity_date?: string | null;
  new_comments_count?: number;
  creator_data?: BitrixTaskUserData;
  responsible_data?: BitrixTaskUserData;
  customer_data?: BitrixCustomerData;
  auditors_data?: BitrixAuditorData[];
  comments_count?: number;
  files_count?: number;
  is_recurrent?: boolean;
  comments?: BitrixTaskComment[];
  files?: BitrixTaskFile[];
  creator?: BitrixUser;
  responsible?: BitrixUser;
}

const IMAGE_EXTENSIONS = new Set(['webp', 'jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg']);

export default function AdminBitrix() {
  // States cho danh sách Dự án
  const [projects, setProjects] = useState<BitrixProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // Pagination cho Dự án
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [totalProjectsCount, setTotalProjectsCount] = useState(0);
  const [totalTasksCount, setTotalTasksCount] = useState(0);

  // States cho luồng xem chi tiết (chuyển trang inline giống các chức năng khác)
  const [viewMode, setViewMode] = useState<'list' | 'project' | 'task'>('list');

  const [selectedProject, setSelectedProject] = useState<BitrixProject | null>(null);
  const [projectTasks, setProjectTasks] = useState<BitrixTask[]>([]);
  const [loadingTasks, setLoadingTasks] = useState(false);
  const [taskRecordsPerPage, setTaskRecordsPerPage] = useState(50);
  const [taskCurrentPage, setTaskCurrentPage] = useState(1);
  const [taskTotalPages, setTaskTotalPages] = useState(1);
  const [taskTotalCount, setTaskTotalCount] = useState(0);

  const [selectedTask, setSelectedTask] = useState<BitrixTask | null>(null);
  const [loadingTaskDetail, setLoadingTaskDetail] = useState(false);
  const [syncingTaskDetail, setSyncingTaskDetail] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncProgressText, setSyncProgressText] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [syncingProject, setSyncingProject] = useState(false);
  const [projectSyncMessage, setProjectSyncMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [copiedTaskId, setCopiedTaskId] = useState(false);

  // Lọc debounce
  const [debouncedSearchTerm, setDebouncedSearchTerm] = useState('');
  const syncPollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopSyncPolling = () => {
    if (syncPollTimerRef.current) {
      clearInterval(syncPollTimerRef.current);
      syncPollTimerRef.current = null;
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearchTerm(searchTerm);
      setCurrentPage(1);
    }, 500);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const getErrorMessage = (err: unknown, fallback: string) => {
    if (err && typeof err === 'object' && 'response' in err) {
      const resp = (err as { response?: { data?: { message?: string } } }).response;
      if (resp?.data?.message) return resp.data.message;
    }
    return fallback;
  };

  const fetchProjects = useCallback(async (page = 1, search = '') => {
    setLoading(true);
    try {
      const response = await api.get(`/admin/bitrix/projects?page=${page}&search=${encodeURIComponent(search)}`);
      setProjects(response.data.data || []);
      setTotalPages(response.data.last_page || 1);
      if (response.data.total_projects_count !== undefined) {
        setTotalProjectsCount(response.data.total_projects_count);
      }
      if (response.data.total_tasks_count !== undefined) {
        setTotalTasksCount(response.data.total_tasks_count);
      }
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
  }, []);

  const formatSyncSuccessMessage = (
    message?: string | null,
    summary?: { projects?: number; tasks?: number; customers?: number; users?: number; only_new?: boolean } | null
  ) => {
    const baseMsg = message || 'Đồng bộ dữ liệu mới từ Bitrix24 thành công.';
    if (!summary) return baseMsg;

    const projects = summary.projects ?? 0;
    const tasks = summary.tasks ?? 0;
    const customers = summary.customers ?? 0;
    const users = summary.users ?? 0;

    if (summary.only_new && projects === 0 && tasks === 0 && customers === 0 && users === 0) {
      return 'Không có dữ liệu mới trên Bitrix24.';
    }

    const prefix = summary.only_new ? '+' : '';
    const suffix = summary.only_new ? ' mới' : '';
    return `${baseMsg} (${prefix}${projects} dự án${suffix}, ${prefix}${tasks} tác vụ${suffix}, ${prefix}${customers} khách hàng${suffix}, ${prefix}${users} nhân viên${suffix})`;
  };

  const startSyncPolling = useCallback(() => {
    stopSyncPolling();
    syncPollTimerRef.current = setInterval(async () => {
      try {
        const statusRes = await api.get('/admin/bitrix/sync/status');
        const data = statusRes.data;
        if (data?.status === 'running') {
          setSyncProgressText(data?.message || 'Đang đồng bộ dưới nền...');
          return;
        }

        stopSyncPolling();
        setSyncingAll(false);
        setSyncProgressText(null);

        if (data?.status === 'completed') {
          setSyncMessage({
            type: 'success',
            text: formatSyncSuccessMessage(data?.message, data?.summary),
          });
          await fetchProjects(currentPage, debouncedSearchTerm);
        } else if (data?.status === 'failed') {
          setSyncMessage({
            type: 'error',
            text: data?.message || 'Đồng bộ dữ liệu từ Bitrix24 thất bại.',
          });
        }
      } catch (pollErr) {
        console.error(pollErr);
      }
    }, 2000);
  }, [currentPage, debouncedSearchTerm, fetchProjects]);

  useEffect(() => {
    fetchProjects(currentPage, debouncedSearchTerm);
  }, [currentPage, debouncedSearchTerm, fetchProjects]);

  useEffect(() => {
    // Kiểm tra xem có tiến trình sync nền nào đang chạy khi mở trang không
    let cancelled = false;
    api.get('/admin/bitrix/sync/status')
      .then((res) => {
        if (!cancelled && res.data?.status === 'running') {
          setSyncingAll(true);
          setSyncProgressText(res.data?.message || 'Đang đồng bộ dưới nền...');
          startSyncPolling();
        }
      })
      .catch(() => {
        // ignore initial status check errors
      });

    return () => {
      cancelled = true;
      stopSyncPolling();
    };
  }, [startSyncPolling]);

  const fetchProjectTasks = async (projectId: number, page = 1, perPage = taskRecordsPerPage) => {
    setLoadingTasks(true);
    try {
      const response = await api.get(`/admin/bitrix/tasks?project_id=${projectId}&page=${page}&per_page=${perPage}`);
      setProjectTasks(response.data.data || []);
      setTaskCurrentPage(response.data.current_page || page);
      setTaskTotalPages(response.data.last_page || 1);
      setTaskTotalCount(response.data.total ?? (response.data.data?.length || 0));
    } catch (err) {
      console.error(err);
    }
    setLoadingTasks(false);
  };

  const openProjectDetail = async (project: BitrixProject) => {
    setSelectedProject(project);
    setViewMode('project');
    setProjectSyncMessage(null);
    setTaskCurrentPage(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    await fetchProjectTasks(project.id, 1, taskRecordsPerPage);
  };

  const backToProjectsList = () => {
    setViewMode('list');
    setSelectedProject(null);
    setSelectedTask(null);
    setProjectSyncMessage(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const backToProjectDetail = () => {
    setViewMode(selectedProject ? 'project' : 'list');
    setSelectedTask(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSyncAll = async () => {
    if (syncingAll) return;
    setSyncingAll(true);
    setSyncMessage(null);
    setSyncProgressText('Đang khởi chạy đồng bộ dữ liệu mới...');
    try {
      const response = await api.post('/admin/bitrix/sync');
      if (response.data?.status === 'running' || response.status === 202) {
        setSyncProgressText(response.data?.message || 'Đang đồng bộ dữ liệu mới Bitrix24 dưới nền...');
        startSyncPolling();
        return;
      }

      setSyncMessage({
        type: 'success',
        text: formatSyncSuccessMessage(response.data?.message, response.data?.summary),
      });
      setSyncingAll(false);
      setSyncProgressText(null);
      await fetchProjects(currentPage, debouncedSearchTerm);
    } catch (err: unknown) {
      const errMsg = getErrorMessage(err, 'Đồng bộ dữ liệu từ Bitrix24 thất bại. Vui lòng thử lại.');
      setSyncMessage({ type: 'error', text: errMsg });
      setSyncingAll(false);
      setSyncProgressText(null);
    }
  };

  const handleSyncProject = async () => {
    if (!selectedProject || syncingProject) return;
    setSyncingProject(true);
    setProjectSyncMessage(null);
    try {
      const response = await api.post(`/admin/bitrix/projects/${selectedProject.id}/sync`);
      if (response.data?.project) {
        setSelectedProject(response.data.project);
      }
      await fetchProjectTasks(selectedProject.id, taskCurrentPage, taskRecordsPerPage);
      const syncedTasks = response.data?.summary?.tasks;
      setProjectSyncMessage({
        type: 'success',
        text: syncedTasks !== undefined
          ? `Đã đồng bộ ${syncedTasks} tác vụ của dự án từ Bitrix24.`
          : (response.data?.message || 'Đã đồng bộ dự án từ Bitrix24.'),
      });
      fetchProjects(currentPage, debouncedSearchTerm);
    } catch (err: unknown) {
      const errMsg = getErrorMessage(err, 'Đồng bộ tác vụ dự án thất bại. Vui lòng thử lại.');
      setProjectSyncMessage({ type: 'error', text: errMsg });
    } finally {
      setSyncingProject(false);
    }
  };

  const openTaskDetail = async (id: number, forceSync = false) => {
    setViewMode('task');
    if (!forceSync) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    if (forceSync) {
      setSyncingTaskDetail(true);
    } else {
      setLoadingTaskDetail(true);
    }
    try {
      const url = forceSync ? `/admin/bitrix/tasks/${id}?force_sync=1` : `/admin/bitrix/tasks/${id}`;
      const response = await api.get(url);
      setSelectedTask(response.data);
    } catch (err) {
      console.error(err);
    }
    setLoadingTaskDetail(false);
    setSyncingTaskDetail(false);
  };

  const handleRecordsPerPageChange = async (newPerPage: number) => {
    setTaskRecordsPerPage(newPerPage);
    setTaskCurrentPage(1);
    if (selectedProject) {
      await fetchProjectTasks(selectedProject.id, 1, newPerPage);
    }
  };

  const handleTaskPageChange = async (nextPage: number) => {
    if (!selectedProject || nextPage < 1 || nextPage > taskTotalPages) return;
    setTaskCurrentPage(nextPage);
    await fetchProjectTasks(selectedProject.id, nextPage, taskRecordsPerPage);
  };

  const formatBitrixActivityDate = (dateStr?: string | null) => {
    if (!dateStr) return '-';
    const d = new Date(dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T'));
    if (isNaN(d.getTime())) return dateStr;
    const day = d.getDate();
    const month = d.getMonth() + 1;
    const year = d.getFullYear();
    const hours = d.getHours();
    const minutes = d.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'pm' : 'am';
    const h12 = (hours % 12 || 12).toString().padStart(2, '0');

    const currentYear = new Date().getFullYear();
    if (year === currentYear) {
      return `${day} tháng ${month}, ${h12}:${minutes} ${ampm}`;
    }
    return `${day} tháng ${month} năm ${year}, ${h12}:${minutes} ${ampm}`;
  };

  const getAvatarUrl = (icon?: string | null) => {
    if (!icon) return null;
    if (icon.includes('default_avatar') || icon.startsWith('/bitrix/images/')) return null;
    if (icon.startsWith('http://') || icon.startsWith('https://')) return icon;
    if (icon.startsWith('/')) return `https://thangmayhaiphat.bitrix24.vn${icon}`;
    return icon;
  };

  const escapeHtml = (input: string): string =>
    input
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const formatBbcode = (content?: string | null): string => {
    if (!content) return '';
    let str = escapeHtml(content.trim());

    // Replace [TABLE][TR][TD]...[/TD][/TR][/TABLE]
    str = str.replace(/\[TABLE\]/gi, '<div class="overflow-x-auto my-1.5"><table class="w-full border-collapse border border-slate-200 text-xs">');
    str = str.replace(/\[\/TABLE\]/gi, '</table></div>');
    str = str.replace(/\[TR\]/gi, '<tr class="border-b border-slate-200">');
    str = str.replace(/\[\/TR\]/gi, '</tr>');
    str = str.replace(/\[TH\]/gi, '<th class="border border-slate-200 bg-slate-50 px-2 py-1 text-left font-semibold">');
    str = str.replace(/\[\/TH\]/gi, '</th>');
    str = str.replace(/\[TD\]/gi, '<td class="border border-slate-200 px-2 py-1 align-top">');
    str = str.replace(/\[\/TD\]/gi, '</td>');

    // Replace [LIST]...[/LIST] and [*]
    str = str.replace(/\[LIST(?:=[^\]]+)?\]/gi, '<ul class="list-disc pl-5 my-1 space-y-0.5">');
    str = str.replace(/\[\/LIST\]/gi, '</ul>');
    str = str.replace(/\[\*\]/gi, '<li>');

    // Replace [USER=123]Name[/USER]
    str = str.replace(/\[USER=[^\]]+\](.*?)\[\/USER\]/gi, '<strong class="text-blue-600 font-semibold">$1</strong>');

    // Replace [URL=url]text[/URL] & [URL]url[/URL]
    str = str.replace(/\[URL=(https?:\/\/[^\]]+)\](.*?)\[\/URL\]/gi, '<a href="$1" target="_blank" rel="noopener noreferrer" class="text-blue-600 font-medium hover:underline">$2</a>');
    str = str.replace(/\[URL=[^\]]+\](.*?)\[\/URL\]/gi, '<span class="text-blue-600 font-medium">$1</span>');
    str = str.replace(/\[URL\](https?:\/\/.*?)\[\/URL\]/gi, '<a href="$1" target="_blank" rel="noopener noreferrer" class="text-blue-600 font-medium hover:underline">$1</a>');
    str = str.replace(/\[URL\](.*?)\[\/URL\]/gi, '<span class="text-blue-600 font-medium">$1</span>');

    // Replace [B], [I], [U], [S]
    str = str.replace(/\[B\]([\s\S]*?)\[\/B\]/gi, '<strong class="font-bold text-slate-900">$1</strong>');
    str = str.replace(/\[I\]([\s\S]*?)\[\/I\]/gi, '<em class="italic">$1</em>');
    str = str.replace(/\[U\]([\s\S]*?)\[\/U\]/gi, '<span class="underline">$1</span>');
    str = str.replace(/\[S\]([\s\S]*?)\[\/S\]/gi, '<span class="line-through">$1</span>');

    // Replace [TIMESTAMP=1772316060 FORMAT=...]
    str = str.replace(/\[TIMESTAMP=(\d+)[^\]]*\]/gi, (_, ts) => {
      try {
        const val = parseInt(ts, 10);
        if (!isNaN(val)) {
          const dt = new Date(val * 1000);
          return dt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) + ' ' + dt.toLocaleDateString('vi-VN');
        }
      } catch {
        // ignore
      }
      return '';
    });

    // Replace [P]text[/P]
    str = str.replace(/\[P\]([\s\S]*?)\[\/P\]/gi, '<p class="my-1">$1</p>');

    // Clean Bitrix internal file tags & remaining tags
    str = str.replace(/\[(?:DISK\s+FILE\s+ID|ATTACH|FILE)[^\]]*\]/gi, '');
    str = str.replace(/\[\/?(?:USER|URL|B|I|U|S|P|ATTACH|FILE|IMG|COLOR|SIZE|TABLE|TR|TH|TD|LIST)[^\]]*\]/gi, '');

    // Convert newlines to <br />
    str = str.replace(/\r\n|\r|\n/g, '<br />');

    return str;
  };

  const getCommentDateLabel = (dateStr?: string | null) => {
    if (!dateStr) return '';
    const d = new Date(dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T'));
    if (isNaN(d.getTime())) return '';
    const currentYear = new Date().getFullYear();
    const options: Intl.DateTimeFormatOptions = d.getFullYear() === currentYear
      ? { weekday: 'long', day: 'numeric', month: 'long' }
      : { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
    const label = d.toLocaleDateString('vi-VN', options);
    return label.charAt(0).toUpperCase() + label.slice(1);
  };

  const formatCommentTime = (dateStr?: string | null) => {
    if (!dateStr) return '';
    const d = new Date(dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T'));
    if (isNaN(d.getTime())) return '';
    const hours = d.getHours();
    const minutes = d.getMinutes().toString().padStart(2, '0');
    const ampm = hours >= 12 ? 'pm' : 'am';
    const h12 = (hours % 12 || 12).toString().padStart(2, '0');
    return `${h12}:${minutes} ${ampm}`;
  };

  const getStatusText = (status: string) => {
    switch (String(status)) {
      case '1': return 'Mới';
      case '2': return 'Chờ thực hiện';
      case '3': return 'Đang tiến hành';
      case '4': return 'Chờ xác nhận';
      case '5': return 'Đã hoàn thành';
      case '6': return 'Đã hoãn';
      default: return `Trạng thái ${status}`;
    }
  };

  const getBackendUrl = (path: string) => {
    if (!path) return '';
    if (path.startsWith('http://') || path.startsWith('https://')) return path;
    const cleanPath = path.replace(/^\/+/, '').replace(/^storage\//, '');
    const bitrixStorageUrl = process.env.NEXT_PUBLIC_BITRIX_STORAGE_URL;
    if (bitrixStorageUrl) {
      return `${bitrixStorageUrl.replace(/\/+$/, '')}/${cleanPath}`;
    }
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';
    const baseUrl = apiUrl.replace(/\/api\/?$/, '');
    return `${baseUrl}/storage/${cleanPath}`;
  };

  const isImageFile = (file: BitrixTaskFile) => {
    const ext = (file.file_type || file.local_path?.split('.').pop() || file.file_name?.split('.').pop() || '').toLowerCase();
    return IMAGE_EXTENSIONS.has(ext);
  };

  const renderUserAvatar = (icon?: string | null, name?: string | null, sizeClass = 'w-5 h-5') => {
    const avatarUrl = getAvatarUrl(icon);
    return (
      <div className="relative flex-shrink-0">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={name || ''}
            width={24}
            height={24}
            className={`${sizeClass} rounded-full object-cover border border-slate-200`}
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
              if ((e.target as HTMLElement).nextElementSibling) {
                ((e.target as HTMLElement).nextElementSibling as HTMLElement).style.display = 'flex';
              }
            }}
          />
        ) : null}
        <div className={`${sizeClass} rounded-full bg-slate-200 flex items-center justify-center text-slate-500 ${avatarUrl ? 'hidden' : 'flex'}`}>
          <User className="w-3 h-3" />
        </div>
      </div>
    );
  };

  const renderFileAttachmentCard = (file: BitrixTaskFile, compact = false) => {
    const fileUrl = getBackendUrl(file.local_path);
    if (isImageFile(file)) {
      if (compact) {
        return (
          <div
            key={file.id}
            onClick={() => setPreviewImage(fileUrl)}
            className="group relative rounded-lg overflow-hidden border border-slate-200 bg-slate-50 cursor-pointer hover:border-blue-400 hover:shadow-sm transition-all"
          >
            <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100 flex items-center justify-center">
              <img
                src={fileUrl}
                alt={file.file_name}
                width={320}
                height={240}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                loading="lazy"
              />
            </div>
            <div className="p-1.5 bg-white text-[11px] truncate text-slate-700 font-medium border-t border-slate-100">
              {file.file_name}
            </div>
          </div>
        );
      }

      return (
        <div
          key={file.id}
          className="group/img relative overflow-hidden rounded-xl border border-slate-200/90 bg-slate-50 shadow-sm hover:shadow-md transition-all"
        >
          <div
            className="cursor-zoom-in bg-slate-100 flex items-center justify-center overflow-hidden max-h-[520px]"
            onClick={() => setPreviewImage(fileUrl)}
            title="Nhấn để phóng to ảnh"
          >
            <img
              src={fileUrl}
              alt={file.file_name}
              width={640}
              height={480}
              className="w-full h-auto max-h-[520px] object-contain transition-transform duration-200 group-hover/img:scale-[1.01]"
              loading="lazy"
            />
          </div>
          <div className="px-3.5 py-2 bg-white flex items-center justify-between text-xs text-slate-600 border-t border-slate-100">
            <span className="truncate font-semibold text-slate-800" title={file.file_name}>
              {file.file_name}
            </span>
            <div className="flex items-center gap-2 flex-shrink-0 ml-3">
              <button
                type="button"
                onClick={() => setPreviewImage(fileUrl)}
                className="px-2.5 py-1 rounded-md bg-blue-50 text-blue-600 hover:bg-blue-100 font-semibold flex items-center gap-1 transition-colors text-[11px]"
              >
                <ZoomIn className="w-3.5 h-3.5" /> Phóng to
              </button>
              <a
                href={fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-1 rounded-md bg-slate-100 text-slate-600 hover:bg-slate-200 font-semibold flex items-center gap-1 transition-colors text-[11px]"
              >
                <ExternalLink className="w-3.5 h-3.5" /> Mở tab mới
              </a>
            </div>
          </div>
        </div>
      );
    }

    return (
      <a
        key={file.id}
        href={fileUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-blue-50/60 hover:border-blue-300 transition-all group"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center flex-shrink-0">
            <FileText className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-slate-800 truncate group-hover:text-blue-700" title={file.file_name}>
              {file.file_name}
            </p>
            <p className="text-[10px] uppercase font-medium text-slate-400">
              {file.file_type || 'Tệp đính kèm'}
            </p>
          </div>
        </div>
        <Download className="w-4 h-4 text-slate-400 group-hover:text-blue-600 flex-shrink-0" />
      </a>
    );
  };

  return (
    <>
      {viewMode === 'list' && (
        <div className="space-y-6">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <Folder className="w-7 h-7 text-[#285c9a]" />
            Dữ liệu Dự án Bitrix24
          </h1>
          <p className="text-slate-500 text-sm mt-1">Quản lý và theo dõi các dự án đồng bộ từ Bitrix24</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-start lg:justify-end">
          {!loading && (
            <>
              <div className="flex flex-col items-end px-4 py-2 bg-blue-50 border border-blue-100 rounded-xl">
                <span className="text-xs text-blue-600 font-medium">Tổng dự án</span>
                <span className="text-xl font-bold text-blue-700">{totalProjectsCount}</span>
              </div>
              <div className="flex flex-col items-end px-4 py-2 bg-emerald-50 border border-emerald-100 rounded-xl">
                <span className="text-xs text-emerald-600 font-medium">Tổng tác vụ</span>
                <span className="text-xl font-bold text-emerald-700">{totalTasksCount}</span>
              </div>
            </>
          )}
          <button
            type="button"
            onClick={handleSyncAll}
            disabled={syncingAll}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold bg-[#285c9a] text-white hover:bg-[#1e4a80] disabled:opacity-60 disabled:cursor-not-allowed transition-all shadow-sm cursor-pointer"
            title="Chỉ kéo và đồng bộ dữ liệu mới từ Bitrix24"
          >
            <RefreshCw className={`w-4 h-4 ${syncingAll ? 'animate-spin' : ''}`} />
            {syncingAll ? (syncProgressText || 'Đang đồng bộ...') : 'Đồng bộ từ Bitrix'}
          </button>
        </div>
      </div>

      {syncMessage && (
        <div
          className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm font-medium ${
            syncMessage.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {syncMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            )}
            <span>{syncMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setSyncMessage(null)}
            className="p-1 rounded-lg hover:bg-black/5 transition-colors"
            title="Đóng thông báo"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
        <div className="p-6 border-b border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="relative w-full sm:w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              id="bitrix-project-search"
              name="bitrix_project_search"
              type="text"
              placeholder="Tìm kiếm dự án..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#285c9a]/20 focus:border-[#285c9a] transition-all text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-12 flex justify-center items-center">
              <Loader2 className="w-8 h-8 text-[#285c9a] animate-spin" />
            </div>
          ) : (
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-600 font-medium border-b border-slate-200 whitespace-nowrap">
                <tr>
                  <th className="px-6 py-4">Tên Dự án</th>
                  <th className="px-6 py-4 w-40">Ngày bắt đầu</th>
                  <th className="px-6 py-4 w-40">Ngày kết thúc</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {projects.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-6 py-12 text-center text-slate-500">
                      Không tìm thấy dự án nào.
                    </td>
                  </tr>
                ) : (
                  projects.map((project) => (
                    <tr
                      key={project.id}
                      onClick={() => openProjectDetail(project)}
                      className="hover:bg-blue-50 transition-colors cursor-pointer group"
                    >
                      <td className="px-6 py-4">
                        <p className="font-semibold text-slate-800 whitespace-normal leading-relaxed group-hover:text-blue-700 transition-colors">
                          {project.name}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-slate-600 whitespace-nowrap">
                        {(project.project_date_start || project.start_date) ? new Date(project.project_date_start || project.start_date!).toLocaleDateString('vi-VN') : '-'}
                      </td>
                      <td className="px-6 py-4 text-slate-600 whitespace-nowrap">
                        {(project.project_date_finish || project.end_date) ? new Date(project.project_date_finish || project.end_date!).toLocaleDateString('vi-VN') : '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination UI */}
        {!loading && totalPages > 1 && (
          <div className="px-6 py-4 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between bg-slate-50/50 gap-4">
            <span className="text-sm text-slate-500">
              Trang <strong className="font-medium text-slate-700">{currentPage}</strong> trên <strong className="font-medium text-slate-700">{totalPages}</strong>
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                Trước
              </button>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </div>
        </div>
      )}

      {/* VIEW: PROJECT DETAILS & TASKS LIST (FULL PAGE) */}
      {viewMode === 'project' && selectedProject && (
        <div className="space-y-6 pb-20">
          {/* Top Sticky Navigation Header */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 sticky top-16 z-20 backdrop-blur-md">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={backToProjectsList}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer flex-shrink-0"
              >
                <ArrowLeft className="w-4 h-4 text-slate-600" />
                <span>Quay lại danh sách</span>
              </button>
              <div className="h-5 w-[1px] bg-slate-200 hidden sm:block flex-shrink-0" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-blue-50 text-[#285c9a] border border-blue-200/60 uppercase tracking-wider font-mono">
                    Chi tiết dự án
                  </span>
                  <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-mono">
                    #{selectedProject.bitrix_id}
                  </span>
                </div>
                <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate max-w-2xl mt-0.5">
                  {selectedProject.name}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2.5 self-end md:self-auto flex-shrink-0">
              <button
                type="button"
                onClick={handleSyncProject}
                disabled={syncingProject}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#285c9a] text-white hover:bg-[#1e4a80] disabled:opacity-50 transition-all shadow-md shadow-blue-900/15 cursor-pointer"
                title="Đồng bộ lại danh sách tác vụ của dự án này từ Bitrix24"
              >
                <RefreshCw className={`w-4 h-4 ${syncingProject ? 'animate-spin' : ''}`} />
                {syncingProject ? 'Đang đồng bộ...' : 'Đồng bộ từ Bitrix'}
              </button>
            </div>
          </div>

          <div className="space-y-6">
            {projectSyncMessage && (
              <div
                className={`flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-sm font-medium ${
                  projectSyncMessage.type === 'success'
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50 border-rose-200 text-rose-800'
                }`}
              >
                <div className="flex items-center gap-2">
                  {projectSyncMessage.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  )}
                  <span>{projectSyncMessage.text}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setProjectSyncMessage(null)}
                  className="p-1 rounded-lg hover:bg-black/5 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <h2 className="text-xl font-bold text-slate-900 mb-2">{selectedProject.name}</h2>
                    {selectedProject.description?.trim() && (
                      <div
                        className="text-sm text-slate-600 mb-4 whitespace-pre-wrap"
                        dangerouslySetInnerHTML={{ __html: formatBbcode(selectedProject.description) }}
                      />
                    )}
                    <div className="flex flex-wrap gap-4 text-sm">
                      {selectedProject.customer && (
                        <span className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 border border-emerald-100 text-emerald-700 rounded-lg font-medium">
                          <User className="w-4 h-4" />
                          KH: {selectedProject.customer.name}
                        </span>
                      )}
                      <span className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 border border-slate-200 text-slate-700 rounded-lg">
                        <Calendar className="w-4 h-4" />
                        Bắt đầu: {(selectedProject.project_date_start || selectedProject.start_date) ? new Date(selectedProject.project_date_start || selectedProject.start_date!).toLocaleDateString('vi-VN') : '-'}
                      </span>
                      <span className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 border border-slate-200 text-slate-700 rounded-lg">
                        <Calendar className="w-4 h-4" />
                        Kết thúc: {(selectedProject.project_date_finish || selectedProject.end_date) ? new Date(selectedProject.project_date_finish || selectedProject.end_date!).toLocaleDateString('vi-VN') : '-'}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
                      <Briefcase className="w-5 h-5 text-[#285c9a]" />
                      Danh sách Tác vụ trong dự án
                    </h3>
                    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-xs">
                      {loadingTasks ? (
                        <div className="p-8 flex justify-center items-center">
                          <Loader2 className="w-6 h-6 text-[#285c9a] animate-spin" />
                        </div>
                      ) : projectTasks.length === 0 ? (
                        <div className="p-8 text-center text-slate-500 text-sm">
                          Dự án này chưa có tác vụ nào.
                        </div>
                      ) : (
                        <div>
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm border-collapse">
                              <thead className="bg-[#fcfdfe] border-b border-slate-200 text-slate-600 font-semibold text-xs tracking-normal">
                                <tr>
                                  <th className="px-4 py-3 min-w-[340px]">
                                    <div className="flex items-center gap-2">
                                      <Settings className="w-3.5 h-3.5 text-slate-400" />
                                      <span>Tên</span>
                                    </div>
                                  </th>
                                  <th className="px-4 py-3 whitespace-nowrap min-w-[170px]">Hoạt động</th>
                                  <th className="px-4 py-3 whitespace-nowrap min-w-[120px]">Hạn chót</th>
                                  <th className="px-4 py-3 whitespace-nowrap min-w-[190px]">Người tạo</th>
                                  <th className="px-4 py-3 whitespace-nowrap min-w-[190px]">Người được phân công</th>
                                  <th className="px-4 py-3 whitespace-nowrap min-w-[120px]">Trạng thái</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 bg-white">
                                {projectTasks.map(task => {
                                  const creator = task.creator_data || (task.creator ? { name: task.creator.name, icon: '' } : { name: task.created_by, icon: '' });
                                  const resp = task.responsible_data || (task.responsible ? { name: task.responsible.name, icon: '' } : { name: task.responsible_id, icon: '' });
                                  const isCompleted = String(task.status) === '5';

                                  return (
                                    <tr
                                      key={task.id}
                                      className="hover:bg-[#eef7fd] transition-colors cursor-pointer group"
                                      onClick={() => openTaskDetail(task.id)}
                                    >
                                      <td className="px-4 py-3">
                                        <div className="flex flex-col min-w-0">
                                          <span className={`text-xs md:text-sm leading-snug break-words ${isCompleted ? 'line-through text-slate-400 group-hover:text-slate-500 font-normal' : 'text-slate-700 group-hover:text-blue-700 font-medium'}`}>
                                            {task.title}
                                          </span>
                                          <div className="flex items-center gap-3 mt-1 text-[11px] text-slate-400 font-medium">
                                            {(task.comments_count !== undefined && task.comments_count > 0) && (
                                              <span className="inline-flex items-center gap-1 hover:text-slate-600">
                                                <MessageSquare className="w-3.5 h-3.5 text-slate-400" />
                                                {task.comments_count}
                                              </span>
                                            )}
                                            {(task.files_count !== undefined && task.files_count > 0) && (
                                              <span className="inline-flex items-center gap-1 hover:text-slate-600">
                                                <Paperclip className="w-3.5 h-3.5 text-slate-400" />
                                                {task.files_count}
                                              </span>
                                            )}
                                            {task.is_recurrent && (
                                              <span title="Tác vụ lặp lại định kỳ" className="inline-flex items-center">
                                                <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                                              </span>
                                            )}
                                          </div>
                                        </div>
                                      </td>

                                      <td className="px-4 py-3 whitespace-nowrap">
                                        <div className="flex items-center text-xs text-slate-600">
                                          {task.new_comments_count && task.new_comments_count > 0 ? (
                                            <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#75b73d] text-white text-[10px] font-bold mr-1.5 flex-shrink-0">
                                              {task.new_comments_count}
                                            </span>
                                          ) : null}
                                          <span>{formatBitrixActivityDate(task.activity_date)}</span>
                                        </div>
                                      </td>

                                      <td className="px-4 py-3 whitespace-nowrap">
                                        {isCompleted ? (
                                          <span className="inline-block px-3 py-0.5 rounded-full text-xs font-normal text-slate-600 bg-white border border-slate-200 shadow-2xs">
                                            Đã hoàn thành
                                          </span>
                                        ) : (
                                          <span className="text-xs text-slate-600">
                                            {task.deadline ? new Date(task.deadline).toLocaleDateString('vi-VN') : '-'}
                                          </span>
                                        )}
                                      </td>

                                      <td className="px-4 py-3 whitespace-nowrap">
                                        <div className="flex items-center gap-2">
                                          {renderUserAvatar(creator.icon, creator.name)}
                                          <span className="text-xs text-slate-700 truncate max-w-[150px]" title={creator.name || ''}>
                                            {creator.name || '-'}
                                          </span>
                                        </div>
                                      </td>

                                      <td className="px-4 py-3 whitespace-nowrap">
                                        <div className="flex items-center gap-2">
                                          {renderUserAvatar(resp.icon, resp.name)}
                                          <span className="text-xs text-slate-700 font-medium truncate max-w-[150px]" title={resp.name || ''}>
                                            {resp.name || '-'}
                                          </span>
                                        </div>
                                      </td>

                                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-700">
                                        {getStatusText(task.status)}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>

                          {/* FOOTER BAR: PHÂN TRANG & SỐ BẢN GHI */}
                          <div className="p-4 bg-white border-t border-slate-200 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 select-none">
                            <div className="flex flex-wrap items-center gap-6 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                              <span>HIỂN THỊ: {projectTasks.length} / {taskTotalCount}</span>
                              <span>TRANG: {taskCurrentPage} / {taskTotalPages}</span>
                              {taskTotalPages > 1 && (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={taskCurrentPage === 1}
                                    onClick={() => handleTaskPageChange(taskCurrentPage - 1)}
                                    className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed normal-case font-semibold"
                                  >
                                    Trước
                                  </button>
                                  <button
                                    type="button"
                                    disabled={taskCurrentPage === taskTotalPages}
                                    onClick={() => handleTaskPageChange(taskCurrentPage + 1)}
                                    className="px-2.5 py-1 rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed normal-case font-semibold"
                                  >
                                    Sau
                                  </button>
                                </div>
                              )}
                            </div>
                            <div className="flex items-center gap-2 text-xs font-bold text-slate-600 uppercase">
                              <label htmlFor="bitrix-tasks-per-page">BẢN GHI:</label>
                              <div className="relative">
                                <select
                                  id="bitrix-tasks-per-page"
                                  name="bitrix_tasks_per_page"
                                  value={taskRecordsPerPage}
                                  onChange={(e) => handleRecordsPerPageChange(Number(e.target.value))}
                                  className="appearance-none bg-white border border-slate-300 rounded px-3 py-1 pr-7 text-xs font-semibold text-slate-700 focus:outline-none focus:border-sky-500 cursor-pointer"
                                >
                                  <option value="10">10</option>
                                  <option value="20">20</option>
                                  <option value="50">50</option>
                                  <option value="100">100</option>
                                </select>
                                <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

      {/* VIEW: TASK DETAILS (FULL PAGE: COMMENTS & FILES) */}
      {viewMode === 'task' && (
        <div className="space-y-6 pb-20">
          {/* Top Sticky Navigation Header */}
          <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200/90 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4 sticky top-16 z-20 backdrop-blur-md">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={backToProjectDetail}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-all cursor-pointer flex-shrink-0"
              >
                <ArrowLeft className="w-4 h-4 text-slate-600" />
                <span>{selectedProject ? 'Quay lại dự án' : 'Quay lại danh sách'}</span>
              </button>
              <div className="h-5 w-[1px] bg-slate-200 hidden sm:block flex-shrink-0" />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/60 uppercase tracking-wider font-mono">
                    Chi tiết tác vụ
                  </span>
                  {selectedTask && (
                    <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200 font-mono">
                      #TASK_{selectedTask.bitrix_id}
                    </span>
                  )}
                </div>
                <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate max-w-2xl mt-0.5">
                  {selectedTask?.title || 'Đang tải thông tin tác vụ...'}
                </h1>
              </div>
            </div>

            {selectedTask && (
              <div className="flex items-center gap-2.5 self-end md:self-auto flex-shrink-0">
                <button
                  type="button"
                  onClick={() => openTaskDetail(selectedTask.id, true)}
                  disabled={syncingTaskDetail}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#285c9a] text-white hover:bg-[#1e4a80] disabled:opacity-50 transition-all shadow-md shadow-blue-900/15 cursor-pointer"
                  title="Đồng bộ lại bình luận và hình ảnh từ Bitrix24"
                >
                  <RefreshCw className={`w-4 h-4 ${syncingTaskDetail ? 'animate-spin' : ''}`} />
                  {syncingTaskDetail ? 'Đang đồng bộ...' : 'Đồng bộ từ Bitrix'}
                </button>
              </div>
            )}
          </div>

          {loadingTaskDetail ? (
            <div className="bg-white rounded-2xl p-16 border border-slate-200 shadow-sm flex justify-center items-center">
              <Loader2 className="w-8 h-8 text-[#285c9a] animate-spin" />
            </div>
          ) : selectedTask && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* CỘT TRÁI: THÔNG TIN TÁC VỤ */}
              <div className="lg:col-span-4 space-y-4">
                        {/* Box 1: Header & Description */}
                        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200/60">
                          <h2 className="text-[17px] font-bold text-slate-900 leading-tight mb-2">
                            {selectedTask.title}
                          </h2>
                          {selectedTask.description?.trim() && (
                            <div
                              className="text-[13px] text-slate-700 leading-relaxed mt-2 pt-2 border-t border-slate-100 break-words"
                              dangerouslySetInnerHTML={{ __html: formatBbcode(selectedTask.description) }}
                            />
                          )}
                        </div>

                        {/* Box 2: Attributes */}
                        <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200/60">
                          <table className="w-full text-[13px]">
                            <tbody className="divide-y divide-slate-100">
                              <tr>
                                <td className="py-2 text-slate-500 w-2/5 align-top">Chủ sở hữu:</td>
                                <td className="py-2 text-slate-800 font-medium">
                                  <div className="flex items-center gap-2">
                                    {renderUserAvatar(
                                      selectedTask.creator_data?.icon,
                                      selectedTask.creator_data?.name || (selectedTask.creator ? selectedTask.creator.name : selectedTask.created_by)
                                    )}
                                    <span className="truncate">{selectedTask.creator_data?.name || (selectedTask.creator ? selectedTask.creator.name : selectedTask.created_by)}</span>
                                  </div>
                                </td>
                              </tr>
                              <tr>
                                <td className="py-2 text-slate-500 align-top">Người được phân công:</td>
                                <td className="py-2 text-slate-800 font-medium">
                                  <div className="flex items-center gap-2">
                                    {renderUserAvatar(
                                      selectedTask.responsible_data?.icon,
                                      selectedTask.responsible_data?.name || (selectedTask.responsible ? selectedTask.responsible.name : selectedTask.responsible_id)
                                    )}
                                    <span className="truncate">{selectedTask.responsible_data?.name || (selectedTask.responsible ? selectedTask.responsible.name : (selectedTask.responsible_id || 'Chưa phân công'))}</span>
                                  </div>
                                </td>
                              </tr>
                              <tr>
                                <td className="py-2 text-slate-500 align-top">Hạn chót:</td>
                                <td className="py-2 text-slate-800 font-medium">
                                  <div className="flex items-center gap-2 text-blue-600">
                                    <Calendar className="w-3.5 h-3.5" />
                                    {selectedTask.deadline ? new Date(selectedTask.deadline).toLocaleString('vi-VN') : '-'}
                                  </div>
                                </td>
                              </tr>
                              <tr>
                                <td className="py-2 text-slate-500 align-top">Trạng thái:</td>
                                <td className="py-2 font-medium">
                                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                                    String(selectedTask.status) === '5' ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : 'bg-slate-100 text-slate-700'
                                  }`}>
                                    {String(selectedTask.status) === '5' && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                                    {getStatusText(selectedTask.status)}
                                  </span>
                                </td>
                              </tr>
                              {(selectedTask.created_date || selectedTask.created_at) && (
                                <tr>
                                  <td className="py-2 text-slate-500 align-top">Ngày tạo:</td>
                                  <td className="py-2 text-slate-700 text-xs font-medium">
                                    {new Date(selectedTask.created_date || selectedTask.created_at!).toLocaleString('vi-VN')}
                                  </td>
                                </tr>
                              )}
                              {selectedTask.is_recurrent && (
                                <tr>
                                  <td className="py-2 text-slate-500 align-top">Lặp lại:</td>
                                  <td className="py-2 text-slate-700 text-xs font-medium">
                                    <span className="inline-flex items-center gap-1 text-blue-600 bg-blue-50 px-2 py-0.5 rounded border border-blue-100 font-semibold">
                                      <RefreshCw className="w-3 h-3" /> Tác vụ định kỳ
                                    </span>
                                  </td>
                                </tr>
                              )}
                              <tr>
                                <td className="py-2 text-slate-500 align-top">Mã ID:</td>
                                <td className="py-2">
                                  <div className="flex items-center gap-1.5 text-slate-500 text-xs">
                                    <span className="font-mono font-medium">#TASK_{selectedTask.bitrix_id}</span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        navigator.clipboard.writeText(selectedTask.bitrix_id);
                                        setCopiedTaskId(true);
                                        setTimeout(() => setCopiedTaskId(false), 2000);
                                      }}
                                      className="inline-flex items-center gap-1 p-1 hover:text-slate-800 rounded transition-colors text-slate-400"
                                      title="Sao chép ID"
                                    >
                                      {copiedTaskId ? (
                                        <>
                                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                                          <span className="text-[11px] font-semibold text-emerald-600">Đã sao chép</span>
                                        </>
                                      ) : (
                                        <Copy className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        {/* Box 3: THÔNG TIN KHÁCH HÀNG */}
                        {(() => {
                          const customer = selectedTask.customer_data || selectedProject?.customer;
                          return (
                            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200/60">
                              <div className="flex items-center justify-between mb-3">
                                <h3 className="font-bold text-slate-800 flex items-center gap-2 text-[13px]">
                                  <div className="w-5 h-5 rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center">
                                    <User className="w-3.5 h-3.5" />
                                  </div>
                                  Thông tin khách hàng
                                </h3>
                                {customer?.bitrix_id && (
                                  <span className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-medium text-slate-500">
                                    CRM #{customer.bitrix_id}
                                  </span>
                                )}
                              </div>

                              {customer ? (
                                <div className="space-y-2.5 text-[13px]">
                                  <div>
                                    <span className="text-slate-400 text-xs block mb-0.5">Khách hàng / Liên lạc:</span>
                                    <span className="font-semibold text-slate-900 leading-snug block">
                                      {customer.name}
                                    </span>
                                  </div>

                                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                                    <span className="text-slate-400 text-xs">Số điện thoại:</span>
                                    {customer.phone ? (
                                      <a
                                        href={`tel:${customer.phone}`}
                                        className="font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-1.5 hover:underline"
                                      >
                                        <Phone className="w-3.5 h-3.5 text-emerald-600" />
                                        {customer.phone}
                                      </a>
                                    ) : (
                                      <span className="text-slate-400 text-xs italic">Chưa có SĐT</span>
                                    )}
                                  </div>

                                  {customer.email && (
                                    <div className="pt-1.5 border-t border-slate-100 flex items-center justify-between">
                                      <span className="text-slate-400 text-xs">Email:</span>
                                      <a
                                        href={`mailto:${customer.email}`}
                                        className="font-medium text-blue-600 hover:text-blue-800 flex items-center gap-1.5 hover:underline truncate max-w-[190px]"
                                      >
                                        <Mail className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" />
                                        <span className="truncate">{customer.email}</span>
                                      </a>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <p className="text-xs text-slate-400 italic">Chưa có thông tin khách hàng gắn với tác vụ này</p>
                              )}
                            </div>
                          );
                        })()}

                        {/* Box 4: Dự án liên quan */}
                        {selectedProject && (
                          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200/60">
                            <h3 className="font-bold text-slate-800 flex items-center gap-2 mb-2 text-[13px]">
                              <div className="w-5 h-5 rounded-md bg-blue-50 text-blue-600 flex items-center justify-center">
                                <Folder className="w-3.5 h-3.5" />
                              </div>
                              Dự án
                            </h3>
                            <p className="text-[13px] font-medium text-slate-800 leading-snug">
                              {selectedProject.name}
                            </p>
                          </div>
                        )}

                        {/* Box 5: Người quan sát */}
                        {selectedTask.auditors_data && selectedTask.auditors_data.length > 0 && (
                          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200/60">
                            <h3 className="font-bold text-slate-800 flex items-center gap-2 mb-3 text-[13px]">
                              <div className="w-5 h-5 rounded-md bg-indigo-50 text-indigo-600 flex items-center justify-center">
                                <Users className="w-3.5 h-3.5" />
                              </div>
                              Người quan sát ({selectedTask.auditors_data.length})
                            </h3>
                            <div className="space-y-2.5">
                              {selectedTask.auditors_data.map((auditor, idx) => (
                                <div key={idx} className="flex items-center gap-2.5">
                                  {auditor.icon ? (
                                    <img
                                      src={getAvatarUrl(auditor.icon)!}
                                      alt={auditor.name}
                                      width={28}
                                      height={28}
                                      className="w-7 h-7 rounded-full object-cover border border-slate-200 flex-shrink-0"
                                    />
                                  ) : (
                                    <div className="w-7 h-7 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center text-xs font-bold flex-shrink-0">
                                      {auditor.name?.charAt(0) || 'U'}
                                    </div>
                                  )}
                                  <div className="flex flex-col min-w-0">
                                    <span className="text-[13px] font-semibold text-slate-800 truncate">{auditor.name}</span>
                                    {auditor.workPosition && (
                                      <span className="text-[11px] text-slate-400 truncate">{auditor.workPosition}</span>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Box 6: Hình ảnh / Tập tin ở cột trái */}
                        {selectedTask.files && selectedTask.files.length > 0 && (
                          <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200/60">
                            <div className="flex items-center justify-between mb-3">
                              <h3 className="font-bold text-slate-800 flex items-center gap-2 text-[13px]">
                                <Paperclip className="w-4 h-4 text-emerald-500" />
                                Tập tin: {selectedTask.files.length}
                              </h3>
                              <span className="text-[11px] text-slate-400 font-medium">
                                {selectedTask.files.length} ảnh/tập tin
                              </span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                              {selectedTask.files.map(file => renderFileAttachmentCard(file, true))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* CỘT PHẢI: CHAT / BÌNH LUẬN & ẢNH BẢO TRÌ */}
                      <div className="lg:col-span-8 flex flex-col rounded-2xl border border-slate-200 shadow-sm overflow-hidden bg-gradient-to-b from-[#bce0fd]/30 via-[#e5f0fa] to-[#eef6fc]">
                        {/* Chat Header */}
                        <div className="h-[60px] bg-white/95 backdrop-blur-md border-b border-slate-200/80 z-10 flex items-center justify-between px-6 flex-shrink-0 shadow-xs">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-blue-50 flex items-center justify-center text-blue-600 border border-blue-100 shadow-xs">
                              <MessageSquare className="w-5 h-5" />
                            </div>
                            <div>
                              <h3 className="font-bold text-[15px] text-slate-900 leading-tight">Cuộc trò chuyện tác vụ</h3>
                              <p className="text-[12px] text-slate-500 font-medium">
                                {selectedTask.comments ? selectedTask.comments.length : 0} tin nhắn & nhật ký trao đổi
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Chat Body */}
                        <div className="p-5 sm:p-6 flex flex-col gap-4 min-h-[480px]">
                          {/* Top Task Summary Card */}
                          <div className="flex flex-col items-center my-2 w-full">
                            <span className="px-3.5 py-1 bg-[#d5e6f5] rounded-full text-[11px] font-semibold text-slate-600 shadow-xs mb-3 border border-white/50">
                              {(selectedTask.created_date || selectedTask.created_at) ? getCommentDateLabel(selectedTask.created_date || selectedTask.created_at) : 'Khởi tạo tác vụ'}
                            </span>

                            <div className="w-full max-w-2xl bg-[#edf7ee] border border-[#c3e6cb] rounded-2xl p-4 shadow-xs">
                              <div className="text-[13px] text-slate-700 mb-3 font-medium">
                                <strong className="text-blue-600 font-bold">
                                  {selectedTask.creator_data?.name || (selectedTask.creator ? selectedTask.creator.name : selectedTask.created_by)}
                                </strong> đã tạo tác vụ này.
                              </div>
                              <div className="bg-white/90 rounded-xl p-3.5 border border-[#b7e4c7]/60 space-y-2.5">
                                <div className="flex items-start gap-2.5 text-blue-600 font-bold text-[14px]">
                                  <div className="w-5 h-5 mt-0.5 rounded-full bg-blue-500 text-white flex items-center justify-center text-[10px] flex-shrink-0">
                                    <User className="w-3 h-3" />
                                  </div>
                                  <span className="leading-snug">{selectedTask.title}</span>
                                </div>
                                <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[12.5px] pt-2 border-t border-slate-100">
                                  <div>
                                    <span className="text-slate-400">Trạng thái: </span>
                                    <span className="font-bold text-emerald-700">{getStatusText(selectedTask.status)}</span>
                                  </div>
                                  <div>
                                    <span className="text-slate-400">Chủ sở hữu: </span>
                                    <span className="font-semibold text-slate-800">
                                      {selectedTask.creator_data?.name || (selectedTask.creator ? selectedTask.creator.name : selectedTask.created_by)}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-slate-400">Người thực hiện: </span>
                                    <span className="font-semibold text-slate-800">
                                      {selectedTask.responsible_data?.name || (selectedTask.responsible ? selectedTask.responsible.name : selectedTask.responsible_id)}
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-slate-400">Hạn chót: </span>
                                    <span className="font-medium text-slate-800">
                                      {selectedTask.deadline ? new Date(selectedTask.deadline).toLocaleString('vi-VN') : '-'}
                                    </span>
                                  </div>
                                  {selectedProject && (
                                    <div className="col-span-2 pt-1 border-t border-slate-50 truncate">
                                      <span className="text-slate-400">Dự án: </span>
                                      <span className="font-semibold text-slate-700">{selectedProject.name}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Danh sách bình luận & Ảnh đính kèm */}
                          {(!selectedTask.comments || selectedTask.comments.length === 0) ? (
                            <div className="flex justify-center mt-8">
                              <span className="px-4 py-2 bg-[#d5e6f5]/60 rounded-full text-xs text-slate-500 font-medium">Chưa có bình luận nào khác</span>
                            </div>
                          ) : (
                            (() => {
                              let lastDate = '';
                              return selectedTask.comments.map((comment) => {
                                const commentDate = getCommentDateLabel(comment.created_at);
                                const showDate = commentDate && commentDate !== lastDate;
                                if (showDate) {
                                  lastDate = commentDate;
                                }

                                let displayName = comment.author_name || 'Người dùng';
                                if (displayName.toLowerCase() === 'system' || displayName.toLowerCase() === 'hệ thống') {
                                  const match = comment.post_message?.match(/\[USER=[^\]]+\](.*?)\[\/USER\]/i);
                                  if (match && match[1]) {
                                    displayName = match[1];
                                  }
                                }

                                const isApproval = comment.post_message?.includes('phê duyệt và đóng tác vụ');

                                return (
                                  <div key={comment.id} className="flex flex-col gap-2">
                                    {showDate && (
                                      <div className="flex justify-center my-2">
                                        <span className="px-3.5 py-1 bg-[#d5e6f5] rounded-full text-[11px] font-semibold text-slate-600 shadow-xs border border-white/50">
                                          {commentDate}
                                        </span>
                                      </div>
                                    )}

                                    <div className="flex gap-3 max-w-[92%] items-start group">
                                      <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-blue-600 to-indigo-500 text-white flex items-center justify-center font-bold text-sm flex-shrink-0 shadow-sm mt-0.5 overflow-hidden border-2 border-white">
                                        {displayName.charAt(0).toUpperCase()}
                                      </div>

                                      <div className="flex flex-col flex-1 min-w-0">
                                        <div className={`bg-white px-4 py-3 rounded-2xl rounded-tl-sm shadow-xs border transition-all ${
                                          isApproval ? 'border-emerald-300 bg-emerald-50/40 shadow-sm' : 'border-slate-100'
                                        }`}>
                                          <div className="flex justify-between items-baseline gap-4 mb-2">
                                            <span className="text-[13px] font-bold text-blue-600 truncate">
                                              {displayName}
                                            </span>
                                            <span className="text-[10px] text-slate-400 font-medium whitespace-nowrap">
                                              {formatCommentTime(comment.created_at)}
                                            </span>
                                          </div>

                                          {/* HIỂN THỊ TỆP / HÌNH ẢNH TRONG CHAT */}
                                          {comment.files && comment.files.length > 0 && (
                                            <div className="space-y-3 mb-2.5">
                                              {comment.files.map(file => renderFileAttachmentCard(file, false))}
                                            </div>
                                          )}

                                          {/* NỘI DUNG BÌNH LUẬN ĐÃ FORMAT BBCODE */}
                                          <div
                                            className="text-[13.5px] text-slate-800 leading-relaxed break-words"
                                            dangerouslySetInnerHTML={{ __html: formatBbcode(comment.post_message) }}
                                          />
                                        </div>
                                      </div>
                                    </div>
                                  </div>
                                );
                              });
                            })()
                          )}

                          {/* Hiển thị tệp tác vụ nếu chưa có trong bình luận nào */}
                          {(() => {
                            const commentFileIds = new Set(
                              (selectedTask.comments || []).flatMap(c => (c.files || []).map(f => f.id))
                            );
                            const unassignedTaskFiles = (selectedTask.files || []).filter(f => !commentFileIds.has(f.id));

                            if (unassignedTaskFiles.length === 0) return null;
                            return (
                              <div className="flex gap-3 max-w-[92%] items-start my-2">
                                <div className="w-9 h-9 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-sm flex-shrink-0 shadow-sm mt-0.5 border-2 border-white">
                                  <Paperclip className="w-4 h-4" />
                                </div>
                                <div className="bg-white p-3.5 rounded-2xl rounded-tl-sm shadow-xs border border-slate-100 flex-1">
                                  <div className="text-[13px] font-bold text-emerald-700 mb-2.5 flex items-center gap-1.5">
                                    <Paperclip className="w-4 h-4" />
                                    Tệp đính kèm tác vụ ({unassignedTaskFiles.length})
                                  </div>
                                  <div className="space-y-3">
                                    {unassignedTaskFiles.map(file => renderFileAttachmentCard(file, false))}
                                  </div>
                                </div>
                              </div>
                            );
                          })()}
                        </div>
                      </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL PHÓNG TO ẢNH (LIGHTBOX) */}
      {previewImage && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/85 backdrop-blur-md animate-in fade-in duration-150"
          onClick={() => setPreviewImage(null)}
        >
          <div
            className="relative max-w-5xl max-h-[92vh] w-full flex flex-col items-center justify-center"
            onClick={e => e.stopPropagation()}
          >
            <div className="absolute top-2 right-2 flex items-center gap-2 z-20">
              <a
                href={previewImage}
                target="_blank"
                rel="noopener noreferrer"
                className="p-2.5 rounded-full bg-slate-800/80 hover:bg-slate-700 text-white shadow-lg transition-colors"
                title="Mở ảnh gốc trong tab mới"
              >
                <ExternalLink className="w-5 h-5" />
              </a>
              <button
                onClick={() => setPreviewImage(null)}
                className="p-2.5 rounded-full bg-slate-800/80 hover:bg-rose-600 text-white shadow-lg transition-colors"
                title="Đóng"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={previewImage}
              alt="Ảnh bảo trì phóng to"
              className="max-h-[85vh] max-w-full rounded-2xl object-contain shadow-2xl border border-white/20 bg-slate-900/50"
            />
          </div>
        </div>
      )}
    </>
  );
}
