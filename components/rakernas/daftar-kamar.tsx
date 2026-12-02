"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { BedDouble, Search, X } from "lucide-react";
import { cn } from "cn";
import { UserAvatar } from "@/components/auth/user-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from "@/components/ui/input-group";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Kamar } from "@/lib/content/schema";
import { inisial } from "@/lib/inisial";

const SEMUA = "semua";

/** Daftar kamar: pencarian nama/nomor, filter lantai, grid kartu ringan (tanpa blur/gradasi). */
export function DaftarKamar({ kamar, myId }: { kamar: Kamar[]; myId?: string | null }) {
  const [query, setQuery] = useState("");
  const [lantai, setLantai] = useState(SEMUA);
  const q = useDeferredValue(query).trim().toLowerCase();

  const daftarLantai = useMemo(
    () => [...new Set(kamar.map((k) => k.lantai))].sort((a, b) => a - b),
    [kamar],
  );
  const kamarSaya = myId ? kamar.find((k) => k.penghuni.some((p) => p.id === myId)) : undefined;

  const hasil = useMemo(
    () =>
      kamar.filter(
        (k) =>
          (lantai === SEMUA || String(k.lantai) === lantai) &&
          (!q || k.nomor.toLowerCase().includes(q) || k.penghuni.some((p) => p.nama.toLowerCase().includes(q))),
      ),
    [kamar, lantai, q],
  );

  const keKamarSaya = () => {
    if (!kamarSaya) return;
    setQuery("");
    setLantai(String(kamarSaya.lantai));
    requestAnimationFrame(() =>
      document.getElementById(`kamar-${kamarSaya.nomor}`)?.scrollIntoView({ behavior: "smooth", block: "center" }),
    );
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <InputGroup className="h-11 sm:flex-1">
              <InputGroupAddon>
                <Search aria-hidden />
              </InputGroupAddon>
              <InputGroupInput
                type="text"
                inputMode="search"
                enterKeyHint="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Cari nama atau nomor kamar…"
                aria-label="Cari nama peserta atau nomor kamar"
                className="text-base"
              />
              {query && (
                <InputGroupAddon align="inline-end">
                  <InputGroupButton size="icon-xs" onClick={() => setQuery("")} aria-label="Hapus pencarian">
                    <X />
                  </InputGroupButton>
                </InputGroupAddon>
              )}
            </InputGroup>
            {kamarSaya && (
              <Button size="lg" className="h-11 px-5" onClick={keKamarSaya}>
                <BedDouble aria-hidden />
                Kamar Saya
              </Button>
            )}
          </div>

          <Tabs value={lantai} onValueChange={(v) => setLantai(String(v))}>
            <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <TabsList aria-label="Filter lantai" className="h-9">
                <TabsTrigger value={SEMUA} className="px-3">Semua</TabsTrigger>
                {daftarLantai.map((l) => (
                  <TabsTrigger key={l} value={String(l)} className="px-3">
                    Lantai {l}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
          </Tabs>
        </CardContent>
      </Card>

      <p className="text-sm text-muted-foreground" aria-live="polite">
        Menampilkan {hasil.length} dari {kamar.length} kamar
      </p>

      {hasil.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Search />
            </EmptyMedia>
            <EmptyTitle>Kamar tidak ditemukan</EmptyTitle>
            <EmptyDescription>
              {query.trim()
                ? <>Tidak ada kamar atau peserta yang cocok dengan &ldquo;{query.trim()}&rdquo;.</>
                : "Belum ada kamar di lantai ini."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {hasil.map((k) => (
            <KartuKamar key={k.nomor} kamar={k} q={q} myId={myId} milikSaya={k === kamarSaya} />
          ))}
        </ul>
      )}
    </div>
  );
}

function KartuKamar({ kamar: k, q, myId, milikSaya }: { kamar: Kamar; q: string; myId?: string | null; milikSaya: boolean }) {
  return (
    // content-visibility: kartu di luar layar tidak dirender sampai di-scroll, agar ringan di HP.
    <li id={`kamar-${k.nomor}`} className="scroll-mt-32">
      <Card
        className={cn(
          "h-full pt-0 shadow-sm transition-[box-shadow,translate] duration-200 [contain-intrinsic-size:auto_220px] [content-visibility:auto] hover:-translate-y-0.5 hover:shadow-md motion-reduce:hover:translate-y-0",
          milikSaya ? "ring-2 ring-primary" : "hover:ring-primary/25",
        )}
      >
        <CardHeader className={cn("border-b pt-4", milikSaya ? "bg-gold-50 dark:bg-brand-gold/10" : "bg-secondary/70")}>
          <CardTitle className="font-heading text-2xl font-bold tabular-nums">Kamar {k.nomor}</CardTitle>
          <CardDescription>
            Lantai {k.lantai} · {k.penghuni.length} peserta
          </CardDescription>
          {milikSaya && (
            <CardAction>
              <Badge>Kamar Anda</Badge>
            </CardAction>
          )}
        </CardHeader>
        <CardContent>
          {k.penghuni.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada penghuni.</p>
          ) : (
            <ul className="space-y-1">
              {k.penghuni.map((p) => {
                const cocok = q !== "" && p.nama.toLowerCase().includes(q);
                return (
                  <li key={p.id} className={cn("-mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5", cocok && "bg-gold-50 dark:bg-brand-gold/10")}>
                    <UserAvatar src={p.avatarUrl} name={p.nama} initials={inisial(p.nama)} className="size-9 text-sm" />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {p.nama}
                        {p.id === myId && <span className="text-muted-foreground"> (Anda)</span>}
                      </span>
                      {p.wilayah !== "-" && <span className="block truncate text-xs text-muted-foreground">{p.wilayah}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </li>
  );
}
