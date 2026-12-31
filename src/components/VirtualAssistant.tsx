import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  MessageSquare,
  X,
  Send,
  Square,
  RotateCcw,
  Maximize2,
  Minimize2,
  Copy,
  Check,
  AlertCircle,
  Sparkles,
  FileText,
  ArrowUpRight
} from 'lucide-react';
import type {
  UserRole,
  WaqfAsset,
  DistributionProject,
  BlockchainBlock,
  AuditLog,
  TaskItem,
  TeamMemberKPI,
  MutabaahEntry
} from '../types';
import { PRAYER_SCHEDULE } from '../data/mockData';
import { computeLiveSdgMetrics } from '../data/sdgData';
import { streamAssistantChat, type AssistantMessage } from '../lib/gemini';

interface VirtualAssistantProps {
  userRole: UserRole;
  assets: WaqfAsset[];
  projects: DistributionProject[];
  blocks: BlockchainBlock[];
  auditLogs: AuditLog[];
  tasks: TaskItem[];
  teamKpis: TeamMemberKPI[];
  mutabaahEntries: MutabaahEntry[];
  onNavigateToTab: (tab: string) => void;
  onOpenPdfReport: () => void;
}

const ROLE_DISPLAY: Record<UserRole, string> = {
  nadzir: 'Nadzir Eksekutif',
  sharia_auditor: 'Dewan Pengawas / BWI',
  field_officer: 'Petugas Lapangan',
  wakif: 'Wakif / Donatur'
};

const ROLE_PROMPTS: Record<UserRole, string[]> = {
  nadzir: [
    'Ringkas performa seluruh aset wakaf produktif & yield bulanan saat ini',
    'Program penyaluran mana yang serapan anggarannya masih perlu dipercepat?',
    'Buatkan draf ringkasan eksekutif singkat untuk rapat pengurus nadzir'
  ],
  sharia_auditor: [
    'Tinjau status kepatuhan Fatwa DSN-MUI dan temuan log audit terbaru',
    'Tugas lapangan mana yang masuk prioritas Daruriyyat (Maqashid)?',
    'Cek konsistensi blok blockchain terbaru untuk verifikasi BWI'
  ],
  field_officer: [
    'Daftar tugas prioritas tertinggi dan tenggat waktu terdekat saya',
    'Apa saja checklist bukti dokumentasi penyaluran lapangan yang sesuai syariah?',
    'Bantu susun laporan progres penyaluran singkat untuk tim pusat'
  ],
  wakif: [
    'Di mana saja manfaat wakaf saya disalurkan dan berapa penerimanya?',
    'Bagaimana cara memverifikasi keamanan aset melalui blockchain?',
    'Jelaskan perbedaan kategori wakaf produktif yang sedang berjalan'
  ]
};

/**
 * Pure React safe renderer for basic markdown (headings, bold, inline code, lists).
 * Uses React nodes only — never injects raw HTML.
 */
function renderInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-neutral-900 dark:text-neutral-50">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-neutral-200/70 dark:bg-neutral-700/80 font-mono text-[11px] text-emerald-900 dark:text-emerald-200"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function SafeFormattedText({ content }: { content: string }) {
  const lines = content.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];
  let listOrdered = false;

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    if (listOrdered) {
      blocks.push(
        <ol
          key={`${keyPrefix}-ol`}
          className="list-decimal pl-5 space-y-1 text-xs leading-relaxed text-neutral-800 dark:text-neutral-200"
        >
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ol>
      );
    } else {
      blocks.push(
        <ul
          key={`${keyPrefix}-ul`}
          className="list-disc pl-5 space-y-1 text-xs leading-relaxed text-neutral-800 dark:text-neutral-200"
        >
          {listItems.map((item, i) => (
            <li key={i}>{renderInline(item)}</li>
          ))}
        </ul>
      );
    }
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(`l-${index}`);
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    const orderedMatch = line.match(/^\d+\.\s+(.*)$/);
    const headingMatch = line.match(/^#{1,4}\s+(.*)$/);

    if (bulletMatch) {
      if (listItems.length > 0 && listOrdered) flushList(`l-${index}`);
      listOrdered = false;
      listItems.push(bulletMatch[1]);
      return;
    }

    if (orderedMatch) {
      if (listItems.length > 0 && !listOrdered) flushList(`l-${index}`);
      listOrdered = true;
      listItems.push(orderedMatch[1]);
      return;
    }

    flushList(`l-${index}`);

    if (headingMatch) {
      blocks.push(
        <h4
          key={`h-${index}`}
          className="text-xs font-bold text-neutral-900 dark:text-neutral-100 pt-1"
        >
          {renderInline(headingMatch[1])}
        </h4>
      );
    } else {
      blocks.push(
        <p key={`p-${index}`} className="text-xs leading-relaxed text-neutral-800 dark:text-neutral-200">
          {renderInline(line)}
        </p>
      );
    }
  });

  flushList('end');
  return <div className="space-y-2">{blocks}</div>;
}

