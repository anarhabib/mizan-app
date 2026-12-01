import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Check, Copy, Download, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { qrFileName, qrModules, qrPath, qrPng, qrSvg } from "@/shared/lib/qr";

function save(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * QR code and sharing for a public catalog link. Everything is generated on
 * the device; the link is the only data the code contains.
 */
export function QrShare({ url, name }: { url: string; name: string }) {
  const { t } = useTranslation("shell");
  const id = useId();
  const [copied, setCopied] = useState(false);
  const modules = qrModules(url);
  const size = modules.length;

  async function share() {
    try {
      const png = new File([await qrPng(url, name)], qrFileName(name, "png"), {
        type: "image/png",
      });
      const withFile = { title: name, url, files: [png] };
      await navigator.share(
        navigator.canShare?.(withFile) ? withFile : { title: name, url },
      );
    } catch (error) {
      // Closing the share sheet is not an error.
      if (error instanceof DOMException && error.name === "AbortError") return;
      toast.error(t("qr.shareFailed"));
    }
  }

  return (
    <figure
      aria-labelledby={`${id}-caption`}
      className="grid gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-center"
    >
      <svg
        role="img"
        aria-label={t("qr.imageLabel", { name })}
        viewBox={`0 0 ${size} ${size}`}
        shapeRendering="crispEdges"
        className="size-44 justify-self-center rounded-md border bg-white sm:justify-self-start"
      >
        <rect width={size} height={size} fill="#fff" />
        <path fill="#000" d={qrPath(modules)} />
      </svg>
      <div className="grid min-w-0 gap-3">
        <figcaption id={`${id}-caption`} className="grid gap-1">
          <span className="text-sm text-muted-foreground">{t("qr.link")}</span>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium wrap-anywhere underline underline-offset-4"
          >
            {url}
            <span className="sr-only"> ({t("qr.opensNewTab")})</span>
          </a>
        </figcaption>
        <div className="flex flex-wrap gap-2">
          {"share" in navigator && (
            <Button
              type="button"
              className="min-h-10 lg:min-h-8"
              onClick={() => void share()}
            >
              <Share2 aria-hidden="true" />
              {t("qr.share")}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            className="min-h-10 lg:min-h-8"
            onClick={() =>
              void navigator.clipboard.writeText(url).then(
                () => setCopied(true),
                () => toast.error(t("qr.copyFailed")),
              )
            }
          >
            {copied ? (
              <Check aria-hidden="true" />
            ) : (
              <Copy aria-hidden="true" />
            )}
            {copied ? t("qr.copied") : t("qr.copy")}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-10 lg:min-h-8"
            onClick={() =>
              void qrPng(url, name).then(
                (blob) => save(blob, qrFileName(name, "png")),
                () => toast.error(t("qr.downloadFailed")),
              )
            }
          >
            <Download aria-hidden="true" />
            {t("qr.png")}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="min-h-10 lg:min-h-8"
            onClick={() =>
              save(
                new Blob([qrSvg(url)], { type: "image/svg+xml" }),
                qrFileName(name, "svg"),
              )
            }
          >
            <Download aria-hidden="true" />
            {t("qr.svg")}
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">{t("qr.hint")}</p>
        <span className="sr-only" aria-live="polite">
          {copied ? t("qr.copied") : ""}
        </span>
      </div>
    </figure>
  );
}
