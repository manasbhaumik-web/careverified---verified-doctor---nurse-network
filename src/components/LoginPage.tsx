import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Building,
  Building2,
  Eye,
  EyeOff,
  Globe,
  Heart,
  HeartPulse,
  Info,
  Pill,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import LocaleSwitcher from './LocaleSwitcher';
import BrandLogo from '../shared/ui/BrandLogo';
import PatientRegistrationForm from './PatientRegistrationForm';
import PractitionerSignUp from './PractitionerSignUp';
import { loginUrl, navigate, useLocation, type PortalRole } from '../nav';
import { useLocale, type LangCode } from '../locale';

type SessionUser = { id: string; role: PortalRole; name: string; email: string; avatarUrl?: string; profileId?: string | null };
type DemoAccounts = Partial<Record<PortalRole, { label: string; email: string; password: string }>>;

type Lang = 'en' | 'ms' | 'zh';
const pick = (l: LangCode): Lang => (l === 'ms' || l === 'zh' ? l : 'en');

const ROLE_BG: Record<PortalRole, string> = {
  patient: '/assets/hero_patient_bg.jpg',
  practitioner: '/assets/hero_doctor_bg.jpg',
  nurse: '/assets/hero_nurse_bg.jpg',
  pharmacy: '/assets/hero_pharmacy_bg.jpg',
  facility: '/assets/hero_facility_bg.jpg',
  admin: '/assets/hero_facility_bg.jpg',
};

const ROLE_ICONS: Record<PortalRole, React.ComponentType<{ className?: string }>> = {
  patient: Heart,
  practitioner: PlusCircle,
  nurse: HeartPulse,
  pharmacy: Pill,
  facility: Building2,
  admin: Building,
};

const PROVIDER_ROLES: PortalRole[] = ['practitioner', 'nurse', 'pharmacy', 'facility'];

