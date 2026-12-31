import type { SdgDefinition, WaqfAsset, DistributionProject, MaqashidPillarKey } from '../types';

export const SDG_DEFINITIONS: SdgDefinition[] = [
  {
    number: 1,
    code: 'SDG 1',
    titleId: 'Tanpa Kemiskinan',
    titleEn: 'No Poverty',
    color: '#E5243B',
    maqashidPillar: 'Hifdz al-Mal',
    maqashidLabel: 'Hifdz al-Mal (Menjaga Harta & Kesejahteraan)',
    description:
      'Memutus rantai kemiskinan melalui modal usaha Qardhul Hasan berbasis masjid, subsidi layanan kesehatan dhuafa, dan penguatan ekonomi lokal.',
    unIndicators: [
      '1.2 Pengurangan proporsi warga rentan miskin melalui dukungan produktif',
      '1.4 Akses layanan dasar dan pembiayaan mikro syariah tanpa riba'
    ],
    linkedAssetCodes: ['WQF-ID-2025-VENT'],
    linkedProjectIds: ['dist-04'],
    linkedSectors: ['Pemberdayaan UMKM Syariah'],
    annualBeneficiaryTarget: 400,
    annualFundingTarget: 1500000000,
    projectedBeneficiariesPer100M: 18
  },
  {
    number: 2,
    code: 'SDG 2',
    titleId: 'Tanpa Kelaparan',
    titleEn: 'Zero Hunger',
    color: '#DDA63A',
    maqashidPillar: 'Hifdz an-Nafs',
    maqashidLabel: 'Hifdz an-Nafs (Menjaga Jiwa & Ketahanan Pangan)',
    description:
      'Mewujudkan kemandirian pangan melalui lahan wakaf agribisnis organik dan greenhouse hidroponik yang memasok kebutuhan 12 pesantren serta memberdayakan petani.',
    unIndicators: [
      '2.3 Peningkatan produktivitas dan pendapatan petani skala kecil',
      '2.4 Sistem produksi pangan berkelanjutan dan ramah lingkungan'
    ],
    linkedAssetCodes: ['WQF-ID-2023-AGRO'],
    linkedProjectIds: [],
    linkedSectors: [],
    annualBeneficiaryTarget: 350,
    annualFundingTarget: 2200000000,
    projectedBeneficiariesPer100M: 22
  },
  {
    number: 3,
    code: 'SDG 3',
    titleId: 'Kehidupan Sehat & Sejahtera',
    titleEn: 'Good Health & Well-Being',
    color: '#4C9F38',
    maqashidPillar: 'Hifdz an-Nafs',
    maqashidLabel: 'Hifdz an-Nafs (Menjaga Jiwa & Kesehatan)',
    description:
      'Menjamin akses kesehatan layak bagi kaum dhuafa melalui RS Wakaf Syariah, ambulans apung, dan klinik pesisir di wilayah kepulauan terluar.',
    unIndicators: [
      '3.8 Cakupan layanan kesehatan esensial bagi masyarakat kurang mampu',
      '3.c Pemerataan layanan dan tenaga medis di wilayah terpencil'
    ],
    linkedAssetCodes: ['WQF-ID-2024-HOSP'],
    linkedProjectIds: ['dist-03'],
    linkedSectors: ['Kesehatan Dhuafa'],
    annualBeneficiaryTarget: 5000,
    annualFundingTarget: 4200000000,
    projectedBeneficiariesPer100M: 95
  },
  {
    number: 4,
    code: 'SDG 4',
    titleId: 'Pendidikan Berkualitas',
    titleEn: 'Quality Education',
    color: '#C5192D',
    maqashidPillar: 'Hifdz al-Aql',
    maqashidLabel: 'Hifdz al-Aql (Menjaga Akal & Ilmu)',
    description:
      'Beasiswa penuh bagi kader ulama, tahfizh Al-Qur\'an, dan da\'i perintis yang didanai kupon imbal hasil Cash Waqf Linked Sukuk (CWLS-008).',
    unIndicators: [
      '4.b Peningkatan jumlah beasiswa pendidikan tinggi dan vokasi',
      '4.7 Pendidikan berbasis nilai moral, akhlak, dan keberlanjutan'
    ],
    linkedAssetCodes: ['WQF-ID-2025-CWLS'],
    linkedProjectIds: ['dist-02'],
    linkedSectors: ['Pendidikan & Beasiswa'],
    annualBeneficiaryTarget: 360,
    annualFundingTarget: 1800000000,
    projectedBeneficiariesPer100M: 28
  },
  {
    number: 8,
    code: 'SDG 8',
    titleId: 'Pekerjaan Layak & Ekonomi',
    titleEn: 'Decent Work & Economic Growth',
    color: '#A21942',
    maqashidPillar: 'Hifdz al-Mal',
    maqashidLabel: 'Hifdz al-Mal (Menjaga Harta & Produktivitas)',
    description:
      'Mendorong pertumbuhan UMKM halal mandiri melalui inkubasi usaha berbasis masjid, pelatihan literasi keuangan syariah, dan pembiayaan ventura halal.',
    unIndicators: [
      '8.3 Kebijakan yang mendukung kewirausahaan dan pertumbuhan UMKM',
      '8.10 Memperluas akses terhadap layanan keuangan syariah yang inklusif'
    ],
    linkedAssetCodes: ['WQF-ID-2025-VENT', 'WQF-ID-2023-AGRO'],
    linkedProjectIds: ['dist-04'],
    linkedSectors: ['Pemberdayaan UMKM Syariah'],
    annualBeneficiaryTarget: 550,
    annualFundingTarget: 3000000000,
    projectedBeneficiariesPer100M: 16
  },
  {
    number: 10,
    code: 'SDG 10',
    titleId: 'Berkurangnya Kesenjangan',
    titleEn: 'Reduced Inequalities',
    color: '#DD1367',
    maqashidPillar: 'Hifdz ad-Din',
    maqashidLabel: 'Hifdz ad-Din (Menjaga Agama & Pemerataan Dakwah)',
    description:
      'Menjangkau wilayah 3T (tertinggal, terdepan, terluar) seperti Mentawai, Alor NTT, Selayar, dan Wakatobi melalui kafalah da\'i pedalaman dan layanan pesisir.',
    unIndicators: [
      '10.2 Pemberdayaan dan inklusi sosial ekonomi komunitas terpencil',
      '10.3 Pemerataan akses manfaat pembangunan dan pembinaan spiritual'
    ],
    linkedAssetCodes: ['WQF-ID-2024-HOSP'],
    linkedProjectIds: ['dist-01', 'dist-03'],
    linkedSectors: ["Dakwah & Da'i Pedalaman"],
    annualBeneficiaryTarget: 4200,
    annualFundingTarget: 2800000000,
    projectedBeneficiariesPer100M: 40
  },
  {
    number: 13,
    code: 'SDG 13',
    titleId: 'Penanganan Perubahan Iklim',
    titleEn: 'Climate Action',
    color: '#3F7E44',
    maqashidPillar: 'Hifdz an-Nasl',
    maqashidLabel: 'Hifdz an-Nasl (Menjaga Generasi & Lingkungan)',
    description:
      'Penerapan pertanian organik bebas pestisida sintetis, efisiensi air greenhouse hidroponik, serta desain bangunan ramah lingkungan RS Wakaf.',
    unIndicators: [
      '13.1 Memperkuat ketahanan dan kapasitas adaptasi komunitas lokal',
      '13.3 Edukasi lingkungan hijau (eco-pesantren & green waqf)'
    ],
    linkedAssetCodes: ['WQF-ID-2023-AGRO', 'WQF-ID-2024-HOSP'],
    linkedProjectIds: [],
    linkedSectors: [],
    annualBeneficiaryTarget: 250,
    annualFundingTarget: 1200000000,
    projectedBeneficiariesPer100M: 14
  },
  {
    number: 16,
    code: 'SDG 16',
    titleId: 'Kelembagaan Kuat & Transparan',
    titleEn: 'Peace, Justice & Strong Institutions',
    color: '#00689D',
    maqashidPillar: 'Hifdz al-Mal',
    maqashidLabel: 'Hifdz al-Mal (Amanah & Tata Kelola Akuntabel)',
    description:
      'Menegakkan akuntabilitas penuh lembaga wakaf melalui buku besar blockchain tidak berubah, audit regulator BWI, Fatwa DSN-MUI, dan enkripsi E2EE.',
    unIndicators: [
      '16.5 Mengurangi risiko penyimpangan dan kebocoran dana umat',
      '16.6 Membangun institusi efektif, akuntabel, dan transparan di semua tingkat'
    ],
    linkedAssetCodes: ['WQF-ID-2025-CWLS'],
    linkedProjectIds: ['dist-01', 'dist-02', 'dist-03', 'dist-04'],
    linkedSectors: [],
    annualBeneficiaryTarget: 4000,
    annualFundingTarget: 2000000000,
    projectedBeneficiariesPer100M: 50
  }
];

