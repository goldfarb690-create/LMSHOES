import { Globe, Mail, MapPin, Phone } from 'lucide-react';
import { useId } from 'react';
import { DEFAULT_CLIENT_BUSINESS_CARD_CONFIG } from '../context/ShopSettingsContext';
import type {
  BusinessCardStudioConfig,
  ShopSettings,
  StaffMember,
} from '../types';

interface BusinessCardRendererProps {
  staff: Pick<
    StaffMember,
    'id' | 'name' | 'designation' | 'phone' | 'email' | 'address' | 'status'
  >;
  shopSettings: ShopSettings;
  configOverride?: BusinessCardStudioConfig;
  side?: 'front' | 'back' | 'both';
  compact?: boolean;
}

function splitNameLines(fullName: string): [string, string | null] {
  const clean = (fullName || 'STAFF MEMBER').trim();
  const parts = clean.split(/\s+/);
  if (parts.length <= 1) return [clean.toUpperCase(), null];
  const last = parts.pop() || '';
  return [parts.join(' ').toUpperCase(), last.toUpperCase()];
}

function formatBrandDisplay(shopName: string, tagline: string): {
  primary: string;
  secondary: string;
} {
  const clean = (shopName || 'LM SHOES').trim().toUpperCase();
  const words = clean.split(/\s+/);
  if (words.length >= 2 && clean.length <= 18) {
    return {
      primary: words[0],
      secondary: words.slice(1).join(' '),
    };
  }
  return {
    primary: clean,
    secondary: (tagline || 'FOOTWEAR & DISTRIBUTION').trim().toUpperCase(),
  };
}

function CircuitWaveGraphic({
  accent,
  uid,
  corner,
}: {
  accent: string;
  uid: string;
  corner: 'top-left' | 'bottom-right';
}) {
  const isTopLeft = corner === 'top-left';
  return (
    <svg
      viewBox="0 0 240 150"
      aria-hidden="true"
      className={`pointer-events-none absolute w-[60%] h-[62%] opacity-70 ${
        isTopLeft ? 'top-0 left-0' : 'bottom-0 right-0 rotate-180'
      }`}
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={`wave-${uid}-${corner}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={accent} stopOpacity="0.95" />
          <stop offset="65%" stopColor={accent} stopOpacity="0.35" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Flowing parallel wireframe wave lines */}
      {Array.from({ length: 10 }).map((_, i) => {
        const y1 = 12 + i * 7;
        const c1x = 48 + i * 5;
        const c1y = 95 - i * 4;
        const c2x = 120 + i * 7;
        const c2y = 8 + i * 6;
        const x2 = 225 - i * 6;
        const y2 = 54 + i * 4;
        return (
          <path
            key={i}
            d={`M -10 ${y1} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${x2} ${y2}`}
            fill="none"
            stroke={`url(#wave-${uid}-${corner})`}
            strokeWidth={i % 3 === 0 ? '1.2' : '0.75'}
            strokeOpacity={0.85 - i * 0.055}
          />
        );
      })}
      {/* Subtle PCB circuit traces & nodes */}
      <g stroke={accent} strokeWidth="0.9" fill="none" opacity="0.55">
        <polyline points="8,8 34,8 46,20 76,20" />
        <circle cx="78" cy="20" r="2.2" fill={accent} />
        <polyline points="12,26 28,26 42,40 62,40" />
        <circle cx="64" cy="40" r="1.8" fill={accent} />
        <polyline points="2,46 18,46 30,58" />
        <circle cx="32" cy="58" r="1.8" fill={accent} />
      </g>
    </svg>
  );
}

