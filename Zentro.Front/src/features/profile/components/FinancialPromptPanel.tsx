import { useState } from "react";
import { Copy } from "lucide-react";
import type { Profile } from "../../../domain/types.ts";
import { Button, Surface } from "../../../shared/ui/index.tsx";
import { financialPrompt } from "../services/financialPrompt.ts";

export default function FinancialPromptPanel({
  profile,
}: {
  profile: Profile;
}) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const [feedback, setFeedback] = useState("");

  async function copy() {
    try {
      await navigator.clipboard.writeText(financialPrompt(profile));
      setFeedback("Prompt copiado.");
    } catch {
      setPreviewOpen(true);
      setFeedback("Selecciona el texto de la vista previa y cópialo.");
    }
  }

  return (
    <Surface
      component="section"
      className="panel financial-prompt"
      aria-labelledby="financial-prompt-title"
    >
      <div className="section-title">
        <div>
          <h3 id="financial-prompt-title">Prompt con tus datos financieros</h3>
          <p>
            Una plantilla fija con tus cifras actuales de ahorro, intereses,
            inversión y deuda interna.
          </p>
        </div>
        <Button type="button" className="primary" onClick={() => void copy()}>
          <Copy size={17} aria-hidden="true" />
          Copiar prompt
        </Button>
      </div>
      <details
        open={previewOpen}
        onToggle={(event) => setPreviewOpen(event.currentTarget.open)}
      >
        <summary>Vista previa del prompt</summary>
        {previewOpen && (
          <textarea
            aria-label="Vista previa del prompt financiero"
            readOnly
            rows={12}
            value={financialPrompt(profile)}
          />
        )}
      </details>
      {feedback && (
        <p className="financial-prompt-feedback" role="status">
          {feedback}
        </p>
      )}
    </Surface>
  );
}
