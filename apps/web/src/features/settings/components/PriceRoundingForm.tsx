import { useId, useState } from "react";
import {
  currencyMinorUnits,
  priceRoundingModes,
  priceRoundingSteps,
  roundPrice,
  type OrganizationSettings,
  type PriceRoundingInput,
} from "@mizan/contracts";
import { useTranslation } from "react-i18next";
import { Label } from "@/components/ui/label";
import { MoneyText } from "@/shared/ui/MoneyText";
import { OptionSelect } from "@/shared/ui/OptionSelect";
import { PendingButton } from "@/shared/ui/PendingButton";

const exampleAmount = "210.56";

export function PriceRoundingForm({
  settings,
  busy,
  saving,
  error,
  save,
}: {
  settings: OrganizationSettings;
  busy: boolean;
  saving: boolean;
  error?: string;
  save: (body: PriceRoundingInput) => void;
}) {
  const { t } = useTranslation("settings");
  const id = useId();
  const [step, setStep] = useState<PriceRoundingInput["step"]>(
    settings.priceRounding?.step ?? 0,
  );
  const [mode, setMode] = useState<PriceRoundingInput["mode"]>(
    settings.priceRounding?.mode ?? "NEAREST",
  );
  const currency = settings.defaultCurrency;
  const minorUnits = currencyMinorUnits(currency);
  const example = step
    ? roundPrice(exampleAmount, { step, mode }, minorUnits)
    : exampleAmount;
  return (
    <section
      className="grid gap-4 rounded-lg border bg-card p-4"
      aria-labelledby={`${id}-title`}
    >
      <div>
        <h2 id={`${id}-title`} className="font-heading text-base font-semibold">
          {t("rounding.title")}
        </h2>
        <p className="mt-2 text-muted-foreground">
          {t("rounding.description")}
        </p>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save({ step, mode });
        }}
      >
        <fieldset disabled={busy} className="grid gap-3">
          <div className="grid gap-3 sm:grid-cols-2 sm:max-w-md">
            <div className="grid gap-2">
              <Label htmlFor={`${id}-step`}>{t("rounding.step")}</Label>
              <OptionSelect
                id={`${id}-step`}
                disabled={busy}
                value={String(step)}
                onChange={(value) =>
                  setStep(
                    priceRoundingSteps.find(
                      (entry) => String(entry) === value,
                    ) ?? 0,
                  )
                }
                options={[
                  { value: "0", label: t("rounding.none") },
                  ...priceRoundingSteps.map((value) => ({
                    value: String(value),
                    label: `${value} ${currency}`,
                  })),
                ]}
              />
            </div>
            {step !== 0 && (
              <div className="grid gap-2">
                <Label htmlFor={`${id}-mode`}>{t("rounding.mode")}</Label>
                <OptionSelect
                  id={`${id}-mode`}
                  disabled={busy}
                  value={mode}
                  onChange={(value) =>
                    setMode(
                      priceRoundingModes.find((entry) => entry === value) ??
                        "NEAREST",
                    )
                  }
                  options={priceRoundingModes.map((value) => ({
                    value,
                    label: t(`rounding.modes.${value}`),
                  }))}
                />
              </div>
            )}
          </div>
          <p className="text-sm" aria-live="polite">
            {t("rounding.example")}{" "}
            <MoneyText value={{ amount: exampleAmount, currency }} />
            {" → "}
            <strong>
              <MoneyText value={{ amount: example, currency }} />
            </strong>
          </p>
          <PendingButton
            pending={saving}
            type="submit"
            className="min-h-11 justify-self-start lg:min-h-9"
          >
            {t("rounding.save")}
          </PendingButton>
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
        </fieldset>
      </form>
    </section>
  );
}
