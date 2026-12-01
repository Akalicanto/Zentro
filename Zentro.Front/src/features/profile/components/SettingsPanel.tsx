import { Button } from "../../../shared/ui/index.tsx";
import ModalFrame from "../../../shared/components/ModalFrame.tsx";
import { useRef, useState } from "react";
import ResetProfileDialog from "./ResetProfileDialog.tsx";
import SalaryReference from "./SalaryReference.tsx";
import MailBackupSettings from "./MailBackupSettings.tsx";
import {
  X,
  Wallet,
  Banknote,
  Sparkles,
  House,
  Pencil,
  SlidersHorizontal,
  Landmark,
  Download,
  Upload,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  cashTotals,
  wealthTotals,
  euro,
  monthName,
  type Profile,
} from "../../../domain/index.ts";
import type { OpenProfileForm } from "../types.ts";

type Props = {
  data: Profile;
  open: OpenProfileForm;
  close: () => void;
  formError: string;
  exportBackup: () => void;
  importBackup: (event: React.ChangeEvent<HTMLInputElement>) => Promise<void>;
  pendingImport: { name: string; data: Profile } | null;
  confirmImport: () => void;
  cancelImport: () => void;
  resetProfile: () => Promise<void>;
  saveProfile: (profile: Profile) => boolean;
};

const percent = (value: number) => `${(value / 100).toLocaleString("es-ES")} %`;

