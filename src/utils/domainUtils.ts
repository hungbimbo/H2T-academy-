import { DomainRecord, SiteSettings } from '../types';

const SECOND_LEVEL_CCTLD_SUFFIXES = new Set([
  'edu.vn',
  'com.vn',
  'net.vn',
  'org.vn',
  'gov.vn',
  'biz.vn',
  'info.vn',
  'co.uk',
  'org.uk',
  'com.au',
  'co.jp',
]);

export function normalizeDomainHostname(raw: string): string {
  let cleaned = raw.trim().toLowerCase();
  cleaned = cleaned.replace(/^https?:\/\//, '');
  cleaned = cleaned.split('/')[0] || '';
  cleaned = cleaned.split('?')[0] || '';
  cleaned = cleaned.split('#')[0] || '';
  cleaned = cleaned.split(':')[0] || '';
  cleaned = cleaned.replace(/\.+$/, '');
  return cleaned;
}

export function isValidDomainHostname(hostname: string): boolean {
  if (!hostname || hostname.length > 253) return false;
  if (hostname.includes('..') || hostname.includes(' ')) return false;
  const labels = hostname.split('.');
  if (labels.length < 2) return false;
  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,24}$/.test(tld)) return false;
  return labels.every(
    (label) =>
      label.length >= 1 &&
      label.length <= 63 &&
      /^[a-z0-9]([a-z0-9-]*[a-z0-9])?$/.test(label)
  );
}

export function isApexDomainHostname(hostname: string): boolean {
  const parts = hostname.split('.');
  if (parts.length <= 2) return true;
  if (parts.length === 3) {
    const suffix = `${parts[1]}.${parts[2]}`;
    return SECOND_LEVEL_CCTLD_SUFFIXES.has(suffix);
  }
  return false;
}

export function buildDomainDnsRecord(
  hostname: string,
  hostingProvider: SiteSettings['hostingProvider'],
  customServerIp: string,
  isPrimary = false
): DomainRecord {
  const isApex = isApexDomainHostname(hostname);
  const parts = hostname.split('.');
  const suffix = parts.length >= 3 ? `${parts[parts.length - 2]}.${parts[parts.length - 1]}` : '';
  const rootLabelCount = SECOND_LEVEL_CCTLD_SUFFIXES.has(suffix) ? 3 : 2;
  const subParts = parts.slice(0, Math.max(0, parts.length - rootLabelCount));
  const dnsHost = isApex ? '@' : subParts.join('.') || 'www';

  const cleanIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(customServerIp.trim())
    ? customServerIp.trim()
    : '76.76.21.21';

  let recordType: 'A' | 'CNAME' = isApex ? 'A' : 'CNAME';
  let dnsTarget = '76.76.21.21';

  if (hostingProvider === 'vercel') {
    recordType = isApex ? 'A' : 'CNAME';
    dnsTarget = isApex ? '76.76.21.21' : 'cname.vercel-dns.com';
  } else if (hostingProvider === 'cloudflare') {
    recordType = 'CNAME';
    dnsTarget = 'cname.vercel-dns.com';
  } else {
    recordType = 'A';
    dnsTarget = cleanIp;
  }

  const randomToken = Math.random().toString(36).slice(2, 10);
  return {
    id: `DOM-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    hostname,
    isPrimary,
    dnsStatus: 'pending',
    sslStatus: 'provisioning',
    recordType,
    dnsHost,
    dnsTarget,
    txtHost: '_h2t-verify',
    txtValue: `h2t-domain-verify=${randomToken}`,
    addedAt: new Date().toISOString(),
  };
}

export async function verifyDomainDnsLookup(domain: DomainRecord): Promise<{
  verified: boolean;
  message: string;
}> {
  if (typeof window === 'undefined' || typeof fetch !== 'function') {
    return {
      verified: false,
      message: 'Không thể kiểm tra DNS trong môi trường này.',
    };
  }

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 5000);
  try {
    const queryType = domain.recordType === 'CNAME' ? 'CNAME' : 'A';
    const res = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(domain.hostname)}&type=${queryType}`,
      { signal: controller.signal }
    );
    if (!res.ok) {
      return {
        verified: false,
        message: 'Chưa truy vấn được bản ghi DNS công khai. Vui lòng thử lại sau ít phút.',
      };
    }
    const data = (await res.json()) as {
      Status?: number;
      Answer?: Array<{ type?: number; data?: string }>;
    };

    const answers = (data.Answer || []).map((a) =>
      String(a.data || '').trim().toLowerCase().replace(/\.+$/, '')
    );
    const expected = domain.dnsTarget.trim().toLowerCase().replace(/\.+$/, '');

    if (answers.some((ans) => ans === expected || ans.includes(expected))) {
      return {
        verified: true,
        message: `Đã phát hiện bản ghi ${queryType} trỏ chính xác về ${domain.dnsTarget}. SSL sẵn sàng kích hoạt.`,
      };
    }

    if (answers.length > 0) {
      return {
        verified: false,
        message: `Tên miền hiện đang trỏ về ${answers[0]} thay vì ${domain.dnsTarget}. Hãy cập nhật lại bản ghi DNS tại nhà cung cấp.`,
      };
    }

    return {
      verified: false,
      message: `Chưa tìm thấy bản ghi ${queryType} (${domain.dnsHost} -> ${domain.dnsTarget}) trên DNS công khai. Lưu ý DNS có thể mất 5–30 phút để cập nhật.`,
    };
  } catch {
    return {
      verified: false,
      message: `Chưa kết nối được máy chủ tra cứu DNS hoặc tên miền chưa cập nhật bản ghi ${domain.recordType} (${domain.dnsTarget}).`,
    };
  } finally {
    window.clearTimeout(timeout);
  }
}
