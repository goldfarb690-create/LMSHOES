import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import type {
  BusinessCardStudioConfig,
  InvoiceStudioConfig,
  PageVisibilityConfig,
  ShopSettings,
} from '../types';

export const DEFAULT_CLIENT_INVOICE_CONFIG: InvoiceStudioConfig = {
  templateId: 'classic-executive',
  accentColor: '#C8102E',
  invoiceHeading: 'OFFICIAL CASH MEMO',
  paperSize: 'A4',
  showLogo: true,
  showProprietor: true,
  showTagline: true,
  showPaymentSummary: true,
  showSignature: true,
  signatureLabel: 'Authorized Signature',
  showFooterNote: true,
};

export const DEFAULT_CLIENT_BUSINESS_CARD_CONFIG: BusinessCardStudioConfig = {
  templateId: 'nexus-circuit',
  frontBgColor: '#071B34',
  accentColor: '#00D2FF',
  secondaryAccentColor: '#0062E6',
  useShopLogoOnFront: false,
  showSubBrand: true,
  showWebsite: true,
  showEmail: false,
  showAddress: true,
};

export const DEFAULT_CLIENT_PAGE_VISIBILITY: PageVisibilityConfig = {
  addProduct: true,
  wholesalePortal: true,
  wholesaleOrder: true,
};

export const DEFAULT_CLIENT_SHOP_SETTINGS: ShopSettings = {
  shopName: 'LM SHOES',
  proprietorName: '',
  tagline: 'Footwear & Wholesale Distribution',
  phone: '+880 1700-000880',
  email: 'billing@lmshoes.com',
  address: 'Plot 42, Gulshan Avenue, Dhaka 1212, Bangladesh',
  logoUrl: '',
  website: '',
  memoFooterNote:
    'This is a computer-generated official memo. Thank you for your business.',
  invoiceConfig: DEFAULT_CLIENT_INVOICE_CONFIG,
  businessCardConfig: DEFAULT_CLIENT_BUSINESS_CARD_CONFIG,
  pageVisibility: DEFAULT_CLIENT_PAGE_VISIBILITY,
};

const STORAGE_KEY = 'lmshoes_shop_settings';

function normalizeSettings(raw?: Partial<ShopSettings> | null): ShopSettings {
  return {
    ...DEFAULT_CLIENT_SHOP_SETTINGS,
    ...(raw || {}),
    invoiceConfig: {
      ...DEFAULT_CLIENT_INVOICE_CONFIG,
      ...(raw?.invoiceConfig || {}),
    },
    businessCardConfig: {
      ...DEFAULT_CLIENT_BUSINESS_CARD_CONFIG,
      ...(raw?.businessCardConfig || {}),
    },
    pageVisibility: {
      ...DEFAULT_CLIENT_PAGE_VISIBILITY,
      ...(raw?.pageVisibility || {}),
    },
  };
}

function readCachedSettings(): ShopSettings {
  if (typeof window === 'undefined') return DEFAULT_CLIENT_SHOP_SETTINGS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ShopSettings>;
      if (parsed && typeof parsed.shopName === 'string' && parsed.shopName.trim()) {
        return normalizeSettings(parsed);
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_CLIENT_SHOP_SETTINGS;
}

interface ShopSettingsContextValue {
  shopSettings: ShopSettings;
  loading: boolean;
  setShopSettings: (next: ShopSettings) => void;
  refreshShopSettings: () => Promise<void>;
}

const ShopSettingsContext = createContext<ShopSettingsContextValue | null>(null);

export function ShopSettingsProvider({ children }: { children: React.ReactNode }) {
  const [shopSettings, setShopSettingsState] = useState<ShopSettings>(readCachedSettings);
  const [loading, setLoading] = useState(true);

  const persistCache = useCallback((next: ShopSettings) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
  }, []);

  const setShopSettings = useCallback(
    (next: ShopSettings) => {
      const normalized = normalizeSettings(next);
      setShopSettingsState(normalized);
      persistCache(normalized);
    },
    [persistCache]
  );

  const refreshShopSettings = useCallback(async () => {
    try {
      const res = await fetch('/api/shop-settings');
      if (res.ok) {
        const data = (await res.json()) as ShopSettings;
        if (data && data.shopName) {
          const normalized = normalizeSettings(data);
          setShopSettingsState(normalized);
          persistCache(normalized);
        }
      }
    } catch (err) {
      console.error('Failed to load shop settings:', err);
    } finally {
      setLoading(false);
    }
  }, [persistCache]);

  useEffect(() => {
    refreshShopSettings();
  }, [refreshShopSettings]);

  return (
    <ShopSettingsContext.Provider
      value={{
        shopSettings,
        loading,
        setShopSettings,
        refreshShopSettings,
      }}
    >
      {children}
    </ShopSettingsContext.Provider>
  );
}

export function useShopSettings(): ShopSettingsContextValue {
  const ctx = useContext(ShopSettingsContext);
  if (!ctx) {
    throw new Error('useShopSettings must be used inside ShopSettingsProvider');
  }
  return ctx;
}