function buildContextSnapshot(params: {
  assets: WaqfAsset[];
  projects: DistributionProject[];
  blocks: BlockchainBlock[];
  auditLogs: AuditLog[];
  tasks: TaskItem[];
  teamKpis: TeamMemberKPI[];
  mutabaahEntries: MutabaahEntry[];
}): string {
  const { assets, projects, blocks, auditLogs, tasks, teamKpis, mutabaahEntries } = params;

  const totalValuation = assets.reduce((s, a) => s + a.valuation, 0);
  const totalMonthlyYield = assets.reduce((s, a) => s + a.monthlyYield, 0);
  const avgYield =
    assets.length > 0
      ? (assets.reduce((s, a) => s + a.yieldPercentage, 0) / assets.length).toFixed(2)
      : '0';
  const totalBudget = projects.reduce((s, p) => s + p.budgetTotal, 0);
  const totalDisbursed = projects.reduce((s, p) => s + p.disbursedTotal, 0);
  const totalBeneficiaries = projects.reduce((s, p) => s + p.beneficiariesCount, 0);
  const avgKpi =
    teamKpis.length > 0
      ? (teamKpis.reduce((s, t) => s + t.overallIslamicityScore, 0) / teamKpis.length).toFixed(1)
      : '0';

  const formatRp = (n: number) => `Rp ${n.toLocaleString('id-ID')}`;

  return [
    `RINGKASAN UTAMA:`,
    `- Total Aset Wakaf Produktif: ${assets.length} aset | Nilai Wajar: ${formatRp(totalValuation)} | Hasil Kelola/Bulan: ${formatRp(totalMonthlyYield)} | Rata-rata Yield: ${avgYield}% p.a.`,
    `- Total Program Penyaluran: ${projects.length} program | Target: ${formatRp(totalBudget)} | Realisasi: ${formatRp(totalDisbursed)} (${totalBudget > 0 ? ((totalDisbursed / totalBudget) * 100).toFixed(1) : 0}%) | Penerima Manfaat: ${totalBeneficiaries.toLocaleString('id-ID')} jiwa`,
    `- Rata-rata Indeks Islamicity Tim: ${avgKpi}/100`,
    `- Jadwal Sholat (${PRAYER_SCHEDULE.city}): Subuh ${PRAYER_SCHEDULE.subuh}, Dhuha ${PRAYER_SCHEDULE.dhuha}, Dzuhur ${PRAYER_SCHEDULE.dzuhur}, Ashar ${PRAYER_SCHEDULE.ashar}, Maghrib ${PRAYER_SCHEDULE.maghrib}, Isya ${PRAYER_SCHEDULE.isya}`,
    '',
    `PORTOFOLIO ASET WAKAF PRODUKTIF:`,
    ...assets.map(
      (a) =>
        `- [${a.code}] ${a.name} (${a.category}) | Lokasi: ${a.location} | Nilai: ${formatRp(a.valuation)} | Surplus/bln: ${formatRp(a.monthlyYield)} | Yield: ${a.yieldPercentage}% | Status: ${a.status} | Target: ${a.mauqufAlaihTarget} | Audit: ${a.lastAudited}`
    ),
    '',
    `PROGRAM PENYALURAN MAUQUF ALAIH:`,
    ...projects.map((p) => {
      const pct = p.budgetTotal > 0 ? ((p.disbursedTotal / p.budgetTotal) * 100).toFixed(1) : '0';
      return `- [${p.id}] ${p.title} (${p.sector}) | Lokasi: ${p.location} | Target: ${formatRp(p.budgetTotal)} | Realisasi: ${formatRp(p.disbursedTotal)} (${pct}%) | Penerima: ${p.beneficiariesCount} jiwa | Status: ${p.status} | PIC: ${p.fieldOfficer} | Fatwa: ${p.fatwaReference}`;
    }),
    '',
    `TUGAS LAPANGAN & PRIORITAS MAQASHID:`,
    ...tasks.map(
      (t) =>
        `- [${t.fiqhPriority}] ${t.title} | Status: ${t.status} | PIC: ${t.assignee} | Tenggat: ${t.deadline}`
    ),
    '',
    `BLOK BLOCKCHAIN TERBARU:`,
    ...blocks.slice(0, 4).map(
      (b) =>
        `- Block #${b.blockNumber} (${b.timestamp}) | Validator: ${b.validatorNode} | Segel: ${b.shariaSeal} | Tx: ${b.transactionsCount} | Ringkasan: ${b.payloadSummary}`
    ),
    '',
    `LOG AUDIT TERBARU:`,
    ...auditLogs.slice(0, 5).map(
      (l) =>
        `- ${l.timestamp} | ${l.category} | ${l.action} | Aktor: ${l.actor} | Status: ${l.regulatorStatus}`
    ),
    '',
    `PERFORMA TIM (ISLAMICITY KPI):`,
    ...teamKpis.map(
      (m) =>
        `- ${m.name} (${m.role}): Komposit ${m.overallIslamicityScore}, Amanah ${m.amanahScore}, Siddiq ${m.siddiqScore}, Tabligh ${m.tablighScore}, Fathanah ${m.fathanahScore} | Tugas Selesai: ${m.completedTasks}`
    ),
    '',
    `MUTABA'AH TERKINI (${mutabaahEntries.length} hari terakhir):`,
    ...mutabaahEntries.slice(0, 3).map(
      (e) =>
        `- ${e.date}: Jamaah=${e.sholatJamaah ? 'Ya' : 'Tidak'}, Dhuha=${e.sholatDhuha ? 'Ya' : 'Tidak'}, QiyamulLail=${e.qiyamulLail ? 'Ya' : 'Tidak'}, Tilawah=${e.tilawahPages} hal, SedekahSubuh=${e.sedekahSubuh ? 'Ya' : 'Tidak'}`
    ),
    '',
    `RINGKASAN DAMPAK SDGs & MAQASHID AL-SHARIAH:`,
    ...computeLiveSdgMetrics(assets, projects).map(
      (m) =>
        `- ${m.sdg.code} (${m.sdg.titleId} · ${m.sdg.maqashidPillar}): Dampak Aktif ${formatRp(m.totalActiveFunding)} (${m.progressPercent}% target) | Penerima: ${m.beneficiaries} jiwa (${m.beneficiaryPercent}% target) | Skor Komposit: ${m.attainmentScore}%`
    )
  ].join('\n');
}

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

