import { tr } from "./i18n";

/**
 * Contact details used by the order buttons. A button whose value is empty is not
 * shown; with both empty the contact section says the details are coming.
 */
export const contact = {
  /** Digits only, with the country code. */
  whatsapp: "",
  email: "",
};

/** Where existing customers sign in (the apps/web address). */
export const appUrl: string = "https://misqal-staging.pages.dev/";

const greeting = () => tr("Salam! Misqal proqramı ilə maraqlanıram.");

export const whatsappHref = () =>
  `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(greeting())}`;

export const mailHref = () =>
  `mailto:${contact.email}?subject=${encodeURIComponent(tr("Misqal sifarişi"))}&body=${encodeURIComponent(
    `${greeting()}\n\n${tr("Mağazanın adı")}:\n${tr("Telefon")}:\n`,
  )}`;
