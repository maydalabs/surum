"use client";

import { useEffect, useRef, useState } from "react";
import {
  init,
  reduce,
  paths,
  type Phase,
  type Event,
  type Mode,
  type State,
} from "../lib/model";

const git = "https://github.com/maydalabs/surum";
const modes: Record<Mode, string> = {
  late: "Geciken yanıt",
  lost: "Zaman aşımı",
  failed: "Hatalı yanıt",
  rollback: "Geri dönüş",
  healthy: "Normal yayın",
};
const ico = {
  arrow: "M4 12h16m-7-7 7 7-7 7",
  down: "M12 4v16m-7-7 7 7 7-7",
  prev: "M15 5l-7 7 7 7",
  clock: "M12 7v5l3 2M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0",
  retry: "M3 10a9 9 0 1 1 2 8M3 4v6h6",
  warn: "m12 3 10 17H2L12 3Zm0 6v4m0 3v.1",
  ok: "M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0m5 0 3 3 5-6",
  pulse: "M2 12h5l3-9 4 18 3-9h5",
  open: "M6 18 18 6M7 6h11v11",
  code: "M8 7l-5 5 5 5m8-10 5 5-5 5M14 3l-4 18",
  branch:
    "M6 3v12m3 3c7 0 9-3 9-9M3 18a3 3 0 1 0 6 0 3 3 0 1 0-6 0M15 6a3 3 0 1 0 6 0 3 3 0 1 0-6 0",
  laptop: "M5 5h14a1 1 0 0 1 1 1v10H4V6a1 1 0 0 1 1-1ZM2 19h20M4 8h16",
  stop: "M8 5v14M16 5v14",
  play: "M7 4v16l13-8z",
  x: "M6 6l12 12M18 6 6 18",
};
function Icon({ name, size = 18 }: { name: keyof typeof ico; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={name === "play" ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={name === "stop" ? 4 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ico[name]} />
    </svg>
  );
}
const copy: Record<Phase, [string, string, string]> = {
  build: [
    "Derleniyor",
    "v42 derlenirken hangi sürüm yayında?",
    "Ziyaretçilerin tamamı hâlâ v41’de. Derleme bitince yeni sürümün yanıtını kontrol et.",
  ],
  verify: [
    "Kontrol bekleniyor",
    "Yeni sürüm yanıt veriyor mu?",
    "Derleme bitti. Trafik hâlâ v41’de. Gelen yanıtın hangi sürüme ve hangi isteğe ait olduğuna bak.",
  ],
  stale: [
    "Eski sürüm",
    "Bu 200, v41’den geldi.",
    "Sunucu yanıt verdi ama yanıt eski sürüme ait. v42’nin çalıştığını henüz bilmiyoruz. Trafiği değiştirmeden yeni yanıtı bekle.",
  ],
  unknown: [
    "Süre doldu",
    "Yanıt yok. Ziyaretçi etkilenmedi.",
    "İlk kontrol zamanında dönmedi. Aynı derlemeyi yeni bir istekle kontrol et. v41 hizmet vermeye devam ediyor.",
  ],
  expired: [
    "Eski istek",
    "Doğru sürüm, yanlış kontrol.",
    "v42’den HTTP 200 geldi. Ama bu ilk isteğin geciken yanıtı. Trafiği değiştirmek için ikinci kontrolün sonucunu bekle.",
  ],
  failed: [
    "HTTP 503",
    "v42 hizmet veremiyor.",
    "Geçiş durdu. Ziyaretçiler v41’de kaldı. Yeni bir yayın denemeden önce v42’nin hata kayıtlarını incelemek gerekir.",
  ],
  ready: [
    "Kontrol geçti",
    "v42 hazır. v41 yayında.",
    "Yanıt hem yeni sürümle hem de son kontrol numarasıyla eşleşti. Ziyaretçilerin v42’yi görmesi için trafiği şimdi yönlendir.",
  ],
  live: [
    "Geçiş tamamlandı",
    "Ziyaretçiler artık v42’de.",
    "Kontrol edilen sürümle trafik alan sürüm aynı. Yayın sonrasında hata oranını izlemeye devam et.",
  ],
  degraded: [
    "Hata artışı",
    "Her 1.000 isteğin 84’ü hatalı.",
    "Geçişten sonra sunucu hataları %0,2’den %8,4’e yükseldi. v42 hâlâ trafik alıyor. Etkiyi sınırlamak için son çalışan sürüme dön.",
  ],
  rolled: [
    "Geri dönüş tamamlandı",
    "Trafik yeniden v41’de.",
    "Yeni istekler v41’e gidiyor. Son örnekte hata oranı %0,2’ye döndü. v42’nin sorunu araştırılırken ziyaretçiler önceki sürümü kullanıyor.",
  ],
};
const actions = {
  built: "Derlemeyi tamamla",
  probe: "Kontrol yanıtını al",
  timeout: "Süreyi doldur",
  retry: "Kontrolü yinele",
  switch: "Trafiği v42’ye geçir",
  spike: "Hata oranını izle",
  rollback: "v41’e geri dön",
};
const eventInfo = (
  event: Event | undefined,
  before: State,
): [string, string] => {
  if (!event) return ["git push", "v42 için derleme başladı"];
  switch (event.kind) {
    case "built":
      return ["build · v42", "Derleme bitti. İlk kontrol başladı."];
    case "probe":
      return [
        "v" +
          event.release +
          " / #" +
          event.attempt +
          " · HTTP " +
          (event.result === "ok" ? 200 : 503),
        event.release !== 42
          ? "Eski sürümün yanıtı atlandı."
          : event.attempt !== before.attempt
            ? "Süresi dolan kontrol atlandı."
            : event.result === "ok"
              ? "Sürüm ve istek eşleşti."
              : "Geçiş durduruldu.",
      ];
    case "timeout":
      return ["v42 / #1 · 5 sn", "Kontrolün süresi doldu."];
    case "retry":
      return ["v42 / #2", "Aynı sürüm yeniden kontrol ediliyor."];
    case "switch":
      return ["v41 → v42", "Tüm trafik v42’ye yönlendirildi."];
    case "spike":
      return ["5xx · %8,4", "Son 1.000 istekte 84 sunucu hatası görüldü."];
    case "rollback":
      return [
        "v42 → v41",
        "Trafik v41’e döndü. Sonraki 1.000 istekte 2 hata görüldü.",
      ];
  }
};
function Traffic({ s }: { s: State }) {
  const live = s.active === 42,
    alert = s.phase === "degraded",
    rolled = s.phase === "rolled";
  const bad = alert || s.phase === "failed" || rolled;
  const curve = "M0 68H44C94 68 80 17 134 17H200";
  return (
    <div className="panel">
      <div className="flex items-center justify-between">
        <strong className="flex items-center gap-2.5">
          <span className="appdot" />
          kuzey-web
        </strong>
        <span className="mono flex items-center gap-2">
          <Icon name="branch" size={14} />
          main &nbsp; / &nbsp; Node.js
        </span>
      </div>
      <div
        className="graph"
        aria-label={"Trafiğin tamamı v" + s.active + " üzerinde"}
      >
        <div className="visitor flex flex-col items-center gap-2">
          <div className="screen">
            <Icon name="laptop" size={40} />
          </div>
          Ziyaretçi
        </div>
        <svg
          className="roads"
          aria-hidden="true"
          viewBox="0 0 200 136"
          preserveAspectRatio="none"
        >
          {[false, true].map((bottom) => (
            <g
              key={String(bottom)}
              transform={bottom ? "translate(0 136) scale(1 -1)" : undefined}
            >
              <path d={curve} className="road" />
              {live === bottom && (
                <>
                  <path d={curve} className="wire" />
                  <path d={curve} className="pulse" />
                </>
              )}
            </g>
          ))}
        </svg>
        <div className="versions">
          {[41, 42].map((n) => {
            const serving = s.active === n;
            return (
              <div
                key={n}
                className={
                  "ver " +
                  (serving ? "serving " : "") +
                  (n === 42 && bad ? "bad" : "")
                }
              >
                <div className="flex items-center justify-between">
                  <b>v{n}</b>
                  <span className="mono">{serving ? "%100" : "%0"}</span>
                </div>
                <small>
                  {n === 42 && bad
                    ? rolled
                      ? "Geri çekildi"
                      : alert
                        ? "Hata artışı"
                        : "Erişilemiyor"
                    : serving
                      ? "Yayında"
                      : n === 41
                        ? "Önceki sürüm"
                        : s.phase === "ready"
                          ? "Hazır"
                          : "Aday"}
                </small>
              </div>
            );
          })}
        </div>
      </div>
      <div className="metrics grid grid-cols-3">
        <div>
          <span>Yayında</span>
          <b className="mint">v{s.active}</b>
        </div>
        <div>
          <span>Atlanan yanıt</span>
          <b>{s.ignored}</b>
        </div>
        <div className={alert ? "hot" : ""}>
          <span>5xx oranı</span>
          <b className="flex items-center gap-2">
            {alert ? "%8,4" : "%0,2"}
            <svg className="spark" aria-hidden="true" viewBox="0 0 64 26">
              <path
                d={
                  alert
                    ? "M1 24L8 21L18 23L24 22L34 12L40 16L50 5L55 9L63 2"
                    : rolled
                      ? "M1 18L9 17L13 4L19 2L26 9L32 21L42 22L54 20L63 22"
                      : "M1 21L10 20L18 22L28 19L34 22L45 21L51 18L55 21L63 20"
                }
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
              />
            </svg>
          </b>
        </div>
      </div>
    </div>
  );
}

function Lab() {
  const [mode, setMode] = useState<Mode>("late");
  const [index, setIndex] = useState(0);
  const [run, setRun] = useState(false);
  const events = paths[mode],
    shown = events.slice(0, index);
  const state = shown.reduce(reduce, init);
  const atEnd = index === events.length;
  const step = events[index];
  const [tag, title, body] = copy[state.phase];
  const go = (n: number) => {
    setRun(false);
    setIndex(n);
  };
  const tones: Partial<Record<Phase, string>> = {
    failed: "red",
    degraded: "red",
    ready: "green",
    live: "green",
    rolled: "green",
    expired: "warn",
    stale: "warn",
    unknown: "warn",
  };
  const clock = (n: number) => {
    const elapsed = events
      .slice(0, n)
      .reduce(
        (sum, e) =>
          sum +
          {
            built: 9,
            probe: 1,
            retry: 1,
            timeout: 5,
            switch: 2,
            spike: 25,
            rollback: 3,
          }[e.kind],
        0,
      );
    return "00:" + String(elapsed).padStart(2, "0");
  };
  useEffect(() => {
    if (!run) return;
    if (atEnd) {
      setRun(false);
      return;
    }
    const t = window.setTimeout(
      () => setIndex(index + 1),
      index === 0 ? 1700 : 3100,
    );
    return () => window.clearTimeout(t);
  }, [run, atEnd, index, mode]);
  return (
    <section id="demo" aria-labelledby="labTitle" className="wrap lab">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="labTitle">Yayın simülatörü</h2>
        <button
          className="run flex items-center gap-2"
          onClick={() => {
            if (atEnd) setIndex(0);
            setRun(!run);
          }}
        >
          <Icon name={run ? "stop" : "play"} size={14} />
          {run ? "Duraklat" : "Otomatik oynat"}
        </button>
      </div>
      <nav className="modes flex flex-wrap" aria-label="Senaryolar">
        {(Object.keys(modes) as Mode[]).map((m, i) => (
          <button
            key={m}
            onClick={() => {
              go(0);
              setMode(m);
            }}
            aria-pressed={mode === m}
          >
            <small className="mono">0{i + 1}</small>
            {modes[m]}
          </button>
        ))}
      </nav>
      <div className="grid cols">
        <Traffic s={state} />
        <div className="action flex flex-col">
          <div className="flex items-center justify-between">
            <span className="eyebrow">
              ADIM {index + 1} / {events.length + 1}
            </span>
            <button
              className="reset flex items-center gap-1.5"
              onClick={() => go(0)}
            >
              <Icon name="retry" size={15} />
              Başa dön
            </button>
          </div>
          <div className="progress flex gap-1.5" aria-hidden="true">
            {Array.from({ length: events.length + 1 }, (_, n) => (
              <i key={n} className={n <= index ? "filled" : ""} />
            ))}
          </div>
          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="flex-1"
          >
            <div key={mode + index} className="reveal">
              <div className={"tag " + (tones[state.phase] || "")}>
                {tag} &nbsp;·&nbsp; Yayında v{state.active}
              </div>
              <h3>{title}</h3>
              <p>{body}</p>
            </div>
          </div>
          <div className="flex gap-2.5 control">
            <button
              className="prev"
              disabled={!index}
              aria-label="Bir adım geri"
              title="Bir adım geri"
              onClick={() => go(index - 1)}
            >
              <Icon name="prev" />
            </button>
            <button
              className={
                "next flex flex-1 items-center justify-between " +
                (state.phase === "degraded" ? "rescue" : "")
              }
              onClick={() => go(atEnd ? 0 : index + 1)}
            >
              {atEnd ? "Tekrar dene" : actions[step.kind]}
              <Icon name={atEnd ? "retry" : "arrow"} />
            </button>
          </div>
        </div>
      </div>
      <section className="ledger">
        <div className="flex justify-between items-center flex-wrap gap-2">
          <h3 className="flex items-center gap-2">
            <Icon name="pulse" size={20} />
            Olay geçmişi
          </h3>
          <span className="hint">
            Bir kayda tıklayarak o adıma dönebilirsin.
          </span>
        </div>
        <ol>
          {Array.from({ length: index + 1 }, (_, k) => index - k).map((n) => {
            const [key, detail] = eventInfo(
              events[n - 1],
              events.slice(0, Math.max(n - 1, 0)).reduce(reduce, init),
            );
            return (
              <li key={mode + n}>
                <button
                  aria-current={n === index ? "step" : undefined}
                  onClick={() => go(n)}
                >
                  <span className="mono time">{clock(n)}</span>
                  <b className="mono">{key}</b>
                  <span>{detail}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>
      <details>
        <summary>Bir HTTP 200 neden yeterli değil?</summary>
        <p>
          Başarılı yanıt yalnızca yanıt veren sürümü doğrular. Bu örnekte
          kontrolün sürümü ve istek numarası eşleşince trafik geçişine izin
          verilir. Canlı bir sistemde sunucu, uygulama ve ortam kimliğini,
          yetkiyi ve güncel yayın durumunu da geçiş anında yeniden doğrulamalı.
        </p>
        <p>
          Beş senaryoda da istekler, süreler, hata oranları ve trafik kurgusal.
          Geri dönüş senaryosu trafiği v41’e yönlendirir. Olay geçmişindeki bir
          satıra dönmek ise simülasyonu geri sarar.
        </p>
      </details>
    </section>
  );
}
export default function Page() {
  const player = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [started, setStarted] = useState(false);
  const [error, setError] = useState(false);
  const start = async () => {
    try {
      if (player.current) {
        await player.current.play();
      }
    } catch {
      setError(true);
    }
  };
  return (
    <>
      <header>
        <div className="wrap flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="brand flex items-center">
              <span className="slashes">
                <i />
                <i />
                <i />
              </span>
              Sürüm
            </div>
            <span className="scope">Hosted Cloud için bağımsız çalışma</span>
          </div>
          <a href={git} className="git flex items-center gap-2">
            <Icon name="code" />
            GitHub
            <Icon name="open" size={15} />
          </a>
        </div>
      </header>
      <main>
        <div className="intro">
          <div className="wrap hero grid items-center">
            <div className="pitch">
              <div className="eyebrow flex items-center gap-2.5">
                <i />
                NODE.JS &nbsp; / &nbsp; YAYIN KONTROLÜ
              </div>
              <h1>
                Kod hazır.
                <br />
                <em>Ya trafik?</em>
              </h1>
              <p>
                v42’yi gönderdin. Panel yeşil ama ziyaretçin hâlâ v41’de.
                Yanıtın izini sür ve geçişi sen yönet.
              </p>
              <a
                className="jump inline-flex items-center gap-3"
                href="#demo"
                onClick={() => player.current?.pause()}
              >
                Demoyu dene
                <Icon name="down" size={17} />
              </a>
            </div>
            <div className="videoBox">
              <div className="movie">
                <video
                  aria-label="Sürüm, 25 saniyelik Türkçe tanıtım"
                  ref={player}
                  preload="metadata"
                  poster="/surum/poster.jpg"
                  controls={started || error}
                  playsInline
                  onPlay={() => {
                    setStarted(true);
                    setPlaying(true);
                  }}
                  onPause={() => setPlaying(false)}
                  onEnded={() => {
                    setStarted(false);
                    setPlaying(false);
                  }}
                  onError={() => setError(true)}
                  src="/surum/surum.mp4"
                >
                  <track
                    kind="captions"
                    srcLang="tr"
                    label="Türkçe"
                    src="/surum/surum.vtt"
                  />
                </video>
                {!started && !error && (
                  <button
                    className="play"
                    onClick={start}
                    aria-label="Tanıtım filmini oynat"
                  >
                    <span>
                      <Icon name="play" size={27} />
                    </span>
                  </button>
                )}
              </div>
              <div className="caption flex justify-between items-center">
                <span className="flex items-center gap-2">
                  <Icon name={playing ? "pulse" : "play"} size={13} />
                  {playing ? "Oynatılıyor" : "Tanıtım filmi"} · 00:25
                </span>
                <a href="/surum/surum.mp4" className="flex gap-1 items-center">
                  {error ? "Filmi ayrı aç" : "MP4"}{" "}
                  <Icon name="open" size={14} />
                </a>
              </div>
            </div>
          </div>
        </div>
        <Lab />
      </main>
      <footer className="wrap flex items-center flex-wrap gap-3 justify-between">
        <span>
          Mehmet Emin Mayda · Hosted Cloud için bağımsız bir prototip. Gerçek
          trafik kullanılmaz.
        </span>
        <a href={git} className="flex items-center gap-1.5">
          Kaynak kodu ve testler <Icon name="open" size={15} />
        </a>
      </footer>
    </>
  );
}
