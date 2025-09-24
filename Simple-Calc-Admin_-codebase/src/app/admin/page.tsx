"use client";
import { useEffect, useMemo, useState } from "react";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import Link from "next/link";

// Local storage keys
const LS_PIN_OK = "admin_ok"; // session gate
const DEFAULT_PIN = "002790"; // 초기비밀번호

// Load env if provided
const ENV_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const ENV_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

function getClient(url?: string, anon?: string): SupabaseClient | null {
  const u = (url ?? ENV_URL)?.trim();
  const k = (anon ?? ENV_ANON)?.trim();
  if (!u || !k) return null;
  return createClient(u, k, { auth: { persistSession: false } });
}

function fmtError(e: any) {
  const code = e?.code ? ` [${e.code}]` : "";
  const hint = e?.hint ? ` | hint: ${e.hint}` : "";
  const details = e?.details ? ` | details: ${e.details}` : "";
  const msg = e?.message || String(e);
  return `${msg}${code}${hint}${details}`;
}

export default function AdminPage() {
  // If envs exist, prefill and hide config inputs
  const [url, setUrl] = useState<string>(ENV_URL);
  const [anon, setAnon] = useState<string>(ENV_ANON);
  const [rows, setRows] = useState<any[]>([]);
  const [info, setInfo] = useState<string>("");
  const [loading, setLoading] = useState(false);

  // Simple PIN gate (session only)
  const [pinOk, setPinOk] = useState<boolean>(false);
  const [pin, setPin] = useState<string>("");

  useEffect(() => {
    const ok = sessionStorage.getItem(LS_PIN_OK) === "1";
    setPinOk(ok);
  }, []);

  const sb = useMemo(() => getClient(url, anon), [url, anon]);

  const load = async () => {
    if (!sb) {
      setInfo("Supabase 설정 필요");
      return;
    }
    setLoading(true);
    const { data, error } = await sb
      .from("plans")
      .select("*")
      .order("updated_at", { ascending: false });
    if (error) {
      setInfo("불러오기 실패: " + fmtError(error));
    } else {
      setRows(
        (data || []).map((d: any) => ({
          id: d.id,
          device: d.device ?? "",
          carrier: d.carrier ?? "LGU+",
          entryType: d.entryType ?? d.entrytype ?? "",
          source: d.source ?? "",
          msrp: Number(d.msrp ?? 0),
          carrierSubsidy: Number(d.carrierSubsidy ?? d.carriersubsidy ?? d.carrier_subsidy ?? 0),
          channelSubsidy: Number(d.channelSubsidy ?? d.channelsubsidy ?? d.channel_subsidy ?? 0),
        }))
      );
      setInfo(`불러오기: ${data?.length || 0}건`);
    }
    setLoading(false);
  };

  const testConnect = async () => {
    if (!sb) {
      setInfo("Supabase 설정 필요");
      return;
    }
    setLoading(true);
    const { error } = await sb
      .from("plans")
      .select("id", { count: "exact", head: true });
    if (error) {
      setInfo("연결 실패: " + fmtError(error));
    } else {
      setInfo("연결 OK: plans 테이블 접근 가능");
    }
    setLoading(false);
  };

  useEffect(() => {
    // auto-load when env present
    if (ENV_URL && ENV_ANON) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addRow = () =>
    setRows((r) => [
      {
        device: "",
        carrier: "LGU+", // 고정
        entryType: "번호이동", // 기본값
        source: "",
        msrp: 0,
        carrierSubsidy: 0,
        channelSubsidy: 0,
      },
      ...r,
    ]);

  const saveAll = async () => {
    if (!sb) {
      setInfo("Supabase 설정 먼저 필요");
      return;
    }
    setLoading(true);
    // 신규/기존 분리: PostgREST upsert는 혼합 시 id null 문제가 생길 수 있어 분리 저장
    const toBase = (r: any) => ({
      device: r.device || null,
      carrier: "LGU+", // 강제 고정
      entrytype: r.entryType || null, // DB 컬럼: entrytype (소문자)
      source: r.source || null,
      msrp: Number(r.msrp || 0),
      carriersubsidy: Number(r.carrierSubsidy || 0), // DB 컬럼: carriersubsidy (소문자)
      channelsubsidy: Number(r.channelSubsidy || 0), // DB 컬럼: channelsubsidy (소문자)
    });

    const existingPayload = rows
      .filter((r) => r.id)
      .map((r) => ({ id: r.id, ...toBase(r) }));

    const newPayload = rows
      .filter((r) => !r.id)
      .map((r) => toBase(r));

    let total = 0;

    if (existingPayload.length) {
      const { data, error } = await sb
        .from("plans")
        .upsert(existingPayload, { onConflict: "id" })
        .select("id");
      if (error) {
        setInfo("저장 실패(수정): " + fmtError(error));
        setLoading(false);
        return;
      }
      total += data?.length || 0;
    }

    if (newPayload.length) {
      const { data, error } = await sb.from("plans").insert(newPayload).select("id");
      if (error) {
        setInfo("저장 실패(신규): " + fmtError(error));
        setLoading(false);
        return;
      }
      total += data?.length || 0;
    }

    await load();
    setInfo(`저장 완료: ${total}건`);
    setLoading(false);
  };

  const removeRow = async (id?: number, idx?: number) => {
    if (!sb) return;
    if (id) {
      const { error } = await sb.from("plans").delete().eq("id", id);
      if (error) {
        setInfo("삭제 실패: " + fmtError(error));
        return;
      }
    }
    setRows((r) => r.filter((_, i) => i !== idx));
  };

  if (!pinOk) {
    return (
      <div className="min-h-[80svh] grid place-items-center p-6">
        <div className="bg-card border rounded-2xl p-6 w-full max-w-sm">
          <h1 className="text-xl font-bold mb-2">Admin 로그인</h1>
          <p className="text-sm text-muted-foreground mb-4">초기 비밀번호를 입력하세요.</p>
          <input
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="비밀번호"
            className="w-full border rounded-xl px-3 py-2 mb-3 bg-background"
            type="password"
            autoComplete="off"
          />
          <button
            className="w-full px-3 py-2 rounded-xl bg-foreground text-background disabled:opacity-60"
            onClick={() => {
              if (pin === DEFAULT_PIN) {
                sessionStorage.setItem(LS_PIN_OK, "1");
                setPinOk(true);
                load();
              } else {
                setInfo("비밀번호가 올바르지 않습니다.");
              }
            }}
          >
            입장
          </button>
          {info && <p className="mt-3 text-sm text-muted-foreground">{info}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[80svh] p-6">
      <div className="max-w-6xl mx-auto">
        <header className="mb-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold">단순계산기 Admin</h1>
          <Link href="/" className="px-3 py-2 rounded-xl bg-card border">
            사용자 페이지로
          </Link>
        </header>

        {/* 설정 */}
        <div className="bg-card rounded-2xl border p-4 mb-4">
          {/* 입력칸 항상 표시해서 환경변수 문제가 있어도 수동 테스트 가능 */}
          <div className="grid md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-muted-foreground mb-1">Supabase URL</label>
              <input
                className="w-full border rounded-xl px-3 py-2 bg-background"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://xxxxx.supabase.co"
              />
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1">Supabase anon key</label>
              <input
                className="w-full border rounded-xl px-3 py-2 bg-background"
                value={anon}
                onChange={(e) => setAnon(e.target.value)}
                placeholder="eyJhbGciOi..."
              />
            </div>
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button
              className="px-3 py-2 rounded-xl bg-foreground text-background disabled:opacity-60"
              onClick={load}
              disabled={loading}
            >
              {loading ? "불러오는 중..." : "DB 불러오기"}
            </button>
            <button
              className="px-3 py-2 rounded-xl bg-card border disabled:opacity-60"
              onClick={testConnect}
              disabled={loading}
            >
              연결 테스트
            </button>
            <span className="text-sm text-muted-foreground">{info}</span>
          </div>

          <details className="mt-3">
            <summary className="cursor-pointer text-sm font-semibold">DB 초기화 (SQL 가이드 보기)</summary>
            <pre className="whitespace-pre-wrap text-xs p-3 bg-muted rounded-xl mt-2">{`create table if not exists public.plans (
  id bigserial primary key,
  device text,
  carrier text,
  entryType text,
  source text,
  msrp numeric,
  carrierSubsidy numeric,
  channelSubsidy numeric,
  inserted_at timestamptz default now(),
  updated_at timestamptz default now()
);

create or replace function public.set_updated_at()
returns trigger as $$ begin new.updated_at = now(); return new; end; $$ language plpgsql;

drop trigger if exists trg_plans_updated on public.plans;
create trigger trg_plans_updated before update on public.plans
for each row execute function public.set_updated_at();

alter table public.plans enable row level security;

do $$ begin
  if not exists (select 1 from pg_policies where policyname='plans_select_all') then
    create policy plans_select_all on public.plans for select using (true);
  end if;
  if not exists (select 1 from pg_policies where policyname='plans_write_all') then
    create policy plans_write_all on public.plans for all using (true) with check (true);
  end if;
end $$;`}</pre>
          </details>
        </div>

        {/* 데이터 관리 */}
        <div className="bg-card rounded-2xl border p-4">
          <div className="mb-3 flex flex-wrap gap-2 items-center">
            <button className="px-3 py-2 rounded-xl bg-card border" onClick={addRow}>
              행 추가
            </button>
            <button
              className="px-3 py-2 rounded-xl bg-foreground text-background disabled:opacity-60"
              onClick={saveAll}
              disabled={loading}
            >
              저장
            </button>
            <span className="text-sm text-muted-foreground">{info}</span>
          </div>

          <div className="overflow-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left border-b">
                  <th className="p-2">단말기명</th>
                  <th className="p-2">통신사</th>
                  <th className="p-2">개통유형</th>
                  <th className="p-2">인입경로</th>
                  <th className="p-2">출고가</th>
                  <th className="p-2">이통사지원금</th>
                  <th className="p-2">유통망지원금</th>
                  <th className="p-2">-</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={r.id ?? i} className="border-b last:border-0">
                    <td className="p-2">
                      <input
                        className="w-full border rounded-lg px-2 py-1 bg-background"
                        value={r.device || ""}
                        onChange={(e) =>
                          setRows((rs) => {
                            const n = [...rs];
                            n[i] = { ...n[i], device: e.target.value };
                            return n;
                          })
                        }
                      />
                    </td>
                    <td className="p-2">
                      <input
                        className="w-full border rounded-lg px-2 py-1 bg-muted"
                        value="LGU+"
                        readOnly
                      />
                    </td>
                    <td className="p-2">
                      <select
                        className="w-full border rounded-lg px-2 py-1 bg-background"
                        value={r.entryType || "번호이동"}
                        onChange={(e) =>
                          setRows((rs) => {
                            const n = [...rs];
                            n[i] = { ...n[i], entryType: e.target.value };
                            return n;
                          })
                        }
                      >
                        {(["번호이동", "재가입"] as const).map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2">
                      <input
                        className="w-full border rounded-lg px-2 py-1 bg-background"
                        value={r.source || ""}
                        onChange={(e) =>
                          setRows((rs) => {
                            const n = [...rs];
                            n[i] = { ...n[i], source: e.target.value };
                            return n;
                          })
                        }
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        className="w-full border rounded-lg px-2 py-1 text-right bg-background"
                        value={r.msrp || 0}
                        onChange={(e) =>
                          setRows((rs) => {
                            const n = [...rs];
                            n[i] = { ...n[i], msrp: Number(e.target.value || 0) };
                            return n;
                          })
                        }
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        className="w-full border rounded-lg px-2 py-1 text-right bg-background"
                        value={r.carrierSubsidy || 0}
                        onChange={(e) =>
                          setRows((rs) => {
                            const n = [...rs];
                            n[i] = { ...n[i], carrierSubsidy: Number(e.target.value || 0) };
                            return n;
                          })
                        }
                      />
                    </td>
                    <td className="p-2">
                      <input
                        type="number"
                        className="w-full border rounded-lg px-2 py-1 text-right bg-background"
                        value={r.channelSubsidy || 0}
                        onChange={(e) =>
                          setRows((rs) => {
                            const n = [...rs];
                            n[i] = { ...n[i], channelSubsidy: Number(e.target.value || 0) };
                            return n;
                          })
                        }
                      />
                    </td>
                    <td className="p-2 text-right">
                      <button
                        className="px-2 py-1 text-red-600"
                        onClick={() => removeRow(r.id, i)}
                      >
                        삭제
                      </button>
                    </td>
                  </tr>
                ))}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={8} className="p-4 text-center text-muted-foreground">
                      DB에 데이터가 없습니다. "행 추가" 후 저장을 눌러보세요.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}