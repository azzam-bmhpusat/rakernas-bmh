// Server-only: jangan import file ini di client component (ada private key)
import "server-only";

export type HariRamai = {
  day_int: number;   // 0 = Senin ... 6 = Minggu
  day_text: string;
  hours: number[];   // 24 angka, index = jam 0..23, nilai 0-100
};

type BestTimeDay = {
  day_info: { day_int: number; day_text: string };
  day_raw: number[]; // 24 angka, TAPI index 0 = jam 06.00 (window BestTime 06.00-05.00)
};

type BestTimeResponse = {
  status: "OK" | "Error";
  message?: string;
  venue_info?: { venue_id: string; venue_name: string; venue_address: string };
  analysis?: BestTimeDay[];
};

// Ubah window BestTime (mulai 06.00) jadi jam normal 00..23
function keJamNormal(dayRaw: number[]): number[] {
  const hours = new Array(24).fill(0);
  dayRaw.forEach((val, i) => {
    hours[(i + 6) % 24] = val;
  });
  return hours;
}

export async function ambilForecast(nama: string, alamat: string) {
  const apiKey = process.env.BESTTIME_PRIVATE_KEY;
  if (!apiKey) throw new Error("BESTTIME_PRIVATE_KEY belum diatur");

  const params = new URLSearchParams({
    api_key_private: apiKey,
    venue_name: nama,
    venue_address: alamat,
  });

  // Data dikirim lewat body form, BUKAN query string (supaya key tidak masuk log URL)
  const res = await fetch("https://besttime.app/api/v1/forecasts", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params,
    cache: "no-store",
  });

  const data = (await res.json()) as BestTimeResponse;
  if (data.status !== "OK" || !data.analysis || !data.venue_info) {
    throw new Error(data.message ?? "Forecast gagal / data jam ramai tidak tersedia");
  }

  const week: HariRamai[] = data.analysis.map((d) => ({
    day_int: d.day_info.day_int,
    day_text: d.day_info.day_text,
    hours: keJamNormal(d.day_raw),
  }));

  return { venue: data.venue_info, week };
}
