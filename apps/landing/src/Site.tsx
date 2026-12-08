import { tr } from "./i18n";
import { useRef, useState } from "react";
import {
  BadgeDollarSign,
  Boxes,
  Coins,
  HandCoins,
  Languages,
  LineChart,
  Mail,
  MessageCircle,
  QrCode,
  RefreshCcw,
  RotateCcw,
  ShieldCheck,
  Truck,
  Wrench,
} from "lucide-react";
import wordmarkLight from "../../web/src/assets/branding/misqal-03-flat-ends-wordmark-light.svg";
import wordmarkDark from "../../web/src/assets/branding/misqal-03-flat-ends-wordmark-dark.svg";
import { appUrl, contact, mailHref, whatsappHref } from "./config";
import { locales, type Locale } from "./i18n";
import { Demo } from "./demo/Demo";
import { CatalogPhone } from "./demo/CatalogPhone";
import { inCatalog, useDemo, type Page, type Panel } from "./demo/store";

const features = [
  {
    icon: Boxes,
    title: "Hər məhsul ayrıca",
    text: "Kod, əyar, çəki, daş qrupları, şəkil və alış dəyəri. Dəstlər və stok statusu bir siyahıda.",
  },
  {
    icon: BadgeDollarSign,
    title: "Bir əməliyyatla satış",
    text: "Qramın qiyməti ilə hesablama, razılaşdırılmış yekun məbləğ və seçdiyiniz qaydada yuvarlaqlaşdırma.",
  },
  {
    icon: RefreshCcw,
    title: "Köhnə qızıl qəbulu",
    text: "Əyara görə alış qiyməti, satışdan çıxılan dəyər və lazım olduqda nağd qaytarma.",
  },
  {
    icon: HandCoins,
    title: "Nisyə və borclar",
    text: "Qismən ödəniş, xarici valyutada ödəniş və hər müştərinin alış və borc tarixçəsi.",
  },
  {
    icon: RotateCcw,
    title: "Qaytarmalar",
    text: "Tam və ya seçilmiş məhsul üzrə qaytarma. İlkin satış tarixçədə qalır.",
  },
  {
    icon: Truck,
    title: "Təchizatçı alışları",
    text: "Alış sənədləri, hissə-hissə ödənişlər və valyuta üzrə qalan borc.",
  },
  {
    icon: Wrench,
    title: "Təmir izləməsi",
    text: "Məhsulun kimə və nə vaxt verildiyi, gedişat və ödəniş qeydləri.",
  },
  {
    icon: LineChart,
    title: "Qızıl bazarı və məzənnələr",
    text: "Spot qiymət qrafiki, AMB məzənnələri və mağazanızın öz qiymət qaydaları.",
  },
  {
    icon: Coins,
    title: "İdarə paneli",
    text: "Satış, ödəniş, borc, stok və mənfəət göstəriciləri. Lazım olanları özünüz seçirsiniz.",
  },
  {
    icon: ShieldCheck,
    title: "Sahib və satıcı rejimləri",
    text: "Satıcıları komandaya dəvət edin. Sahibə aid məlumat satıcıdan gizli qalır.",
  },
  {
    icon: Languages,
    title: "Üç dil, telefon və kompüter",
    text: "Azərbaycan, ingilis və rus dilləri. Açıq və qaranlıq görünüş.",
  },
];

const steps = [
  [
    "Məhsulu əlavə edin",
    "Stokdakı yeni məhsul kataloqda avtomatik görünür. İstəmədiyinizi bir toxunuşla gizlədin.",
  ],
  [
    "QR kodu vitrinə yapışdırın",
    "Müştəri telefon kamerası ilə skan edir. Heç nə yükləmir, qeydiyyatdan keçmir.",
  ],
  [
    "WhatsApp-da sorğu alın",
    "Bəyəndiyi məhsulun linki ilə birbaşa sizə yazır. Satılan məhsul kataloqdan özü çıxır.",
  ],
];

const catalogPoints = [
  "Mağazanızın adı, loqosu və əlaqə məlumatları",
  "Qiymət, çəki və əyarı göstərmək sizin seçiminizdir",
  "Alış dəyəri, daxili kod və təchizatçı heç vaxt görünmür",
  "Link paylaşmaq və QR kodu çap üçün yükləmək",
];