const COPY: Record<Lang, {
  skip: string;
  backHome: string;
  createTitle: string;
  signInTitle: string;
  subtitle: string;
  patientSegment: string;
  providerSegment: string;
  adminBanner: string;
  switchToStandard: string;
  adminSignInLink: string;
  roles: Record<PortalRole, { label: string; shortLabel: string; desc: string; portal: string; heroTitle: string; heroSub: string }>;
  emailLabel: string;
  passwordLabel: string;
  showPassword: string;
  hidePassword: string;
  forgotPassword: string;
  authCodeLabel: string;
  signingIn: string;
  signInTo: (portal: string) => string;
  pharmacyNote: string;
  facilityNote: string;
  needAccount: string;
  registerPatient: string;
  registerPractitioner: string;
  patientTrustBadges: string[];
  fillForm: string;
  oneClickDemo: string;
  demoLabel: string;
  verifiedNetworkChip: string;
  credCardTitle: string;
  credCardSub: string;
  credMetrics: { val: string; lbl: string }[];
  securityFoot: string;
}> = {
  en: {
    skip: 'Skip to content',
    backHome: 'Back to home',
    createTitle: 'Create your account',
    signInTitle: 'Sign in to MediCred',
    subtitle: 'Choose whether you are signing in as a patient or a verified care provider.',
    patientSegment: 'Patient / Member',
    providerSegment: 'Healthcare Provider',
    adminBanner: 'Board Admin Console — Statutory licence audit & governance',
    switchToStandard: 'Switch to Patient or Provider',
    adminSignInLink: 'Board Admin Sign-In',
    roles: {
      patient: {
        label: 'Patient / Member',
        shortLabel: 'Patient',
        desc: 'MyKad & Passport intake, consults & e-Rx',
        portal: 'Member Portal',
        heroTitle: 'Verified clinical care, built for Malaysia.',
        heroSub: 'Book board-checked doctors, manage e-prescriptions, and access your longitudinal health record under PDPA 2010.',
      },
      practitioner: {
        label: 'Practitioner',
        shortLabel: 'Doctor',
        desc: 'MMC / LJM verification & clinical shifts',
        portal: 'Practitioner Hub',
        heroTitle: 'Clinical workspace for MMC-verified doctors.',
        heroSub: 'Conduct live teleconsults, issue QR e-prescriptions, and pick up verified locum shifts across licensed facilities.',
      },
      nurse: {
        label: 'Nurse / Carer',
        shortLabel: 'Nurse',
        desc: 'Home care visits, ADLs, LJM & shifts',
        portal: 'Nursing & Care Hub',
        heroTitle: 'Coordinated nursing & home care rounds.',
        heroSub: 'Manage LJM-verified home visits, ADL logs, wound-care charting, and flexible clinical shifts.',
      },
      pharmacy: {
        label: 'Pharmacy',
        shortLabel: 'Pharmacy',
        desc: 'QR e-prescription inbox & dispensing logs',
        portal: 'Pharmacy Workspace',
        heroTitle: 'Instant QR e-Prescription dispensing.',
        heroSub: 'Verify prescriber MMC credentials in real time and log dispensing under LFM & Poison Licence compliance.',
      },
      facility: {
        label: 'Clinic / Hospital',
        shortLabel: 'Clinic',
        desc: 'Act 586 facility, shifts, locums & quotes',
        portal: 'Facility Workspace',
        heroTitle: 'Act 586 hospital & clinic operations.',
        heroSub: 'Post verified locum shifts, review practitioner APC status automatically, and manage patient quotes.',
      },
      admin: {
        label: 'Board Admin',
        shortLabel: 'Admin',
        desc: 'Licence audit & platform governance',
        portal: 'Board Admin Console',
        heroTitle: 'Statutory credentialing & board governance.',
        heroSub: 'Audit MMC, LJM, and LFM practising certificates, oversee Act 586 facilities, and review immutable access logs.',
      },
    },
    emailLabel: 'Email address',
    passwordLabel: 'Password',
    showPassword: 'Show password',
    hidePassword: 'Hide password',
    forgotPassword: 'Forgot password?',
    authCodeLabel: 'Authenticator code',
    signingIn: 'Signing in…',
    signInTo: portal => `Sign in to ${portal}`,
    pharmacyNote: 'Pharmacy accounts are provisioned after LFM & Poison Licence verification. Visit /for-pharmacies or contact the board to onboard.',
    facilityNote: 'Private healthcare facilities are verified under Private Healthcare Facilities and Services Act 1998 (Act 586). Contact the medical board to onboard your facility.',
    needAccount: 'New to MediCred?',
    registerPatient: 'Register as a Patient (MyKad / Passport)',
    registerPractitioner: 'Create a Practitioner Account (MMC / LJM)',
    patientTrustBadges: ['MyKad Accepted', 'International Passport', 'PDPA 2010 Protected'],
    fillForm: 'Fill credentials',
    oneClickDemo: 'One-click demo',
    demoLabel: 'Sandbox',
    verifiedNetworkChip: 'Act 586 Verified Network',
    credCardTitle: 'Real-Time Statutory Credentialing',
    credCardSub: 'Every doctor, nurse, and pharmacy is board-verified prior to activation.',
    credMetrics: [
      { val: 'MMC & LJM', lbl: 'APC Auto-Check' },
      { val: 'Act 586', lbl: 'Licensed Facilities' },
      { val: 'QR e-Rx', lbl: 'Audit-Logged' },
    ],
    securityFoot: 'Protected by PDPA 2010 · TLS 1.3',
  },
  ms: {
    skip: 'Langkau ke kandungan',
    backHome: 'Kembali ke laman utama',
    createTitle: 'Cipta akaun anda',
    signInTitle: 'Log masuk ke MediCred',
    subtitle: 'Pilih sama ada anda log masuk sebagai pesakit atau penyedia penjagaan disahkan.',
    patientSegment: 'Pesakit / Ahli',
    providerSegment: 'Penyedia Kesihatan',
    adminBanner: 'Konsol Pentadbir Lembaga — Audit lesen & tadbir urus',
    switchToStandard: 'Tukar ke Pesakit atau Penyedia',
    adminSignInLink: 'Log Masuk Pentadbir Lembaga',
    roles: {
      patient: {
        label: 'Pesakit / Ahli',
        shortLabel: 'Pesakit',
        desc: 'Pendaftaran MyKad & Pasport, konsultasi & e-Rx',
        portal: 'Portal Ahli',
        heroTitle: 'Penjagaan klinikal disahkan untuk Malaysia.',
        heroSub: 'Tempah doktor disemak lembaga, urus e-preskripsi, dan akses rekod kesihatan anda di bawah PDPA 2010.',
      },
      practitioner: {
        label: 'Pengamal Perubatan',
        shortLabel: 'Doktor',
        desc: 'Pengesahan MMC / LJM & syif klinikal',
        portal: 'Hab Pengamal',
        heroTitle: 'Ruang kerja klinikal untuk doktor MMC.',
        heroSub: 'Jalankan telekonsultasi langsung, keluarkan e-preskripsi QR, dan ambil syif lokum disahkan.',
      },
      nurse: {
        label: 'Jururawat / Penjaga',
        shortLabel: 'Jururawat',
        desc: 'Lawatan rumah, ADL, LJM & syif jagaan',
        portal: 'Hab Kejururawatan & Jagaan',
        heroTitle: 'Lawatan kejururawatan & penjagaan rumah.',
        heroSub: 'Urus lawatan rumah disahkan LJM, rekod ADL, penjagaan luka dan syif klinikal fleksibel.',
      },
      pharmacy: {
        label: 'Farmasi',
        shortLabel: 'Farmasi',
        desc: 'Peti masuk e-preskripsi QR & rekod dispens',
        portal: 'Ruang Kerja Farmasi',
        heroTitle: 'Dispens e-Preskripsi QR serta-merta.',
        heroSub: 'Sahkan kelayakan MMC penulis preskripsi secara masa nyata di bawah pematuhan LFM & Lesen Racun.',
      },
      facility: {
        label: 'Klinik / Hospital',
        shortLabel: 'Klinik',
        desc: 'Fasiliti Akta 586, syif, lokum & sebut harga',
        portal: 'Ruang Kerja Fasiliti',
        heroTitle: 'Operasi hospital & klinik Akta 586.',
        heroSub: 'Siarkan syif lokum disahkan, semak status APC pengamal secara automatik, dan urus sebut harga pesakit.',
      },
      admin: {
        label: 'Pentadbir Lembaga',
        shortLabel: 'Pentadbir',
        desc: 'Audit lesen & tadbir urus platform',
        portal: 'Konsol Pentadbir',
        heroTitle: 'Pengesahan kelayakan & tadbir urus lembaga.',
        heroSub: 'Audit sijil amalan MMC, LJM dan LFM, pantau fasiliti Akta 586 dan semak log audit.',
      },
    },
    emailLabel: 'Alamat e-mel',
    passwordLabel: 'Kata laluan',
    showPassword: 'Tunjuk kata laluan',
    hidePassword: 'Sembunyi kata laluan',
    forgotPassword: 'Lupa kata laluan?',
    authCodeLabel: 'Kod pengesah (6 digit)',
    signingIn: 'Sedang log masuk…',
    signInTo: portal => `Log masuk ke ${portal}`,
    pharmacyNote: 'Akaun farmasi disediakan selepas semakan lesen LFM & Lesen Racun. Layari /for-pharmacies atau hubungi lembaga.',
    facilityNote: 'Fasiliti penjagaan kesihatan swasta disahkan di bawah Akta Kemudahan dan Perkhidmatan Jagaan Kesihatan Swasta 1998 (Akta 586). Hubungi lembaga perubatan untuk menyertai.',
    needAccount: 'Baharu di MediCred?',
    registerPatient: 'Daftar sebagai Pesakit Baharu (MyKad / Pasport)',
    registerPractitioner: 'Cipta Akaun Pengamal Perubatan (MMC / LJM)',
    patientTrustBadges: ['MyKad Diterima', 'Pasport Antarabangsa', 'Dilindungi PDPA 2010'],
    fillForm: 'Isi borang',
    oneClickDemo: 'Demo satu klik',
    demoLabel: 'Demo',
    verifiedNetworkChip: 'Rangkaian Disahkan Akta 586',
    credCardTitle: 'Pengesahan Berkanun Masa Nyata',
    credCardSub: 'Setiap doktor, jururawat dan farmasi disahkan oleh lembaga sebelum diaktifkan.',
    credMetrics: [
      { val: 'MMC & LJM', lbl: 'Semakan APC' },
      { val: 'Akta 586', lbl: 'Fasiliti Berlesen' },
      { val: 'QR e-Rx', lbl: 'Log Audit' },
    ],
    securityFoot: 'Dilindungi PDPA 2010 · TLS 1.3',
  },
  zh: {
    skip: '跳到主要内容',
    backHome: '返回首页',
    createTitle: '创建您的 MediCred 账户',
    signInTitle: '登录 MediCred 平台',
    subtitle: '请选择您是以患者会员还是经核验的医疗服务提供者身份登录。',
    patientSegment: '患者 / 会员',
    providerSegment: '医疗服务提供者',
    adminBanner: '委员会管理控制台 — 法定执照审核与平台合规',
    switchToStandard: '切换至患者或医护登录',
    adminSignInLink: '委员会管理员登录',
    roles: {
      patient: {
        label: '患者 / 会员',
        shortLabel: '患者',
        desc: '支持 MyKad 与国际护照、问诊及电子处方',
        portal: '患者会员中心',
        heroTitle: '专为马来西亚打造的核验医疗网络。',
        heroSub: '预约经委员会核验的医生、管理电子处方，并在 PDPA 2010 保护下访问您的个人健康档案。',
      },
      practitioner: {
        label: '执业医护人员',
        shortLabel: '医生',
        desc: 'MMC / LJM 执照核验与临床排班',
        portal: '医护工作台',
        heroTitle: '面向 MMC 认证医生的临床工作台。',
        heroSub: '开展在线视频问诊、签发二维码电子处方，并承接持牌医疗机构的临时班次。',
      },
      nurse: {
        label: '护士 / 护理人员',
        shortLabel: '护士',
        desc: '居家护理、日常照护、LJM 执照与班次',
        portal: '护理与照护工作台',
        heroTitle: '协同式专业护理与居家照护。',
        heroSub: '管理经 LJM 核验的上门护理、日常照护记录与灵活临床班次。',
      },
      pharmacy: {
        label: '社区药房',
        shortLabel: '药房',
        desc: '二维码电子处方核验与调配记录',
        portal: '药房工作台',
        heroTitle: '即时二维码电子处方调配。',
        heroSub: '实时核验处方医师 MMC 资质，并按药剂师执照与毒药法令规范记录调配。',
      },
      facility: {
        label: '诊所 / 医院机构',
        shortLabel: '诊所',
        desc: '586法令合规、班次排班、临时医护与报价',
        portal: '医疗机构工作台',
        heroTitle: '符合第 586 号法令的医院与诊所运营。',
        heroSub: '发布认证临时医护班次、自动核验执业年证 (APC) 状态并管理患者报价。',
      },
      admin: {
        label: '委员会管理员',
        shortLabel: '管理员',
        desc: '法定执照审核与平台合规管理',
        portal: '管理控制台',
        heroTitle: '法定资质核验与委员会合规治理。',
        heroSub: '审核 MMC、LJM 与 LFM 执业证书，监管第 586 号法令机构并审查不可篡改审计日志。',
      },
    },
    emailLabel: '电子邮箱',
    passwordLabel: '登录密码',
    showPassword: '显示密码',
    hidePassword: '隐藏密码',
    forgotPassword: '忘记密码？',
    authCodeLabel: '双重验证码 (6位)',
    signingIn: '正在登录…',
    signInTo: portal => `进入${portal}`,
    pharmacyNote: '药房账户需经委员会核实药剂师执照与毒药执照后开通。请访问 /for-pharmacies 或联系委员会。',
    facilityNote: '私立医疗机构须根据《1998年私立医疗保健设施与服务法令》（第586号法令）核验。请联系委员会入驻。',
    needAccount: '还没有账户？',
    registerPatient: '注册新患者账户（MyKad / 国际护照）',
    registerPractitioner: '创建执业医护账户（MMC / LJM）',
    patientTrustBadges: ['支持 MyKad', '支持国际护照', 'PDPA 2010 隐私保护'],
    fillForm: '填入演示账号',
    oneClickDemo: '一键演示登录',
    demoLabel: '演示',
    verifiedNetworkChip: '586法令认证网络',
    credCardTitle: '实时法定资质核验',
    credCardSub: '每位医生、护士与药房在激活前均须通过委员会资质审查。',
    credMetrics: [
      { val: 'MMC & LJM', lbl: 'APC 自动核验' },
      { val: 'Act 586', lbl: '持牌医疗机构' },
      { val: 'QR e-Rx', lbl: '全程审计日志' },
    ],
    securityFoot: '受 PDPA 2010 保护 · TLS 1.3',
  },
};

