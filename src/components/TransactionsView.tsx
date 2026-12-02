import React, { useMemo, useState } from 'react';
import { Download, FileText, Search } from 'lucide-react';
import { Member, PaymentMethod, Transaction } from '../types';
import {
  downloadTextFile,
  formatDateTimeVN,
  formatVND,
  getPaymentMethodLabel,
} from '../utils/format';

interface TransactionsViewProps {
  currentUser: Member;
  transactions: Transaction[];
  onViewEInvoice: (tx: Transaction) => void;
  onIssueLateInvoice: (txId: string, taxCode: string, companyName: string, address: string) => void;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  currentUser,
  transactions,
  onViewEInvoice,
  onIssueLateInvoice,
}) => {
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<'all' | PaymentMethod>('all');
  const [invoiceFilter, setInvoiceFilter] = useState<'all' | 'issued' | 'none'>('all');
  const [lateInvoiceTx, setLateInvoiceTx] = useState<Transaction | null>(null);
  const [mst, setMst] = useState('0316928471');
  const [compName, setCompName] = useState('Công ty TNHH Giải pháp Số');
  const [compAddr, setCompAddr] = useState('Quận 1, TP. Hồ Chí Minh');

  const visibleTransactions = useMemo(() => {
    const base =
      currentUser.role === 'admin'
        ? transactions
        : transactions.filter((t) => t.buyerId === currentUser.id);

    return base.filter((t) => {
      const q = search.trim().toLowerCase();
      const matchesQ =
        !q ||
        t.orderCode.toLowerCase().includes(q) ||
        t.courseTitle.toLowerCase().includes(q) ||
        t.buyerName.toLowerCase().includes(q) ||
        t.buyerEmail.toLowerCase().includes(q);
      const matchesMethod =
        methodFilter === 'all' || t.paymentMethod === methodFilter;
      const matchesInv =
        invoiceFilter === 'all' ||
        (invoiceFilter === 'issued' && Boolean(t.eInvoice)) ||
        (invoiceFilter === 'none' && !t.eInvoice);
      return matchesQ && matchesMethod && matchesInv;
    });
  }, [transactions, currentUser, search, methodFilter, invoiceFilter]);

  const totalSpent = useMemo(
    () => visibleTransactions.reduce((s, t) => s + t.totalVND, 0),
    [visibleTransactions]
  );
  const totalVat = useMemo(
    () => visibleTransactions.reduce((s, t) => s + t.vatAmountVND, 0),
    [visibleTransactions]
  );

  const handleExportCSV = () => {
    const header =
      'MaDonHang,NgayTao,KhachHang,Email,KhoaHoc,PhuongThuc,TienHang,ThueVAT,TongThanhToan,SoHoaDon\n';
    const rows = visibleTransactions
      .map((t) =>
        [
          t.orderCode,
          formatDateTimeVN(t.createdAt),
          `"${t.buyerName}"`,
          t.buyerEmail,
          `"${t.courseTitle}"`,
          getPaymentMethodLabel(t.paymentMethod),
          t.subtotalVND - t.discountVND,
          t.vatAmountVND,
          t.totalVND,
          t.eInvoice?.invoiceNumber || 'ChuaXuat',
        ].join(',')
      )
      .join('\n');
    downloadTextFile('lich_su_giao_dich.csv', '\uFEFF' + header + rows, 'text/csv;charset=utf-8');
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 pb-24 md:pb-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {currentUser.role === 'admin'
              ? 'Toàn bộ giao dịch hệ thống'
              : `Lịch sử giao dịch cá nhân · ${currentUser.name}`}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1">
            Tra cứu Lịch sử Giao dịch & Hóa đơn Điện tử
          </h1>
        </div>
        <button
          type="button"
          onClick={handleExportCSV}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[40px] bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold rounded-lg cursor-pointer whitespace-nowrap"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          <span>Xuất CSV đối soát</span>
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Số giao dịch khớp bộ lọc</p>
          <p className="font-mono text-xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {visibleTransactions.length} đơn
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tổng giá trị giao dịch</p>
          <p className="font-mono text-xl font-bold text-blue-700 dark:text-blue-400 mt-1 tabular-nums">
            {formatVND(totalSpent)}
          </p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Tổng thuế GTGT (VAT)</p>
          <p className="font-mono text-xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {formatVND(totalVat)}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm theo mã đơn (H2T-...), khóa học, email..."
            aria-label="Tìm kiếm giao dịch"
            className="w-full pl-9 pr-3 py-2 min-h-[40px] bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-blue-700 dark:focus:border-blue-500"
          />
        </div>

        <select
          aria-label="Lọc theo phương thức thanh toán"
          value={methodFilter}
          onChange={(e) => setMethodFilter(e.target.value as 'all' | PaymentMethod)}
          className="px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-100"
        >
          <option value="all">Tất cả kênh thanh toán</option>
          <option value="vietqr">QR Code (VietQR)</option>
          <option value="momo">Ví MoMo</option>
          <option value="zalopay">Ví ZaloPay</option>
          <option value="viettel_pay">Viettel Money</option>
          <option value="internet_banking">Internet Banking</option>
        </select>

        <select
          aria-label="Lọc theo trạng thái hóa đơn điện tử"
          value={invoiceFilter}
          onChange={(e) => setInvoiceFilter(e.target.value as 'all' | 'issued' | 'none')}
          className="px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-800 dark:text-slate-100"
        >
          <option value="all">Tất cả hóa đơn</option>
          <option value="issued">Đã xuất HĐĐT VAT</option>
          <option value="none">Chưa xuất HĐĐT</option>
        </select>
      </div>

      {/* Transactions Table */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {visibleTransactions.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            Không có giao dịch nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  <th className="py-3 px-4 font-semibold">Mã đơn / Thời gian</th>
                  <th className="py-3 px-4 font-semibold">Khóa học</th>
                  <th className="py-3 px-4 font-semibold">Kênh thanh toán</th>
                  <th className="py-3 px-4 font-semibold text-right">VAT</th>
                  <th className="py-3 px-4 font-semibold text-right">Tổng tiền</th>
                  <th className="py-3 px-4 font-semibold text-right">Hóa đơn điện tử</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {visibleTransactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50">
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <p className="font-mono font-semibold text-slate-900 dark:text-slate-100">{tx.orderCode}</p>
                      <p className="text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                        {formatDateTimeVN(tx.createdAt)} ·{' '}
                        <span
                          className={
                            tx.status === 'completed'
                              ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                              : tx.status === 'pending'
                                ? 'text-amber-700 dark:text-amber-400 font-medium'
                                : 'text-slate-500 dark:text-slate-400'
                          }
                        >
                          {tx.status === 'completed'
                            ? 'Hoàn tất'
                            : tx.status === 'pending'
                              ? 'Chờ đối soát'
                              : 'Đã hoàn tiền'}
                        </span>
                      </p>
                    </td>
                    <td className="py-3.5 px-4 max-w-[260px]">
                      <p className="font-medium text-slate-900 dark:text-slate-100 truncate">{tx.courseTitle}</p>
                      <p className="text-slate-500 dark:text-slate-400 truncate">{tx.buyerName} · {tx.buyerEmail}</p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap text-slate-700 dark:text-slate-300">
                      <p className="font-medium">{getPaymentMethodLabel(tx.paymentMethod)}</p>
                      {tx.bankSelected && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{tx.bankSelected}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {formatVND(tx.vatAmountVND)} ({tx.vatRate}%)
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-900 dark:text-white tabular-nums whitespace-nowrap">
                      {formatVND(tx.totalVND)}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {tx.eInvoice ? (
                        <button
                          type="button"
                          onClick={() => onViewEInvoice(tx)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-blue-800 dark:text-blue-300 font-semibold rounded-md cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                          <span className="font-mono">Số {tx.eInvoice.invoiceNumber}</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setLateInvoiceTx(tx)}
                          className="text-slate-600 dark:text-slate-400 hover:text-blue-700 dark:hover:text-blue-400 underline font-medium cursor-pointer"
                        >
                          Xuất bổ sung HĐĐT
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Late E-Invoice Request Modal */}
      {lateInvoiceTx && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 dark:bg-black/75 backdrop-blur-[2px] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              onIssueLateInvoice(lateInvoiceTx.id, mst, compName, compAddr);
              setLateInvoiceTx(null);
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Xuất hóa đơn điện tử cho đơn {lateInvoiceTx.orderCode}
            </h2>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Mã số thuế</label>
                <input
                  type="text"
                  required
                  value={mst}
                  onChange={(e) => setMst(e.target.value)}
                  className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Tên đơn vị</label>
                <input
                  type="text"
                  required
                  value={compName}
                  onChange={(e) => setCompName(e.target.value)}
                  className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">Địa chỉ</label>
                <input
                  type="text"
                  required
                  value={compAddr}
                  onChange={(e) => setCompAddr(e.target.value)}
                  className="w-full px-3 py-2 min-h-[40px] bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setLateInvoiceTx(null)}
                className="px-4 py-2 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-xs font-semibold rounded-lg cursor-pointer"
              >
                Phát hành hóa đơn
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