export const VirtualAssistant: React.FC<VirtualAssistantProps> = ({
  userRole,
  assets,
  projects,
  blocks,
  auditLogs,
  tasks,
  teamKpis,
  mutabaahEntries,
  onNavigateToTab,
  onOpenPdfReport
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  const contextSnapshot = useMemo(
    () =>
      buildContextSnapshot({
        assets,
        projects,
        blocks,
        auditLogs,
        tasks,
        teamKpis,
        mutabaahEntries
      }),
    [assets, projects, blocks, auditLogs, tasks, teamKpis, mutabaahEntries]
  );

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, isStreaming, errorMessage]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) setIsOpen(false);
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [isOpen]);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsStreaming(false);
  };

  const handleClearChat = () => {
    handleStopStreaming();
    setMessages([]);
    setErrorMessage(null);
    setLastFailedPrompt(null);
  };

  const sendMessage = async (promptText: string, reuseMessages?: AssistantMessage[]) => {
    const cleaned = promptText.trim();
    if (!cleaned || isStreaming) return;

    setErrorMessage(null);
    setLastFailedPrompt(null);
    setInput('');

    const baseMessages = reuseMessages ?? messages;
    const userMsg: AssistantMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: cleaned,
      timestamp: nowTimeLabel()
    };
    const assistantId = `a-${Date.now() + 1}`;
    const placeholderMsg: AssistantMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: nowTimeLabel()
    };

    const nextHistoryForApi = [...baseMessages, userMsg].map((m) => ({
      role: m.role,
      content: m.content
    }));

    setMessages([...baseMessages, userMsg, placeholderMsg]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      await streamAssistantChat({
        messages: nextHistoryForApi,
        userRole,
        contextSnapshot,
        signal: controller.signal,
        onDelta: (chunk) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantId ? { ...m, content: m.content + chunk } : m))
          );
        }
      });
    } catch (error) {
      if ((error as { name?: string })?.name === 'AbortError') {
        // User intentionally stopped the response; keep what arrived so far
        return;
      }
      const message =
        error instanceof Error
          ? error.message
          : 'Terjadi kesalahan saat menghubungi Asisten Al-Waqfiyah.';
      setErrorMessage(message);
      setLastFailedPrompt(cleaned);
      // Remove empty placeholder message so conversation stays tidy
      setMessages((prev) =>
        prev.filter((m) => !(m.id === assistantId && m.content.trim().length === 0))
      );
    } finally {
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage(input);
    }
  };

  const handleRetry = () => {
    if (!lastFailedPrompt) return;
    // Drop the trailing failed user message before re-sending
    const trimmedBase =
      messages.length > 0 &&
      messages[messages.length - 1].role === 'user' &&
      messages[messages.length - 1].content === lastFailedPrompt
        ? messages.slice(0, -1)
        : messages;
    void sendMessage(lastFailedPrompt, trimmedBase);
  };

  const quickPrompts = ROLE_PROMPTS[userRole] || ROLE_PROMPTS.nadzir;

  return (
    <div className="no-print">
      {/* Floating Launcher Button */}
      {!isOpen && (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Buka Asisten Al-Waqfiyah"
          className="fixed bottom-5 right-5 z-40 flex items-center gap-2 px-4 py-3 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white shadow-lg hover:shadow-xl transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 whitespace-nowrap"
        >
          <Sparkles className="w-4 h-4" />
          <span className="text-xs font-semibold">Asisten Al-Waqfiyah</span>
        </button>
      )}

      {/* Assistant Drawer Panel */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Asisten Virtual Al-Waqfiyah Islamicity"
          className={`fixed bottom-0 right-0 sm:bottom-5 sm:right-5 z-50 flex flex-col bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xl sm:rounded-2xl overflow-hidden transition-all ${
            isExpanded
              ? 'w-full sm:w-[680px] h-[100dvh] sm:h-[82vh]'
              : 'w-full sm:w-[420px] h-[100dvh] sm:h-[640px] max-h-[100dvh]'
          }`}
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-emerald-800 dark:bg-emerald-950 text-white flex items-center justify-between gap-3 border-b border-emerald-700/60 dark:border-emerald-900 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4 text-emerald-100" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold leading-tight truncate">
                  Asisten Al-Waqfiyah
                </h3>
                <p className="text-[11px] text-emerald-100/90 truncate">
                  Mode: {ROLE_DISPLAY[userRole]}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearChat}
                  title="Mulai Percakapan Baru"
                  className="p-1.5 rounded-md text-emerald-100 hover:bg-white/15 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                title={isExpanded ? 'Perkecil Panel' : 'Perluas Panel'}
                className="hidden sm:inline-flex p-1.5 rounded-md text-emerald-100 hover:bg-white/15 transition-colors"
              >
                {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                title="Tutup Asisten"
                className="p-1.5 rounded-md text-emerald-100 hover:bg-white/15 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Quick Jump Strip */}
          <div className="px-3 py-2 bg-neutral-50 dark:bg-neutral-950/60 border-b border-neutral-200 dark:border-neutral-800 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
            <button
              type="button"
              onClick={() => {
                onNavigateToTab('distribution');
                setIsOpen(false);
              }}
              className="px-2.5 py-1 rounded-md text-[11px] font-medium text-neutral-700 dark:text-neutral-300 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 hover:border-emerald-500 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1"
            >
              <span>Penyaluran</span>
              <ArrowUpRight className="w-3 h-3 text-neutral-400" />
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigateToTab('sdgs');
                setIsOpen(false);
              }}
              className="px-2.5 py-1 rounded-md text-[11px] font-medium text-neutral-700 dark:text-neutral-300 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 hover:border-emerald-500 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1"
            >
              <span>Dampak SDGs</span>
              <ArrowUpRight className="w-3 h-3 text-neutral-400" />
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigateToTab('blockchain');
                setIsOpen(false);
              }}
              className="px-2.5 py-1 rounded-md text-[11px] font-medium text-neutral-700 dark:text-neutral-300 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 hover:border-emerald-500 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1"
            >
              <span>Ledger</span>
              <ArrowUpRight className="w-3 h-3 text-neutral-400" />
            </button>
            <button
              type="button"
              onClick={() => {
                onNavigateToTab('tasks');
                setIsOpen(false);
              }}
              className="px-2.5 py-1 rounded-md text-[11px] font-medium text-neutral-700 dark:text-neutral-300 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 hover:border-emerald-500 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1"
            >
              <span>Tugas AI</span>
              <ArrowUpRight className="w-3 h-3 text-neutral-400" />
            </button>
            <button
              type="button"
              onClick={() => {
                onOpenPdfReport();
                setIsOpen(false);
              }}
              className="px-2.5 py-1 rounded-md text-[11px] font-medium text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 transition-colors whitespace-nowrap shrink-0 flex items-center gap-1"
            >
              <FileText className="w-3 h-3" />
              <span>Laporan BWI</span>
            </button>
          </div>

          {/* Messages Viewport */}
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
            {messages.length === 0 ? (
              <div className="space-y-4 pt-2">
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 space-y-1.5">
                  <p className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                    Assalamu&apos;alaikum warahmatullahi wabarakatuh.
                  </p>
                  <p className="text-xs text-neutral-600 dark:text-neutral-400 leading-relaxed">
                    Saya terhubung langsung dengan data portofolio wakaf produktif, program penyaluran Mauquf &apos;Alaih, ledger blockchain, tugas lapangan, dan indeks Islamicity tim Anda. Silakan ajukan pertanyaan atau pilih saran cepat di bawah.
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="text-[11px] font-semibold text-neutral-500 dark:text-neutral-400">
                    Pertanyaan Cepat ({ROLE_DISPLAY[userRole]})
                  </div>
                  <div className="space-y-2">
                    {quickPrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="w-full text-left p-3 rounded-xl border border-neutral-200 dark:border-neutral-800 hover:border-emerald-500/70 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/30 text-xs text-neutral-800 dark:text-neutral-200 transition-colors flex items-start justify-between gap-2"
                      >
                        <span className="leading-snug">{prompt}</span>
                        <MessageSquare className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                const isPendingEmpty = !isUser && !msg.content && isStreaming;

                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 ${
                        isUser
                          ? 'bg-emerald-700 text-white rounded-br-sm text-xs leading-relaxed whitespace-pre-wrap'
                          : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 rounded-bl-sm border border-neutral-200/70 dark:border-neutral-700/70'
                      }`}
                    >
                      {isUser ? (
                        msg.content
                      ) : isPendingEmpty ? (
                        <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 py-0.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                          <span>Menganalisis data wakaf & menyusun jawaban...</span>
                        </div>
                      ) : (
                        <SafeFormattedText content={msg.content} />
                      )}
                    </div>

                    <div className="flex items-center gap-2 mt-1 px-1 text-[10px] text-neutral-500 font-mono-numbers">
                      <span>{msg.timestamp}</span>
                      {!isUser && msg.content && (
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 hover:text-emerald-700 dark:hover:text-emerald-400 transition-colors"
                          title="Salin jawaban"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-600" />
                              <span>Disalin</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3 h-3" />
                              <span>Salin</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}

            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-800 dark:text-rose-200 space-y-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{errorMessage}</span>
                </div>
                {lastFailedPrompt && (
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-rose-700 hover:bg-rose-800 text-white font-medium text-[11px] transition-colors"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Coba Lagi</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Input Composer */}
          <form
            onSubmit={handleSubmit}
            className="p-3 border-t border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shrink-0 space-y-2"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Tanyakan seputar aset wakaf, penyaluran, audit, atau fiqh..."
                className="flex-1 resize-none max-h-28 px-3 py-2.5 text-xs rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder-neutral-500 border border-transparent focus:border-emerald-500 focus:bg-white dark:focus:bg-neutral-900 focus:outline-none leading-relaxed"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={handleStopStreaming}
                  title="Hentikan jawaban"
                  className="p-2.5 rounded-xl bg-neutral-800 dark:bg-neutral-200 text-white dark:text-neutral-900 hover:opacity-90 transition-opacity shrink-0"
                >
                  <Square className="w-4 h-4 fill-current" />
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  title="Kirim pesan"
                  className="p-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white transition-colors disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex items-center justify-between text-[10px] text-neutral-500 px-1">
              <span>Enter untuk kirim · Shift+Enter baris baru</span>
              <span>Konfirmasi keputusan fatwa akhir bersama DPS</span>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
