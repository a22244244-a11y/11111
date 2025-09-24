"use client";
import React, { useMemo, useState } from "react";
import Link from "next/link";

// 간단 실행용 Mock 데이터 (Supabase 없이도 동작)
// carrier, entryType, source, device 별 금액 정보
const mockPlans = [
  { device: "Galaxy S24", carrier: "LGU+", entryType: "번호이동", source: "온라인", msrp: 1250000, carrierSubsidy: 300000, channelSubsidy: 150000 },
  { device: "Galaxy S24", carrier: "LGU+", entryType: "기기변경", source: "온라인", msrp: 1250000, carrierSubsidy: 200000, channelSubsidy: 100000 },
  { device: "iPhone 15", carrier: "KT", entryType: "번호이동", source: "오프라인", msrp: 1350000, carrierSubsidy: 250000, channelSubsidy: 120000 },
  { device: "iPhone 15", carrier: "SKT", entryType: "번호이동", source: "온라인", msrp: 1350000, carrierSubsidy: 220000, channelSubsidy: 80000 },
];

export const SimpleCalculator: React.FC = () => {
  const [carrier, setCarrier] = useState("LGU+");
  const [entryType, setEntryType] = useState("번호이동");
  const [source, setSource] = useState("");
  const [device, setDevice] = useState("");
  const [months, setMonths] = useState<number>(24);
  const [rate, setRate] = useState<number>(5.9);
  const base = 85000; // 기본료

  const carriers = useMemo(
    () => Array.from(new Set(mockPlans.map((r) => r.carrier))).filter(Boolean) as string[],
    []
  );
  const entryTypes = useMemo(
    () => Array.from(new Set(mockPlans.map((r) => r.entryType))).filter(Boolean) as string[],
    []
  );
  const sources = useMemo(() => {
    return Array.from(
      new Set(
        mockPlans
          .filter(
            (r) => (!carrier || r.carrier === carrier) && (!entryType || r.entryType === entryType)
          )
          .map((r) => r.source)
      )
    ).filter(Boolean) as string[];
  }, [carrier, entryType]);
  const devices = useMemo(() => {
    return mockPlans
      .filter(
        (r) =>
          (!carrier || r.carrier === carrier) &&
          (!entryType || r.entryType === entryType) &&
          (!source || r.source === source)
      )
      .map((r) => r.device);
  }, [carrier, entryType, source]);

  const selected = useMemo(() => {
    return (
      mockPlans.find(
        (r) => r.carrier === carrier && r.entryType === entryType && (!source || r.source === source) && r.device === device
      ) || null
    );
  }, [carrier, entryType, source, device]);

  const msrp = selected?.msrp || 0;
  const c1 = selected?.carrierSubsidy || 0;
  const c2 = selected?.channelSubsidy || 0;
  const P = Math.max(0, msrp - c1 - c2); // 할부원금
  const r = rate / 12 / 100;
  const n = Math.max(1, Math.floor(months || 0));
  const monthly = r === 0 ? P / n : (P * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
  const total = base + monthly;

  return (
    <div className="min-h-[80svh] p-6 w-full">
      <div className="max-w-3xl mx-auto">
        <header className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">단순계산기</h1>
            <p className="text-sm text-muted-foreground">Mock 데이터로 즉시 계산 (Supabase 없이 구동)</p>
          </div>
          <Link href="/admin" className="px-3 py-2 rounded-xl bg-card border">Admin</Link>
        </header>

        <div className="bg-card rounded-2xl border p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-muted-foreground mb-1">개통유형</label>
              <select
                className="w-full border rounded-xl px-3 py-2 bg-background"
                value={entryType}
                onChange={(e) => {
                  setEntryType(e.target.value);
                  setDevice("");
                }}
              >
                {(["번호이동", "재가입"]).map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm text-muted-foreground mb-1">통신사</label>
              <input
                className="w-full border rounded-xl px-3 py-2 bg-muted"
                value="LGU+"
                readOnly
              />
            </div>
            <div>
              <label className="block text-sm text-muted-foreground mb-1">인입경로</label>
              <select
                className="w-full border rounded-xl px-3 py-2 bg-background"
                value={source}
                onChange={(e) => {
                  setSource(e.target.value);
                  setDevice("");
                }}
              >
                <option value="">전체</option>
                {sources.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm text-muted-foreground mb-1">단말기명</label>
              <select
                className="w-full border rounded-xl px-3 py-2 bg-background"
                value={device}
                onChange={(e) => setDevice(e.target.value)}
              >
                <option value="" disabled>
                  {devices.length ? "단말기를 선택하세요" : "선택 가능한 단말이 없습니다"}
                </option>
                {devices.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm text-muted-foreground mb-1">출고가 (자동)</label>
              <input
                className="w-full border rounded-xl px-3 py-2 bg-muted"
                value={msrp ? Number(msrp).toLocaleString("ko-KR") : "-"}
                readOnly
              />
            </div>
            <div>
              <label className="block text-sm text-muted-foreground mb-1">이통사지원금 (자동)</label>
              <input
                className="w-full border rounded-xl px-3 py-2 bg-muted"
                value={c1 ? Number(c1).toLocaleString("ko-KR") : "-"}
                readOnly
              />
            </div>
            <div>
              <label className="block text-sm text-muted-foreground mb-1">유통망지원금 (자동)</label>
              <input
                className="w-full border rounded-xl px-3 py-2 bg-muted"
                value={c2 ? Number(c2).toLocaleString("ko-KR") : "-"}
                readOnly
              />
            </div>
            <div>
              <label className="block text-sm text-muted-foreground mb-1">할부개월 (직접 입력)</label>
              <input
                type="number"
                min={1}
                max={48}
                className="w-full border rounded-xl px-3 py-2 bg-background"
                value={months}
                onChange={(e) => setMonths(Number(e.target.value || 0))}
              />
            </div>
            <div>
              <label className="block text-sm text-muted-foreground mb-1">할부수수료 (5.9%)</label>
              <input
                type="number"
                step={0.1}
                className="w-full border rounded-xl px-3 py-2 bg-muted"
                value={rate}
                readOnly
              />
            </div>
            <div>
              <label className="block text-sm text-muted-foreground mb-1">할부원금 (자동)</label>
              <input
                className="w-full border rounded-xl px-3 py-2 bg-muted"
                value={P ? Number(P).toLocaleString("ko-KR") : "-"}
                readOnly
              />
            </div>
          </div>

          <div className="border-t pt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-3 rounded-xl bg-muted">
              <div className="text-sm text-muted-foreground">월 할부금 (원리금균등)</div>
              <div className="text-2xl font-bold">
                {device ? Math.round(monthly).toLocaleString("ko-KR") : "-"}원
              </div>
            </div>
            <div className="p-3 rounded-xl bg-muted">
              <div className="text-sm text-muted-foreground">기본료</div>
              <div className="text-2xl font-bold">{base.toLocaleString("ko-KR")}원</div>
            </div>
            <div className="p-3 rounded-xl bg-foreground text-background">
              <div className="text-sm opacity-90">예상 월 청구금액</div>
              <div className="text-2xl font-extrabold">
                {device ? Math.round(total).toLocaleString("ko-KR") : "-"}원
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};