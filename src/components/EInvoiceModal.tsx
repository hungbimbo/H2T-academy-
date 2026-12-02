import React, { useMemo } from 'react';
import { Download, Printer, ShieldCheck, X } from 'lucide-react';
import { Transaction } from '../types';
import {
  downloadTextFile,
  formatDateOnlyVN,
  formatVND,
  generateQRMatrix,
  getPaymentMethodLabel,
} from '../utils/format';
import { H2TLogo } from './H2TLogo';

interface EInvoiceModalProps {
  transaction: Transaction;
  onClose: () => void;
}

export const EInvoiceModal: React.FC<EInvoiceModalProps> = ({
  transaction,
  onClose,
}) => {
  const invoice = transaction.eInvoice;
  if (!invoice) return null;

  const qrMatrix = useMemo(
    () =>
      generateQRMatrix(
        `${invoice.invoiceSerial}-${invoice.invoiceNumber}-${invoice.taxAuthorityCode}`
      ),
    [invoice.invoiceSerial, invoice.invoiceNumber, invoice.taxAuthorityCode]
  );

  const handleDownloadXML = () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<HDon>
  <DLHDon>
    <TTChung>
      <PBan>2.0.1</PBan>
      <THDon>HÓA ĐƠN GIÁ TRỊ GIA TĂNG</THDon>
      <KHMSHDon>1</KHMSHDon>
      <KHHDon>${invoice.invoiceSerial}</KHHDon>
      <SHDon>${invoice.invoiceNumber}</SHDon>
      <NLap>${invoice.issuedAt.slice(0, 10)}</NLap>
      <DVTTe>VND</DVTTe>
      <HTTToan>${getPaymentMethodLabel(transaction.paymentMethod)}</HTTToan>
      <MCCQT>${invoice.taxAuthorityCode}</MCCQT>
    </TTChung>
    <NDHDon>
      <NBan>
        <Ten>CÔNG TY CỔ PHẦN GIÁO DỤC H2T</Ten>
        <MST>0318492011</MST>
        <DChi>Tầng 12, 65 Lê Lợi, Quận 1, TP. Hồ Chí Minh</DChi>
      </NBan>
      <NMua>
        <Ten>${invoice.companyName}</Ten>
        <MST>${invoice.taxCode}</MST>
        <DChi>${invoice.address}</DChi>
        <DCTDTu>${invoice.email}</DCTDTu>
      </NMua>
      <DSHHDVu>
        <HHDVu>
          <STT>1</STT>
          <THHDVu>Khóa học trực tuyến: ${transaction.courseTitle}</THHDVu>
          <DVTinh>Khóa</DVTinh>
          <SLuong>1</SLuong>
          <DGia>${transaction.subtotalVND - transaction.discountVND}</DGia>
          <ThTien>${transaction.subtotalVND - transaction.discountVND}</ThTien>
          <TSuat>${transaction.vatRate}%</TSuat>
        </HHDVu>
      </DSHHDVu>
      <TToan>
        <TgTCThue>${transaction.subtotalVND - transaction.discountVND}</TgTCThue>
        <TgTThue>${transaction.vatAmountVND}</TgTThue>
        <TgTTTBSo>${transaction.totalVND}</TgTTTBSo>
      </TToan>
    </NDHDon>
  </DLHDon>
</HDon>`;
    downloadTextFile(
      `HDDT_${invoice.invoiceSerial}_${invoice.invoiceNumber}.xml`,
      xml,
      'application/xml;charset=utf-8'
    );
  };

  const netBeforeTax = transaction.subtotalVND - transaction.discountVND;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 dark:bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="einvoice-title"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-3xl w-full max-h-[92vh] overflow-y-auto">
        {/* Toolbar */}
        <div className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-800 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Hóa đơn điện tử chuẩn Nghị định 123/2020/NĐ-CP
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadXML}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tải XML</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[36px] bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>In / Lưu PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hóa đơn"
              className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Document */}
        <div id="printable-einvoice" className="p-6 sm:p-8 space-y-6 text-slate-900 dark:text-slate-100 text-sm">
          {/* Header */}
          <div className="flex flex-col sm:flex-row justify-between gap-4 border-b border-slate-300 dark:border-slate-700 pb-5">
            <div className="flex items-start gap-3.5">
              <H2TLogo size="md" className="mt-0.5" />
              <div className="space-y-1">
                <p className="font-display font-bold text-base text-slate-900 dark:text-white">
                  CÔNG TY CỔ PHẦN GIÁO DỤC H2T
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Mã số thuế: <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">0318492011</span>
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Địa chỉ: Tầng 12, 65 Lê Lợi, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Email: ketoan@h2t.edu.vn · Điện thoại: (028) 3822 9900
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 shrink-0">
              <div className="text-right space-y-1 text-xs">
                <p>
                  Ký hiệu: <span className="font-mono font-semibold">{invoice.invoiceSerial}</span>
                </p>
                <p>
                  Số hóa đơn: <span className="font-mono font-bold text-red-700 dark:text-red-400 text-sm">{invoice.invoiceNumber}</span>
                </p>
                <p>Ngày lập: {formatDateOnlyVN(invoice.issuedAt)}</p>
              </div>
              <svg
                viewBox="0 0 21 21"
                className="w-16 h-16 border border-slate-200 p-1 bg-white shrink-0"
                aria-label="Mã QR tra cứu hóa đơn"
              >
                {qrMatrix.map((row, r) =>
                  row.map(
                    (cell, c) =>
                      cell && (
                        <rect
                          key={`${r}-${c}`}
                          x={c}
                          y={r}
                          width={1}
                          height={1}
                          fill="#0F172A"
                        />
                      )
                  )
                )}
              </svg>
            </div>
          </div>

          <div className="text-center space-y-1">
            <h2 id="einvoice-title" className="font-display text-xl font-bold tracking-tight">
              HÓA ĐƠN GIÁ TRỊ GIA TĂNG
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              (Hóa đơn điện tử có mã của Cơ quan Thuế: <span className="font-mono text-slate-800 dark:text-slate-200">{invoice.taxAuthorityCode}</span>)
            </p>
          </div>

          {/* Buyer Information */}
          <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-4 space-y-1.5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <p>
                <span className="text-slate-500 dark:text-slate-400">Đơn vị mua hàng:</span>{' '}
                <strong className="text-slate-900 dark:text-slate-100">{invoice.companyName}</strong>
              </p>
              <p>
                <span className="text-slate-500 dark:text-slate-400">Mã số thuế:</span>{' '}
                <strong className="font-mono text-slate-900 dark:text-slate-100">{invoice.taxCode}</strong>
              </p>
            </div>
            <p>
              <span className="text-slate-500 dark:text-slate-400">Địa chỉ:</span> {invoice.address}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <p>
                <span className="text-slate-500 dark:text-slate-400">Hình thức thanh toán:</span>{' '}
                {getPaymentMethodLabel(transaction.paymentMethod)}
              </p>
              <p>
                <span className="text-slate-500 dark:text-slate-400">Mã đơn hàng:</span>{' '}
                <span className="font-mono">{transaction.orderCode}</span>
              </p>
            </div>
          </div>

          {/* Line Items Table */}
          <div className="overflow-x-auto border border-slate-300 dark:border-slate-700 rounded-lg">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 border-b border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200">
                  <th className="py-2.5 px-3 font-semibold w-10 text-center">STT</th>
                  <th className="py-2.5 px-3 font-semibold">Tên hàng hóa, dịch vụ</th>
                  <th className="py-2.5 px-3 font-semibold text-center">ĐVT</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Số lượng</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Đơn giá</th>
                  <th className="py-2.5 px-3 font-semibold text-right">Thành tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                <tr>
                  <td className="py-3 px-3 text-center font-mono">1</td>
                  <td className="py-3 px-3 font-medium text-slate-900 dark:text-slate-100">
                    Quyền truy cập khóa học trực tuyến bảo mật: {transaction.courseTitle}
                  </td>
                  <td className="py-3 px-3 text-center">Khóa</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">1</td>
                  <td className="py-3 px-3 text-right font-mono tabular-nums">
                    {formatVND(netBeforeTax)}
                  </td>
                  <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums">
                    {formatVND(netBeforeTax)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="flex justify-end">
            <div className="w-full sm:w-80 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Cộng tiền hàng (chưa thuế):</span>
                <span className="font-mono font-medium tabular-nums">
                  {formatVND(netBeforeTax)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600 dark:text-slate-400">Thuế suất GTGT ({transaction.vatRate}%):</span>
                <span className="font-mono font-medium tabular-nums">
                  {formatVND(transaction.vatAmountVND)}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-300 dark:border-slate-700 text-sm font-bold text-slate-900 dark:text-white">
                <span>Tổng tiền thanh toán:</span>
                <span className="font-mono tabular-nums">{formatVND(transaction.totalVND)}</span>
              </div>
            </div>
          </div>

          {/* Digital Signature Stamp */}
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row justify-between gap-4 text-xs">
            <div className="text-slate-500 dark:text-slate-400">
              <p className="font-semibold text-slate-700 dark:text-slate-300">Người mua hàng</p>
              <p className="mt-1">{transaction.buyerName}</p>
            </div>
            <div className="border border-emerald-700 dark:border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/40 rounded-lg px-4 py-3 text-emerald-900 dark:text-emerald-200 max-w-xs">
              <div className="flex items-center gap-1.5 font-semibold">
                <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                <span>Chữ ký số hợp lệ</span>
              </div>
              <p className="mt-1 text-[11px]">
                Ký bởi: CÔNG TY CỔ PHẦN GIÁO DỤC H2T
              </p>
              <p className="text-[11px] font-mono">
                Ngày ký: {formatDateOnlyVN(invoice.issuedAt)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
