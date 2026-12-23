import React, { useEffect, useState } from 'react';
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import {
  AlertCircle,
  BarChart3,
  Clock,
  FilePlus2,
  FileText,
  Layers,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Settings,
  Sun,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { CustomersView } from './components/CustomersView';
import { DashboardView } from './components/DashboardView';
import { InvoiceFormView } from './components/InvoiceFormView';
import { InvoicePreviewModal } from './components/InvoicePreviewModal';
import { InvoicesListView } from './components/InvoicesListView';
import { MaterialsView } from './components/MaterialsView';
import { PaymentModal } from './components/PaymentModal';
import { PaymentsView } from './components/PaymentsView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAControls';
import { ReportsView } from './components/ReportsView';
import { SettingsView } from './components/SettingsView';
import {
  auth,
  db,
  formatAuthError,
  googleProvider,
  handleFirestoreError,
  OperationType,
  type AuthErrorDetails,
} from './firebase';
import { translations } from './i18n';
import {
  cancelInvoiceRecord,
  createInvoiceAtomic,
  loadSettings,
  loadStarterMaterials,
  recordPayment,
  removeCustomer,
  removeMaterial,
  restoreFromBackup,
  saveCustomer,
  saveMaterial,
  saveSettings,
  setCustomerArchived,
  updateInvoiceDetails,
  voidPayment,
  type BackupBundle,
  type CreateInvoiceInput,
} from './services/db';
import {
  DEFAULT_SETTINGS,
  DEFAULT_TEMPLATE_ASSETS,
  type BusinessSettings,
  type Customer,
  type Invoice,
  type Language,
  type Material,
  type NavPage,
  type PaymentEntryType,
  type PaymentMethod,
  type PaymentRecord,
} from './types';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<AuthErrorDetails | null>(null);
  const [dataLoading, setDataLoading] = useState(false);

  const [activePage, setActivePage] = useState<NavPage>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [language, setLanguage] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem('kcp_lang');
      return saved === 'gu' ? 'gu' : 'en';
    } catch {
      return 'en';
    }
  });
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem('kcp_theme') === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    const isDark = theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#020617' : '#0f172a');
    try {
      localStorage.setItem('kcp_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const [settings, setSettings] = useState<BusinessSettings>({
    ...DEFAULT_SETTINGS,
    ownerId: '',
  });
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);

  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [previewState, setPreviewState] = useState<{ invoice: Invoice; mode: 'preview' | 'whatsapp' } | null>(null);
  const [paymentModalInvoice, setPaymentModalInvoice] = useState<Invoice | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [pendingNavPage, setPendingNavPage] = useState<NavPage | null>(null);
  const [toast, setToast] = useState<{ text: string; tone: 'ok' | 'err' } | null>(null);

  const t = translations[language];

  const notify = (text: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ text, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3600);
  };

  const handleLanguageChange = (lang: Language) => {
    setLanguage(lang);
    try {
      localStorage.setItem('kcp_lang', lang);
    } catch {
      // ignore storage errors
    }
  };

  // Auth listener & redirect sign-in result (for mobile/PWA fallback)
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setAuthError(null);
      } else {
        setCustomers([]);
        setMaterials([]);
        setInvoices([]);
        setPayments([]);
        setSettings({ ...DEFAULT_SETTINGS, ownerId: '' });
      }
    });

    void getRedirectResult(auth)
      .then((result) => {
        if (!active || !result?.user) return;
        setAuthError(null);
        notify('Signed in successfully.');
      })
      .catch((err) => {
        if (!active) return;
        const details = formatAuthError(err);
        setAuthError(details);
        notify(details.message, 'err');
      });

    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Load owner settings & attach scoped Firestore listeners once authenticated
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;
    let active = true;
    setDataLoading(true);

    void loadSettings(uid)
      .then((loaded) => {
        if (!active) return;
        setSettings(loaded);
        if (loaded.defaultLanguage === 'gu' || loaded.defaultLanguage === 'en') {
          setLanguage((cur) => {
            try {
              if (!localStorage.getItem('kcp_lang')) return loaded.defaultLanguage;
            } catch {
              return loaded.defaultLanguage;
            }
            return cur;
          });
        }
      })
      .catch(() => {
        // ErrorBoundary / console handles structured error
      });

    const unsubCustomers = onSnapshot(
      query(collection(db, 'customers'), where('ownerId', '==', uid), limit(300)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Customer, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name));
        setCustomers(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'customers'),
    );

    const unsubMaterials = onSnapshot(
      query(collection(db, 'materials'), where('ownerId', '==', uid), limit(150)),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Material, 'id'>) }))
          .sort((a, b) => a.name.localeCompare(b.name));
        setMaterials(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'materials'),
    );

    const unsubInvoices = onSnapshot(
      query(collection(db, 'invoices'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Invoice, 'id'>) }));
        setInvoices(list);
        setDataLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'invoices'),
    );

    const unsubPayments = onSnapshot(
      query(collection(db, 'payments'), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, 'id'>) }));
        setPayments(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'payments'),
    );

    return () => {
      active = false;
      unsubCustomers();
      unsubMaterials();
      unsubInvoices();
      unsubPayments();
    };
  }, [authReady, user]);

  const handleRedirectSignIn = async (): Promise<boolean> => {
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithRedirect(auth, googleProvider);
      return true;
    } catch (err) {
      const details = formatAuthError(err);
      setAuthError(details);
      setMobileMenuOpen(false);
      notify(details.message, 'err');
      setSigningIn(false);
      return false;
    }
  };

  const handleSignIn = async (): Promise<boolean> => {
    if (signingIn) return false;
    setAuthError(null);
    setSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      setAuthError(null);
      setMobileMenuOpen(false);
      notify('Signed in successfully.');
      setSigningIn(false);
      return true;
    } catch (err) {
      const details = formatAuthError(err);
      if (
        details.code === 'auth/popup-blocked' ||
        details.code === 'auth/operation-not-supported-in-this-environment'
      ) {
        try {
          await signInWithRedirect(auth, googleProvider);
          return true;
        } catch (redirectErr) {
          const redirectDetails = formatAuthError(redirectErr);
          setAuthError(redirectDetails);
          setMobileMenuOpen(false);
          notify(redirectDetails.message, 'err');
          setSigningIn(false);
          return false;
        }
      }
      setAuthError(details);
      setMobileMenuOpen(false);
      notify(details.message, 'err');
      setSigningIn(false);
      return false;
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    notify('Signed out.');
  };

  const ensureSignedIn = async (): Promise<boolean> => {
    if (auth.currentUser) return true;
    return handleSignIn();
  };

  const performNavigate = (page: NavPage) => {
    if (page !== 'create-invoice') setEditingInvoice(null);
    if (page !== 'customers') setSelectedCustomerId(null);
    setHasUnsavedChanges(false);
    setPendingNavPage(null);
    setActivePage(page);
    setMobileMenuOpen(false);
  };

  const navigate = (page: NavPage) => {
    if (page === activePage) {
      setMobileMenuOpen(false);
      return;
    }
    if (hasUnsavedChanges && (activePage === 'create-invoice' || activePage === 'settings')) {
      setPendingNavPage(page);
      setMobileMenuOpen(false);
      return;
    }
    performNavigate(page);
  };

  // Action Handlers
  const handleCreateInvoice = async (input: CreateInvoiceInput, openShareAfter: boolean) => {
    if (!(await ensureSignedIn())) throw new Error('Please sign in with Google to save invoices.');
    const res = await createInvoiceAtomic(input, settings);
    setSettings((prev) => ({
      ...prev,
      nextInvoiceNumber: Math.max(prev.nextInvoiceNumber + 1, input.invoiceNumberNumeric + 1),
    }));
    notify(`Invoice ${res.invoice.invoiceNumber} saved.`);
    if (openShareAfter) {
      setPreviewState({ invoice: res.invoice, mode: 'whatsapp' });
    } else {
      setActivePage('invoices');
    }
  };

  const handleUpdateInvoice = async (
    existing: Invoice,
    input: Omit<CreateInvoiceInput, 'invoiceNumber' | 'invoiceNumberNumeric' | 'customerMode' | 'amountPaid'>,
    openShareAfter: boolean,
  ) => {
    if (!(await ensureSignedIn())) throw new Error('Please sign in with Google to update invoices.');
    await updateInvoiceDetails(existing, input);
    notify(`Invoice ${existing.invoiceNumber} updated.`);
    setEditingInvoice(null);
    if (openShareAfter) {
      const updated = invoices.find((i) => i.id === existing.id) || existing;
      setPreviewState({ invoice: updated, mode: 'whatsapp' });
    } else {
      setActivePage('invoices');
    }
  };

  const handleSaveCustomer = async (
    data: { name: string; mobile: string; address: string; villageOrCity: string; gstin: string },
    existingId?: string,
  ) => {
    if (!(await ensureSignedIn())) throw new Error('Please sign in with Google to save customers.');
    await saveCustomer(data, existingId);
    notify(existingId ? 'Customer updated.' : 'Customer added.');
  };

  const handleDeleteCustomer = async (id: string) => {
    if (!(await ensureSignedIn())) return;
    const hasInvoices = invoices.some((i) => i.customerId === id);
    await removeCustomer(id);
    notify(hasInvoices ? 'Customer archived to protect invoice history.' : 'Customer deleted.');
  };

  const handleArchiveCustomer = async (id: string, isArchived: boolean) => {
    if (!(await ensureSignedIn())) return;
    await setCustomerArchived(id, isArchived);
    notify(isArchived ? 'Customer archived.' : 'Customer restored.');
  };

  const handleSaveMaterial = async (
    data: { name: string; nameGu: string; defaultUnit: string; defaultRate: number; isActive: boolean },
    existingId?: string,
  ) => {
    if (!(await ensureSignedIn())) throw new Error('Please sign in with Google to save materials.');
    await saveMaterial(data, existingId);
    notify(existingId ? 'Material updated.' : 'Material added.');
  };

  const handleDeleteMaterial = async (id: string) => {
    if (!(await ensureSignedIn())) return;
    await removeMaterial(id);
    notify('Material deleted.');
  };

  const handleLoadStarterMaterials = async () => {
    if (!(await ensureSignedIn())) return;
    const count = await loadStarterMaterials(materials.map((m) => m.name));
    notify(count > 0 ? `Added ${count} standard materials.` : 'All standard materials already exist.');
  };

  const handleRecordPayment = async (payload: {
    invoice: Invoice;
    amount: number;
    paymentDate: string;
    method: PaymentMethod;
    notes: string;
    entryType: PaymentEntryType;
    idempotencyKey: string;
  }) => {
    if (!(await ensureSignedIn())) throw new Error('Please sign in with Google to record payments.');
    await recordPayment(payload);
    notify(
      payload.entryType === 'refund'
        ? `Refund recorded for #${payload.invoice.invoiceNumber}.`
        : `Payment recorded for #${payload.invoice.invoiceNumber}.`,
    );
  };

  const handleVoidPayment = async (payment: PaymentRecord, reason: string) => {
    if (!(await ensureSignedIn())) return;
    await voidPayment(payment, reason);
    notify('Transaction voided and invoice balance updated.');
  };

  const handleCancelInvoice = async (invoice: Invoice, reason: string) => {
    if (!(await ensureSignedIn())) return;
    await cancelInvoiceRecord(invoice, reason);
    notify(`Invoice #${invoice.invoiceNumber} cancelled.`);
  };

  const handleSaveSettings = async (updates: Omit<BusinessSettings, 'ownerId' | 'createdAt' | 'updatedAt'>) => {
    if (!(await ensureSignedIn())) throw new Error('Please sign in with Google to save settings.');
    await saveSettings(updates);
    setSettings((prev) => ({ ...prev, ...updates }));
    notify(t.settings.savedMessage);
  };

  const handleRestoreBackup = async (bundle: BackupBundle) => {
    if (!(await ensureSignedIn())) throw new Error('Please sign in with Google to restore backup.');
    await restoreFromBackup(bundle);
    if (bundle.settings) {
      await saveSettings({
        businessName: bundle.settings.businessName || settings.businessName,
        headerMantra: bundle.settings.headerMantra || settings.headerMantra,
        businessSubtitle: bundle.settings.businessSubtitle || settings.businessSubtitle,
        tagline: bundle.settings.tagline || settings.tagline,
        mobile: bundle.settings.mobile || settings.mobile,
        address: bundle.settings.address || '',
        gstin: bundle.settings.gstin || '',
        signatureText: bundle.settings.signatureText || settings.signatureText,
        signatureImageUrl: bundle.settings.signatureImageUrl || '',
        logoLeftUrl: bundle.settings.logoLeftUrl || DEFAULT_TEMPLATE_ASSETS.logoLeft,
        logoRightUrl: bundle.settings.logoRightUrl || DEFAULT_TEMPLATE_ASSETS.logoRight,
        invoicePrefix: bundle.settings.invoicePrefix || '',
        nextInvoiceNumber: bundle.settings.nextInvoiceNumber || 1,
        defaultLanguage: bundle.settings.defaultLanguage === 'gu' ? 'gu' : 'en',
        defaultPaymentTerms: bundle.settings.defaultPaymentTerms || '',
        defaultTaxPercent: bundle.settings.defaultTaxPercent || 0,
      });
    }
    notify('Backup restored to Firebase.');
  };

  const navItems: Array<{ id: NavPage; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard },
    { id: 'create-invoice', label: t.nav.createInvoice, icon: FilePlus2 },
    { id: 'customers', label: t.nav.customers, icon: Users },
    { id: 'materials', label: t.nav.materials, icon: Layers },
    { id: 'invoices', label: t.nav.invoices, icon: FileText },
    { id: 'payments', label: t.nav.payments, icon: Wallet },
    { id: 'outstanding', label: t.nav.outstanding, icon: Clock },
    { id: 'reports', label: t.nav.reports, icon: BarChart3 },
    { id: 'settings', label: t.nav.settings, icon: Settings },
  ];

  const currentNavLabel = navItems.find((n) => n.id === activePage)?.label || t.nav.dashboard;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex transition-colors">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 no-print">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-slate-200 dark:border-slate-800">
          <img
            src={settings.logoRightUrl || DEFAULT_TEMPLATE_ASSETS.logoRight}
            alt={settings.businessName}
            className="w-8 h-8 rounded-full object-contain shrink-0 bg-white"
          />
          <span className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate whitespace-nowrap">
            {settings.businessName}
          </span>
        </div>

        <nav className="flex-1 overflow-y-auto p-3 space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors text-left ${
                  active
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          {user ? (
            <div className="space-y-2">
              <div className="px-2">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {user.displayName || 'Business Account'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 truncate">{user.email}</div>
              </div>
              <button
                type="button"
                onClick={() => void handleSignOut()}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{t.common.signOut}</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void handleSignIn()}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60 rounded-lg transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{t.common.signInGoogle}</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-slate-900/50 dark:bg-black/70" onClick={() => setMobileMenuOpen(false)} />
          <aside className="relative w-72 max-w-[82vw] bg-white dark:bg-slate-900 h-full flex flex-col shadow-xl">
            <div className="h-14 px-4 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={settings.logoRightUrl || DEFAULT_TEMPLATE_ASSETS.logoRight}
                  alt={settings.businessName}
                  className="w-7 h-7 rounded-full object-contain shrink-0 bg-white"
                />
                <span className="font-bold text-slate-900 dark:text-slate-100 text-sm truncate">{settings.businessName}</span>
              </div>
              <button type="button" onClick={() => setMobileMenuOpen(false)} className="p-1.5 text-slate-500 dark:text-slate-400">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activePage === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg text-left ${
                      active
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-3 border-t border-slate-200 dark:border-slate-800">
              {user ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t.common.signOut}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void handleSignIn()}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 disabled:opacity-60 rounded-lg"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t.common.signInGoogle}</span>
                </button>
              )}
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-14 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 -ml-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate whitespace-nowrap">
              {currentNavLabel}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton label={t.common.installApp} />
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
              className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5 text-slate-600" />}
              <span className="hidden sm:inline">{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <div className="flex items-center bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg">
              <button
                type="button"
                onClick={() => handleLanguageChange('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  language === 'en'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => handleLanguageChange('gu')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  language === 'gu'
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                ગુજ
              </button>
            </div>
          </div>
        </header>

        {/* Main Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto space-y-5 no-print">
          {authReady && !user && (
            <div className="space-y-2.5">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span>{t.common.signedOutNotice}</span>
                </div>
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void handleSignIn()}
                  className="flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t.common.signInGoogle}</span>
                </button>
              </div>

              {authError && (
                <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2 text-xs font-semibold text-red-800 dark:text-red-300">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>Sign-in error ({authError.code})</span>
                    </div>
                    <p className="text-xs text-red-700 dark:text-red-200 break-words">{authError.message}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {authError.canTryRedirect && (
                      <button
                        type="button"
                        disabled={signingIn}
                        onClick={() => void handleRedirectSignIn()}
                        className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-lg whitespace-nowrap"
                      >
                        Try redirect sign-in
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setAuthError(null)}
                      aria-label="Dismiss sign-in error"
                      className="p-1 text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/50 rounded-md"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {activePage === 'dashboard' && (
            <DashboardView
              settings={settings}
              invoices={invoices}
              customers={customers}
              language={language}
              loading={dataLoading}
              onNavigate={navigate}
              onPreviewInvoice={(invoice, mode = 'preview') => setPreviewState({ invoice, mode })}
              onRecordPayment={(inv) => setPaymentModalInvoice(inv)}
              onViewCustomer={(id) => {
                setSelectedCustomerId(id);
                setActivePage('customers');
              }}
            />
          )}

          {activePage === 'create-invoice' && (
            <InvoiceFormView
              key={editingInvoice?.id || 'new'}
              settings={settings}
              customers={customers}
              materials={materials}
              language={language}
              editingInvoice={editingInvoice}
              onSaveCreate={handleCreateInvoice}
              onSaveEdit={handleUpdateInvoice}
              onPreviewDraft={(draft) => setPreviewState({ invoice: draft, mode: 'preview' })}
              onDirtyChange={setHasUnsavedChanges}
              onCancelEdit={() => {
                setEditingInvoice(null);
                setHasUnsavedChanges(false);
                setActivePage('invoices');
              }}
            />
          )}

          {activePage === 'customers' && (
            <CustomersView
              customers={customers}
              invoices={invoices}
              payments={payments}
              language={language}
              selectedCustomerId={selectedCustomerId}
              onSelectCustomer={setSelectedCustomerId}
              onSaveCustomer={handleSaveCustomer}
              onDeleteCustomer={handleDeleteCustomer}
              onArchiveCustomer={handleArchiveCustomer}
              onPreviewInvoice={(inv) => setPreviewState({ invoice: inv, mode: 'preview' })}
              onRecordPayment={(inv) => setPaymentModalInvoice(inv)}
            />
          )}

          {activePage === 'materials' && (
            <MaterialsView
              materials={materials}
              language={language}
              onSaveMaterial={handleSaveMaterial}
              onDeleteMaterial={handleDeleteMaterial}
              onLoadDefaults={handleLoadStarterMaterials}
            />
          )}

          {activePage === 'invoices' && (
            <InvoicesListView
              invoices={invoices}
              customers={customers}
              language={language}
              onCreateNew={() => {
                setEditingInvoice(null);
                setActivePage('create-invoice');
              }}
              onEditInvoice={(inv) => {
                setEditingInvoice(inv);
                setActivePage('create-invoice');
              }}
              onPreviewInvoice={(inv, mode = 'preview') => setPreviewState({ invoice: inv, mode })}
              onRecordPayment={(inv) => setPaymentModalInvoice(inv)}
              onCancelInvoice={handleCancelInvoice}
            />
          )}

          {(activePage === 'payments' || activePage === 'outstanding') && (
            <PaymentsView
              mode={activePage === 'outstanding' ? 'outstanding' : 'payments'}
              invoices={invoices}
              payments={payments}
              language={language}
              onRecordPayment={(inv) => setPaymentModalInvoice(inv)}
              onVoidPayment={handleVoidPayment}
              onPreviewInvoice={(inv, mode = 'preview') => setPreviewState({ invoice: inv, mode })}
            />
          )}

          {activePage === 'reports' && (
            <ReportsView invoices={invoices} settings={settings} language={language} theme={theme} />
          )}

          {activePage === 'settings' && (
            <SettingsView
              settings={settings}
              customers={customers}
              materials={materials}
              invoices={invoices}
              payments={payments}
              language={language}
              theme={theme}
              onToggleTheme={toggleTheme}
              onChangeLanguage={handleLanguageChange}
              onSaveSettings={handleSaveSettings}
              onRestoreBackup={handleRestoreBackup}
              onDirtyChange={setHasUnsavedChanges}
            />
          )}
        </main>
      </div>

      {/* Invoice PDF Preview & WhatsApp Share Modal */}
      {previewState && (
        <InvoicePreviewModal
          invoice={previewState.invoice}
          settings={settings}
          language={language}
          initialMode={previewState.mode}
          onClose={() => setPreviewState(null)}
        />
      )}

      {/* Record Payment Modal */}
      {paymentModalInvoice && (
        <PaymentModal
          invoice={paymentModalInvoice}
          language={language}
          onSubmit={handleRecordPayment}
          onClose={() => setPaymentModalInvoice(null)}
        />
      )}

      {/* Unsaved Changes Confirmation Modal */}
      {pendingNavPage && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 no-print">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Unsaved changes</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              You have unsaved changes on this page. Leaving now will discard them.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingNavPage(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Stay
              </button>
              <button
                type="button"
                onClick={() => performNavigate(pendingNavPage)}
                className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700"
              >
                Leave without saving
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-lg text-sm font-medium shadow-lg no-print ${
            toast.tone === 'err'
              ? 'bg-red-600 text-white'
              : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
          }`}
        >
          {toast.text}
        </div>
      )}

      <OfflineIndicator label={t.common.offlineMode} />
    </div>
  );
}
