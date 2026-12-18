import {
  Calendar,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useState } from 'react';
import { usePreferences } from '../context/PreferencesContext';
import { apiFetch } from '../lib/api';
import type { AdminEvent, AdminEventCategory, AdminEventPriority } from '../types';

interface EventCalendarViewProps {
  events: AdminEvent[];
  canDelete: boolean;
  onRefreshEvents: () => Promise<void> | void;
  onNotify: (msg: string) => void;
}

const CATEGORY_CONFIG: Array<{
  id: AdminEventCategory;
  bn: string;
  en: string;
  stripClass: string;
  dotClass: string;
  borderAccentClass: string;
  textAccentClass: string;
}> = [
  {
    id: 'PLAN',
    bn: 'প্ল্যান',
    en: 'Plan',
    stripClass: 'bg-indigo-50/90 text-indigo-950 border-l-indigo-600 hover:bg-indigo-100/80',
    dotClass: 'bg-indigo-600',
    borderAccentClass: 'border-l-indigo-600',
    textAccentClass: 'text-indigo-700',
  },
  {
    id: 'MEETING',
    bn: 'মিটিং',
    en: 'Meeting',
    stripClass: 'bg-rose-50/90 text-rose-950 border-l-[#C8102E] hover:bg-rose-100/80',
    dotClass: 'bg-[#C8102E]',
    borderAccentClass: 'border-l-[#C8102E]',
    textAccentClass: 'text-[#C8102E]',
  },
  {
    id: 'SUPPLIER',
    bn: 'সাপ্লায়ার',
    en: 'Supplier',
    stripClass: 'bg-emerald-50/90 text-emerald-950 border-l-emerald-600 hover:bg-emerald-100/80',
    dotClass: 'bg-emerald-600',
    borderAccentClass: 'border-l-emerald-600',
    textAccentClass: 'text-emerald-700',
  },
  {
    id: 'DELIVERY',
    bn: 'ডেলিভারি',
    en: 'Delivery',
    stripClass: 'bg-amber-50/90 text-amber-950 border-l-amber-500 hover:bg-amber-100/80',
    dotClass: 'bg-amber-500',
    borderAccentClass: 'border-l-amber-500',
    textAccentClass: 'text-amber-700',
  },
  {
    id: 'PROMO',
    bn: 'অফার / প্রোমো',
    en: 'Promo / Offer',
    stripClass: 'bg-violet-50/90 text-violet-950 border-l-violet-600 hover:bg-violet-100/80',
    dotClass: 'bg-violet-600',
    borderAccentClass: 'border-l-violet-600',
    textAccentClass: 'text-violet-700',
  },
  {
    id: 'REMINDER',
    bn: 'রিমাইন্ডার',
    en: 'Reminder',
    stripClass: 'bg-sky-50/90 text-sky-950 border-l-sky-600 hover:bg-sky-100/80',
    dotClass: 'bg-sky-600',
    borderAccentClass: 'border-l-sky-600',
    textAccentClass: 'text-sky-700',
  },
];

const PRIORITY_CONFIG: Array<{
  id: AdminEventPriority;
  bn: string;
  en: string;
  textClass: string;
}> = [
  { id: 'NORMAL', bn: 'সাধারণ', en: 'Normal', textClass: 'text-zinc-600' },
  { id: 'IMPORTANT', bn: 'গুরুত্বপূর্ণ', en: 'Important', textClass: 'text-amber-700' },
  { id: 'URGENT', bn: 'জরুরি', en: 'Urgent', textClass: 'text-[#C8102E]' },
];