export interface ComputedSdgMetric {
  sdg: SdgDefinition;
  linkedAssets: WaqfAsset[];
  linkedProjects: DistributionProject[];
  assetValuation: number;
  annualizedYieldContribution: number;
  disbursedFunding: number;
  budgetFunding: number;
  totalActiveFunding: number; // annualized yield from linked assets + disbursed from linked projects
  beneficiaries: number;
  progressPercent: number;
  beneficiaryPercent: number;
  attainmentScore: number; // weighted 0-100 combining funding & beneficiary reach
}

export function computeLiveSdgMetrics(
  assets: WaqfAsset[],
  projects: DistributionProject[]
): ComputedSdgMetric[] {
  return SDG_DEFINITIONS.map((sdg) => {
    const linkedAssets = assets.filter((a) => sdg.linkedAssetCodes.includes(a.code));
    const linkedProjects = projects.filter(
      (p) =>
        sdg.linkedProjectIds.includes(p.id) ||
        (sdg.linkedSectors.length > 0 && sdg.linkedSectors.includes(p.sector))
    );

    const assetValuation = linkedAssets.reduce((s, a) => s + a.valuation, 0);
    const annualizedYieldContribution = linkedAssets.reduce((s, a) => s + a.monthlyYield * 12, 0);
    const disbursedFunding = linkedProjects.reduce((s, p) => s + p.disbursedTotal, 0);
    const budgetFunding = linkedProjects.reduce((s, p) => s + p.budgetTotal, 0);

    // Combine realized project disbursement + prorated yield from linked assets to avoid double-counting principal
    const totalActiveFunding = disbursedFunding + Math.round(annualizedYieldContribution * 0.45);

    const projectBeneficiaries = linkedProjects.reduce((s, p) => s + p.beneficiariesCount, 0);
    // Estimate direct beneficiaries from standalone productive assets without linked projects
    const assetFallbackBeneficiaries =
      linkedProjects.length === 0
        ? linkedAssets.reduce((s, a) => {
            if (a.code === 'WQF-ID-2023-AGRO') return s + 185;
            if (a.code === 'WQF-ID-2024-HOSP') return s + 1200;
            if (a.code === 'WQF-ID-2025-VENT') return s + 320;
            return s + 240;
          }, 0)
        : 0;

    const beneficiaries = projectBeneficiaries + assetFallbackBeneficiaries;

    const progressPercent = Math.min(
      100,
      sdg.annualFundingTarget > 0
        ? Math.round((totalActiveFunding / sdg.annualFundingTarget) * 100)
        : 0
    );
    const beneficiaryPercent = Math.min(
      100,
      sdg.annualBeneficiaryTarget > 0
        ? Math.round((beneficiaries / sdg.annualBeneficiaryTarget) * 100)
        : 0
    );
    const attainmentScore = Math.round(progressPercent * 0.55 + beneficiaryPercent * 0.45);

    return {
      sdg,
      linkedAssets,
      linkedProjects,
      assetValuation,
      annualizedYieldContribution,
      disbursedFunding,
      budgetFunding,
      totalActiveFunding,
      beneficiaries,
      progressPercent,
      beneficiaryPercent,
      attainmentScore
    };
  });
}

