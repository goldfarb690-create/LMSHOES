import { jsPDF } from 'jspdf';
import { DEFAULT_CLIENT_BUSINESS_CARD_CONFIG } from '../context/ShopSettingsContext';
import type {
  BusinessCardStudioConfig,
  ShopSettings,
  StaffMember,
} from '../types';

function hexToRgb(hex: string): [number, number, number] {
  const clean = /^#([0-9A-Fa-f]{6})$/.exec((hex || '').trim());
  if (!clean) return [0, 210, 255];
  const n = parseInt(clean[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function splitNameLines(fullName: string): [string, string | null] {
  const clean = (fullName || 'STAFF MEMBER').trim();
  const parts = clean.split(/\s+/);
  if (parts.length <= 1) return [clean.toUpperCase(), null];
  const last = parts.pop() || '';
  return [parts.join(' ').toUpperCase(), last.toUpperCase()];
}

function drawCardFrontToCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  shopSettings: ShopSettings,
  cfg: BusinessCardStudioConfig
) {
  const bg = cfg.frontBgColor || '#071B34';
  const accent = cfg.accentColor || '#00D2FF';
  const secondary = cfg.secondaryAccentColor || '#0062E6';

  ctx.save();
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle central radial glow
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.44, 10, w * 0.5, h * 0.44, w * 0.42);
  glow.addColorStop(0, `${accent}36`);
  glow.addColorStop(0.5, `${secondary}18`);
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);

  // Circuit waves top-left and bottom-right
  const drawWaves = (flip: boolean) => {
    ctx.save();
    if (flip) {
      ctx.translate(w, h);
      ctx.rotate(Math.PI);
    }
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.52 - i * 0.04;
      ctx.lineWidth = i % 3 === 0 ? 1.8 : 1.1;
      const sx = -10;
      const sy = (14 + i * 11) * (h / 400);
      const cx1 = (80 + i * 12) * (w / 700);
      const cy1 = (170 - i * 8) * (h / 400);
      const cx2 = (220 + i * 16) * (w / 700);
      const cy2 = (14 + i * 11) * (h / 400);
      const ex = (390 - i * 12) * (w / 700);
      const ey = (96 + i * 8) * (h / 400);
      ctx.moveTo(sx, sy);
      ctx.bezierCurveTo(cx1, cy1, cx2, cy2, ex, ey);
      ctx.stroke();
    }
    ctx.restore();
  };

  if (cfg.templateId !== 'minimal-slate') {
    drawWaves(false);
    drawWaves(true);
  } else {
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.3;
    ctx.lineWidth = 3;
    ctx.strokeRect(24, 24, w - 48, h - 48);
    ctx.globalAlpha = 1;
  }

  // Center interlocking diamond emblem
  ctx.save();
  ctx.translate(w * 0.5, h * 0.37);
  ctx.rotate(Math.PI / 4);
  ctx.shadowColor = accent;
  ctx.shadowBlur = 18;
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#FFFFFF';
  ctx.strokeRect(-42, -42, 60, 60);
  ctx.strokeStyle = accent;
  ctx.strokeRect(-18, -18, 60, 60);
  ctx.restore();

  // Brand name
  const cleanShop = (shopSettings.shopName || 'LM SHOES').trim().toUpperCase();
  const words = cleanShop.split(/\s+/);
  const primary = words.length >= 2 && cleanShop.length <= 18 ? words[0] : cleanShop;
  const secondaryText =
    words.length >= 2 && cleanShop.length <= 18
      ? words.slice(1).join(' ')
      : (shopSettings.tagline || 'FOOTWEAR & DISTRIBUTION').toUpperCase();

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.font = `800 ${Math.round(w * 0.068)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(primary, w * 0.5, h * 0.67);

  if (cfg.showSubBrand && secondaryText) {
    ctx.fillStyle = 'rgba(255,255,255,0.82)';
    ctx.font = `600 ${Math.round(w * 0.025)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(secondaryText.split('').join(' '), w * 0.5, h * 0.76);
  }
  ctx.restore();
}

