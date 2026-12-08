import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { Site } from "./Site";
import { DemoProvider } from "./demo/store";
import {
  initialLocale,
  rememberLocale,
  tr,
  useLocaleValue,
  type Locale,
} from "./i18n";

function Root() {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  useLocaleValue(locale);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.title = tr(
      "Misqal — zərgər mağazası üçün anbar, satış və onlayn kataloq",
    );
  }, [locale]);

  return (
    <DemoProvider>
      <Site
        language={locale}
        onLanguage={(next) => {
          rememberLocale(next);
          setLocale(next);
        }}
      />
    </DemoProvider>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
