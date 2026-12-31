import * as XLSX from 'xlsx';
import { WaqfAsset, DistributionProject } from '../types';
import { computeMaqashidRadarData, type ComputedSdgMetric } from '../data/sdgData';

export type ExportFormat = 'csv' | 'xlsx';
export type ExportScope = 'all' | 'assets' | 'projects';

const getDateStamp = (): string => {
  return new Date().toISOString().slice(0, 10);
};

/**
 * Neutralize spreadsheet formula injection and apply RFC 4180 CSV quoting.
 */
const escapeCsvCell = (value: string | number | null | undefined): string => {
  if (value === null || value === undefined) return '""';
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
};

const triggerBrowserDownload = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

const toCsvString = (headers: string[], rows: (string | number)[][]): string => {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  // Prepend UTF-8 BOM so Microsoft Excel detects UTF-8 characters properly
  return '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
};

const sanitizeExcelCell = (value: string | number): string | number => {
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(value)) {
    return `'${value}`;
  }
  return value;
};

const autoFitColumns = (rows: (string | number)[][], minWidth = 12, maxWidth = 52): XLSX.ColInfo[] => {
  const colWidths: number[] = [];
  rows.forEach((row) => {
    row.forEach((cell, idx) => {
      const len = String(cell ?? '').length;
      colWidths[idx] = Math.max(colWidths[idx] ?? minWidth, Math.min(maxWidth, len + 3));
    });
  });
  return colWidths.map((wch) => ({ wch }));
};

const buildSummaryMatrix = (assets: WaqfAsset[], projects: DistributionProject[]): (string | number)[][] => {
  const totalValuation = assets.reduce((sum, a) => sum + a.valuation, 0);
  const totalMonthlyYield = assets.reduce((sum, a) => sum + a.monthlyYield, 0);
  const avgYieldPct =
    assets.length > 0
      ? Number((assets.reduce((sum, a) => sum + a.yieldPercentage, 0) / assets.length).toFixed(2))
      : 0;
  const totalBudget = projects.reduce((sum, p) => sum + p.budgetTotal, 0);
  const totalDisbursed = projects.reduce((sum, p) => sum + p.disbursedTotal, 0);
  const totalRemaining = Math.max(0, totalBudget - totalDisbursed);
  const absorptionPct = totalBudget > 0 ? Number(((totalDisbursed / totalBudget) * 100).toFixed(2)) : 0;
  const totalBeneficiaries = projects.reduce((sum, p) => sum + p.beneficiariesCount, 0);

  return [
    ['Indikator', 'Nilai', 'Satuan / Keterangan'],
    ['Nama Platform', 'Al-Waqfiyah Islamicity', 'Laporan Resmi Terverifikasi'],
    ['Tanggal Ekspor', new Date().toLocaleString('id-ID'), 'Waktu Lokal Perangkat'],
    ['Jumlah Portofolio Aset Wakaf', assets.length, 'Aset Produktif'],
    ['Total Nilai Wajar Aset Wakaf', totalValuation, 'IDR'],
    ['Total Hasil Kelola Bersih per Bulan', totalMonthlyYield, 'IDR / bulan'],
    ['Rata-rata Yield Tahunan', avgYieldPct, '% p.a.'],
    ['Jumlah Program Penyaluran', projects.length, 'Program Mauquf Alaih'],
    ['Total Target Anggaran Penyaluran', totalBudget, 'IDR'],
    ['Total Realisasi Penyaluran', totalDisbursed, 'IDR'],
    ['Sisa Komitmen Alokasi', totalRemaining, 'IDR'],
    ['Rasio Penyerapan Anggaran', absorptionPct, '%'],
    ['Total Penerima Manfaat', totalBeneficiaries, 'Jiwa']
  ];
};

const ASSET_HEADERS = [
  'Kode Aset',
  'Nama Aset Wakaf Produktif',
  'Kategori',
  'Lokasi',
  'Nilai Wajar (IDR)',
  'Surplus / Bulan (IDR)',
  'Yield Tahunan (%)',
  'Status',
  'Target Mauquf Alaih',
  'Kustodian / Vault',
  'Kontrak Blockchain',
  'Latitude',
  'Longitude',
  'Audit Terakhir'
];

const buildAssetRows = (assets: WaqfAsset[]): (string | number)[][] => {
  return assets.map((a) => [
    a.code,
    a.name,
    a.category,
    a.location,
    a.valuation,
    a.monthlyYield,
    a.yieldPercentage,
    a.status,
    a.mauqufAlaihTarget,
    a.custodyVault,
    a.blockchainContract,
    a.lat,
    a.lng,
    a.lastAudited
  ]);
};