function GeometricBrandEmblem({
  accent,
  secondary,
  uid,
}: {
  accent: string;
  secondary: string;
  uid: string;
}) {
  return (
    <svg
      viewBox="0 0 96 96"
      className="w-12 h-12 sm:w-14 sm:h-14"
      aria-hidden="true"
      style={{ filter: `drop-shadow(0 0 10px ${accent}77)` }}
    >
      <defs>
        <linearGradient id={`emb-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="55%" stopColor={accent} />
          <stop offset="100%" stopColor={secondary} />
        </linearGradient>
      </defs>
      {/* Interlocking rotated dual-diamond mark inspired by Nexus emblem */}
      <g transform="translate(48 48) rotate(45)">
        <rect
          x="-24"
          y="-24"
          width="34"
          height="34"
          rx="6"
          fill="none"
          stroke="#FFFFFF"
          strokeWidth="5.5"
        />
        <rect
          x="-10"
          y="-10"
          width="34"
          height="34"
          rx="6"
          fill="none"
          stroke={`url(#emb-${uid})`}
          strokeWidth="5.5"
        />
        <rect
          x="-11"
          y="-11"
          width="14"
          height="14"
          rx="3"
          fill="none"
          stroke={accent}
          strokeWidth="3"
        />
      </g>
    </svg>
  );
}

export function BusinessCardRenderer({
  staff,
  shopSettings,
  configOverride,
  side = 'both',
  compact = false,
}: BusinessCardRendererProps) {
  const rawUid = useId();
  const uid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '');

  const cfg: BusinessCardStudioConfig = {
    ...DEFAULT_CLIENT_BUSINESS_CARD_CONFIG,
    ...(shopSettings.businessCardConfig || {}),
    ...(configOverride || {}),
  };

  const frontBg = cfg.frontBgColor || '#071B34';
  const accent = cfg.accentColor || '#00D2FF';
  const secondary = cfg.secondaryAccentColor || '#0062E6';
  const isMinimalSlate = cfg.templateId === 'minimal-slate';
  const isCrimson = cfg.templateId === 'crimson-atelier';
  const isMidnightGold = cfg.templateId === 'midnight-gold';

  const brand = formatBrandDisplay(shopSettings.shopName, shopSettings.tagline);
  const [nameLine1, nameLine2] = splitNameLines(staff.name);
  const designation = (staff.designation || 'SALES EXECUTIVE').trim().toUpperCase();
  const websiteOrEmail =
    cfg.showWebsite && shopSettings.website
      ? shopSettings.website.replace(/^https?:\/\//i, '').replace(/\/$/, '')
      : cfg.showEmail && staff.email
        ? staff.email
        : shopSettings.email;
  const addressText = (staff.address || shopSettings.address || '').trim();

  const FrontCard = (
    <div
      className="relative w-full aspect-[1.75/1] rounded-2xl overflow-hidden select-none shadow-[0_20px_45px_-12px_rgba(0,0,0,0.6)] flex flex-col items-center justify-center px-6 text-center"
      style={{
        backgroundColor: frontBg,
        backgroundImage: `radial-gradient(circle at 50% 44%, ${accent}24 0%, ${secondary}10 38%, transparent 70%)`,
      }}
    >
      {/* Decorative Motif per Template */}
      {isMinimalSlate ? (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-xl border opacity-25"
          style={{ borderColor: accent }}
        />
      ) : isMidnightGold ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-3.5 rounded-xl border border-dashed opacity-35"
            style={{ borderColor: accent }}
          />
          <CircuitWaveGraphic accent={accent} uid={uid} corner="bottom-right" />
        </>
      ) : isCrimson ? (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full opacity-25 blur-xl"
            style={{ backgroundColor: accent }}
          />
          <CircuitWaveGraphic accent={accent} uid={uid} corner="top-left" />
        </>
      ) : (
        <>
          <CircuitWaveGraphic accent={accent} uid={uid} corner="top-left" />
          <CircuitWaveGraphic accent={accent} uid={uid} corner="bottom-right" />
        </>
      )}

      {/* Center Emblem or Uploaded Logo */}
      <div className="relative z-10 flex flex-col items-center">
        {cfg.useShopLogoOnFront && shopSettings.logoUrl ? (
          <div
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl bg-white/95 p-1.5 flex items-center justify-center mb-2.5"
            style={{ boxShadow: `0 0 22px ${accent}55` }}
          >
            <img
              src={shopSettings.logoUrl}
              alt={shopSettings.shopName}
              className="w-full h-full object-contain"
              referrerPolicy="no-referrer"
            />
          </div>
        ) : (
          <div className="mb-2">
            <GeometricBrandEmblem accent={accent} secondary={secondary} uid={uid} />
          </div>
        )}

        <h3
          className={`font-display font-extrabold tracking-[0.18em] text-white uppercase leading-none ${
            compact ? 'text-base sm:text-lg' : 'text-xl sm:text-2xl'
          }`}
        >
          {brand.primary}
        </h3>
        {cfg.showSubBrand && brand.secondary && (
          <p
            className={`mt-1.5 font-medium tracking-[0.3em] uppercase text-white/80 ${
              compact ? 'text-[8px]' : 'text-[9px] sm:text-[10px]'
            }`}
          >
            {brand.secondary}
          </p>
        )}
      </div>
    </div>
  );

  const BackCard = (
    <div className="memo-paper relative w-full aspect-[1.75/1] rounded-2xl overflow-hidden bg-white text-[#071B34] select-none shadow-[0_20px_45px_-12px_rgba(0,0,0,0.45)] flex">
      {/* Right Sweeping Gradient Wave (exact reference geometry) */}
      <svg
        viewBox="0 0 350 200"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id={`back-grad-${uid}`} x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={secondary} />
            <stop offset="55%" stopColor="#008CFF" />
            <stop offset="100%" stopColor={accent} />
          </linearGradient>
          <linearGradient id={`back-grad-soft-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={accent} stopOpacity="0.88" />
            <stop offset="100%" stopColor={secondary} stopOpacity="0.95" />
          </linearGradient>
        </defs>

        {isMinimalSlate ? (
          <>
            <rect x="336" y="0" width="14" height="200" fill={`url(#back-grad-${uid})`} />
            <rect x="328" y="0" width="4" height="200" fill={accent} fillOpacity="0.45" />
          </>
        ) : (
          <>
            {/* Outer sweeping curve */}
            <path
              d="M 244 0 C 266 56, 304 114, 240 200 L 350 200 L 350 0 Z"
              fill={`url(#back-grad-${uid})`}
            />
            {/* Secondary translucent glass arc */}
            <path
              d="M 272 0 C 296 68, 258 138, 294 200 L 350 200 L 350 0 Z"
              fill={`url(#back-grad-soft-${uid})`}
              fillOpacity="0.65"
            />
            {/* Highlight ribbon edge */}
            <path
              d="M 294 0 C 316 58, 286 144, 326 200 L 350 200 L 350 0 Z"
              fill="#FFFFFF"
              fillOpacity="0.14"
            />
            {/* Subtle circuit traces inside right wave */}
            <g stroke="#FFFFFF" strokeWidth="0.7" fill="none" opacity="0.32">
              <polyline points="325,18 325,64 313,78 313,128" />
              <circle cx="313" cy="130" r="2" fill="#FFFFFF" />
              <polyline points="338,44 338,112 326,126 326,174" />
              <circle cx="326" cy="176" r="1.8" fill="#FFFFFF" />
              <polyline points="308,148 308,186" />
            </g>
          </>
        )}
      </svg>

      {/* Left Information Column */}
      <div
        className={`relative z-10 flex flex-col justify-between w-[72%] h-full ${
          compact ? 'p-3.5 sm:p-4' : 'p-5 sm:p-6'
        }`}
      >
        <div>
          <h4
            className={`font-display font-extrabold tracking-[0.04em] uppercase leading-[1.08] text-[#071B34] ${
              compact ? 'text-sm sm:text-base' : 'text-lg sm:text-[21px]'
            }`}
          >
            <span className="block truncate">{nameLine1}</span>
            {nameLine2 && <span className="block truncate">{nameLine2}</span>}
          </h4>
          <p
            className={`mt-1 font-bold uppercase tracking-[0.1em] truncate ${
              compact ? 'text-[8px]' : 'text-[10px] sm:text-[11px]'
            }`}
            style={{ color: secondary === '#0062E6' ? '#0077B6' : secondary }}
          >
            {designation}
          </p>
          <div className="mt-2.5 h-[1px] w-[86%] bg-zinc-400/70" />
        </div>

        <div className={`space-y-1.5 text-zinc-800 ${compact ? 'text-[9px]' : 'text-[11px]'}`}>
          <div className="flex items-center gap-2">
            <Phone
              className={`shrink-0 text-[#071B34] ${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'}`}
              strokeWidth={1.75}
            />
            <span className="font-mono tabular-nums truncate">
              {staff.phone || shopSettings.phone || '+880 1700-000000'}
            </span>
          </div>

          {(cfg.showWebsite || cfg.showEmail) && websiteOrEmail && (
            <div className="flex items-center gap-2">
              {cfg.showEmail && staff.email && !shopSettings.website ? (
                <Mail
                  className={`shrink-0 text-[#071B34] ${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'}`}
                  strokeWidth={1.75}
                />
              ) : (
                <Globe
                  className={`shrink-0 text-[#071B34] ${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'}`}
                  strokeWidth={1.75}
                />
              )}
              <span className="truncate">{websiteOrEmail}</span>
            </div>
          )}

          {cfg.showAddress && addressText && (
            <div className="flex items-center gap-2">
              <MapPin
                className={`shrink-0 text-[#071B34] ${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'}`}
                strokeWidth={1.75}
              />
              <span className="truncate">{addressText}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (side === 'front') return FrontCard;
  if (side === 'back') return BackCard;

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
      <div className="space-y-2.5">
        {FrontCard}
        <p className="text-center text-[11px] font-medium tracking-[0.22em] uppercase text-zinc-400">
          FRONT SIDE
        </p>
      </div>
      <div className="space-y-2.5">
        {BackCard}
        <p className="text-center text-[11px] font-medium tracking-[0.22em] uppercase text-zinc-400">
          BACK SIDE
        </p>
      </div>
    </div>
  );
}