function drawCardBackToCanvas(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  staff: Pick<StaffMember, 'name' | 'designation' | 'phone' | 'email' | 'address'>,
  shopSettings: ShopSettings,
  cfg: BusinessCardStudioConfig
) {
  const accent = cfg.accentColor || '#00D2FF';
  const secondary = cfg.secondaryAccentColor || '#0062E6';

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);

  // Right curved gradient wave
  const waveGrad = ctx.createLinearGradient(w * 0.65, h, w, 0);
  waveGrad.addColorStop(0, secondary);
  waveGrad.addColorStop(0.55, '#008CFF');
  waveGrad.addColorStop(1, accent);

  if (cfg.templateId === 'minimal-slate') {
    ctx.fillStyle = waveGrad;
    ctx.fillRect(w - 28, 0, 28, h);
  } else {
    ctx.fillStyle = waveGrad;
    ctx.beginPath();
    ctx.moveTo(w * 0.697, 0);
    ctx.bezierCurveTo(w * 0.76, h * 0.28, w * 0.87, h * 0.57, w * 0.686, h);
    ctx.lineTo(w, h);
    ctx.lineTo(w, 0);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(w * 0.82, 0);
    ctx.bezierCurveTo(w * 0.89, h * 0.3, w * 0.81, h * 0.72, w * 0.92, h);
    ctx.lineTo(w, h);
    ctx.lineTo(w, 0);
    ctx.closePath();
    ctx.fill();
  }

  // Left text content
  const leftPad = w * 0.075;
  const [line1, line2] = splitNameLines(staff.name);

  ctx.fillStyle = '#071B34';
  ctx.textAlign = 'left';
  ctx.font = `800 ${Math.round(w * 0.056)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(line1, leftPad, h * 0.23, w * 0.58);
  if (line2) {
    ctx.fillText(line2, leftPad, h * 0.345, w * 0.58);
  }

  const desigY = line2 ? h * 0.43 : h * 0.33;
  ctx.fillStyle = secondary === '#0062E6' ? '#0077B6' : secondary;
  ctx.font = `700 ${Math.round(w * 0.028)}px "Plus Jakarta Sans", sans-serif`;
  ctx.fillText(
    (staff.designation || 'SALES EXECUTIVE').toUpperCase(),
    leftPad,
    desigY,
    w * 0.58
  );

  // Divider line
  const divY = desigY + h * 0.055;
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(leftPad, divY);
  ctx.lineTo(w * 0.62, divY);
  ctx.stroke();

  // Contact lines
  const rows: string[] = [];
  rows.push(`Tel:  ${staff.phone || shopSettings.phone || '+880 1700-000000'}`);
  if (cfg.showWebsite && shopSettings.website) {
    rows.push(`Web:  ${shopSettings.website.replace(/^https?:\/\//i, '').replace(/\/$/, '')}`);
  } else if (cfg.showEmail && (staff.email || shopSettings.email)) {
    rows.push(`Mail: ${staff.email || shopSettings.email}`);
  }
  if (cfg.showAddress && (staff.address || shopSettings.address)) {
    rows.push(`Addr: ${(staff.address || shopSettings.address).trim()}`);
  }

  ctx.fillStyle = '#1E293B';
  ctx.font = `500 ${Math.round(w * 0.027)}px "Plus Jakarta Sans", sans-serif`;
  rows.forEach((txt, idx) => {
    ctx.fillText(txt, leftPad, divY + h * 0.135 + idx * (h * 0.115), w * 0.56);
  });

  ctx.restore();
}

export function downloadBusinessCardPng(
  staff: Pick<StaffMember, 'name' | 'designation' | 'phone' | 'email' | 'address'>,
  shopSettings: ShopSettings,
  configOverride?: BusinessCardStudioConfig | null
) {
  const cfg: BusinessCardStudioConfig = {
    ...DEFAULT_CLIENT_BUSINESS_CARD_CONFIG,
    ...(shopSettings.businessCardConfig || {}),
    ...(configOverride || {}),
  };
  const cardW = 1050;
  const cardH = 600;
  const pad = 64;
  const gap = 48;

  const master = document.createElement('canvas');
  master.width = cardW * 2 + gap + pad * 2;
  master.height = cardH + pad * 2 + 50;
  const ctx = master.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, master.width, master.height);

  // Front canvas
  const fCanvas = document.createElement('canvas');
  fCanvas.width = cardW;
  fCanvas.height = cardH;
  const fCtx = fCanvas.getContext('2d');
  if (fCtx) {
    drawCardFrontToCanvas(fCtx, cardW, cardH, shopSettings, cfg);
    ctx.drawImage(fCanvas, pad, pad);
  }

  // Back canvas
  const bCanvas = document.createElement('canvas');
  bCanvas.width = cardW;
  bCanvas.height = cardH;
  const bCtx = bCanvas.getContext('2d');
  if (bCtx) {
    drawCardBackToCanvas(bCtx, cardW, cardH, staff, shopSettings, cfg);
    ctx.drawImage(bCanvas, pad + cardW + gap, pad);
  }

  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FRONT SIDE', pad + cardW / 2, pad + cardH + 42);
  ctx.fillText('BACK SIDE', pad + cardW + gap + cardW / 2, pad + cardH + 42);

  const safeSlug =
    (staff.name || 'staff').toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'staff';
  const a = document.createElement('a');
  a.href = master.toDataURL('image/png');
  a.download = `business-card-${safeSlug}.png`;
  a.click();
}

