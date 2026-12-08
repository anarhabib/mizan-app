import { tr } from "../i18n";
import { useState } from "react";
import { useDemo } from "./store";
import {
  money,
  parseDecimal,
  plain,
  roundPrice,
  type RoundDirection,
} from "./format";
import {
  Badge,
  Button,
  Card,
  Input,
  PhotoPicker,
  Qr,
  Select,
  Switch,
} from "./ui";

type CatalogText = "name" | "address" | "phone" | "hours";
type CatalogFlag = "enabled" | "showPrice" | "showWeight" | "showPurity";

export function Settings() {
  const { state, update } = useDemo();
  const { settings, catalog, team } = state;
  const [purity, setPurity] = useState("");
  const [category, setCategory] = useState("");
  const [email, setEmail] = useState("");
  const text = (key: CatalogText) => (e: { target: { value: string } }) =>
    update((d) => void (d.catalog[key] = e.target.value));
  const toggle = (key: CatalogFlag) => (on: boolean) =>
    update((d) => void (d.catalog[key] = on));
  const demoUrl = `${location.origin}${location.pathname}#demo`;

  return (
    <div className="grid gap-3">
      <h3 className="ui-title">{tr("Tənzimləmələr")}</h3>

      <Card title="Onlayn kataloq">
        <p className="text-xs text-(--ui-muted)">
          {tr("Dəyişiklik müştəri kataloqunda dərhal görünür.")}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Qr value={demoUrl} label="Bu demonun QR kodu" />
          <p className="max-w-60 text-xs text-(--ui-muted)">
            {tr(
              "Proqramda hər mağazanın öz kataloq linki və QR kodu olur. Bu QR isə demonu telefonda açır.",
            )}
          </p>
        </div>
        <Switch
          label="Kataloqu aktiv et"
          checked={catalog.enabled}
          onChange={toggle("enabled")}
        />
        <Switch
          label="Məhsul qiymətini göstər"
          hint="Yalnız sabit satış qiyməti yazılmış məhsullarda görünür."
          checked={catalog.showPrice}
          onChange={toggle("showPrice")}
        />
        <Switch
          label="Çəkini göstər"
          checked={catalog.showWeight}
          onChange={toggle("showWeight")}
        />
        <Switch
          label="Əyarı göstər"
          checked={catalog.showPurity}
          onChange={toggle("showPurity")}
        />
        <div className="grid gap-2 @xl:grid-cols-2">
          <Input
            label="Mağazanın adı"
            value={catalog.name}
            maxLength={40}
            onChange={text("name")}
          />
          <Input
            label="Ünvan"
            value={catalog.address}
            onChange={text("address")}
          />
          <Input
            label="Telefon"
            value={catalog.phone}
            onChange={text("phone")}
          />
          <Input
            label="İş saatları"
            value={catalog.hours}
            onChange={text("hours")}
          />
        </div>
        <PhotoPicker
          label="Loqo seç"
          onPick={(url) => update((d) => void (d.catalog.logo = url))}
        />
      </Card>

      <Card title="Qızıl qiyməti ayarları">
        <p className="text-xs text-(--ui-muted)">
          {tr(
            "1 qram üçün AZN. Yeni satış və köhnə qızıl qəbulu bu qiymətlə hesablanır.",
          )}
        </p>
        {settings.purities
          .filter((p) => p.active)
          .map((p) => (
            <div key={p.value} className="grid grid-cols-2 gap-2">
              {(
                [
                  ["retailRates", "satış"],
                  ["scrapRates", "köhnə qızıl alışı"],
                ] as const
              ).map(([table, name]) => (
                <Input
                  key={table}
                  label={`${p.value} · ${tr(name)}`}
                  inputMode="decimal"
                  defaultValue={
                    settings[table][p.value]
                      ? plain(settings[table][p.value], 4)
                      : ""
                  }
                  onChange={(e) => {
                    const value = parseDecimal(e.target.value, 4);
                    if (value)
                      update((d) => void (d.settings[table][p.value] = value));
                  }}
                />
              ))}
            </div>
          ))}
      </Card>

      <Card title="Qiymətlərin yuvarlaqlaşdırılması">
        <p className="text-xs text-(--ui-muted)">
          {tr(
            "Hesablanan satış qiymətinə və köhnə qızılın dəyərinə tətbiq olunur.",
          )}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Select
            label="Addım"
            value={String(settings.roundStep)}
            onChange={(e) =>
              update(
                (d) => void (d.settings.roundStep = Number(e.target.value)),
              )
            }
            options={[
              ["0", "Söndürülüb"],
              ["1", "1 AZN"],
              ["5", "5 AZN"],
              ["10", "10 AZN"],
            ]}
          />
          <Select
            label="İstiqamət"
            value={settings.roundDirection}
            onChange={(e) =>
              update(
                (d) =>
                  void (d.settings.roundDirection = e.target
                    .value as RoundDirection),
              )
            }
            options={[
              ["nearest", "Ən yaxın"],
              ["up", "Yuxarı"],
              ["down", "Aşağı"],
            ]}
          />
        </div>
        <p>
          {tr("Nümunə:")} {money(21056)} →{" "}
          <b>
            {money(
              roundPrice(21056, settings.roundStep, settings.roundDirection),
            )}
          </b>
        </p>
      </Card>

      <Card title="Valyutalar">
        <p className="text-xs text-(--ui-muted)">
          {tr("Standart satış valyutası AZN. Ödəniş üçün əlavə valyutalar:")}
        </p>
        <div className="flex flex-wrap gap-4">
          {["USD", "EUR", "TRY"].map((code) => (
            <label key={code} className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={settings.saleCurrencies.includes(code)}
                onChange={(e) =>
                  update((d) => {
                    d.settings.saleCurrencies = e.target.checked
                      ? [...d.settings.saleCurrencies, code]
                      : d.settings.saleCurrencies.filter((x) => x !== code);
                  })
                }
              />
              {code}
            </label>
          ))}
        </div>
      </Card>

      <Card title="Alış qiymətinin görünməsi">
        <Switch
          label="Satıcılar alış qiymətini görsün"
          hint="Yoxlamaq üçün yuxarıda “Satıcı” rejiminə keçin və məhsulu açın."
          checked={settings.staffSeesCost}
          onChange={(on) => update((d) => void (d.settings.staffSeesCost = on))}
        />
      </Card>

      <Card title="Əyarlar">
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const value = Number(purity);
            const exists = settings.purities.some((p) => p.value === value);
            if (!/^\d{3}$/.test(purity) || exists) return;
            update(
              (d) => void d.settings.purities.push({ value, active: true }),
              "Əyar əlavə edildi.",
            );
            setPurity("");
          }}
        >
          <Input
            label="Yeni əyar"
            inputMode="numeric"
            placeholder="875"
            value={purity}
            onChange={(e) => setPurity(e.target.value)}
          />
          <Button variant="solid" type="submit">
            {tr("Əlavə et")}
          </Button>
        </form>
        {settings.purities.map((p) => (
          <Switch
            key={p.value}
            label={String(p.value)}
            checked={p.active}
            onChange={(on) =>
              update((d) => {
                d.settings.purities.find((x) => x.value === p.value)!.active =
                  on;
              })
            }
          />
        ))}
      </Card>

      <Card title="Məhsul kateqoriyaları">
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const name = category.trim();
            const exists = settings.categories.some((c) => c.name === name);
            if (!name || exists) return;
            update(
              (d) => void d.settings.categories.push({ name, active: true }),
              "Kateqoriya əlavə edildi.",
            );
            setCategory("");
          }}
        >
          <Input
            label="Kateqoriyanın adı"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
          <Button variant="solid" type="submit">
            {tr("Əlavə et")}
          </Button>
        </form>
        {settings.categories.map((c) => (
          <Switch
            key={c.name}
            label={c.name}
            checked={c.active}
            onChange={(on) =>
              update((d) => {
                d.settings.categories.find((x) => x.name === c.name)!.active =
                  on;
              })
            }
          />
        ))}
      </Card>

      <Card title="Komanda">
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (!email.trim()) return;
            update(
              (d) =>
                void d.team.push({ email: email.trim(), status: "Gözləyir" }),
              "Demo: dəvət siyahıya əlavə edildi, e-poçt göndərilmir.",
            );
            setEmail("");
          }}
        >
          <Input
            label="Satıcını dəvət et"
            type="email"
            required
            placeholder="ad@numune.az"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button variant="solid" type="submit">
            {tr("Dəvət et")}
          </Button>
        </form>
        {team.map((member, i) => (
          <p key={i} className="flex justify-between gap-2">
            <span className="truncate">{member.email}</span>
            <Badge tone={member.status === "Aktiv" ? "good" : "warn"}>
              {tr(member.status)}
            </Badge>
          </p>
        ))}
      </Card>
    </div>
  );
}
