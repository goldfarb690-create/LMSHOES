import { jsPDF } from 'jspdf';
import type {
  InvoiceStudioConfig,
  MemoSnapshot,
  SaleQuotation,
  ShopSettings,
} from '../types';

function hexToRgb(hex: string): [number, number, number] {
  const clean = /^#([0-9A-Fa-f]{6})$/.exec(hex.trim());
  if (!clean) return [200, 16, 46];
  const intVal = parseInt(clean[1], 16);
  return [(intVal >> 16) & 255, (intVal >> 8) & 255, intVal & 255];
}

export function downloadMemoPdf(
  snapshot: MemoSnapshot,
  liveSettings?: ShopSettings | null,
  overrideConfig?: InvoiceStudioConfig | null
) {
  const cfg: InvoiceStudioConfig = {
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
    ...(liveSettings?.invoiceConfig || {}),
    ...(overrideConfig || {}),
  };

  const isThermal = cfg.templateId === 'pos-thermal' || cfg.paperSize === 'THERMAL_80';
  const formatOption: string | number[] = isThermal
    ? [226, 680]
    : cfg.paperSize === 'A5'
      ? 'a5'
      : 'a4';

  const doc = new jsPDF({ unit: 'pt', format: formatOption });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const [ar, ag, ab] = hexToRgb(cfg.accentColor);

  const brandName = liveSettings?.shopName || snapshot.seller.brand;
  const proprietorName =
    liveSettings?.proprietorName || snapshot.seller.proprietorName || '';
  const tagline = liveSettings?.tagline || snapshot.seller.tagline;
  const address = liveSettings?.address || snapshot.seller.address;
  const phone = liveSettings?.phone || snapshot.seller.phone;
  const email = liveSettings?.email || snapshot.seller.email;
  const website = liveSettings?.website || snapshot.seller.website || '';
  const footerNote =
    liveSettings?.memoFooterNote ||
    snapshot.seller.footerNote ||
    `This is a computer-generated official memo from ${brandName}. Thank you for your business.`;

  const safeSlug =
    brandName.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '') || 'MEMO';

  // ================= THERMAL 80MM RECEIPT PDF =================
  if (isThermal) {
    const m = 14;
    let y = 26;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(24, 24, 27);
    doc.text(brandName.toUpperCase(), pageWidth / 2, y, { align: 'center' });
    y += 12;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(90, 90, 98);
    if (cfg.showTagline && tagline) {
      doc.text(tagline, pageWidth / 2, y, { align: 'center', maxWidth: pageWidth - m * 2 });
      y += 10;
    }
    if (cfg.showProprietor && proprietorName) {
      doc.text(`Prop: ${proprietorName}`, pageWidth / 2, y, { align: 'center' });
      y += 10;
    }
    if (address) {
      doc.text(address, pageWidth / 2, y, { align: 'center', maxWidth: pageWidth - m * 2 });
      y += 12;
    }
    if (phone) {
      doc.text(phone, pageWidth / 2, y, { align: 'center' });
      y += 12;
    }

    doc.setFillColor(ar, ag, ab);
    doc.rect(m, y, pageWidth - m * 2, 16, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(255, 255, 255);
    doc.text(cfg.invoiceHeading, pageWidth / 2, y + 11, { align: 'center' });
    y += 26;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(24, 24, 27);
    doc.text(`Memo: ${snapshot.memoNumber}`, m, y);
    y += 11;
    doc.text(`Order: ${snapshot.orderNumber}`, m, y);
    y += 11;
    doc.text(`Date: ${new Date(snapshot.issuedAt).toLocaleDateString()}`, m, y);
    y += 11;
    doc.text(`Buyer: ${snapshot.buyer.name}`, m, y, { maxWidth: pageWidth - m * 2 });
    y += 14;

    doc.setDrawColor(180, 180, 188);
    doc.line(m, y, pageWidth - m, y);
    y += 12;

    for (const item of snapshot.items) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      const sizeTag =
        item.size && item.size !== '—' && item.size.toUpperCase() !== 'CARTON'
          ? ` (${item.size})`
          : '';
      doc.text(`${item.productTitle}${sizeTag}`, m, y, { maxWidth: pageWidth - m * 2 - 48 });
      doc.text(item.lineTotal.toLocaleString('en-US'), pageWidth - m, y, { align: 'right' });
      y += 10;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(100, 100, 110);
      doc.text(
        `${item.quantity} x ${item.unitPrice.toLocaleString('en-US')} | ${item.sku}`,
        m,
        y
      );
      doc.setTextColor(24, 24, 27);
      y += 12;
    }

    doc.line(m, y, pageWidth - m, y);
    y += 12;
    doc.setFontSize(8.5);
    doc.text('Subtotal', m, y);
    doc.text(`BDT ${snapshot.subtotal.toLocaleString('en-US')}`, pageWidth - m, y, {
      align: 'right',
    });
    y += 12;
    if (snapshot.discountAmount > 0) {
      doc.text('Discount', m, y);
      doc.text(`- BDT ${snapshot.discountAmount.toLocaleString('en-US')}`, pageWidth - m, y, {
        align: 'right',
      });
      y += 12;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(ar, ag, ab);
    doc.text('TOTAL', m, y);
    doc.text(`BDT ${snapshot.totalAmount.toLocaleString('en-US')}`, pageWidth - m, y, {
      align: 'right',
    });
    y += 14;
    if ((snapshot.dueAmount ?? 0) > 0 || (snapshot.previousDue ?? 0) > 0) {
      const prevDue = snapshot.previousDue ?? 0;
      const paidVal = snapshot.cashPaidNow ?? snapshot.paidAmount ?? 0;
      const payableWithPrev =
        snapshot.totalPayableWithPrevious ?? snapshot.totalAmount + prevDue;
      const totalDueVal =
        prevDue > 0
          ? snapshot.totalDueWithPrevious ?? Math.max(0, payableWithPrev - paidVal)
          : snapshot.dueAmount ?? 0;

      if (prevDue > 0) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor(180, 83, 9);
        doc.text('Previous Due', m, y);
        doc.text(`+ BDT ${prevDue.toLocaleString('en-US')}`, pageWidth - m, y, {
          align: 'right',
        });
        y += 12;
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(24, 24, 27);
        doc.text('Total Payable', m, y);
        doc.text(`BDT ${payableWithPrev.toLocaleString('en-US')}`, pageWidth - m, y, {
          align: 'right',
        });
        y += 12;
      }

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(21, 128, 61);
      doc.text('Paid', m, y);
      doc.text(`BDT ${paidVal.toLocaleString('en-US')}`, pageWidth - m, y, {
        align: 'right',
      });
      y += 12;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(225, 29, 72);
      doc.text(prevDue > 0 ? 'Total Balance Due' : 'Due', m, y);
      doc.text(`BDT ${totalDueVal.toLocaleString('en-US')}`, pageWidth - m, y, {
        align: 'right',
      });
      y += 14;
    } else {
      y += 4;
    }

    if (cfg.showSignature) {
      y += 14;
      doc.setDrawColor(140, 140, 150);
      doc.line(pageWidth - m - 85, y, pageWidth - m, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(90, 90, 98);
      doc.text(cfg.signatureLabel, pageWidth - m - 42, y + 9, { align: 'center' });
      y += 18;
    }

    if (cfg.showFooterNote && footerNote) {
      doc.setFontSize(7);
      doc.setTextColor(120, 120, 130);
      doc.text(footerNote, pageWidth / 2, y + 8, {
        align: 'center',
        maxWidth: pageWidth - m * 2,
      });
    }

    doc.save(`${safeSlug}-${snapshot.memoNumber}.pdf`);
    return;
  }

  // ================= A4 / A5 SHEET PDF =================
  const margin = cfg.paperSize === 'A5' ? 28 : 44;
  let y = cfg.paperSize === 'A5' ? 34 : 50;

  // Heritage Double Border
  if (cfg.templateId === 'heritage-stamp') {
    doc.setDrawColor(ar, ag, ab);
    doc.setLineWidth(1.5);
    doc.rect(18, 18, pageWidth - 36, pageHeight - 36);
    doc.setLineWidth(0.5);
    doc.rect(23, 23, pageWidth - 46, pageHeight - 46);
  }

  // Header Variants
  if (cfg.templateId === 'modern-banner') {
    doc.setFillColor(ar, ag, ab);
    doc.roundedRect(margin, y - 16, pageWidth - margin * 2, 82, 8, 8, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(cfg.paperSize === 'A5' ? 16 : 20);
    doc.setTextColor(255, 255, 255);
    doc.text(brandName, margin + 14, y + 8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(245, 245, 248);
    let offset = 22;
    if (cfg.showTagline && tagline) {
      doc.text(tagline, margin + 14, y + offset);
      offset += 12;
    }
    if (cfg.showProprietor && proprietorName) {
      doc.text(`Proprietor: ${proprietorName}`, margin + 14, y + offset);
      offset += 12;
    }
    if (address) {
      doc.text(address, margin + 14, y + offset, { maxWidth: 250 });
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text(cfg.invoiceHeading, pageWidth - margin - 14, y + 8, { align: 'right' });
    doc.setFontSize(9.5);
    doc.text(snapshot.memoNumber, pageWidth - margin - 14, y + 24, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(
      `Order: ${snapshot.orderNumber}`,
      pageWidth - margin - 14,
      y + 38,
      { align: 'right' }
    );
    y += 86;
  } else {
    // Classic / Minimal / Wholesale / Heritage header
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(cfg.paperSize === 'A5' ? 17 : 22);
    doc.setTextColor(
      cfg.templateId === 'heritage-stamp' ? ar : 24,
      cfg.templateId === 'heritage-stamp' ? ag : 24,
      cfg.templateId === 'heritage-stamp' ? ab : 27
    );
    doc.text(brandName, margin, y);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(113, 113, 122);
    let headerOffset = 15;
    if (cfg.showTagline && tagline) {
      doc.text(tagline, margin, y + headerOffset);
      headerOffset += 13;
    }
    if (cfg.showProprietor && proprietorName) {
      doc.text(`Proprietor: ${proprietorName}`, margin, y + headerOffset);
      headerOffset += 13;
    }
    if (address) {
      doc.text(address, margin, y + headerOffset, { maxWidth: 260 });
      headerOffset += 13;
    }
    const contactLine = [phone, email, website].filter(Boolean).join('  |  ');
    if (contactLine) {
      doc.text(contactLine, margin, y + headerOffset);
    }

    // Memo Meta Right Side
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(cfg.paperSize === 'A5' ? 11 : 13);
    doc.setTextColor(ar, ag, ab);
    doc.text(cfg.invoiceHeading, pageWidth - margin, y, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(24, 24, 27);
    doc.text(snapshot.memoNumber, pageWidth - margin, y + 17, { align: 'right' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(82, 82, 91);
    doc.text(
      snapshot.orderType === 'QUOTATION'
        ? `Rate: ${snapshot.paymentMethod}`
        : `Order: ${snapshot.orderNumber}`,
      pageWidth - margin,
      y + 31,
      { align: 'right' }
    );
    doc.text(
      `Date: ${new Date(snapshot.issuedAt).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })}`,
      pageWidth - margin,
      y + 44,
      { align: 'right' }
    );

    y += Math.max(66, headerOffset + 16);
    doc.setDrawColor(
      cfg.templateId === 'wholesale-ledger' || cfg.templateId === 'heritage-stamp' ? ar : 228,
      cfg.templateId === 'wholesale-ledger' || cfg.templateId === 'heritage-stamp' ? ag : 228,
      cfg.templateId === 'wholesale-ledger' || cfg.templateId === 'heritage-stamp' ? ab : 231
    );
    doc.line(margin, y, pageWidth - margin, y);
    y += 20;
  }

  // Buyer Info Block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(113, 113, 122);
  doc.text(
    snapshot.orderType === 'PURCHASE'
      ? 'SUPPLIER (PURCHASE FROM)'
      : snapshot.orderType === 'QUOTATION'
      ? 'QUOTATION FOR (BUYER / WHOLESALER)'
      : snapshot.orderType === 'WHOLESALE'
      ? 'BILLED TO (WHOLESALE PARTNER)'
      : 'BILLED TO (CUSTOMER)',
    margin,
    y
  );
  doc.text(
    snapshot.orderType === 'PURCHASE'
      ? 'PURCHASE DETAILS'
      : snapshot.orderType === 'QUOTATION'
      ? 'QUOTATION DETAILS'
      : 'ORDER DETAILS',
    pageWidth - margin,
    y,
    { align: 'right' }
  );

  y += 15;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(24, 24, 27);
  doc.text(snapshot.buyer.name, margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(63, 63, 70);
  doc.text(`Phone: ${snapshot.buyer.phone || 'N/A'}`, margin, y + 14);
  doc.text(`Address: ${snapshot.buyer.address || 'N/A'}`, margin, y + 28, { maxWidth: 260 });

  doc.text(`Type: ${snapshot.orderType}`, pageWidth - margin, y, { align: 'right' });
  if (cfg.showPaymentSummary) {
    doc.text(
      snapshot.orderType === 'QUOTATION'
        ? `Pricing: ${snapshot.paymentMethod}`
        : `Payment: ${snapshot.paymentMethod}`,
      pageWidth - margin,
      y + 14,
      {
        align: 'right',
      }
    );
  }
  if (snapshot.createdByAdmin) {
    doc.text(`Prepared by: ${brandName} Admin Desk`, pageWidth - margin, y + 28, {
      align: 'right',
    });
  }

  y += 56;

  // Table Header
  const useColoredTableHead =
    cfg.templateId === 'modern-banner' || cfg.templateId === 'wholesale-ledger';
  doc.setFillColor(
    useColoredTableHead ? ar : 244,
    useColoredTableHead ? ag : 244,
    useColoredTableHead ? ab : 245
  );
  doc.rect(margin, y, pageWidth - margin * 2, 24, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(
    useColoredTableHead ? 255 : 24,
    useColoredTableHead ? 255 : 24,
    useColoredTableHead ? 255 : 27
  );

  const isQuotation = snapshot.orderType === 'QUOTATION';
  const colSizeX = pageWidth - margin - 210;
  const colQtyX = pageWidth - margin - 150;
  const colUnitX = pageWidth - margin - 75;

  doc.text('PRODUCT / SKU', margin + 8, y + 15);
  if (!isQuotation) {
    doc.text('SIZE', colSizeX, y + 15);
  }
  doc.text('QTY', colQtyX, y + 15, { align: 'right' });
  doc.text('UNIT (BDT)', colUnitX, y + 15, { align: 'right' });
  doc.text('TOTAL (BDT)', pageWidth - margin - 8, y + 15, { align: 'right' });

  y += 28;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);

  for (const item of snapshot.items) {
    if (y > pageHeight - 120) {
      doc.addPage();
      y = 50;
    }
    doc.setTextColor(24, 24, 27);
    doc.setFont('helvetica', 'bold');
    doc.text(item.productTitle, margin + 8, y + 10, {
      maxWidth: (isQuotation ? colQtyX : colSizeX) - margin - 20,
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(113, 113, 122);
    doc.text(`${item.sku} · ${item.color}`, margin + 8, y + 22);

    doc.setFontSize(9.5);
    doc.setTextColor(24, 24, 27);
    if (!isQuotation) {
      doc.text(item.size || '—', colSizeX, y + 14);
    }
    doc.text(String(item.quantity), colQtyX, y + 14, { align: 'right' });
    doc.text(item.unitPrice.toLocaleString('en-US'), colUnitX, y + 14, {
      align: 'right',
    });
    doc.setFont('helvetica', 'bold');
    doc.text(item.lineTotal.toLocaleString('en-US'), pageWidth - margin - 8, y + 14, {
      align: 'right',
    });
    doc.setFont('helvetica', 'normal');

    y += 32;
    doc.setDrawColor(244, 244, 245);
    doc.line(margin, y - 2, pageWidth - margin, y - 2);
  }

  y += 16;
  const summaryX = pageWidth - margin - 175;
  doc.setFontSize(9.5);
  doc.setTextColor(82, 82, 91);
  doc.text('Subtotal', summaryX, y);
  doc.text(`BDT ${snapshot.subtotal.toLocaleString('en-US')}`, pageWidth - margin, y, {
    align: 'right',
  });

  if (snapshot.discountAmount > 0) {
    y += 16;
    doc.text('Discount', summaryX, y);
    doc.text(
      `- BDT ${snapshot.discountAmount.toLocaleString('en-US')}`,
      pageWidth - margin,
      y,
      { align: 'right' }
    );
  }

  if ((snapshot.lessAmount ?? 0) > 0) {
    y += 16;
    doc.text('Less', summaryX, y);
    doc.text(
      `- BDT ${(snapshot.lessAmount ?? 0).toLocaleString('en-US')}`,
      pageWidth - margin,
      y,
      { align: 'right' }
    );
  }

  if (snapshot.shippingFee > 0) {
    y += 16;
    doc.text('Shipping Fee', summaryX, y);
    doc.text(
      `BDT ${snapshot.shippingFee.toLocaleString('en-US')}`,
      pageWidth - margin,
      y,
      { align: 'right' }
    );
  }

  y += 12;
  doc.setDrawColor(228, 228, 231);
  doc.line(summaryX, y, pageWidth - margin, y);
  y += 18;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(24, 24, 27);
  doc.text('Grand Total', summaryX, y);
  doc.setTextColor(ar, ag, ab);
  doc.text(`BDT ${snapshot.totalAmount.toLocaleString('en-US')}`, pageWidth - margin, y, {
    align: 'right',
  });

  if ((snapshot.dueAmount ?? 0) > 0 || (snapshot.previousDue ?? 0) > 0) {
    const prevDue = snapshot.previousDue ?? 0;
    const paidVal = snapshot.cashPaidNow ?? snapshot.paidAmount ?? 0;
    const payableWithPrev =
      snapshot.totalPayableWithPrevious ?? snapshot.totalAmount + prevDue;
    const totalDueVal =
      prevDue > 0
        ? snapshot.totalDueWithPrevious ?? Math.max(0, payableWithPrev - paidVal)
        : snapshot.dueAmount ?? 0;

    if (prevDue > 0) {
      y += 16;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(180, 83, 9);
      doc.text('Previous Due', summaryX, y);
      doc.text(`+ BDT ${prevDue.toLocaleString('en-US')}`, pageWidth - margin, y, {
        align: 'right',
      });

      y += 15;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(24, 24, 27);
      doc.text('Total Payable', summaryX, y);
      doc.text(`BDT ${payableWithPrev.toLocaleString('en-US')}`, pageWidth - margin, y, {
        align: 'right',
      });
    }

    y += 16;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(21, 128, 61);
    doc.text('Paid Amount', summaryX, y);
    doc.text(`BDT ${paidVal.toLocaleString('en-US')}`, pageWidth - margin, y, {
      align: 'right',
    });

    y += 15;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(225, 29, 72);
    doc.text(prevDue > 0 ? 'Total Balance Due' : 'Due Amount', summaryX, y);
    doc.text(`BDT ${totalDueVal.toLocaleString('en-US')}`, pageWidth - margin, y, {
      align: 'right',
    });
  }

  if (snapshot.returnSummary) {
    y += 18;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(190, 18, 60);
    doc.text(`Return (${snapshot.returnSummary.totalReturnedQty} pairs)`, summaryX, y);
    doc.text(
      `- BDT ${snapshot.returnSummary.returnedAmount.toLocaleString('en-US')}`,
      pageWidth - margin,
      y,
      { align: 'right' }
    );

    if (snapshot.returnSummary.refundedAmount > 0) {
      y += 15;
      doc.setTextColor(82, 82, 91);
      doc.text('Refunded', summaryX, y);
      doc.text(
        `BDT ${snapshot.returnSummary.refundedAmount.toLocaleString('en-US')}`,
        pageWidth - margin,
        y,
        { align: 'right' }
      );
    }

    y += 16;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(21, 128, 61);
    doc.text('Net Final Total', summaryX, y);
    doc.text(
      `BDT ${snapshot.returnSummary.netTotalAmount.toLocaleString('en-US')}`,
      pageWidth - margin,
      y,
      { align: 'right' }
    );
  }

  // Signature Lines
  if (cfg.showSignature) {
    const sigY = Math.min(pageHeight - 68, y + 52);
    doc.setDrawColor(161, 161, 170);
    doc.line(margin, sigY, margin + 120, sigY);
    doc.line(pageWidth - margin - 130, sigY, pageWidth - margin, sigY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(113, 113, 122);
    doc.text(
      snapshot.orderType === 'PURCHASE' ? 'Supplier Signature' : 'Customer Signature',
      margin + 60,
      sigY + 12,
      { align: 'center' }
    );
    doc.text(cfg.signatureLabel, pageWidth - margin - 65, sigY + 12, { align: 'center' });
  }

  // Footer
  if (cfg.showFooterNote && footerNote) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(161, 161, 170);
    doc.text(footerNote, pageWidth / 2, pageHeight - 36, {
      align: 'center',
      maxWidth: pageWidth - margin * 2,
    });
  }

  doc.save(`${safeSlug}-${snapshot.memoNumber}.pdf`);
}

export function buildQuotationSnapshot(
  quotation: SaleQuotation,
  liveSettings?: ShopSettings | null
): MemoSnapshot {
  const brand = liveSettings?.shopName || 'LM SHOES';
  return {
    memoNumber: quotation.quotationNumber,
    orderNumber: quotation.quotationNumber,
    orderType: 'QUOTATION',
    issuedAt: quotation.createdAt,
    seller: {
      brand,
      proprietorName: liveSettings?.proprietorName || '',
      tagline: liveSettings?.tagline || 'Footwear & Wholesale Distribution',
      address: liveSettings?.address || '',
      phone: liveSettings?.phone || '',
      email: liveSettings?.email || '',
      logoUrl: liveSettings?.logoUrl || '',
      website: liveSettings?.website || '',
      footerNote:
        liveSettings?.memoFooterNote ||
        `This is an official quotation prepared by ${brand}. Stock prices are valid subject to confirmation.`,
    },
    buyer: {
      name: quotation.customerName,
      phone: quotation.customerPhone || 'N/A',
      address: quotation.shippingAddress || 'N/A',
    },
    paymentMethod:
      quotation.saleType === 'RETAIL' ? 'RETAIL RATE' : 'WHOLESALE RATE',
    createdByAdmin: true,
    items: quotation.items.map((it) => ({
      productTitle: it.productTitle,
      sku: it.sku,
      size: '',
      color: it.color || 'Assorted',
      quantity: it.quantity,
      unitPrice: it.unitPrice,
      lineTotal: it.lineTotal,
    })),
    subtotal: quotation.subtotal,
    discountAmount: quotation.discountAmount,
    lessAmount: quotation.lessAmount,
    shippingFee: 0,
    totalAmount: quotation.totalAmount,
    note: quotation.note || undefined,
  };
}

export function downloadQuotationPdf(
  quotation: SaleQuotation,
  liveSettings?: ShopSettings | null
) {
  const snapshot = buildQuotationSnapshot(quotation, liveSettings);
  const baseCfg = liveSettings?.invoiceConfig;
  downloadMemoPdf(snapshot, liveSettings, {
    templateId: baseCfg?.templateId || 'classic-executive',
    accentColor: baseCfg?.accentColor || '#4F46E5',
    invoiceHeading: 'SALE QUOTATION',
    paperSize: baseCfg?.paperSize || 'A4',
    showLogo: baseCfg?.showLogo ?? true,
    showProprietor: baseCfg?.showProprietor ?? true,
    showTagline: baseCfg?.showTagline ?? true,
    showPaymentSummary: baseCfg?.showPaymentSummary ?? true,
    showSignature: baseCfg?.showSignature ?? true,
    signatureLabel: baseCfg?.signatureLabel || 'Authorized Signature',
    showFooterNote: baseCfg?.showFooterNote ?? true,
  });
}