const PROJECT_HEADERS = [
  'ID Program',
  'Nama Program Penyaluran',
  'Sektor',
  'Lokasi',
  'Target Anggaran (IDR)',
  'Realisasi Penyaluran (IDR)',
  'Sisa Anggaran (IDR)',
  'Penyerapan (%)',
  'Jumlah Penerima Manfaat',
  'Status',
  'Petugas Lapangan (PIC)',
  'Rujukan Fatwa',
  'Koordinat GPS',
  'Pembaruan Terakhir'
];

const buildProjectRows = (projects: DistributionProject[]): (string | number)[][] => {
  return projects.map((p) => {
    const remaining = Math.max(0, p.budgetTotal - p.disbursedTotal);
    const pct = p.budgetTotal > 0 ? Number(((p.disbursedTotal / p.budgetTotal) * 100).toFixed(2)) : 0;
    return [
      p.id,
      p.title,
      p.sector,
      p.location,
      p.budgetTotal,
      p.disbursedTotal,
      remaining,
      pct,
      p.beneficiariesCount,
      p.status,
      p.fieldOfficer,
      p.fatwaReference,
      p.gpsCoordinates,
      p.lastProgressUpdate
    ];
  });
};

export const exportWaqfAndDistributionReport = (
  assets: WaqfAsset[],
  projects: DistributionProject[],
  format: ExportFormat,
  scope: ExportScope
): string => {
  const dateStamp = getDateStamp();

  if (format === 'csv') {
    let csv = '';
    let filename = '';

    if (scope === 'assets') {
      csv = toCsvString(ASSET_HEADERS, buildAssetRows(assets));
      filename = `Aset_Wakaf_Produktif_${dateStamp}.csv`;
    } else if (scope === 'projects') {
      csv = toCsvString(PROJECT_HEADERS, buildProjectRows(projects));
      filename = `Laporan_Penyaluran_Mauquf_${dateStamp}.csv`;
    } else {
      const summaryLines = buildSummaryMatrix(assets, projects)
        .map((row) => row.map(escapeCsvCell).join(','))
        .join('\r\n');
      const assetsSection = [ASSET_HEADERS, ...buildAssetRows(assets)]
        .map((row) => row.map(escapeCsvCell).join(','))
        .join('\r\n');
      const projectsSection = [PROJECT_HEADERS, ...buildProjectRows(projects)]
        .map((row) => row.map(escapeCsvCell).join(','))
        .join('\r\n');

      csv =
        '\uFEFF' +
        [
          escapeCsvCell('RINGKASAN LAPORAN WAKAF PRODUKTIF & PENYALURAN'),
          summaryLines,
          '',
          escapeCsvCell('PORTOFOLIO ASET WAKAF PRODUKTIF'),
          assetsSection,
          '',
          escapeCsvCell('REALISASI PENYALURAN DANA MAUQUF ALAIH'),
          projectsSection
        ].join('\r\n');
      filename = `Laporan_Lengkap_AlWaqfiyah_${dateStamp}.csv`;
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerBrowserDownload(blob, filename);
    return filename;
  }

  // Excel (.xlsx) workbook export via SheetJS
  const workbook = XLSX.utils.book_new();

  if (scope === 'all' || scope === 'assets') {
    if (scope === 'all') {
      const summaryData = buildSummaryMatrix(assets, projects).map((row) =>
        row.map(sanitizeExcelCell)
      );
      const summarySheet = XLSX.utils.aoa_to_sheet(summaryData);
      summarySheet['!cols'] = autoFitColumns(summaryData);
      XLSX.utils.book_append_sheet(workbook, summarySheet, 'Ringkasan');
    }

    const assetData = [ASSET_HEADERS, ...buildAssetRows(assets)].map((row) =>
      row.map(sanitizeExcelCell)
    );
    const assetSheet = XLSX.utils.aoa_to_sheet(assetData);
    assetSheet['!cols'] = autoFitColumns(assetData);
    XLSX.utils.book_append_sheet(workbook, assetSheet, 'Aset Wakaf Produktif');
  }

  if (scope === 'all' || scope === 'projects') {
    const projectData = [PROJECT_HEADERS, ...buildProjectRows(projects)].map((row) =>
      row.map(sanitizeExcelCell)
    );
    const projectSheet = XLSX.utils.aoa_to_sheet(projectData);
    projectSheet['!cols'] = autoFitColumns(projectData);
    XLSX.utils.book_append_sheet(workbook, projectSheet, 'Penyaluran Mauquf');
  }

  const filename =
    scope === 'assets'
      ? `Aset_Wakaf_Produktif_${dateStamp}.xlsx`
      : scope === 'projects'
        ? `Laporan_Penyaluran_Mauquf_${dateStamp}.xlsx`
        : `Laporan_Lengkap_AlWaqfiyah_${dateStamp}.xlsx`;

  XLSX.writeFile(workbook, filename);
  return filename;
};

const SDG_HEADERS = [
  'Kode SDG',
  'Judul (Indonesia)',
  'Judul (Inggris)',
  'Pilar Maqashid',
  'Nilai Aset Terkait (IDR)',
  'Estimasi Yield Tahunan (IDR)',
  'Realisasi Penyaluran (IDR)',
  'Total Nilai Dampak Aktif (IDR)',
  'Target Pendanaan Tahunan (IDR)',
  'Capaian Pendanaan (%)',
  'Penerima Manfaat (Jiwa)',
  'Target Penerima (Jiwa)',
  'Capaian Penerima (%)',
  'Skor Ketercapaian Komposit (%)',
  'Jumlah Aset Terkait',
  'Jumlah Program Terkait'
];

const buildSdgRows = (metrics: ComputedSdgMetric[]): (string | number)[][] =>
  metrics.map((m) => [
    m.sdg.code,
    m.sdg.titleId,
    m.sdg.titleEn,
    m.sdg.maqashidPillar,
    m.assetValuation,
    m.annualizedYieldContribution,
    m.disbursedFunding,
    m.totalActiveFunding,
    m.sdg.annualFundingTarget,
    m.progressPercent,
    m.beneficiaries,
    m.sdg.annualBeneficiaryTarget,
    m.beneficiaryPercent,
    m.attainmentScore,
    m.linkedAssets.length,
    m.linkedProjects.length
  ]);

const MAQASHID_HEADERS = [
  'Pilar Maqashid al-Shariah',
  'Keterangan Lengkap',
  'Skor Keseimbangan (%)',
  'Target (%)',
  'Total Nilai Dampak Aktif (Miliar IDR)',
  'Jumlah SDG Terkait'
];

export const exportSdgImpactReport = (
  metrics: ComputedSdgMetric[],
  format: ExportFormat
): string => {
  const dateStamp = getDateStamp();
  const radarData = computeMaqashidRadarData(metrics);
  const maqashidRows: (string | number)[][] = radarData.map((r) => [
    r.pillar,
    r.fullLabel,
    r.score,
    r.target,
    r.fundingM,
    r.sdgCount
  ]);

  if (format === 'csv') {
    const sdgSection = [SDG_HEADERS, ...buildSdgRows(metrics)]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\r\n');
    const maqashidSection = [MAQASHID_HEADERS, ...maqashidRows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\r\n');

    const csv =
      '\uFEFF' +
      [
        escapeCsvCell('LAPORAN DAMPAK SDGs & MAQASHID AL-SHARIAH - AL-WAQFIYAH ISLAMICITY'),
        escapeCsvCell(`Tanggal Ekspor: ${new Date().toLocaleString('id-ID')}`),
        '',
        escapeCsvCell('MATRIKS KINERJA SDGs'),
        sdgSection,
        '',
        escapeCsvCell('KESEIMBANGAN 5 PILAR MAQASHID AL-SHARIAH'),
        maqashidSection
      ].join('\r\n');

    const filename = `Laporan_Dampak_SDGs_AlWaqfiyah_${dateStamp}.csv`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    triggerBrowserDownload(blob, filename);
    return filename;
  }

  const workbook = XLSX.utils.book_new();

  const sdgData = [SDG_HEADERS, ...buildSdgRows(metrics)].map((row) =>
    row.map(sanitizeExcelCell)
  );
  const sdgSheet = XLSX.utils.aoa_to_sheet(sdgData);
  sdgSheet['!cols'] = autoFitColumns(sdgData);
  XLSX.utils.book_append_sheet(workbook, sdgSheet, 'Matriks SDGs');

  const maqashidData = [MAQASHID_HEADERS, ...maqashidRows].map((row) =>
    row.map(sanitizeExcelCell)
  );
  const maqashidSheet = XLSX.utils.aoa_to_sheet(maqashidData);
  maqashidSheet['!cols'] = autoFitColumns(maqashidData);
  XLSX.utils.book_append_sheet(workbook, maqashidSheet, 'Pilar Maqashid');

  const filename = `Laporan_Dampak_SDGs_AlWaqfiyah_${dateStamp}.xlsx`;
  XLSX.writeFile(workbook, filename);
  return filename;
};
