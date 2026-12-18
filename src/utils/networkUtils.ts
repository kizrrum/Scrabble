// Чистые функции определения LAN-IP и фильтрации сетевых адаптеров.
// Единый источник правды: используются и сервером (server.ts, /api/network-ip),
// и автотестом Test 13 (testRunner.ts).
// Без зависимостей от Node (`os`, `child_process`) — модуль безопасно
// импортируется и в браузерный бандл, и в собранный сервер.
// Тип входа структурно совместим с `os.networkInterfaces()`.

export interface NetworkIface {
  address: string;
  family: string | number;
  internal?: boolean;
}

export type NetworkInterfaces = Record<string, NetworkIface[] | undefined>;

// Виртуальные адаптеры (VPN, WSL/Hyper-V, VirtualBox, Docker, оверлеи) не должны
// попадать в адрес-приглашение: они недостижимы для второго игрока в LAN.
export const VIRTUAL_ADAPTER_RE = /amnezia|vethernet|virtual|loopback|vbox|vmware|wsl|docker|vpn|tailscale|zerotier|локальной/i;

export function isLikelyPhysicalInterface(name: string): boolean {
  return !VIRTUAL_ADAPTER_RE.test(name);
}

// CGNAT-адреса (RFC 6598, 100.64.0.0/10) выдаются Tailscale, ZeroTier и
// операторским NAT. Они достижимы только внутри оверлея и не должны
// предлагаться как адрес игрового сервера.
export function isCarrierGradeNatIp(ip: string): boolean {
  const m = ip.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return false;
  const a = parseInt(m[1], 10);
  const b = parseInt(m[2], 10);
  return a === 100 && b >= 64 && b <= 127;
}

export function isIpv4(ip: string): boolean {
  return /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(ip);
}

function isIpv4Family(family: string | number): boolean {
  return family === 'IPv4' || family === 4;
}

// Балльная оценка пригодности адреса: домашние 192.168.* предпочтительнее,
// затем 10.*, затем прочие приватные 172.*. Гостевые подсети VirtualBox/WSL
// получают крупный штраф.
export function scoreLanCandidate(ip: string): number {
  let score = 0;
  if (ip.startsWith('192.168.')) {
    score += 100;
  } else if (ip.startsWith('10.')) {
    score += 50;
  } else if (ip.startsWith('172.')) {
    score += 20;
  }
  if (ip.startsWith('192.168.56.') || ip.startsWith('172.20.') || ip.startsWith('172.27.')) {
    score -= 200;
  }
  return score;
}

// Выбор основного LAN-адреса по списку интерфейсов.
// Шаг 1: среди физических адаптеров побеждает лучший по score (> 0).
// Шаг 2 (запасной, как в исходной реализации): первый IPv4 (не internal,
// не loopback, не CGNAT) среди всех адаптеров. Если подходящих нет — null.
export function selectLanIp(interfaces: NetworkInterfaces): { ip: string; interface: string } | null {
  const candidates: { ip: string; name: string; score: number }[] = [];

  for (const name of Object.keys(interfaces)) {
    if (!isLikelyPhysicalInterface(name)) continue;

    for (const iface of interfaces[name] || []) {
      if (isIpv4Family(iface.family) && !iface.internal) {
        const ip = iface.address;
        if (isCarrierGradeNatIp(ip)) continue;
        candidates.push({ ip, name, score: scoreLanCandidate(ip) });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  if (candidates.length > 0 && candidates[0].score > 0) {
    return { ip: candidates[0].ip, interface: candidates[0].name };
  }

  // Запасной проход: первый пригодный IPv4 (сохраняем исходное поведение —
  // здесь виртуальные адаптеры не отсекаются).
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (
        isIpv4Family(iface.family) &&
        !iface.internal &&
        !iface.address.startsWith('127.') &&
        !isCarrierGradeNatIp(iface.address)
      ) {
        return { ip: iface.address, interface: name };
      }
    }
  }

  return null;
}

// Выбор адреса из плоского списка (например, вывод `hostname -I`).
// Предпочитаем 192.168.*, иначе первый пригодный; loopback и CGNAT игнорируем.
export function pickLanFromList(ips: string[]): string | null {
  const usable = (ips || []).filter(
    ip => isIpv4(ip) && !ip.startsWith('127.') && !isCarrierGradeNatIp(ip)
  );
  const pref192 = usable.find(ip => ip.startsWith('192.168.'));
  return pref192 || usable[0] || null;
}