export function downloadBusinessCardPdf(
  staff: Pick<StaffMember, 'name' | 'designation' | 'phone' | 'email' | 'address'>,
  shopSettings: ShopSettings,
  configOverride?: BusinessCardStudioConfig | null
) {
  const cfg: BusinessCardStudioConfig = {
    ...DEFAULT_CLIENT_BUSINESS_CARD_CONFIG,
    ...(shopSettings.businessCardConfig || {}),
    ...(configOverride || {}),
  };

  // Standard 3.5in x 2in = 252pt x 144pt
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: [252, 144],
  });

  const w = 252;
  const h = 144;
  const [br, bg, bb] = hexToRgb(cfg.frontBgColor || '#071B34');
  const [ar, ag, ab] = hexToRgb(cfg.accentColor || '#00D2FF');
  const [sr, sg, sb] = hexToRgb(cfg.secondaryAccentColor || '#0062E6');

  // PAGE 1: FRONT SIDE
  doc.setFillColor(br, bg, bb);
  doc.rect(0, 0, w, h, 'F');

  doc.setDrawColor(ar, ag, ab);
  doc.setLineWidth(0.5);
  for (let i = 0; i < 6; i++) {
    doc.line(0, 6 + i * 4, 52 - i * 4, 24 - i * 2);
    doc.line(w, h - 6 - i * 4, w - 52 + i * 4, h - 24 + i * 2);
  }

  // Emblem diamond
  doc.setDrawColor(255, 255, 255);
  doc.setLineWidth(1.5);
  doc.line(w / 2, 30, w / 2 + 12, 42);
  doc.line(w / 2 + 12, 42, w / 2, 54);
  doc.line(w / 2, 54, w / 2 - 12, 42);
  doc.line(w / 2 - 12, 42, w / 2, 30);

  doc.setDrawColor(ar, ag, ab);
  doc.line(w / 2 + 4, 34, w / 2 + 16, 46);
  doc.line(w / 2 + 16, 46, w / 2 + 4, 58);
  doc.line(w / 2 + 4, 58, w / 2 - 8, 46);
  doc.line(w / 2 - 8, 46, w / 2 + 4, 34);

  const cleanShop = (shopSettings.shopName || 'LM SHOES').trim().toUpperCase();
  const words = cleanShop.split(/\s+/);
  const primary = words.length >= 2 && cleanShop.length <= 18 ? words[0] : cleanShop;
  const secondaryText =
    words.length >= 2 && cleanShop.length <= 18
      ? words.slice(1).join(' ')
      : (shopSettings.tagline || 'FOOTWEAR & DISTRIBUTION').toUpperCase();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(255, 255, 255);
  doc.text(primary, w / 2, 92, { align: 'center' });

  if (cfg.showSubBrand && secondaryText) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(210, 225, 245);
    doc.text(secondaryText, w / 2, 104, { align: 'center' });
  }

  // PAGE 2: BACK SIDE
  doc.addPage([252, 144], 'landscape');
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, w, h, 'F');

  // Right Accent Band
  doc.setFillColor(sr, sg, sb);
  doc.triangle(w * 0.72, 0, w, 0, w, h, 'F');
  doc.triangle(w * 0.72, 0, w * 0.78, h, w, h, 'F');
  doc.setFillColor(ar, ag, ab);
  doc.triangle(w * 0.84, 0, w, 0, w, h, 'F');

  const [line1, line2] = splitNameLines(staff.name);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(7, 27, 52);
  doc.text(line1, 18, 30);
  if (line2) {
    doc.text(line2, 18, 44);
  }

  const desigY = line2 ? 56 : 44;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(sr, sg, sb);
  doc.text((staff.designation || 'SALES EXECUTIVE').toUpperCase(), 18, desigY);

  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.5);
  doc.line(18, desigY + 6, 152, desigY + 6);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(30, 41, 59);
  let ry = desigY + 20;
  doc.text(`Tel: ${staff.phone || shopSettings.phone || '+880 1700-000000'}`, 18, ry);
  ry += 14;
  const webMail =
    cfg.showWebsite && shopSettings.website
      ? shopSettings.website.replace(/^https?:\/\//i, '').replace(/\/$/, '')
      : cfg.showEmail && (staff.email || shopSettings.email)
        ? staff.email || shopSettings.email
        : '';
  if (webMail) {
    doc.text(webMail, 18, ry, { maxWidth: 140 });
    ry += 14;
  }
  const addr = (staff.address || shopSettings.address || '').trim();
  if (cfg.showAddress && addr) {
    doc.text(addr, 18, ry, { maxWidth: 140 });
  }

  const safeSlug =
    (staff.name || 'staff').toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'staff';
  doc.save(`business-card-${safeSlug}.pdf`);
}