export default function SettingsPanel({
  data,
  open,
  close,
  formError,
  exportBackup,
  importBackup,
  pendingImport,
  confirmImport,
  cancelImport,
  resetProfile,
  saveProfile,
}: Props) {
  const importInput = useRef<HTMLInputElement>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [payDayError, setPayDayError] = useState("");
  if (resetOpen)
    return (
      <ResetProfileDialog
        onCancel={() => setResetOpen(false)}
        onComplete={close}
        resetProfile={resetProfile}
        exportBackup={exportBackup}
      />
    );

  const balances = [
    {
      title: "Saldo actual de ING",
      note: "El dinero que tienes ahora en tu cuenta diaria.",
      value: cashTotals(data).current,
      type: "balance" as const,
      Icon: Wallet,
      tone: "violet",
    },
    {
      title: "Efectivo",
      note: "El dinero que tienes en mano.",
      value: data.cash ?? 0,
      type: "cashBalance" as const,
      Icon: Banknote,
      tone: "sage",
    },
    {
      title: "Intereses acumulados",
      note: "El saldo de intereses que tienes registrado.",
      value: wealthTotals(data).interest,
      type: "interestBalance" as const,
      Icon: Sparkles,
      tone: "peach",
    },
    {
      title: "Hipoteca ofrecida",
      note:
        [
          data.mortgageBank,
          data.mortgageYears ? `${data.mortgageYears} años` : null,
        ]
          .filter(Boolean)
          .join(" · ") || "El importe que te ofrece el banco.",
      value: data.mortgageOffer,
      type: "mortgageBalance" as const,
      Icon: House,
      tone: "blue",
    },
  ];

  return (
    <ModalFrame onClose={close}>
      <section
        className="modal settings-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
      >
        <div className="settings-heading">
          <span className="settings-heading-icon">
            <SlidersHorizontal size={25} />
          </span>
          <div>
            <h2 id="settings-title">Configuración</h2>
            <p>Tus cifras y preferencias, en un solo lugar.</p>
          </div>
          <Button
            className="icon"
            aria-label="Cerrar configuración"
            onClick={close}
          >
            <X />
          </Button>
        </div>
        {formError && (
          <p className="error" role="alert">
            {formError}
          </p>
        )}
        <section
          className="settings-section"
          aria-labelledby="settings-balances-title"
        >
          <h3 id="settings-balances-title">Saldos que actualizas tú</h3>
          <div className="settings-balances">
            {balances.map(({ title, note, value, type, Icon, tone }) => (
              <article
                className={`settings-balance settings-${tone}`}
                key={type}
              >
                <div className="settings-balance-top">
                  <Icon size={22} />
                  <Button
                    className="history-edit-toggle"
                    aria-label={`Editar ${title}`}
                    onClick={() => open({ type })}
                  >
                    <Pencil size={15} />
                    Editar
                  </Button>
                </div>
                <h4>{title}</h4>
                <strong>{value == null ? "Sin indicar" : euro(value)}</strong>
                <p>{note}</p>
              </article>
            ))}
          </div>
        </section>
        <SalaryReference data={data} onSave={saveProfile} />
        <section
          className="settings-section"
          aria-labelledby="salary-pay-day-title"
        >
          <h3 id="salary-pay-day-title">Día de cobro</h3>
          <label>
            <span className="settings-intro">Día de cobro de la nómina</span>{" "}
            <select
              value={data.salaryPayDay ?? 31}
              onChange={(event) => {
                setPayDayError("");
                try {
                  if (
                    !saveProfile({
                      ...data,
                      salaryPayDay: Number(event.target.value),
                    })
                  )
                    setPayDayError("No se pudo guardar el día de cobro.");
                } catch (error) {
                  setPayDayError(
                    error instanceof Error
                      ? error.message
                      : "No se pudo guardar el día de cobro.",
                  );
                }
              }}
            >
              <option value={31}>Último día del mes</option>
              {Array.from({ length: 30 }, (_, index) => index + 1).map(
                (day) => (
                  <option key={day} value={day}>
                    Día {day}
                  </option>
                ),
              )}
            </select>
          </label>
          <p className="settings-intro">
            Hasta que llegue el día de cobro, el prompt toma como referencia el
            mes anterior. En meses más cortos, se usa el último día disponible.
          </p>
          {payDayError && (
            <p className="error" role="alert">
              {payDayError}
            </p>
          )}
        </section>
        <section
          className="settings-section settings-plan"
          aria-labelledby="settings-plan-title"
        >
          <div className="section-title">
            <div>
              <h3 id="settings-plan-title">Tu plan mensual</h3>
              <p>Lo que te propones aportar cada mes.</p>
            </div>
            <Button
              className="history-edit-toggle"
              aria-label="Editar plan mensual"
              onClick={() => open({ type: "plan" })}
            >
              <Pencil size={15} />
              Editar
            </Button>
          </div>
          <dl className="settings-plan-values">
            <div>
              <dt>Ahorro</dt>
              <dd>{euro(data.plan.saving)}</dd>
            </div>
            <div>
              <dt>Inversión</dt>
              <dd>{euro(data.plan.investment)}</dd>
            </div>
            <div>
              <dt>Reposición de deuda</dt>
              <dd>{euro(data.plan.repayment)}</dd>
            </div>
          </dl>
          <p className="settings-plan-dates">
            {monthName(data.plan.start)} → {monthName(data.plan.horizon)}
            {data.plan.savingsTarget !== null && (
              <span>Objetivo de ahorro: {euro(data.plan.savingsTarget)}</span>
            )}
          </p>
        </section>
        <section
          className="settings-section"
          aria-labelledby="settings-placements-title"
        >
          <h3 id="settings-placements-title">Condiciones de tu ahorro</h3>
          <p className="settings-intro">
            Capital, tipo de interés, retención y plazo de tus destinos.
          </p>
          <div className="settings-placements">
            {(data.savingsPlacements ?? []).map((row) => (
              <article className="settings-placement" key={row.id}>
                <span className="settings-provider">
                  <Landmark size={22} />
                </span>
                <div>
                  <h4>{row.name}</h4>
                  <p>
                    {percent(row.annualRateBps)} {row.rateType.toUpperCase()} ·{" "}
                    {row.amount === null
                      ? "Resto automático"
                      : euro(row.amount)}
                  </p>
                </div>
                <Button
                  className="history-edit-toggle"
                  aria-label={`Configurar ${row.name}`}
                  onClick={() => open({ type: "placement", item: row })}
                >
                  <Pencil size={15} />
                  Editar
                </Button>
              </article>
            ))}
            {!data.savingsPlacements?.length && (
              <p className="settings-intro">
                Todavía no has definido ningún destino del ahorro.
              </p>
            )}
          </div>
        </section>
        <section
          className="settings-section settings-backups"
          aria-labelledby="settings-backups-title"
        >
          <h3 id="settings-backups-title">
            <ShieldCheck size={20} />
            <span>Copias de seguridad</span>
          </h3>
          <p>Exporta tus datos o recupera una copia anterior.</p>
          <div className="button-row">
            <Button onClick={exportBackup}>
              <Download size={17} />
              Exportar copia
            </Button>
            <Button onClick={() => importInput.current?.click()}>
              <Upload size={17} />
              Importar copia
            </Button>
            <input
              ref={importInput}
              aria-label="Importar copia de seguridad"
              type="file"
              hidden
              accept=".json,application/json"
              onChange={importBackup}
            />
          </div>
          <MailBackupSettings />
          {pendingImport && (
            <div
              className="backup-review"
              role="region"
              aria-labelledby="backup-review-title"
            >
              <h4 id="backup-review-title">Revisar copia antes de importar</h4>
              <p>{pendingImport.name}</p>
              <dl>
                <div>
                  <dt>Meses de ahorro</dt>
                  <dd>{pendingImport.data.savings.length}</dd>
                </div>
                <div>
                  <dt>Meses de inversión</dt>
                  <dd>{pendingImport.data.investment.length}</dd>
                </div>
                <div>
                  <dt>Deudas</dt>
                  <dd>{pendingImport.data.debts?.length ?? 0}</dd>
                </div>
              </dl>
              <p>
                Esta copia sustituirá tus datos actuales. Puedes exportarlos
                antes de continuar.
              </p>
              <div className="button-row">
                <Button onClick={cancelImport}>Cancelar importación</Button>
                <Button className="primary" onClick={confirmImport}>
                  Sustituir datos con esta copia
                </Button>
              </div>
            </div>
          )}
        </section>
        <section
          className="settings-section settings-danger"
          aria-labelledby="settings-danger-title"
        >
          <h3 id="settings-danger-title">Empezar de nuevo</h3>
          <p>
            Vacía todos tus datos financieros y vuelve a configurar Zentro desde
            cero.
          </p>
          <Button
            className="danger-action"
            onClick={() => {
              cancelImport();
              setResetOpen(true);
            }}
          >
            <Trash2 size={17} />
            Borrar todos los datos
          </Button>
        </section>
      </section>
    </ModalFrame>
  );
}
