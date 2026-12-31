import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Legend
} from 'recharts';
import {
  Globe2,
  Sparkles,
  Download,
  FileSpreadsheet,
  FileText,
  ChevronDown,
  X,
  ArrowUpRight,
  SlidersHorizontal,
  Users,
  Target,
  TrendingUp,
  CheckCircle2,
  AlertCircle,
  RotateCcw,
  ShieldCheck,
  Building2,
  HandCoins,
  Layers
} from 'lucide-react';
import type {
  WaqfAsset,
  DistributionProject,
  MaqashidPillarKey,
  NotificationItem,
  SdgAiInsight
} from '../types';
import {
  computeLiveSdgMetrics,
  computeMaqashidRadarData,
  type ComputedSdgMetric
} from '../data/sdgData';
import { analyzeSdgImpactWithAi } from '../lib/gemini';
import { exportSdgImpactReport, type ExportFormat } from '../lib/exportReports';

interface SdgsImpactViewProps {
  assets: WaqfAsset[];
  projects: DistributionProject[];
  darkMode: boolean;
  onNavigateToTab: (tab: string) => void;
  onTriggerNotification?: (
    title: string,
    message: string,
    category: NotificationItem['category']
  ) => void;
}

const MAQASHID_FILTERS: Array<{ key: 'ALL' | MaqashidPillarKey; label: string }> = [
  { key: 'ALL', label: 'Semua Pilar' },
  { key: 'Hifdz ad-Din', label: 'Hifdz ad-Din' },
  { key: 'Hifdz an-Nafs', label: 'Hifdz an-Nafs' },
  { key: 'Hifdz al-Aql', label: 'Hifdz al-Aql' },
  { key: 'Hifdz an-Nasl', label: 'Hifdz an-Nasl' },
  { key: 'Hifdz al-Mal', label: 'Hifdz al-Mal' }
];

const formatRupiahCompact = (amount: number): string => {
  if (amount >= 1_000_000_000) {
    return `Rp ${(amount / 1_000_000_000).toLocaleString('id-ID', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    })} M`;
  }
  if (amount >= 1_000_000) {
    return `Rp ${(amount / 1_000_000).toLocaleString('id-ID', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    })} Jt`;
  }
  return `Rp ${amount.toLocaleString('id-ID')}`;
};

const formatRupiahFull = (amount: number): string =>
  `Rp ${Math.round(amount).toLocaleString('id-ID')}`;