const isRole = (v: string | null): v is PortalRole =>
  v === 'patient' || v === 'practitioner' || v === 'nurse' || v === 'pharmacy' || v === 'facility' || v === 'admin';

const inputCls =
  'w-full bg-white border border-[color:var(--t-200)] rounded-none px-3.5 h-10 text-sm font-medium text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[color:var(--t-600)] focus:ring-2 focus:ring-[color:var(--t-600)]/20 transition-colors';

/**
 * Commercial Medical Platform Login Page — Option 1 (Clinical Editorial Split).
 * Role and registration mode stay synced with URL query params (/login?role=practitioner&register=1).
 * Demo/sandbox access bar renders only when the server explicitly advertises demo mode (never in production).
 */
export default function LoginPage({ onLoginSuccess }: { onLoginSuccess: (user: SessionUser, patient?: unknown) => void }) {
  const { params } = useLocation();
  const { lang } = useLocale();
  const L = pick(lang);
  const tx = COPY[L];

  const role: PortalRole = isRole(params.get('role')) ? (params.get('role') as PortalRole) : 'patient';
  const registering = params.get('register') === '1' && (role === 'patient' || role === 'practitioner');
  const isProviderRole = PROVIDER_ROLES.includes(role);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [needsCode, setNeedsCode] = useState(false);
  const [code, setCode] = useState('');
  const [demo, setDemo] = useState<DemoAccounts | null>(null);

  useEffect(() => {
    fetch('/api/auth/options')
      .then(r => r.json())
      .then(d => {
        if (d?.status === 'success' && d.data.demoLogin && d.data.demoAccounts) setDemo(d.data.demoAccounts);
      })
      .catch(() => {});
  }, []);

  // A sign-in page should not be indexed, and the tab should say where you are.
  useEffect(() => {
    const prevTitle = document.title;
    document.title = registering ? `${tx.createTitle} | MediCred` : `${tx.signInTitle} | MediCred`;
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex';
    document.head.appendChild(meta);
    return () => {
      document.title = prevTitle;
      meta.remove();
    };
  }, [registering, tx.createTitle, tx.signInTitle]);

  const pickRole = (r: PortalRole) => {
    setError('');
    setNeedsCode(false);
    setCode('');
    navigate(loginUrl(r), { replace: true, scrollTop: false });
  };

  const setRegistering = (on: boolean) => {
    setError('');
    navigate(loginUrl(role, on), { replace: true, scrollTop: false });
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email || !password) {
      setError('Please fill in all fields.');
      return;
    }
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, role, ...(needsCode ? { code } : {}) }),
      });
      const data = await resp.json();
      if (data.status === 'success') {
        setPassword('');
        setNeedsCode(false);
        setCode('');
        onLoginSuccess(data.data.user, data.data.patient);
      } else {
        if (data.needsCode) setNeedsCode(true);
        setError(data.message || 'Sign in failed.');
      }
    } catch {
      setError('Server connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const demoSignIn = async (r: PortalRole) => {
    setError('');
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/demo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: r }),
      });
      const data = await resp.json();
      if (data.status === 'success') onLoginSuccess(data.data.user, data.data.patient);
      else setError(data.message || 'Demo sign-in is not available.');
    } catch {
      setError('Server connection error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const demoForRole = demo?.[role];
  const roleCopy = tx.roles[role];
  const ActiveRoleIcon = ROLE_ICONS[role];

  return (
    <div id="login-page" className="min-h-dvh bg-[color:var(--t-bg)] text-slate-900 font-body antialiased lg:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:bg-white focus:text-[color:var(--t-700)] focus:px-4 focus:py-2 focus:border focus:border-[color:var(--t-600)] focus:font-bold"
      >
        {tx.skip}
      </a>

      {/* Left Clinical Editorial Photography Panel (Role-Adaptive) */}
      <aside className="relative overflow-hidden bg-[color:var(--t-800)] text-white px-6 py-8 sm:px-10 sm:py-10 lg:w-[44%] lg:max-w-[620px] lg:min-h-dvh lg:sticky lg:top-0 lg:self-start flex flex-col justify-between gap-10">
        {/* Adaptive Background Photo */}
        <div
          className="absolute inset-0 bg-cover bg-center transition-all duration-500"
          style={{ backgroundImage: `url('${ROLE_BG[role]}')` }}
          aria-hidden="true"
        />
        {/* Lighter Brand-Tinted Editorial Scrim */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, color-mix(in srgb, var(--t-800) 54%, transparent) 0%, color-mix(in srgb, var(--t-700) 12%, transparent) 44%, color-mix(in srgb, var(--t-900) 68%, transparent) 100%)',
          }}
          aria-hidden="true"
        />

        {/* Top Brand + Network Status */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <a
            href="/"
            onClick={e => {
              e.preventDefault();
              navigate('/');
            }}
            className="inline-block"
            aria-label="MediCred home"
          >
            <BrandLogo tone="onColor" size="lg" />
          </a>
          <span className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[color:var(--t-900)]/60 border border-white/25 text-xs font-semibold text-white">
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
            {tx.verifiedNetworkChip}
          </span>
        </div>

        {/* Bottom Editorial Story + Floating Statutory Credentialing Card */}
        <div className="relative z-10 space-y-5">
          <div className="max-w-md space-y-2.5 drop-shadow-xs">
            <p className="font-display font-bold text-3xl sm:text-4xl leading-[1.12] tracking-tight text-white">
              {roleCopy.heroTitle}
            </p>
            <p className="text-sm sm:text-base leading-relaxed text-white/95">
              {roleCopy.heroSub}
            </p>
          </div>

          <div className="bg-white/95 text-slate-900 rounded-none p-5 shadow-md border border-[color:var(--t-200)] border-t-2 border-t-[color:var(--t-600)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-900">{tx.credCardTitle}</p>
                <p className="text-xs text-slate-600 mt-0.5 leading-snug">{tx.credCardSub}</p>
              </div>
              <span className="shrink-0 px-2.5 py-1 rounded-full bg-[color:var(--t-50)] border border-[color:var(--t-200)] text-[color:var(--t-800)] text-xs font-bold">
                PDPA 2010
              </span>
            </div>
            <div className="grid grid-cols-3 gap-3 mt-4 pt-3.5 border-t border-[color:var(--t-200)]">
              {tx.credMetrics.map(m => (
                <div key={m.val}>
                  <p className="text-sm font-bold text-[color:var(--t-700)]">{m.val}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{m.lbl}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </aside>

      {/* Right Main-Page Tinted Authentication Workspace */}
      <main id="main-content" className="flex-1 min-w-0 bg-[color:var(--t-bg)] px-6 sm:px-10 lg:px-12 py-6 lg:py-8 flex flex-col justify-between gap-6">
        {/* Top Utility Navigation */}
        <div className="flex items-center justify-between gap-3">
          <a
            href="/"
            onClick={e => {
              e.preventDefault();
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 min-h-[40px] text-xs sm:text-sm font-semibold text-slate-700 hover:text-[color:var(--t-700)] transition-colors"
          >
            <ArrowLeft className="h-4 w-4 text-[color:var(--t-600)]" aria-hidden="true" />
            {tx.backHome}
          </a>
          <LocaleSwitcher />
        </div>

        {/* Focal Sign-In or Registration Container (Wider + Unified Main-Page Card Surface) */}
        <div
          className={`w-full ${registering ? 'max-w-4xl' : 'max-w-xl'} mx-auto my-auto bg-white border border-[color:var(--t-200)] border-t-2 border-t-[color:var(--t-600)] shadow-xs p-6 sm:p-8 space-y-5 rounded-none`}
        >
          <div className="pb-4 border-b border-[color:var(--t-200)]">
            <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight text-slate-900">
              {registering ? tx.createTitle : tx.signInTitle}
            </h1>
            <p className="text-sm text-slate-600 mt-1">{tx.subtitle}</p>
          </div>

          {/* 2-Tier Commercial Audience Switcher (or Board Admin Banner) */}
          {role === 'admin' ? (
            <div className="p-3.5 bg-[color:var(--t-50)] border border-[color:var(--t-200)] rounded-none flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[color:var(--t-900)]">
                <Building className="h-4 w-4 text-[color:var(--t-600)] shrink-0" aria-hidden="true" />
                <span>{tx.adminBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => pickRole('patient')}
                className="text-xs font-bold text-[color:var(--t-700)] hover:underline cursor-pointer bg-transparent border-0 p-0"
              >
                {tx.switchToStandard}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {/* Tier 1: Patient vs. Healthcare Provider */}
              <div
                role="tablist"
                aria-label="Account category"
                className="grid grid-cols-2 p-1 rounded-none bg-[color:var(--t-50)] border border-[color:var(--t-200)]"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={role === 'patient'}
                  onClick={() => pickRole('patient')}
                  className={`h-10 rounded-none text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    role === 'patient'
                      ? 'bg-[color:var(--t-600)] text-white shadow-2xs'
                      : 'text-[color:var(--t-800)] hover:bg-[color:var(--t-100)]/60 bg-transparent'
                  }`}
                >
                  <Heart className="h-3.5 w-3.5" aria-hidden="true" />
                  {tx.patientSegment}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={isProviderRole}
                  onClick={() => pickRole(isProviderRole ? role : 'practitioner')}
                  className={`h-10 rounded-none text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    isProviderRole
                      ? 'bg-[color:var(--t-600)] text-white shadow-2xs'
                      : 'text-[color:var(--t-800)] hover:bg-[color:var(--t-100)]/60 bg-transparent'
                  }`}
                >
                  <PlusCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  {tx.providerSegment}
                </button>
              </div>

              {/* Tier 2: 4 Provider Sub-Pills when Healthcare Provider is active */}
              {isProviderRole && (
                <div role="group" aria-label="Provider workspace" className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {PROVIDER_ROLES.map(key => {
                    const active = role === key;
                    const Icon = ROLE_ICONS[key];
                    const r = tx.roles[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => pickRole(key)}
                        aria-pressed={active}
                        className={`h-10 px-2.5 rounded-none text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-1.5 border ${
                          active
                            ? 'bg-[color:var(--t-600)] border-[color:var(--t-700)] text-white shadow-2xs'
                            : 'bg-[color:var(--t-bg)]/50 border-[color:var(--t-200)] text-slate-700 hover:bg-[color:var(--t-50)] hover:border-[color:var(--t-600)] hover:text-[color:var(--t-900)]'
                        }`}
                      >
                        <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-white' : 'text-[color:var(--t-600)]'}`} aria-hidden="true" />
                        <span className="truncate">{r.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Patient Identity Trust Pills when Patient is active */}
              {role === 'patient' && !registering && (
                <div className="flex flex-wrap items-center gap-2">
                  {tx.patientTrustBadges.map((b, i) => (
                    <span
                      key={b}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[color:var(--t-50)] border border-[color:var(--t-200)] text-xs font-semibold text-[color:var(--t-800)]"
                    >
                      {i === 1 ? (
                        <Globe className="h-3.5 w-3.5 text-[color:var(--t-600)]" aria-hidden="true" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                      )}
                      {b}
                    </span>
                  ))}
                </div>
              )}

              {/* Concise 1-line Provider Scope Caption */}
              {isProviderRole && !registering && (
                <p className="text-xs text-slate-600 flex items-center gap-1.5">
                  <ActiveRoleIcon className="h-3.5 w-3.5 text-[color:var(--t-600)] shrink-0" aria-hidden="true" />
                  <span className="font-bold text-[color:var(--t-800)]">{roleCopy.portal}:</span>
                  <span>{roleCopy.desc}</span>
                </p>
              )}
            </div>
          )}

          {/* Form or Registration Flow */}
          <AnimatePresence mode="wait">
            {registering && role === 'patient' ? (
              <motion.div
                key="register"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
                className="p-5 bg-[color:var(--t-bg)]/50 border border-[color:var(--t-200)] rounded-none"
              >
                <PatientRegistrationForm
                  onRegisterSuccess={(user, patient) => onLoginSuccess(user as SessionUser, patient)}
                  onCancel={() => setRegistering(false)}
                />
              </motion.div>
            ) : registering && role === 'practitioner' ? (
              <motion.div
                key="register-practitioner"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
                className="p-5 bg-[color:var(--t-bg)]/50 border border-[color:var(--t-200)] rounded-none"
              >
                <PractitionerSignUp
                  onSuccess={user => onLoginSuccess(user as SessionUser)}
                  onCancel={() => setRegistering(false)}
                />
              </motion.div>
            ) : (
              <motion.div
                key={`login-${role}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
                className="space-y-5"
              >
                <form onSubmit={submit} className="space-y-4">
                  {error && (
                    <div
                      role="alert"
                      className="bg-red-50 border border-red-300 text-red-900 rounded-none px-3.5 py-3 flex items-start gap-2.5 text-xs font-semibold"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-700" aria-hidden="true" />
                      <span>{error}</span>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label htmlFor="login-email" className="text-xs font-bold text-slate-700 block">
                      {tx.emailLabel}
                    </label>
                    <input
                      id="login-email"
                      type="email"
                      inputMode="email"
                      autoComplete="username"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="next"
                      placeholder="name@clinic.com.my"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      className={inputCls}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="login-password" className="text-xs font-bold text-slate-700 block">
                        {tx.passwordLabel}
                      </label>
                      {role !== 'admin' && (
                        <a
                          href="/forgot-password"
                          onClick={e => {
                            e.preventDefault();
                            navigate('/forgot-password');
                          }}
                          className="text-xs font-semibold text-[color:var(--t-700)] hover:underline"
                        >
                          {tx.forgotPassword}
                        </a>
                      )}
                    </div>
                    <div className="relative">
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        enterKeyHint="go"
                        placeholder="••••••••"
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        className={`${inputCls} pr-11`}
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(s => !s)}
                        aria-label={showPassword ? tx.hidePassword : tx.showPassword}
                        aria-pressed={showPassword}
                        className="absolute right-0 top-0 h-10 w-10 flex items-center justify-center text-slate-500 hover:text-slate-800 cursor-pointer bg-transparent border-0"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" aria-hidden="true" /> : <Eye className="h-4 w-4" aria-hidden="true" />}
                      </button>
                    </div>
                  </div>

                  {needsCode && (
                    <div className="space-y-1.5">
                      <label htmlFor="login-code" className="text-xs font-bold text-slate-700 block">
                        {tx.authCodeLabel}
                      </label>
                      <input
                        id="login-code"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="6-digit code"
                        value={code}
                        autoFocus
                        required
                        onChange={e => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        className={`${inputCls} font-mono tracking-widest`}
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full h-10 rounded-none text-sm font-bold transition-colors cursor-pointer flex justify-center items-center gap-2 bg-[color:var(--t-600)] hover:bg-[color:var(--t-700)] text-white shadow-xs disabled:opacity-70 border border-[color:var(--t-700)]"
                  >
                    {loading ? (
                      <>
                        <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                        {tx.signingIn}
                      </>
                    ) : (
                      <>
                        {tx.signInTo(roleCopy.portal)}
                        <ArrowRight className="h-4 w-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </form>

                {/* Onboarding / Registration Row */}
                {role === 'pharmacy' && (
                  <div className="pt-4 border-t border-[color:var(--t-200)] flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
                    <Info className="h-4 w-4 shrink-0 text-[color:var(--t-600)] mt-0.5" aria-hidden="true" />
                    <p>{tx.pharmacyNote}</p>
                  </div>
                )}
                {role === 'facility' && (
                  <div className="pt-4 border-t border-[color:var(--t-200)] flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
                    <Info className="h-4 w-4 shrink-0 text-[color:var(--t-600)] mt-0.5" aria-hidden="true" />
                    <p>{tx.facilityNote}</p>
                  </div>
                )}
                {(role === 'patient' || role === 'practitioner') && (
                  <div className="pt-4 border-t border-[color:var(--t-200)] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                    <span>{tx.needAccount}</span>
                    <button
                      type="button"
                      onClick={() => setRegistering(true)}
                      className="text-[color:var(--t-700)] hover:underline font-bold cursor-pointer bg-transparent border-0 p-0"
                    >
                      {role === 'patient' ? tx.registerPatient : tx.registerPractitioner}
                    </button>
                  </div>
                )}

                {/* Understated Sandbox Bar (only when server enables demo mode, never in production) */}
                {demoForRole && (
                  <div className="p-3.5 rounded-none bg-[color:var(--t-50)] border border-[color:var(--t-200)] flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <span className="font-bold text-slate-800 block">
                        {tx.demoLabel}: <span className="text-[color:var(--t-700)]">{demoForRole.label}</span>
                      </span>
                      <span className="font-mono text-slate-600 break-all">
                        {demoForRole.email} · {demoForRole.password}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEmail(demoForRole.email);
                          setPassword(demoForRole.password);
                          setError('');
                        }}
                        className="px-3 h-10 rounded-none bg-white border border-[color:var(--t-200)] hover:bg-[color:var(--t-100)]/60 text-[color:var(--t-800)] font-semibold cursor-pointer"
                      >
                        {tx.fillForm}
                      </button>
                      <button
                        type="button"
                        onClick={() => demoSignIn(role)}
                        disabled={loading}
                        className="px-3 h-10 rounded-none bg-[color:var(--t-700)] hover:bg-[color:var(--t-800)] text-white font-bold cursor-pointer disabled:opacity-60 inline-flex items-center gap-1.5"
                      >
                        <Zap className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                        {tx.oneClickDemo}
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Institutional Bottom Footer Row with Board Admin Access */}
        <div className="pt-4 border-t border-[color:var(--t-200)] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>{tx.securityFoot}</span>
          {role !== 'admin' ? (
            <button
              type="button"
              onClick={() => pickRole('admin')}
              className="font-semibold text-[color:var(--t-700)] hover:text-[color:var(--t-800)] hover:underline cursor-pointer bg-transparent border-0 p-0 inline-flex items-center gap-1"
            >
              {tx.adminSignInLink}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => pickRole('patient')}
              className="font-semibold text-[color:var(--t-700)] hover:underline cursor-pointer bg-transparent border-0 p-0 inline-flex items-center gap-1"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              {tx.switchToStandard}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