function Scenarios({ onPick }: { onPick: () => void }) {
  const { state, update } = useDemo();
  const first = state.products.find((p) => p.status === "stock");
  const list: [string, Page, Panel?][] = [
    [
      "Məhsul sat, kataloqdan itsin",
      "sales",
      { type: "sell", ids: first ? [first.id] : [] },
    ],
    ["Yeni məhsul əlavə et", "products", { type: "addProduct" }],
    ["Nisyə borcunu ödə", "customers", { type: "customer", id: "c1" }],
    ["Kataloqda qiymətləri aç", "settings"],
    ["Təchizatçıya ödəniş et", "suppliers", { type: "purchase", id: "p2" }],
  ];
  return (
    <ul
      aria-label={tr("Hazır ssenarilər")}
      className="flex flex-wrap justify-center gap-2"
    >
      {list.map(([label, page, panel]) => (
        <li key={label}>
          <button
            type="button"
            className="pill"
            onClick={() => {
              update((draft) => {
                draft.owner = true;
                draft.page = page;
                draft.panel = panel ?? null;
              });
              onPick();
            }}
          >
            {tr(label)}
          </button>
        </li>
      ))}
    </ul>
  );
}

function DemoSection() {
  const { state, reset } = useDemo();
  const [view, setView] = useState<"app" | "catalog">("app");
  const views = useRef<HTMLDivElement>(null);
  const published = state.products.filter((p) => inCatalog(state, p)).length;
  return (
    <section
      id="demo"
      aria-labelledby="demo-title"
      className="border-b border-black/10 py-14 sm:py-20"
    >
      <div className="mx-auto grid max-w-[90rem] gap-6 px-3 sm:px-6">
        <div className="grid gap-3 px-2 text-center">
          <p className="eyebrow text-accent-dark">{tr("Canlı demo")}</p>
          <h2 id="demo-title" className="section-title">
            {tr("Proqramı elə burada sınayın")}
          </h2>
          <p className="mx-auto max-w-2xl text-body">
            {tr(
              "Satış edin, məhsul əlavə edin, borc bağlayın. Etdiyiniz dəyişiklik müştəri kataloqunda dərhal görünür. Bütün məlumatlar nümunədir, heç nə saxlanılmır.",
            )}
          </p>
        </div>
        <Scenarios onPick={() => setView("app")} />
        <div className="flex flex-wrap justify-center gap-2">
          <div
            role="group"
            aria-label={tr("Demo görünüşü")}
            className="flex flex-wrap justify-center gap-2 xl:hidden"
          >
            <button
              type="button"
              className="pill"
              aria-pressed={view === "app"}
              onClick={() => setView("app")}
            >
              {tr("Proqram")}
            </button>
            <button
              type="button"
              className="pill"
              aria-pressed={view === "catalog"}
              onClick={() => setView("catalog")}
            >
              <span>
                {tr("Müştəri kataloqu ·")}{" "}
                <span key={published} className="count-pop">
                  {published}
                </span>
              </span>
            </button>
          </div>
          <button type="button" className="pill" onClick={reset}>
            <RotateCcw size={14} /> {tr("Demonu sıfırla")}
          </button>
        </div>
        <div
          ref={views}
          className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_19rem]"
        >
          <div
            className={view === "app" ? "min-w-0" : "hidden min-w-0 xl:block"}
          >
            <p className="mb-2 hidden text-sm text-cool xl:block">
              {tr("Sizin ekranınız")}
            </p>
            <Demo
              onShowCatalog={() => {
                setView("catalog");
                views.current?.scrollIntoView();
              }}
            />
          </div>
          <div className={view === "catalog" ? "" : "hidden xl:block"}>
            <p className="mb-2 hidden text-sm text-cool xl:block">
              {tr("Müştərinin telefonu · canlı")}
            </p>
            <CatalogPhone />
          </div>
        </div>
      </div>
    </section>
  );
}