export const SdgsImpactView: React.FC<SdgsImpactViewProps> = ({
  assets,
  projects,
  darkMode,
  onNavigateToTab,
  onTriggerNotification
}) => {
  const [selectedPillar, setSelectedPillar] = useState<'ALL' | MaqashidPillarKey>('ALL');
  const [selectedSdgCode, setSelectedSdgCode] = useState<string | null>(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  // Simulator state
  const [simSdgCode, setSimSdgCode] = useState<string>('SDG 3');
  const [simAllocationMillions, setSimAllocationMillions] = useState<number>(1000); // Rp 1.000 Jt = Rp 1 M
  const simulatorSectionRef = useRef<HTMLDivElement>(null);

  // AI insight state
  const [aiInsight, setAiInsight] = useState<SdgAiInsight | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const metrics = useMemo(() => computeLiveSdgMetrics(assets, projects), [assets, projects]);
  const radarData = useMemo(() => computeMaqashidRadarData(metrics), [metrics]);

  const filteredMetrics = useMemo(() => {
    if (selectedPillar === 'ALL') return metrics;
    return metrics.filter((m) => m.sdg.maqashidPillar === selectedPillar);
  }, [metrics, selectedPillar]);

  const selectedMetric = useMemo<ComputedSdgMetric | null>(() => {
    if (!selectedSdgCode) return null;
    return metrics.find((m) => m.sdg.code === selectedSdgCode) ?? null;
  }, [metrics, selectedSdgCode]);

  // Unique KPI totals (avoid double-counting shared assets/projects across multiple SDGs)
  const kpiSummary = useMemo(() => {
    const activeSdgs = metrics.filter(
      (m) => m.linkedAssets.length > 0 || m.linkedProjects.length > 0
    ).length;
    const totalAnnualizedYield = assets.reduce((s, a) => s + a.monthlyYield * 12, 0);
    const totalDisbursed = projects.reduce((s, p) => s + p.disbursedTotal, 0);
    const uniqueActiveImpact = totalDisbursed + Math.round(totalAnnualizedYield * 0.45);
    const uniqueProjectBeneficiaries = projects.reduce((s, p) => s + p.beneficiariesCount, 0);
    const avgAttainment =
      metrics.length > 0
        ? Math.round(metrics.reduce((s, m) => s + m.attainmentScore, 0) / metrics.length)
        : 0;
    return {
      activeSdgs,
      uniqueActiveImpact,
      uniqueProjectBeneficiaries,
      avgAttainment
    };
  }, [metrics, assets, projects]);

  const barChartData = useMemo(
    () =>
      metrics.map((m) => ({
        code: m.sdg.code,
        title: m.sdg.titleId,
        pillar: m.sdg.maqashidPillar,
        fundingJuta: Math.round(m.totalActiveFunding / 1_000_000),
        targetJuta: Math.round(m.sdg.annualFundingTarget / 1_000_000),
        beneficiaries: m.beneficiaries,
        attainment: m.attainmentScore,
        color: m.sdg.color
      })),
    [metrics]
  );

  // Simulator calculation
  const simMetric = useMemo(
    () => metrics.find((m) => m.sdg.code === simSdgCode) ?? metrics[0],
    [metrics, simSdgCode]
  );

  const simulationResult = useMemo(() => {
    if (!simMetric) {
      return {
        extraFunding: 0,
        extraBeneficiaries: 0,
        newFunding: 0,
        newBeneficiaries: 0,
        newFundingPct: 0,
        newBeneficiaryPct: 0,
        newAttainment: 0,
        upliftPoints: 0
      };
    }
    const extraFunding = simAllocationMillions * 1_000_000;
    const extraBeneficiaries = Math.round(
      (simAllocationMillions / 100) * simMetric.sdg.projectedBeneficiariesPer100M
    );
    const newFunding = simMetric.totalActiveFunding + extraFunding;
    const newBeneficiaries = simMetric.beneficiaries + extraBeneficiaries;
    const newFundingPct = Math.min(
      100,
      simMetric.sdg.annualFundingTarget > 0
        ? Math.round((newFunding / simMetric.sdg.annualFundingTarget) * 100)
        : 0
    );
    const newBeneficiaryPct = Math.min(
      100,
      simMetric.sdg.annualBeneficiaryTarget > 0
        ? Math.round((newBeneficiaries / simMetric.sdg.annualBeneficiaryTarget) * 100)
        : 0
    );
    const newAttainment = Math.round(newFundingPct * 0.55 + newBeneficiaryPct * 0.45);
    return {
      extraFunding,
      extraBeneficiaries,
      newFunding,
      newBeneficiaries,
      newFundingPct,
      newBeneficiaryPct,
      newAttainment,
      upliftPoints: Math.max(0, newAttainment - simMetric.attainmentScore)
    };
  }, [simMetric, simAllocationMillions]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setIsExportOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsExportOpen(false);
        setSelectedSdgCode(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleExport = (format: ExportFormat) => {
    setIsExportOpen(false);
    const filename = exportSdgImpactReport(metrics, format);
    onTriggerNotification?.(
      'Laporan SDGs Berhasil Diekspor',
      `Berkas ${filename} telah diunduh (${format.toUpperCase()}) mencakup matriks SDGs dan pilar Maqashid.`,
      'audit_syariah'
    );
  };

  const buildSdgSummaryForAi = (): string => {
    const lines = [
      `Ringkasan Portofolio Unik Platform:`,
      `- SDG Aktif: ${kpiSummary.activeSdgs} dari 8 fokus (total 17 tujuan PBB)`,
      `- Total Nilai Dampak Aktif Unik: ${formatRupiahFull(kpiSummary.uniqueActiveImpact)}`,
      `- Total Penerima Manfaat Proyek Unik: ${kpiSummary.uniqueProjectBeneficiaries.toLocaleString('id-ID')} jiwa`,
      `- Rata-rata Skor Ketercapaian Komposit: ${kpiSummary.avgAttainment}%`,
      '',
      `Rincian Per SDG:`,
      ...metrics.map(
        (m) =>
          `- ${m.sdg.code} (${m.sdg.titleId}) | Pilar: ${m.sdg.maqashidPillar} | Dampak Aktif: ${formatRupiahFull(m.totalActiveFunding)} / Target ${formatRupiahFull(m.sdg.annualFundingTarget)} (${m.progressPercent}%) | Penerima: ${m.beneficiaries.toLocaleString('id-ID')} / Target ${m.sdg.annualBeneficiaryTarget.toLocaleString('id-ID')} (${m.beneficiaryPercent}%) | Skor Komposit: ${m.attainmentScore}% | Aset Terkait: ${m.linkedAssets.length} | Program Terkait: ${m.linkedProjects.length}`
      ),
      '',
      `Keseimbangan 5 Pilar Maqashid al-Shariah:`,
      ...radarData.map(
        (r) => `- ${r.fullLabel}: Skor ${r.score}/100 | ${r.sdgCount} SDG | Nilai Dampak ${r.fundingM} Miliar IDR`
      )
    ];
    return lines.join('\n');
  };

  const handleRunAiAnalysis = async () => {
    setAiLoading(true);
    setAiError(null);
    try {
      const result = await analyzeSdgImpactWithAi(buildSdgSummaryForAi());
      setAiInsight(result);
      onTriggerNotification?.(
        'Analisis Strategis SDGs Selesai',
        'Rekomendasi berbasis AI untuk penyelarasan SDGs dan Maqashid al-Shariah siap ditinjau.',
        'progres_program'
      );
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal memuat analisis strategis SDGs. Silakan coba kembali.';
      setAiError(msg);
    } finally {
      setAiLoading(false);
    }
  };

  const handleJumpToSimulator = (sdgCode: string) => {
    setSimSdgCode(sdgCode);
    setSelectedSdgCode(null);
    setTimeout(() => {
      simulatorSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
  };

  const axisColor = darkMode ? '#a3a3a3' : '#525252';
  const gridColor = darkMode ? '#262626' : '#e5e5e5';

  return (
    <div className="space-y-6">
      {/* Page Header & Action Bar */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
            <Globe2 className="w-4 h-4" />
            <span>Impact Measurement & Management</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-900 dark:text-neutral-100">
            Dampak SDGs & Maqashid al-Shariah
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 max-w-2xl">
            Pemetaan langsung portofolio aset wakaf produktif dan penyaluran Mauquf &apos;Alaih ke indikator Tujuan Pembangunan Berkelanjutan (PBB) dan 5 pilar Maqashid.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          {/* Export Dropdown */}
          <div className="relative" ref={exportMenuRef}>
            <button
              type="button"
              onClick={() => setIsExportOpen((prev) => !prev)}
              className="flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border border-neutral-300 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor SDGs</span>
              <ChevronDown className="w-3.5 h-3.5 text-neutral-500" />
            </button>

            {isExportOpen && (
              <div className="absolute right-0 mt-1.5 w-56 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-xl py-1.5 z-30">
                <button
                  type="button"
                  onClick={() => handleExport('xlsx')}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-xs text-neutral-800 dark:text-neutral-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors"
                >
                  <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <div>
                    <div className="font-semibold">Excel (.xlsx)</div>
                    <div className="text-[10px] text-neutral-500">2 sheet: SDGs & Pilar Maqashid</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleExport('csv')}
                  className="w-full flex items-center gap-2.5 px-3.5 py-2 text-left text-xs text-neutral-800 dark:text-neutral-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors"
                >
                  <FileText className="w-4 h-4 text-neutral-600 dark:text-neutral-400 shrink-0" />
                  <div>
                    <div className="font-semibold">CSV (UTF-8)</div>
                    <div className="text-[10px] text-neutral-500">Siap olah & kompatibel Excel</div>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* AI Strategic Analysis CTA */}
          <button
            type="button"
            onClick={() => void handleRunAiAnalysis()}
            disabled={aiLoading}
            className="flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white shadow-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{aiLoading ? 'Menganalisis...' : 'Analisis Strategis AI'}</span>
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>SDG Terintegrasi</span>
            <Layers className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono-numbers text-neutral-900 dark:text-neutral-100">
              {kpiSummary.activeSdgs}
            </span>
            <span className="text-xs text-neutral-500">/ 17 tujuan PBB</span>
          </div>
          <p className="mt-1.5 text-[11px] text-neutral-500">
            Fokus pada 8 SDG prioritas wakaf produktif
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>Total Nilai Dampak Aktif</span>
            <HandCoins className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-numbers text-neutral-900 dark:text-neutral-100">
            {formatRupiahCompact(kpiSummary.uniqueActiveImpact)}
          </div>
          <p className="mt-1.5 text-[11px] text-neutral-500">
            Realisasi penyaluran + kontribusi yield tahunan
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>Penerima Manfaat Proyek</span>
            <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono-numbers text-neutral-900 dark:text-neutral-100">
              {kpiSummary.uniqueProjectBeneficiaries.toLocaleString('id-ID')}
            </span>
            <span className="text-xs text-neutral-500">jiwa</span>
          </div>
          <p className="mt-1.5 text-[11px] text-neutral-500">
            Tercatat dari {projects.length} program Mauquf &apos;Alaih
          </p>
        </div>

        <div className="p-5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
          <div className="flex items-center justify-between text-xs text-neutral-500 dark:text-neutral-400">
            <span>Rata-rata Ketercapaian</span>
            <Target className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-bold font-mono-numbers text-emerald-700 dark:text-emerald-400">
              {kpiSummary.avgAttainment}%
            </span>
            <span className="text-xs text-neutral-500">skor komposit</span>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-600 transition-all duration-500"
              style={{ width: `${kpiSummary.avgAttainment}%` }}
            />
          </div>
        </div>
      </div>

      {/* AI Strategic Impact Panel */}
      {(aiLoading || aiError || aiInsight) && (
        <section className="rounded-xl bg-white dark:bg-neutral-900 border border-emerald-200 dark:border-emerald-900/70 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                  Analisis Strategis AI: SDGs & Maqashid al-Shariah
                </h2>
                <p className="text-[11px] text-neutral-500">
                  Sintesis otomatis berdasarkan metrik portofolio aktual platform saat ini
                </p>
              </div>
            </div>
            {!aiLoading && (
              <button
                type="button"
                onClick={() => {
                  setAiInsight(null);
                  setAiError(null);
                }}
                aria-label="Tutup panel analisis AI"
                className="p-1.5 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {aiLoading && (
            <div className="flex items-center gap-3 py-6 text-xs text-neutral-600 dark:text-neutral-400">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 animate-ping" />
              <span>Menyusun analisis strategis SDGs dan evaluasi keseimbangan 5 pilar Maqashid...</span>
            </div>
          )}

          {aiError && !aiLoading && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200">
                <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <span>{aiError}</span>
              </div>
              <button
                type="button"
                onClick={() => void handleRunAiAnalysis()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white text-xs font-medium shrink-0 self-start sm:self-center"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Coba Lagi</span>
              </button>
            </div>
          )}

          {aiInsight && !aiLoading && (
            <div className="space-y-4">
              <p className="text-xs sm:text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                {aiInsight.executiveSummary}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/80 dark:border-emerald-900 space-y-2.5">
                  <div className="text-xs font-bold text-emerald-900 dark:text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>SDG Terkuat Saat Ini</span>
                  </div>
                  <ul className="space-y-2">
                    {aiInsight.strongestSdgs.map((item, idx) => (
                      <li key={idx} className="text-xs leading-relaxed text-neutral-800 dark:text-neutral-200">
                        <span className="font-bold font-mono-numbers text-emerald-800 dark:text-emerald-300 mr-1.5">
                          {item.sdgCode}:
                        </span>
                        {item.reason}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900 space-y-2.5">
                  <div className="text-xs font-bold text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                    <TrendingUp className="w-4 h-4" />
                    <span>Peluang & Celah Prioritas</span>
                  </div>
                  <ul className="space-y-2">
                    {aiInsight.gapOpportunities.map((item, idx) => (
                      <li key={idx} className="text-xs leading-relaxed text-neutral-800 dark:text-neutral-200">
                        <span className="font-bold font-mono-numbers text-amber-800 dark:text-amber-300 mr-1.5">
                          {item.sdgCode}:
                        </span>
                        {item.opportunity}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 space-y-2">
                <div className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                  Rekomendasi Langkah Operasional Nadzir
                </div>
                <ol className="list-decimal pl-5 space-y-1.5 text-xs leading-relaxed text-neutral-700 dark:text-neutral-300">
                  {aiInsight.recommendedActions.map((act, idx) => (
                    <li key={idx}>{act}</li>
                  ))}
                </ol>
              </div>

              <div className="p-3.5 rounded-xl bg-neutral-100/80 dark:bg-neutral-800/70 border border-neutral-200 dark:border-neutral-700 flex items-start gap-2.5 text-xs text-neutral-700 dark:text-neutral-300">
                <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <span className="font-semibold text-neutral-900 dark:text-neutral-100 mr-1">
                    Keselarasan Syariah:
                  </span>
                  {aiInsight.shariaHarmonyNote}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Dual Recharts Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* BarChart: Active Impact Funding per SDG */}
        <div className="lg:col-span-7 p-5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                Nilai Dampak Aktif per SDG
              </h2>
              <p className="text-xs text-neutral-500">
                Satuan dalam Juta IDR (realisasi penyaluran & porsi yield tahunan)
              </p>
            </div>
            <span className="text-[11px] font-mono-numbers text-neutral-500 whitespace-nowrap">
              8 SDG Fokus
            </span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barChartData} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} vertical={false} />
                <XAxis
                  dataKey="code"
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={{ stroke: gridColor }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: axisColor, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${v}Jt`}
                  width={54}
                />
                <Tooltip
                  cursor={{ fill: darkMode ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)' }}
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const item = payload[0].payload as (typeof barChartData)[number];
                    return (
                      <div className="p-3 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 shadow-lg text-xs space-y-1">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-sm shrink-0"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="font-bold text-neutral-900 dark:text-neutral-100">
                            {item.code}: {item.title}
                          </span>
                        </div>
                        <div className="text-neutral-500">{item.pillar}</div>
                        <div className="pt-1 border-t border-neutral-100 dark:border-neutral-800 font-mono-numbers space-y-0.5 text-neutral-800 dark:text-neutral-200">
                          <div>Dampak Aktif: Rp {item.fundingJuta.toLocaleString('id-ID')} Jt</div>
                          <div>Target Tahunan: Rp {item.targetJuta.toLocaleString('id-ID')} Jt</div>
                          <div>Penerima: {item.beneficiaries.toLocaleString('id-ID')} jiwa</div>
                          <div>Skor Capaian: {item.attainment}%</div>
                        </div>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="fundingJuta" radius={[6, 6, 0, 0]} maxBarSize={44}>
                  {barChartData.map((entry) => (
                    <Cell key={entry.code} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* RadarChart: 5 Pillars of Maqashid al-Shariah */}
        <div className="lg:col-span-5 p-5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
              Keseimbangan 5 Pilar Maqashid
            </h2>
            <p className="text-xs text-neutral-500">
              Perbandingan skor ketercapaian aktual terhadap target ideal (100)
            </p>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="68%" data={radarData}>
                <PolarGrid stroke={gridColor} />
                <PolarAngleAxis
                  dataKey="pillar"
                  tick={{ fill: axisColor, fontSize: 10 }}
                />
                <PolarRadiusAxis
                  angle={90}
                  domain={[0, 100]}
                  tick={{ fill: axisColor, fontSize: 9 }}
                  axisLine={false}
                />
                <Radar
                  name="Target Ideal"
                  dataKey="target"
                  stroke={darkMode ? '#525252' : '#a3a3a3'}
                  fill={darkMode ? '#404040' : '#d4d4d4'}
                  fillOpacity={0.12}
                  strokeDasharray="4 4"
                />
                <Radar
                  name="Skor Aktual"
                  dataKey="score"
                  stroke="#047857"
                  fill="#10b981"
                  fillOpacity={0.35}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || payload.length === 0) return null;
                    const row = payload[0].payload as (typeof radarData)[number];
                    return (
                      <div className="p-2.5 rounded-lg bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-700 shadow-lg text-xs space-y-0.5">
                        <div className="font-bold text-neutral-900 dark:text-neutral-100">
                          {row.fullLabel}
                        </div>
                        <div className="font-mono-numbers text-emerald-700 dark:text-emerald-400">
                          Skor Keseimbangan: {row.score} / 100
                        </div>
                        <div className="text-neutral-500">
                          {row.sdgCount} SDG · Rp {row.fundingM.toLocaleString('id-ID')} M
                        </div>
                      </div>
                    );
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Filterable SDG Card Matrix */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
              Matriks Pemetaan SDGs
            </h2>
            <p className="text-xs text-neutral-500">
              Pilih kartu untuk meninjau indikator PBB, aset wakaf produktif, dan program penyaluran terkait
            </p>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
            {MAQASHID_FILTERS.map((f) => {
              const active = selectedPillar === f.key;
              return (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setSelectedPillar(f.key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-emerald-700 text-white'
                      : 'bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-100 dark:hover:bg-neutral-800'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {filteredMetrics.map((m) => (
            <button
              key={m.sdg.code}
              type="button"
              onClick={() => setSelectedSdgCode(m.sdg.code)}
              className="group text-left p-4 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 hover:border-emerald-500/80 hover:shadow-md transition-all flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div
                    className="w-11 h-11 rounded-lg text-white flex flex-col items-center justify-center shrink-0 shadow-sm"
                    style={{ backgroundColor: m.sdg.color }}
                  >
                    <span className="text-[9px] font-semibold leading-none opacity-90">SDG</span>
                    <span className="text-lg font-extrabold leading-tight font-mono-numbers">
                      {m.sdg.number}
                    </span>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-neutral-400 group-hover:text-emerald-600 transition-colors shrink-0" />
                </div>

                <div>
                  <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 leading-snug">
                    {m.sdg.titleId}
                  </h3>
                  <p className="text-[11px] text-neutral-500 mt-0.5">{m.sdg.maqashidPillar}</p>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs pt-2 border-t border-neutral-100 dark:border-neutral-800">
                  <span className="text-neutral-500">Dampak Aktif</span>
                  <span className="font-semibold font-mono-numbers text-neutral-900 dark:text-neutral-100">
                    {formatRupiahCompact(m.totalActiveFunding)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-neutral-500">Penerima Manfaat</span>
                  <span className="font-semibold font-mono-numbers text-neutral-900 dark:text-neutral-100">
                    {m.beneficiaries.toLocaleString('id-ID')} jiwa
                  </span>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-neutral-500">Ketercapaian</span>
                    <span className="font-bold font-mono-numbers text-neutral-800 dark:text-neutral-200">
                      {m.attainmentScore}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-neutral-100 dark:bg-neutral-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${m.attainmentScore}%`,
                        backgroundColor: m.sdg.color
                      }}
                    />
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Interactive Impact Simulator */}
      <section
        ref={simulatorSectionRef}
        className="rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400 text-xs font-semibold">
              <SlidersHorizontal className="w-4 h-4" />
              <span>Simulasi Proyeksi</span>
            </div>
            <h2 className="text-base font-bold text-neutral-900 dark:text-neutral-100">
              Simulator Alokasi Dampak Wakaf Tambahan
            </h2>
            <p className="text-xs text-neutral-500">
              Uji skenario tambahan modal/penyaluran wakaf ke salah satu SDG untuk melihat proyeksi peningkatan penerima manfaat dan ketercapaian target.
            </p>
          </div>
          <span className="text-[11px] font-medium px-2.5 py-1 rounded-md bg-neutral-100 dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 whitespace-nowrap shrink-0 self-start">
            Simulasi Proyeksi · Non-Transaksi
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Controls */}
          <div className="lg:col-span-5 space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="sdg-sim-select"
                className="text-xs font-semibold text-neutral-700 dark:text-neutral-300"
              >
                Pilih Sasaran SDG
              </label>
              <select
                id="sdg-sim-select"
                value={simSdgCode}
                onChange={(e) => setSimSdgCode(e.target.value)}
                className="w-full px-3 py-2 text-xs font-medium rounded-lg border border-neutral-300 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 focus:outline-none focus:border-emerald-600"
              >
                {metrics.map((m) => (
                  <option key={m.sdg.code} value={m.sdg.code}>
                    {m.sdg.code} — {m.sdg.titleId} ({m.sdg.maqashidPillar})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="sdg-sim-range"
                  className="font-semibold text-neutral-700 dark:text-neutral-300"
                >
                  Tambahan Alokasi Dana
                </label>
                <span className="font-bold font-mono-numbers text-emerald-700 dark:text-emerald-400">
                  {formatRupiahCompact(simAllocationMillions * 1_000_000)}
                </span>
              </div>
              <input
                id="sdg-sim-range"
                type="range"
                min={100}
                max={5000}
                step={100}
                value={simAllocationMillions}
                onChange={(e) => setSimAllocationMillions(Number(e.target.value))}
                className="w-full accent-emerald-700 cursor-pointer"
              />
              <div className="flex items-center justify-between text-[10px] font-mono-numbers text-neutral-500">
                <span>Rp 100 Jt</span>
                <span>Rp 2,5 M</span>
                <span>Rp 5,0 M</span>
              </div>
              <div className="flex items-center gap-1.5 pt-1 flex-wrap">
                {[500, 1000, 2500, 5000].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setSimAllocationMillions(val)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-mono-numbers font-medium transition-colors whitespace-nowrap ${
                      simAllocationMillions === val
                        ? 'bg-emerald-700 text-white'
                        : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-neutral-700'
                    }`}
                  >
                    {val >= 1000 ? `Rp ${(val / 1000).toLocaleString('id-ID')} M` : `Rp ${val} Jt`}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Projection Results */}
          {simMetric && (
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 space-y-1">
                <div className="text-[11px] text-neutral-500">Tambahan Penerima (Estimasi)</div>
                <div className="text-xl font-bold font-mono-numbers text-emerald-700 dark:text-emerald-400">
                  +{simulationResult.extraBeneficiaries.toLocaleString('id-ID')}
                </div>
                <div className="text-[11px] text-neutral-500">
                  Total proyeksi: {simulationResult.newBeneficiaries.toLocaleString('id-ID')} jiwa
                </div>
              </div>

              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 space-y-1">
                <div className="text-[11px] text-neutral-500">Proyeksi Nilai Dampak Baru</div>
                <div className="text-xl font-bold font-mono-numbers text-neutral-900 dark:text-neutral-100">
                  {formatRupiahCompact(simulationResult.newFunding)}
                </div>
                <div className="text-[11px] text-neutral-500">
                  Dari {formatRupiahCompact(simMetric.totalActiveFunding)}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 space-y-1">
                <div className="text-[11px] text-neutral-500">Proyeksi Skor Ketercapaian</div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-xl font-bold font-mono-numbers text-neutral-900 dark:text-neutral-100">
                    {simulationResult.newAttainment}%
                  </span>
                  {simulationResult.upliftPoints > 0 && (
                    <span className="text-xs font-semibold font-mono-numbers text-emerald-700 dark:text-emerald-400">
                      +{simulationResult.upliftPoints} pts
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-neutral-500">
                  Saat ini: {simMetric.attainmentScore}%
                </div>
              </div>

              {/* Before / After Comparison Bar */}
              <div className="sm:col-span-3 space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-[11px] text-neutral-600 dark:text-neutral-400">
                  <span>
                    Perbandingan capaian <strong className="text-neutral-900 dark:text-neutral-100">{simMetric.sdg.code}</strong> sebelum & sesudah simulasi
                  </span>
                  <span className="font-mono-numbers">
                    {simMetric.attainmentScore}% → {simulationResult.newAttainment}%
                  </span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden relative">
                  <div
                    className="h-full absolute left-0 top-0 rounded-full transition-all duration-300 opacity-35"
                    style={{
                      width: `${simulationResult.newAttainment}%`,
                      backgroundColor: simMetric.sdg.color
                    }}
                  />
                  <div
                    className="h-full absolute left-0 top-0 rounded-full transition-all duration-300"
                    style={{
                      width: `${simMetric.attainmentScore}%`,
                      backgroundColor: simMetric.sdg.color
                    }}
                  />
                </div>
                <p className="text-[10px] text-neutral-500">
                  *Simulasi Proyeksi — Estimasi indikatif menggunakan asumsi {simMetric.sdg.projectedBeneficiariesPer100M} penerima manfaat per Rp 100 Juta alokasi pada sektor {simMetric.sdg.titleId}.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Detail Inspection Modal */}
      {selectedMetric && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => setSelectedSdgCode(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Detail ${selectedMetric.sdg.code} ${selectedMetric.sdg.titleId}`}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 shadow-2xl"
          >
            {/* Modal Header */}
            <div className="sticky top-0 z-10 px-6 py-4 bg-white dark:bg-neutral-900 border-b border-neutral-200 dark:border-neutral-800 flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className="w-12 h-12 rounded-xl text-white flex flex-col items-center justify-center shrink-0 shadow-sm"
                  style={{ backgroundColor: selectedMetric.sdg.color }}
                >
                  <span className="text-[9px] font-semibold leading-none opacity-90">SDG</span>
                  <span className="text-xl font-extrabold leading-tight font-mono-numbers">
                    {selectedMetric.sdg.number}
                  </span>
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-neutral-900 dark:text-neutral-100 truncate">
                    {selectedMetric.sdg.code}: {selectedMetric.sdg.titleId}
                  </h3>
                  <p className="text-xs text-neutral-500 truncate">
                    {selectedMetric.sdg.titleEn} · {selectedMetric.sdg.maqashidLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSdgCode(null)}
                aria-label="Tutup detail SDG"
                className="p-1.5 rounded-lg text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              <p className="text-xs sm:text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
                {selectedMetric.sdg.description}
              </p>

              {/* Progress Breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-neutral-500">Capaian Nilai Dampak</span>
                    <span className="font-bold font-mono-numbers text-neutral-900 dark:text-neutral-100">
                      {selectedMetric.progressPercent}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-neutral-200 dark:bg-neutral-700 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${selectedMetric.progressPercent}%`,
                        backgroundColor: selectedMetric.sdg.color
                      }}
                    />
                  </div>
                  <div className="text-[11px] font-mono-numbers text-neutral-500">
                    {formatRupiahCompact(selectedMetric.totalActiveFunding)} /{' '}
                    {formatRupiahCompact(selectedMetric.sdg.annualFundingTarget)}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-neutral-50 dark:bg-neutral-800/50 border border-neutral-200 dark:border-neutral-800 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-neutral-500">Jangkauan Penerima</span>
                    <span className="font-bold font-mono-numbers text-neutral-900 dark:text-neutral-100">
                      {selectedMetric.beneficiaryPercent}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-neutral-200 dark:bg-neutral-700 overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${selectedMetric.beneficiaryPercent}%`,
                        backgroundColor: selectedMetric.sdg.color
                      }}
                    />
                  </div>
                  <div className="text-[11px] font-mono-numbers text-neutral-500">
                    {selectedMetric.beneficiaries.toLocaleString('id-ID')} /{' '}
                    {selectedMetric.sdg.annualBeneficiaryTarget.toLocaleString('id-ID')} jiwa
                  </div>
                </div>
              </div>

              {/* UN Indicators */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                  Indikator Resmi PBB yang Didukung
                </h4>
                <ul className="space-y-1.5">
                  {selectedMetric.sdg.unIndicators.map((ind, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs text-neutral-700 dark:text-neutral-300"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{ind}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Linked Assets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span>Aset Wakaf Produktif Terkait ({selectedMetric.linkedAssets.length})</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSdgCode(null);
                      onNavigateToTab('blockchain');
                    }}
                    className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-0.5"
                  >
                    <span>Lihat Ledger Abadi</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
                {selectedMetric.linkedAssets.length === 0 ? (
                  <p className="text-xs text-neutral-500 italic">
                    Belum ada aset wakaf yang tertaut langsung ke SDG ini.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedMetric.linkedAssets.map((a) => (
                      <div
                        key={a.id}
                        className="p-3 rounded-lg bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                            {a.name}
                          </div>
                          <div className="text-[11px] text-neutral-500 font-mono-numbers">
                            {a.code} · {a.location}
                          </div>
                        </div>
                        <div className="text-right shrink-0 font-mono-numbers">
                          <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                            {formatRupiahCompact(a.valuation)}
                          </div>
                          <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                            {a.yieldPercentage}% p.a.
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Linked Projects */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5">
                    <HandCoins className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    <span>Program Penyaluran Terkait ({selectedMetric.linkedProjects.length})</span>
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSdgCode(null);
                      onNavigateToTab('distribution');
                    }}
                    className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 hover:underline inline-flex items-center gap-0.5"
                  >
                    <span>Lihat Penyaluran Dana</span>
                    <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
                {selectedMetric.linkedProjects.length === 0 ? (
                  <p className="text-xs text-neutral-500 italic">
                    Saat ini berdampak melalui operasional langsung aset wakaf terkait.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {selectedMetric.linkedProjects.map((p) => (
                      <div
                        key={p.id}
                        className="p-3 rounded-lg bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-neutral-900 dark:text-neutral-100 truncate">
                            {p.title}
                          </div>
                          <div className="text-[11px] text-neutral-500">
                            {p.location} · {p.beneficiariesCount.toLocaleString('id-ID')} jiwa
                          </div>
                        </div>
                        <div className="text-right shrink-0 font-mono-numbers">
                          <div className="font-semibold text-neutral-900 dark:text-neutral-100">
                            {formatRupiahCompact(p.disbursedTotal)}
                          </div>
                          <div className="text-[11px] text-neutral-500">{p.status}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Footer action */}
              <div className="pt-3 border-t border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => handleJumpToSimulator(selectedMetric.sdg.code)}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white transition-colors inline-flex items-center justify-center gap-1.5"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span>Simulasikan Tambahan Dana</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