const MONTHS_BN = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS_BN = ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'];
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FULL_WEEKDAYS_BN = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
const FULL_WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function format12HourTime(hhmm: string, lang: 'bn' | 'en'): string {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return lang === 'bn' ? 'সারাদিন' : 'All day';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr} ${suffix}`;
}

function formatReadableDate(dateKey: string, lang: 'bn' | 'en'): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return dateKey;
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  const weekday = lang === 'bn' ? FULL_WEEKDAYS_BN[dt.getDay()] : FULL_WEEKDAYS_EN[dt.getDay()];
  const monthName = lang === 'bn' ? MONTHS_BN[m - 1] : MONTHS_EN[m - 1];
  return lang === 'bn'
    ? `${weekday}, ${d} ${monthName} ${y}`
    : `${weekday}, ${monthName} ${d}, ${y}`;
}

function getCategoryMeta(category: string) {
  return (
    CATEGORY_CONFIG.find((c) => c.id === category.toUpperCase()) || CATEGORY_CONFIG[0]
  );
}

function getPriorityMeta(priority: string) {
  return (
    PRIORITY_CONFIG.find((p) => p.id === priority.toUpperCase()) || PRIORITY_CONFIG[0]
  );
}

export function EventCalendarView({
  events,
  canDelete,
  onRefreshEvents,
  onNotify,
}: EventCalendarViewProps) {
  const { tr, lang } = usePreferences();

  const today = useMemo(() => new Date(), []);
  const todayKey = useMemo(() => toDateKey(today), [today]);

  const [viewYear, setViewYear] = useState<number>(today.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(today.getMonth()); // 0-11
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [agendaStatusFilter, setAgendaStatusFilter] = useState<'ACTIVE' | 'ALL' | 'COMPLETED'>('ACTIVE');
  const [agendaSearch, setAgendaSearch] = useState<string>('');

  // Popup states:
  // 1) Viewing all events for a clicked date
  const [selectedDateModal, setSelectedDateModal] = useState<string | null>(null);
  // 2) Add / Edit Event Popup
  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [editingEvent, setEditingEvent] = useState<AdminEvent | null>(null);
  const [formTitle, setFormTitle] = useState<string>('');
  const [formDate, setFormDate] = useState<string>(todayKey);
  const [formTime, setFormTime] = useState<string>('10:00');
  const [formCategory, setFormCategory] = useState<AdminEventCategory>('PLAN');
  const [formPriority, setFormPriority] = useState<AdminEventPriority>('NORMAL');
  const [formNote, setFormNote] = useState<string>('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState<boolean>(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  const filteredEvents = useMemo(() => {
    if (categoryFilter === 'ALL') return events;
    return events.filter((ev) => ev.category === categoryFilter);
  }, [events, categoryFilter]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, AdminEvent[]>();
    for (const ev of filteredEvents) {
      const list = map.get(ev.eventDate) || [];
      list.push(ev);
      map.set(ev.eventDate, list);
    }
    return map;
  }, [filteredEvents]);

  const calendarCells = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstOfMonth.getDay(); // 0..6
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const prevMonthLastDay = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{
      dateKey: string;
      dayNum: number;
      inCurrentMonth: boolean;
      dayOfWeek: number;
    }> = [];

    for (let i = startWeekday - 1; i >= 0; i -= 1) {
      const d = prevMonthLastDay - i;
      const dt = new Date(viewYear, viewMonth - 1, d);
      cells.push({
        dateKey: toDateKey(dt),
        dayNum: d,
        inCurrentMonth: false,
        dayOfWeek: dt.getDay(),
      });
    }

    for (let d = 1; d <= daysInMonth; d += 1) {
      const dt = new Date(viewYear, viewMonth, d);
      cells.push({
        dateKey: toDateKey(dt),
        dayNum: d,
        inCurrentMonth: true,
        dayOfWeek: dt.getDay(),
      });
    }

    const totalCells = cells.length <= 35 ? 35 : 42;
    let nextDay = 1;
    while (cells.length < totalCells) {
      const dt = new Date(viewYear, viewMonth + 1, nextDay);
      cells.push({
        dateKey: toDateKey(dt),
        dayNum: nextDay,
        inCurrentMonth: false,
        dayOfWeek: dt.getDay(),
      });
      nextDay += 1;
    }

    return cells;
  }, [viewYear, viewMonth]);

  const monthPrefix = useMemo(
    () => `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`,
    [viewYear, viewMonth]
  );

  const stats = useMemo(() => {
    const next7Date = new Date(today);
    next7Date.setDate(today.getDate() + 7);
    const next7Key = toDateKey(next7Date);

    let monthCount = 0;
    let todayCount = 0;
    let upcoming7Count = 0;
    let completedCount = 0;

    for (const ev of events) {
      if (ev.eventDate.startsWith(monthPrefix)) monthCount += 1;
      if (ev.eventDate === todayKey) todayCount += 1;
      if (
        ev.status !== 'COMPLETED' &&
        ev.eventDate >= todayKey &&
        ev.eventDate <= next7Key
      ) {
        upcoming7Count += 1;
      }
      if (ev.status === 'COMPLETED') completedCount += 1;
    }

    return { monthCount, todayCount, upcoming7Count, completedCount };
  }, [events, monthPrefix, today, todayKey]);

  const agendaEvents = useMemo(() => {
    const q = agendaSearch.trim().toLowerCase();
    return filteredEvents.filter((ev) => {
      if (agendaStatusFilter === 'ACTIVE' && ev.status === 'COMPLETED') return false;
      if (agendaStatusFilter === 'COMPLETED' && ev.status !== 'COMPLETED') return false;
      if (q) {
        const hay = `${ev.title} ${ev.note} ${ev.eventDate} ${ev.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [filteredEvents, agendaStatusFilter, agendaSearch]);

  const selectedDateEvents = useMemo(() => {
    if (!selectedDateModal) return [];
    return events.filter((ev) => ev.eventDate === selectedDateModal);
  }, [events, selectedDateModal]);

  const openAddEventModal = (prefillDate?: string) => {
    setEditingEvent(null);
    setFormTitle('');
    setFormDate(prefillDate || todayKey);
    setFormTime('10:00');
    setFormCategory('PLAN');
    setFormPriority('NORMAL');
    setFormNote('');
    setFormError(null);
    setFormOpen(true);
  };

  const openEditEventModal = (ev: AdminEvent) => {
    setEditingEvent(ev);
    setFormTitle(ev.title);
    setFormDate(ev.eventDate);
    setFormTime(ev.eventTime || '');
    setFormCategory(
      (CATEGORY_CONFIG.some((c) => c.id === ev.category)
        ? ev.category
        : 'PLAN') as AdminEventCategory
    );
    setFormPriority(
      (PRIORITY_CONFIG.some((p) => p.id === ev.priority)
        ? ev.priority
        : 'NORMAL') as AdminEventPriority
    );
    setFormNote(ev.note || '');
    setFormError(null);
    setFormOpen(true);
  };

  const handleDateCellClick = (dateKey: string) => {
    const dateEvents = eventsByDate.get(dateKey) || [];
    if (dateEvents.length > 0) {
      setSelectedDateModal(dateKey);
    } else {
      openAddEventModal(dateKey);
    }
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = formTitle.trim();
    if (!cleanTitle) {
      setFormError(tr('ইভেন্টের শিরোনাম লিখুন।', 'Please enter an event title.'));
      return;
    }
    if (!formDate) {
      setFormError(tr('তারিখ নির্বাচন করুন।', 'Please choose a date.'));
      return;
    }

    setSaving(true);
    setFormError(null);
    try {
      const payload = {
        title: cleanTitle,
        note: formNote.trim(),
        eventDate: formDate,
        eventTime: formTime.trim(),
        category: formCategory,
        priority: formPriority,
      };
      if (editingEvent) {
        await apiFetch(`/api/admin/events/${editingEvent.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        onNotify(tr('ইভেন্ট আপডেট করা হয়েছে।', 'Event updated successfully.'));
      } else {
        await apiFetch('/api/admin/events', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        onNotify(tr('নতুন ইভেন্ট ও প্ল্যান সংরক্ষিত হয়েছে।', 'Event saved to calendar.'));
      }
      await onRefreshEvents();
      setFormOpen(false);
    } catch (err: any) {
      setFormError(err?.message || tr('সংরক্ষণ করতে সমস্যা হয়েছে।', 'Failed to save event.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleStatus = async (ev: AdminEvent) => {
    const nextStatus = ev.status === 'COMPLETED' ? 'PENDING' : 'COMPLETED';
    setBusyId(ev.id);
    try {
      await apiFetch(`/api/admin/events/${ev.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await onRefreshEvents();
      onNotify(
        nextStatus === 'COMPLETED'
          ? tr('প্ল্যান সম্পন্ন হিসেবে চিহ্নিত হয়েছে।', 'Marked as completed.')
          : tr('প্ল্যান পুনরায় সক্রিয় করা হয়েছে।', 'Reopened plan.')
      );
    } catch (err: any) {
      onNotify(err?.message || tr('আপডেট করা যায়নি।', 'Update failed.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteEvent = async (ev: AdminEvent) => {
    if (!canDelete) return;
    setBusyId(ev.id);
    try {
      await apiFetch(`/api/admin/events/${ev.id}`, {
        method: 'DELETE',
      });
      await onRefreshEvents();
      onNotify(tr('ইভেন্ট মুছে ফেলা হয়েছে।', 'Event deleted.'));
    } catch (err: any) {
      onNotify(err?.message || tr('ডিলিট করা যায়নি।', 'Failed to delete event.'));
    } finally {
      setBusyId(null);
    }
  };

  const activeMonthTitle = `${lang === 'bn' ? MONTHS_BN[viewMonth] : MONTHS_EN[viewMonth]} ${viewYear}`;
  const weekdayLabels = lang === 'bn' ? WEEKDAYS_BN : WEEKDAYS_EN;

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Page Header */}
      <div className="flex items-center justify-between gap-2 sm:gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-lg sm:text-3xl font-bold text-zinc-900 tracking-tight truncate">
            {tr('ইভেন্ট ও প্ল্যান ক্যালেন্ডার', 'Event & Plan Calendar')}
          </h1>
          <p className="hidden sm:block text-sm text-zinc-500 mt-1">
            {tr(
              'তারিখে ক্লিক করে দ্রুত নোট বা প্ল্যান যোগ করুন এবং প্রতিদিনের ইভেন্ট এক নজরে দেখুন',
              'Click any date to schedule notes and plans, or view all scheduled events cleanly'
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => openAddEventModal(todayKey)}
          className="inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[44px] px-3 sm:px-5 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl shadow-sm shadow-[#4F46E5]/20 cursor-pointer transition-colors shrink-0 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
          <span className="sm:hidden">{tr('Add Event', 'Add Event')}</span>
          <span className="hidden sm:inline">{tr('Add Event (ইভেন্ট যোগ করুন)', 'Add Event')}</span>
        </button>
      </div>

      {/* 4 Summary Metrics */}
      <div className="grid grid-cols-4 gap-1.5 sm:gap-4">
        <div className="bg-white border border-zinc-200/90 rounded-xl sm:rounded-2xl p-2 sm:p-5 text-center sm:text-left">
          <p className="text-[10px] sm:text-xs font-medium text-zinc-500 truncate">
            <span className="sm:hidden">{tr('এই মাস', 'Month')}</span>
            <span className="hidden sm:inline">{tr('এই মাসের প্ল্যান', 'This Month Plans')}</span>
          </p>
          <p className="mt-0.5 sm:mt-1.5 font-display text-lg sm:text-2xl font-bold text-zinc-900 tabular-nums">
            {stats.monthCount}
          </p>
        </div>
        <div className="bg-white border border-zinc-200/90 rounded-xl sm:rounded-2xl p-2 sm:p-5 text-center sm:text-left">
          <p className="text-[10px] sm:text-xs font-medium text-zinc-500 truncate">
            <span className="sm:hidden">{tr('আজকে', 'Today')}</span>
            <span className="hidden sm:inline">{tr('আজকের ইভেন্ট', "Today's Events")}</span>
          </p>
          <p className="mt-0.5 sm:mt-1.5 font-display text-lg sm:text-2xl font-bold text-[#C8102E] tabular-nums">
            {stats.todayCount}
          </p>
        </div>
        <div className="bg-white border border-zinc-200/90 rounded-xl sm:rounded-2xl p-2 sm:p-5 text-center sm:text-left">
          <p className="text-[10px] sm:text-xs font-medium text-zinc-500 truncate">
            <span className="sm:hidden">{tr('৭ দিনে', '7 Days')}</span>
            <span className="hidden sm:inline">{tr('আগামী ৭ দিনে বাকি', 'Next 7 Days Due')}</span>
          </p>
          <p className="mt-0.5 sm:mt-1.5 font-display text-lg sm:text-2xl font-bold text-[#4F46E5] tabular-nums">
            {stats.upcoming7Count}
          </p>
        </div>
        <div className="bg-white border border-zinc-200/90 rounded-xl sm:rounded-2xl p-2 sm:p-5 text-center sm:text-left">
          <p className="text-[10px] sm:text-xs font-medium text-zinc-500 truncate">
            <span className="sm:hidden">{tr('সম্পন্ন', 'Done')}</span>
            <span className="hidden sm:inline">{tr('সম্পন্ন প্ল্যান', 'Completed Plans')}</span>
          </p>
          <p className="mt-0.5 sm:mt-1.5 font-display text-lg sm:text-2xl font-bold text-emerald-700 tabular-nums">
            {stats.completedCount}
          </p>
        </div>
      </div>

      {/* Main Split Workspace: Calendar (8 cols) + Agenda Panel (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Monthly Calendar */}
        <div className="xl:col-span-8 bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-xs">
          {/* Calendar Toolbar */}
          <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-zinc-100 flex flex-col gap-2.5 sm:gap-3">
            <div className="flex items-center justify-between gap-2 flex-nowrap">
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-base sm:text-xl font-bold text-zinc-900 truncate">
                    {activeMonthTitle}
                  </h2>
                  <p className="hidden sm:block text-[11px] text-zinc-500">
                    {tr(
                      'যেকোনো তারিখে ক্লিক করে ইভেন্ট দেখুন বা নতুন নোট যোগ করুন',
                      'Click any date to inspect events or add a new note'
                    )}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label={tr('আগের মাস', 'Previous month')}
                  className="h-8 w-8 sm:h-[38px] sm:w-[38px] flex items-center justify-center rounded-lg sm:rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 cursor-pointer transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleJumpToday}
                  className="h-8 sm:h-[38px] px-2.5 sm:px-3.5 rounded-lg sm:rounded-xl border border-zinc-200 bg-zinc-50 hover:bg-[#EEF0FF] hover:border-[#4F46E5]/30 hover:text-[#4F46E5] text-[11px] sm:text-xs font-semibold text-zinc-800 cursor-pointer transition-colors whitespace-nowrap"
                >
                  {tr('আজ', 'Today')}
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label={tr('পরের মাস', 'Next month')}
                  className="h-8 w-8 sm:h-[38px] sm:w-[38px] flex items-center justify-center rounded-lg sm:rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-700 cursor-pointer transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Interactive Category Filter Segmented Bar */}
            <div className="flex items-center gap-1.5 pt-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap">
              <button
                type="button"
                onClick={() => setCategoryFilter('ALL')}
                className={`px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-medium cursor-pointer transition-colors shrink-0 whitespace-nowrap ${
                  categoryFilter === 'ALL'
                    ? 'bg-zinc-900 text-white'
                    : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70'
                }`}
              >
                {tr('সব', 'All')}
              </button>
              {CATEGORY_CONFIG.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryFilter(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-lg text-[11px] sm:text-xs font-medium cursor-pointer transition-colors shrink-0 whitespace-nowrap ${
                    categoryFilter === cat.id
                      ? 'bg-[#EEF0FF] text-[#4F46E5] ring-1 ring-[#4F46E5]/30'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200/70'
                  }`}
                >
                  <span className={`w-2 h-2 rounded-full ${cat.dotClass}`} />
                  <span>{lang === 'bn' ? cat.bn : cat.en}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 border-b border-zinc-200 bg-zinc-50/70">
            {weekdayLabels.map((dayLabel, idx) => (
              <div
                key={dayLabel}
                className={`py-2.5 text-center text-[11px] sm:text-xs font-semibold uppercase tracking-wide ${
                  idx === 5 ? 'text-[#C8102E]' : 'text-zinc-500'
                }`}
              >
                {dayLabel}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 divide-x divide-y divide-zinc-100">
            {calendarCells.map((cell) => {
              const cellEvents = eventsByDate.get(cell.dateKey) || [];
              const isToday = cell.dateKey === todayKey;
              const isFriday = cell.dayOfWeek === 5;
              const hasEvents = cellEvents.length > 0;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => handleDateCellClick(cell.dateKey)}
                  className={`group relative min-h-[82px] sm:min-h-[112px] p-1.5 sm:p-2.5 text-left flex flex-col justify-between transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4F46E5] ${
                    !cell.inCurrentMonth
                      ? 'bg-zinc-50/60 text-zinc-400 hover:bg-zinc-100/70'
                      : isToday
                        ? 'bg-[#EEF0FF]/45 hover:bg-[#EEF0FF]/75'
                        : hasEvents
                          ? 'bg-white hover:bg-zinc-50/90'
                          : 'bg-white hover:bg-[#EEF0FF]/30'
                  }`}
                >
                  {/* Top Row: Date number + quick add indicator */}
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`inline-flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7 rounded-full text-xs sm:text-sm font-semibold transition-colors ${
                        isToday
                          ? 'bg-[#C8102E] text-white shadow-xs'
                          : !cell.inCurrentMonth
                            ? 'text-zinc-400'
                            : isFriday
                              ? 'text-[#C8102E]'
                              : 'text-zinc-800 group-hover:text-[#4F46E5]'
                      }`}
                    >
                      {cell.dayNum}
                    </span>

                    <span
                      aria-hidden="true"
                      className="opacity-0 group-hover:opacity-100 transition-opacity w-5 h-5 rounded-md bg-[#EEF0FF] text-[#4F46E5] hidden sm:flex items-center justify-center"
                    >
                      {hasEvents ? (
                        <FileText className="w-3 h-3" />
                      ) : (
                        <Plus className="w-3 h-3" />
                      )}
                    </span>
                  </div>

                  {/* Events inside cell */}
                  {hasEvents && (
                    <div className="mt-1.5 space-y-1 w-full">
                      {/* Mobile: compact colored dots */}
                      <div className="flex sm:hidden flex-wrap items-center gap-1 pt-0.5">
                        {cellEvents.slice(0, 4).map((ev) => {
                          const cat = getCategoryMeta(ev.category);
                          return (
                            <span
                              key={ev.id}
                              className={`w-2 h-2 rounded-full ${cat.dotClass} ${
                                ev.status === 'COMPLETED' ? 'opacity-40' : ''
                              }`}
                            />
                          );
                        })}
                        {cellEvents.length > 4 && (
                          <span className="text-[9px] font-semibold text-zinc-500">
                            +{cellEvents.length - 4}
                          </span>
                        )}
                      </div>

                      {/* Desktop: clean event strips */}
                      <div className="hidden sm:block space-y-1">
                        {cellEvents.slice(0, 2).map((ev) => {
                          const cat = getCategoryMeta(ev.category);
                          const isDone = ev.status === 'COMPLETED';
                          return (
                            <div
                              key={ev.id}
                              className={`px-1.5 py-0.5 rounded-r-md border-l-2 text-[11px] leading-tight truncate transition-colors ${
                                cat.stripClass
                              } ${isDone ? 'opacity-55 line-through' : ''}`}
                            >
                              {ev.eventTime && (
                                <span className="font-mono text-[10px] mr-1 opacity-75">
                                  {ev.eventTime}
                                </span>
                              )}
                              <span className="font-medium">{ev.title}</span>
                            </div>
                          );
                        })}
                        {cellEvents.length > 2 && (
                          <p className="text-[10px] font-semibold text-[#4F46E5] pl-1">
                            +{cellEvents.length - 2} {tr('আরও', 'more')}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Side: Upcoming Plans & Notes Agenda */}
        <div className="xl:col-span-4 bg-white border border-zinc-200 rounded-2xl overflow-hidden shadow-xs flex flex-col">
          <div className="px-4 sm:px-5 py-4 border-b border-zinc-100 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-zinc-900">
                {tr('সকল প্ল্যান ও নোটস', 'Plans & Notes Agenda')}
              </h2>
              <button
                type="button"
                onClick={() => openAddEventModal(todayKey)}
                className="text-xs font-semibold text-[#4F46E5] hover:text-[#4338CA] cursor-pointer"
              >
                + {tr('নতুন', 'New')}
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={agendaSearch}
                onChange={(e) => setAgendaSearch(e.target.value)}
                placeholder={tr('ইভেন্ট বা নোট খুঁজুন...', 'Search events or notes...')}
                className="w-full h-9 pl-8 pr-3 text-xs bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-800 placeholder:text-zinc-400 focus:outline-none focus:border-[#4F46E5] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-1 p-1 bg-zinc-100 rounded-xl">
              {(
                [
                  { id: 'ACTIVE', bn: 'বাকি আছে', en: 'Upcoming' },
                  { id: 'ALL', bn: 'সব', en: 'All' },
                  { id: 'COMPLETED', bn: 'সম্পন্ন', en: 'Done' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAgendaStatusFilter(tab.id)}
                  className={`py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    agendaStatusFilter === tab.id
                      ? 'bg-white text-zinc-900 shadow-xs'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {lang === 'bn' ? tab.bn : tab.en}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-zinc-100 max-h-[540px] overflow-y-auto">
            {agendaEvents.length === 0 ? (
              <div className="px-5 py-12 text-center space-y-3">
                <CalendarPlus className="w-9 h-9 text-zinc-300 mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-zinc-700">
                    {tr('কোনো ইভেন্ট পাওয়া যায়নি', 'No plans found')}
                  </p>
                  <p className="text-xs text-zinc-500">
                    {tr(
                      'ক্যালেন্ডারের যেকোনো তারিখে ক্লিক করে বা Add Event বাটন দিয়ে নতুন প্ল্যান যোগ করুন।',
                      'Click a date on the calendar or use Add Event to create your first plan.'
                    )}
                  </p>
                </div>
              </div>
            ) : (
              agendaEvents.map((ev) => {
                const cat = getCategoryMeta(ev.category);
                const priority = getPriorityMeta(ev.priority);
                const isDone = ev.status === 'COMPLETED';
                const isEventToday = ev.eventDate === todayKey;
                const [, mStr, dStr] = ev.eventDate.split('-');
                const monthShort =
                  lang === 'bn'
                    ? MONTHS_BN[Number(mStr) - 1]?.slice(0, 4)
                    : MONTHS_EN[Number(mStr) - 1]?.slice(0, 3);

                return (
                  <div
                    key={ev.id}
                    className={`p-3.5 sm:p-4 hover:bg-zinc-50/80 transition-colors flex items-start gap-3 ${
                      isDone ? 'opacity-65' : ''
                    }`}
                  >
                    {/* Date mini block */}
                    <button
                      type="button"
                      onClick={() => setSelectedDateModal(ev.eventDate)}
                      className={`w-11 h-12 rounded-xl border flex flex-col items-center justify-center shrink-0 cursor-pointer transition-colors ${
                        isEventToday
                          ? 'bg-[#C8102E] border-[#C8102E] text-white'
                          : 'bg-zinc-50 border-zinc-200 text-zinc-900 hover:border-[#4F46E5]'
                      }`}
                    >
                      <span className="text-[10px] font-medium uppercase leading-none opacity-80">
                        {monthShort}
                      </span>
                      <span className="font-display text-base font-bold leading-tight mt-0.5">
                        {dStr}
                      </span>
                    </button>

                    {/* Content */}
                    <div
                      onClick={() => setSelectedDateModal(ev.eventDate)}
                      className="min-w-0 flex-1 cursor-pointer space-y-1"
                    >
                      <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                        <span className={`w-1.5 h-1.5 rounded-full ${cat.dotClass}`} />
                        <span className={`font-medium ${cat.textAccentClass}`}>
                          {lang === 'bn' ? cat.bn : cat.en}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{format12HourTime(ev.eventTime, lang)}</span>
                        {ev.priority !== 'NORMAL' && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className={`font-semibold ${priority.textClass}`}>
                              {lang === 'bn' ? priority.bn : priority.en}
                            </span>
                          </>
                        )}
                      </div>

                      <p
                        className={`text-sm font-semibold text-zinc-900 truncate ${
                          isDone ? 'line-through' : ''
                        }`}
                      >
                        {ev.title}
                      </p>

                      {ev.note && (
                        <p className="text-xs text-zinc-500 line-clamp-2 leading-relaxed">
                          {ev.note}
                        </p>
                      )}
                    </div>

                    {/* Complete toggle */}
                    <button
                      type="button"
                      disabled={busyId === ev.id}
                      onClick={() => handleToggleStatus(ev)}
                      title={
                        isDone
                          ? tr('পুনরায় চালু করুন', 'Mark as pending')
                          : tr('সম্পন্ন করুন', 'Mark as done')
                      }
                      className={`w-7 h-7 rounded-lg border flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                        isDone
                          ? 'bg-emerald-600 border-emerald-600 text-white'
                          : 'bg-white border-zinc-300 text-transparent hover:border-[#4F46E5] hover:text-[#4F46E5]'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* POPUP 1: Date Events Viewer Modal (when clicking a date that has events) */}
      <AnimatePresence>
        {selectedDateModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelectedDateModal(null)}
            className="fixed inset-0 z-50 bg-zinc-950/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
            >
              {/* Modal Header */}
              <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between gap-3 bg-zinc-50/70">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#4F46E5]">
                    {selectedDateModal === todayKey
                      ? tr('আজকের শিডিউল', "Today's Schedule")
                      : tr('নির্বাচিত তারিখের প্ল্যানসমূহ', 'Scheduled Plans')}
                  </p>
                  <h3 className="font-display text-lg font-bold text-zinc-900 truncate mt-0.5">
                    {formatReadableDate(selectedDateModal, lang)}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDateModal(null)}
                  aria-label={tr('বন্ধ করুন', 'Close')}
                  className="w-9 h-9 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 flex items-center justify-center text-zinc-600 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Event Cards */}
              <div className="p-5 space-y-3 overflow-y-auto flex-1">
                {selectedDateEvents.length === 0 ? (
                  <div className="py-8 text-center space-y-2">
                    <p className="text-sm font-medium text-zinc-600">
                      {tr('এই তারিখে আর কোনো ইভেন্ট নেই।', 'No remaining events on this date.')}
                    </p>
                  </div>
                ) : (
                  selectedDateEvents.map((ev) => {
                    const cat = getCategoryMeta(ev.category);
                    const priority = getPriorityMeta(ev.priority);
                    const isDone = ev.status === 'COMPLETED';
                    return (
                      <div
                        key={ev.id}
                        className={`rounded-xl border border-zinc-200 border-l-4 ${cat.borderAccentClass} p-4 space-y-2.5 bg-white ${
                          isDone ? 'opacity-75 bg-zinc-50/60' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                              <span className={`font-semibold ${cat.textAccentClass}`}>
                                {lang === 'bn' ? cat.bn : cat.en}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {format12HourTime(ev.eventTime, lang)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className={`font-medium ${priority.textClass}`}>
                                {lang === 'bn' ? priority.bn : priority.en}
                              </span>
                            </div>

                            <h4
                              className={`text-base font-bold text-zinc-900 ${
                                isDone ? 'line-through text-zinc-500' : ''
                              }`}
                            >
                              {ev.title}
                            </h4>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              disabled={busyId === ev.id}
                              onClick={() => handleToggleStatus(ev)}
                              title={
                                isDone
                                  ? tr('অসম্পন্ন করুন', 'Mark pending')
                                  : tr('সম্পন্ন করুন', 'Mark completed')
                              }
                              className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                                isDone
                                  ? 'bg-emerald-600 border-emerald-600 text-white'
                                  : 'bg-white border-zinc-200 text-zinc-600 hover:border-emerald-600 hover:text-emerald-700'
                              }`}
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                openEditEventModal(ev);
                              }}
                              title={tr('এডিট করুন', 'Edit')}
                              className="w-8 h-8 rounded-lg border border-zinc-200 bg-white hover:bg-[#EEF0FF] hover:border-[#4F46E5]/30 text-zinc-600 hover:text-[#4F46E5] flex items-center justify-center cursor-pointer transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            {canDelete && (
                              <button
                                type="button"
                                disabled={busyId === ev.id}
                                onClick={() => handleDeleteEvent(ev)}
                                title={tr('ডিলিট করুন', 'Delete')}
                                className="w-8 h-8 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 flex items-center justify-center cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {ev.note ? (
                          <p className="text-sm text-zinc-700 whitespace-pre-line leading-relaxed pt-1 border-t border-zinc-100">
                            {ev.note}
                          </p>
                        ) : (
                          <p className="text-xs text-zinc-400 italic">
                            {tr('কোনো অতিরিক্ত নোট লেখা হয়নি।', 'No additional note added.')}
                          </p>
                        )}

                        {ev.createdByName && (
                          <p className="text-[11px] text-zinc-400">
                            {tr('যোগ করেছেন:', 'Added by:')} {ev.createdByName}
                          </p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Modal Footer */}
              <div className="px-4 sm:px-5 py-3.5 border-t border-zinc-100 bg-zinc-50/70 flex items-center justify-between gap-2 flex-nowrap">
                <button
                  type="button"
                  onClick={() => openAddEventModal(selectedDateModal)}
                  className="inline-flex flex-1 sm:flex-initial items-center justify-center gap-1.5 min-h-[40px] min-w-0 px-3 sm:px-4 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] rounded-xl cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate sm:hidden">{tr('নতুন ইভেন্ট যোগ করুন', 'Add Event')}</span>
                  <span className="hidden sm:inline whitespace-nowrap">{tr('এই তারিখে নতুন ইভেন্ট যোগ করুন', 'Add Event on This Date')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDateModal(null)}
                  className="min-h-[40px] px-3.5 sm:px-4 py-2 text-xs font-semibold text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-xl cursor-pointer transition-colors shrink-0 whitespace-nowrap"
                >
                  {tr('বন্ধ করুন', 'Close')}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* POPUP 2: Add / Edit Event Modal */}
      <AnimatePresence>
        {formOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !saving && setFormOpen(false)}
            className="fixed inset-0 z-[60] bg-zinc-950/55 backdrop-blur-[2px] flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg bg-white border border-zinc-200 rounded-2xl shadow-2xl overflow-hidden"
            >
              <div className="px-5 py-4 border-b border-zinc-100 flex items-center justify-between gap-3 bg-zinc-50/70">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#EEF0FF] text-[#4F46E5] flex items-center justify-center">
                    <CalendarPlus className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="font-display text-base sm:text-lg font-bold text-zinc-900">
                      {editingEvent
                        ? tr('ইভেন্ট এডিট করুন', 'Edit Event / Plan')
                        : tr('নতুন ইভেন্ট ও নোট যোগ করুন', 'Add Event & Note')}
                    </h3>
                    <p className="text-[11px] text-zinc-500">
                      {tr(
                        'তারিখ ও সময় দিয়ে আপনার পরিকল্পনা সংরক্ষণ করুন',
                        'Schedule your plan with date, time, and detailed notes'
                      )}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setFormOpen(false)}
                  aria-label={tr('বন্ধ করুন', 'Close')}
                  className="w-9 h-9 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-100 flex items-center justify-center text-zinc-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSaveEvent} className="p-5 space-y-4">
                {formError && (
                  <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                    {formError}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">
                    {tr('ইভেন্ট / প্ল্যানের শিরোনাম *', 'Event / Plan Title *')}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={160}
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder={tr(
                      'যেমন: নতুন শীতের জুতার মাল আসবে / সাপ্লায়ার মিটিং',
                      'e.g., Winter collection supplier meeting / Stock restock'
                    )}
                    className="w-full h-11 px-3.5 text-sm bg-white border border-zinc-200 rounded-xl text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-zinc-700">
                      {tr('তারিখ *', 'Date *')}
                    </label>
                    <input
                      type="date"
                      required
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full h-11 px-3.5 text-sm bg-white border border-zinc-200 rounded-xl text-zinc-900 focus:outline-none focus:border-[#4F46E5]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-zinc-700">
                      {tr('সময় (ঐচ্ছিক)', 'Time (Optional)')}
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="time"
                        value={formTime}
                        onChange={(e) => setFormTime(e.target.value)}
                        className="flex-1 h-11 px-3.5 text-sm bg-white border border-zinc-200 rounded-xl text-zinc-900 focus:outline-none focus:border-[#4F46E5]"
                      />
                      {formTime && (
                        <button
                          type="button"
                          onClick={() => setFormTime('')}
                          title={tr('সারাদিন করুন', 'Clear time')}
                          className="h-11 px-2.5 text-xs text-zinc-500 hover:text-zinc-900 border border-zinc-200 rounded-xl bg-zinc-50 cursor-pointer"
                        >
                          {tr('সারাদিন', 'All day')}
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* Category selector */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">
                    {tr('ক্যাটাগরি', 'Category')}
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORY_CONFIG.map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setFormCategory(cat.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors border ${
                          formCategory === cat.id
                            ? 'bg-[#EEF0FF] border-[#4F46E5] text-[#4F46E5]'
                            : 'bg-zinc-50 border-zinc-200 text-zinc-600 hover:bg-zinc-100'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${cat.dotClass}`} />
                        <span>{lang === 'bn' ? cat.bn : cat.en}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Priority selector */}
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">
                    {tr('গুরুত্ব', 'Priority')}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {PRIORITY_CONFIG.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setFormPriority(p.id)}
                        className={`py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                          formPriority === p.id
                            ? 'bg-zinc-900 border-zinc-900 text-white'
                            : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                        }`}
                      >
                        {lang === 'bn' ? p.bn : p.en}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-zinc-700">
                    {tr('বিস্তারিত নোট / পরিকল্পনা', 'Detailed Note / Plan')}
                  </label>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={formNote}
                    onChange={(e) => setFormNote(e.target.value)}
                    placeholder={tr(
                      'এখানে আপনার নোট, করণীয় কাজ বা রিমাইন্ডার বিস্তারিত লিখুন...',
                      'Write detailed notes, action items, or reminders here...'
                    )}
                    className="w-full p-3.5 text-sm bg-white border border-zinc-200 rounded-xl text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:border-[#4F46E5] resize-y"
                  />
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-zinc-100">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => setFormOpen(false)}
                    className="min-h-[42px] px-4 py-2 text-xs font-semibold text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-xl cursor-pointer transition-colors"
                  >
                    {tr('বাতিল', 'Cancel')}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[42px] px-5 py-2 text-xs font-semibold text-white bg-[#4F46E5] hover:bg-[#4338CA] disabled:opacity-60 rounded-xl shadow-sm shadow-[#4F46E5]/20 cursor-pointer transition-colors"
                  >
                    {saving
                      ? tr('সংরক্ষণ হচ্ছে...', 'Saving...')
                      : editingEvent
                        ? tr('আপডেট করুন', 'Save Changes')
                        : tr('ইভেন্ট সেভ করুন', 'Save Event')}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