export function computeMaqashidRadarData(metrics: ComputedSdgMetric[]) {
  const pillars: Array<{ key: MaqashidPillarKey; label: string }> = [
    { key: 'Hifdz ad-Din', label: 'Hifdz ad-Din (Agama)' },
    { key: 'Hifdz an-Nafs', label: 'Hifdz an-Nafs (Jiwa)' },
    { key: 'Hifdz al-Aql', label: 'Hifdz al-Aql (Akal)' },
    { key: 'Hifdz an-Nasl', label: 'Hifdz an-Nasl (Generasi)' },
    { key: 'Hifdz al-Mal', label: 'Hifdz al-Mal (Harta)' }
  ];

  return pillars.map((p) => {
    const matching = metrics.filter((m) => m.sdg.maqashidPillar === p.key);
    const avgScore =
      matching.length > 0
        ? Math.round(matching.reduce((s, m) => s + m.attainmentScore, 0) / matching.length)
        : 0;
    const fundingM =
      matching.reduce((s, m) => s + m.totalActiveFunding, 0) / 1000000000;
    return {
      pillar: p.key,
      fullLabel: p.label,
      score: avgScore,
      target: 100,
      fundingM: Number(fundingM.toFixed(2)),
      sdgCount: matching.length
    };
  });
}