function LanguageSwitch({
  language,
  onLanguage,
}: {
  language: Locale;
  onLanguage: (next: Locale) => void;
}) {
  return (
    <div role="group" aria-label={tr("Dil")} className="flex">
      {locales.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={code === language}
          className="min-h-10 min-w-8 max-[24rem]:min-w-6 text-xs font-semibold text-cool uppercase aria-pressed:text-night aria-pressed:underline aria-pressed:decoration-accent-dark aria-pressed:decoration-2 aria-pressed:underline-offset-8"
          onClick={() => onLanguage(code)}
        >
          {code}
        </button>
      ))}
    </div>
  );
}

export function Site(props: {
  language: Locale;
  onLanguage: (next: Locale) => void;
}) {
  return (
    <>
      <a href="#main" className="skip">
        {tr("Məzmuna keç")}
      </a>
      <header className="sticky top-0 z-30 border-b border-black/10 bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 max-[24rem]:gap-2 max-[24rem]:px-3">
          <a href="#main" className="shrink-0">
            <img
              src={wordmarkLight}
              alt={tr("Misqal")}
              className="h-8 max-[24rem]:h-6"
            />
          </a>
          <nav
            aria-label={tr("Səhifə bölmələri")}
            className="nav-links hidden gap-6 text-sm md:flex"
          >
            <a href="#catalog">{tr("Onlayn kataloq")}</a>
            <a href="#demo">{tr("Canlı demo")}</a>
            <a href="#features">{tr("Funksiyalar")}</a>
            <a href="#contact">{tr("Əlaqə")}</a>
          </nav>
          <div className="flex items-center gap-1 sm:gap-3 max-[24rem]:gap-0.5">
            <LanguageSwitch {...props} />
            {appUrl && (
              <a
                className="inline-flex min-h-10 items-center px-2 text-sm font-semibold max-[24rem]:px-1"
                href={appUrl}
              >
                {tr("Daxil ol")}
              </a>
            )}
            <a
              className="cta cta-dark min-h-10! px-4! text-sm max-[24rem]:px-2.5!"
              href="#contact"
            >
              {tr("Sifariş et")}
            </a>
          </div>
        </div>
      </header>

      <main id="main">
        <section className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-10 px-4 py-14 lg:grid-cols-[minmax(0,1fr)_19rem] lg:py-20">
          <div className="hero-rise grid justify-items-start gap-5">
            <p className="eyebrow flex items-center gap-2">
              <span className="size-2 rounded-full bg-lime" />{" "}
              {tr("Zərgər mağazaları üçün")}
            </p>
            <h1 className="font-heading text-4xl leading-[1.08] font-semibold tracking-tight text-balance sm:text-6xl">
              {tr("Anbarınız qaydasında, vitriniz müştərinin telefonunda")}
            </h1>
            <p className="max-w-xl text-lg text-body">
              {tr(
                "Misqal məhsul uçotunu, satışı, nisyəni, köhnə qızıl qəbulunu və təchizatçı hesablarını bir yerə yığır. Stokdakı məhsullar isə QR kodla açılan onlayn kataloqunuzda görünür.",
              )}
            </p>
            <div className="flex flex-wrap gap-3">
              <a className="cta cta-dark" href="#demo">
                {tr("Canlı demonu sınayın")}
              </a>
              {contact.whatsapp && (
                <a
                  className="cta cta-line"
                  href={whatsappHref()}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle size={18} /> {tr("WhatsApp-da yazın")}
                </a>
              )}
            </div>
          </div>
          <figure className="grid grid-cols-1 justify-items-center gap-3">
            <CatalogPhone />
            <figcaption className="text-center text-sm text-cool">
              {tr("Müştəriniz kataloqu belə görür. Toxunub baxın.")}
            </figcaption>
          </figure>
        </section>

        <section
          id="catalog"
          aria-labelledby="catalog-title"
          className="border-y border-hairline bg-ivory py-16 text-ink sm:py-24"
        >
          <div className="mx-auto grid max-w-6xl gap-10 px-4">
            <div className="grid max-w-2xl gap-4">
              <p className="eyebrow flex items-center gap-2 text-bronze">
                <QrCode size={16} /> {tr("Onlayn kataloq")}
              </p>
              <h2
                id="catalog-title"
                className="font-serif text-4xl leading-[1.05] text-balance sm:text-6xl"
              >
                {tr("Mağaza bağlı olanda da kolleksiyanız açıqdır")}
              </h2>
              <p className="text-lg text-warm">
                {tr(
                  "Ayrıca sayt hazırlamağa və siyahını əl ilə yeniləməyə ehtiyac yoxdur. Kataloq stokunuzla birlikdə yenilənir.",
                )}
              </p>
            </div>
            <ol className="grid gap-4 md:grid-cols-3">
              {steps.map(([title, text], i) => (
                <li
                  key={title}
                  className="lift reveal grid content-start gap-3 rounded-xl border border-hairline bg-white/60 p-6"
                >
                  <span className="font-serif text-4xl text-bronze">
                    {i + 1}
                  </span>
                  <h3 className="font-serif text-2xl">{tr(title)}</h3>
                  <p className="text-warm">{tr(text)}</p>
                </li>
              ))}
            </ol>
            <ul className="grid gap-x-4 gap-y-3 px-6 text-sm md:grid-cols-2">
              {catalogPoints.map((item) => (
                <li key={item} className="flex items-baseline gap-3">
                  <span className="size-1.5 shrink-0 rounded-full bg-bronze" />
                  {tr(item)}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <DemoSection />

        <section
          id="features"
          aria-labelledby="features-title"
          className="mx-auto grid max-w-6xl gap-8 px-4 py-16 sm:py-24"
        >
          <h2 id="features-title" className="section-title">
            {tr("Mağazanın gündəlik işi üçün")}
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <li className="lift reveal grid content-start gap-2 rounded-xl bg-night p-5 text-white">
              <QrCode className="text-lime" />
              <h3 className="font-heading text-lg font-semibold">
                {tr("QR ilə onlayn kataloq")}
              </h3>
              <p className="text-white/70">
                {tr(
                  "Hər mağazanın öz linki. Stokla avtomatik uzlaşır, WhatsApp sorğusu birbaşa sizə gəlir.",
                )}
              </p>
            </li>
            {features.map(({ icon: Icon, title, text }) => (
              <li
                key={title}
                className="lift reveal grid content-start gap-2 rounded-xl border border-black/10 bg-white p-5"
              >
                <Icon className="text-accent-dark" />
                <h3 className="font-heading text-lg font-semibold">
                  {tr(title)}
                </h3>
                <p className="text-body">{tr(text)}</p>
              </li>
            ))}
          </ul>
        </section>

        <section
          id="contact"
          aria-labelledby="contact-title"
          className="bg-night py-16 text-white sm:py-24"
        >
          <div className="mx-auto grid max-w-3xl justify-items-center gap-5 px-4 text-center">
            <h2 id="contact-title" className="section-title">
              {tr("Mağazanız üçün Misqal sifariş edin")}
            </h2>
            <p className="text-white/70">
              {tr(
                "Mağazanız haqqında qısaca yazın. Ehtiyacınızı dəqiqləşdirib şərtləri sizə fərdi təqdim edəcəyik.",
              )}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {contact.whatsapp && (
                <a
                  className="cta cta-lime"
                  href={whatsappHref()}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle size={18} /> {tr("WhatsApp ilə sifariş")}
                </a>
              )}
              {!contact.whatsapp && !contact.email && (
                <p className="text-white/70">
                  {tr("Əlaqə məlumatları tezliklə əlavə olunacaq.")}
                </p>
              )}
              {contact.email && (
                <a className="cta cta-line-light" href={mailHref()}>
                  <Mail size={18} /> {tr("E-poçt yazın")}
                </a>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-night pb-8 text-white/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 border-t border-white/10 px-4 pt-6 text-sm">
          <img src={wordmarkDark} alt={tr("Misqal")} className="h-7" />
          {appUrl && (
            <a href={appUrl} className="underline underline-offset-4">
              {tr("Hesabınız var? Daxil olun")}
            </a>
          )}
          <p>{tr("© 2026 Misqal")}</p>
        </div>
      </footer>
    </>
  );
}
