import { useState } from "react";
import { ExternalLink, MessageCircleQuestion, Send, ThumbsDown, ThumbsUp } from "lucide-react";
import { Spinner } from "../components/Spinner";
import { useAppContext } from "../context/AppContext";
import type { RepairResearchLText, RepairResearchRun } from "../types";
import type { RepairResearchState } from "./useRepairResearch";

const MAX_QUESTIONS = 10;

function useResearchLanguage() {
  const { i18n } = useAppContext();
  const lang: "de" | "en" = i18n.language?.startsWith("en") ? "en" : "de";
  return (text: RepairResearchLText | null | undefined): string => (text ? text[lang] || text.de || text.en : "");
}

/** What the café learned from similar repairs it has done before, with links to them. */
export function ResearchPastRepairs({ run }: { run: RepairResearchRun }) {
  const { t, openRepairDetail } = useAppContext();
  const tx = useResearchLanguage();
  const experience = run.result?.ownExperience ?? [];
  const pastRepairs = run.pastRepairs ?? [];
  if (experience.length === 0 && pastRepairs.length === 0) return null;

  return (
    <>
      <h4>{t("researchOwnExperience")}</h4>
      {experience.length > 0 ? (
        <ul className="research-list">
          {experience.map((point, index) => (
            <li key={index}>{tx(point)}</li>
          ))}
        </ul>
      ) : (
        <p className="field-help">{t("researchOwnExperienceNone")}</p>
      )}
      {pastRepairs.length > 0 && (
        <div className="research-past-repairs">
          <span className="research-sublabel">{t("researchPastRepairs")}</span>
          {pastRepairs.map((past) => (
            <button
              key={past.id}
              type="button"
              className="btn-quiet research-past-repair"
              onClick={() => openRepairDetail(past.id)}
            >
              <strong>{past.ref}</strong> {past.item}
              {past.outcome && (
                <span className={`research-chip research-chip-outcome-${past.outcome.toLowerCase()}`}>
                  {t(`researchOutcome_${past.outcome}`)}
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

/** Follow-up questions to the AI about this briefing. Questions and answers stay on the record. */
export function ResearchQuestions({ research, run }: { research: RepairResearchState; run: RepairResearchRun }) {
  const { t } = useAppContext();
  const tx = useResearchLanguage();
  const [draft, setDraft] = useState("");
  const [error, setError] = useState(false);
  const questions = run.questions ?? [];
  const canAsk = research.data?.canRun === true && questions.length < MAX_QUESTIONS;
  const busy = research.isAnswering || research.isAsking;

  async function submit(): Promise<void> {
    const question = draft.trim();
    if (question.length < 3 || busy) return;
    setError(false);
    const accepted = await research.ask(question);
    if (accepted) setDraft("");
    else setError(true);
  }

  if (questions.length === 0 && !canAsk) return null;

  return (
    <div className="research-questions">
      <h4>
        <MessageCircleQuestion size={16} /> {t("researchFollowUpTitle")}
      </h4>
      {questions.map((entry) => (
        <div key={entry.id} className="research-qa">
          <div className="research-qa-question">
            {entry.question}
            {entry.askedBy && (
              <span className="field-help inline-help"> – {entry.askedBy.fullName || entry.askedBy.username}</span>
            )}
          </div>
          {entry.status === "COMPLETED" && entry.answer ? (
            <>
              <div className="research-qa-answer">{tx(entry.answer.text)}</div>
              {entry.answer.sources.length > 0 && (
                <ul className="research-list research-sources">
                  {entry.answer.sources.map((source) => (
                    <li key={source.url}>
                      <a href={source.url} target="_blank" rel="noopener noreferrer nofollow">
                        {source.title} <ExternalLink size={12} />
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : entry.status === "FAILED" ? (
            <div className="message error">{t("researchFollowUpFailed")}</div>
          ) : (
            <div className="research-running" aria-live="polite">
              <Spinner size={16} label={t("researchFollowUpRunning")} />
              <span>{t("researchFollowUpRunning")}</span>
            </div>
          )}
        </div>
      ))}
      {canAsk && (
        <div className="research-ask">
          <textarea
            rows={2}
            maxLength={600}
            value={draft}
            placeholder={t("researchFollowUpPlaceholder")}
            aria-label={t("researchFollowUpTitle")}
            disabled={busy}
            onChange={(event) => setDraft(event.target.value)}
          />
          <button type="button" disabled={busy || draft.trim().length < 3} onClick={() => void submit()}>
            <Send size={14} /> {t("researchFollowUpAsk")}
          </button>
        </div>
      )}
      {error && <p className="message error">{t("researchFollowUpError")}</p>}
    </div>
  );
}

/** Feedback from the repairer. Saved straight away on every change. Render with key={run.id}. */
export function ResearchFeedback({ research, run }: { research: RepairResearchState; run: RepairResearchRun }) {
  const { t, formatDisplayDateTime } = useAppContext();
  const tx = useResearchLanguage();
  const [helpful, setHelpful] = useState<boolean | null>(run.feedbackHelpful ?? null);
  const [causeIndex, setCauseIndex] = useState<number | null>(run.feedbackCauseIndex ?? null);
  const [note, setNote] = useState(run.feedbackNote ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const causes = run.result?.likelyCauses ?? [];
  const canEdit = research.data?.canRun === true;

  if (!canEdit && run.feedbackHelpful == null && run.feedbackCauseIndex == null) return null;

  async function save(next: { helpful: boolean | null; causeIndex: number | null; note: string }): Promise<void> {
    setState("saving");
    const ok = await research.saveFeedback(run.id, {
      helpful: next.helpful,
      causeIndex: next.causeIndex,
      note: next.note.trim() || null,
    });
    setState(ok ? "saved" : "error");
  }

  return (
    <div className="research-feedback">
      <h4>{t("researchFeedbackTitle")}</h4>
      <p className="field-help">{t("researchFeedbackHint")}</p>
      <div className="research-feedback-row">
        <span>{t("researchFeedbackHelpful")}</span>
        <button
          type="button"
          className={`research-toggle${helpful === true ? " active" : ""}`}
          aria-pressed={helpful === true}
          disabled={!canEdit}
          onClick={() => {
            const value = helpful === true ? null : true;
            setHelpful(value);
            void save({ helpful: value, causeIndex, note });
          }}
        >
          <ThumbsUp size={14} /> {t("yes")}
        </button>
        <button
          type="button"
          className={`research-toggle${helpful === false ? " active" : ""}`}
          aria-pressed={helpful === false}
          disabled={!canEdit}
          onClick={() => {
            const value = helpful === false ? null : false;
            setHelpful(value);
            void save({ helpful: value, causeIndex, note });
          }}
        >
          <ThumbsDown size={14} /> {t("no")}
        </button>
      </div>
      {causes.length > 0 && (
        <label className="research-feedback-field">
          {t("researchFeedbackCause")}
          <select
            value={causeIndex === null ? "" : String(causeIndex)}
            disabled={!canEdit}
            onChange={(event) => {
              const value = event.target.value === "" ? null : Number(event.target.value);
              setCauseIndex(value);
              void save({ helpful, causeIndex: value, note });
            }}
          >
            <option value="">{t("researchFeedbackCauseUnknown")}</option>
            {causes.map((cause, index) => (
              <option key={index} value={index}>
                {index + 1}. {tx(cause.title)}
              </option>
            ))}
            <option value="-1">{t("researchFeedbackCauseNone")}</option>
          </select>
        </label>
      )}
      <label className="research-feedback-field">
        {t("researchFeedbackNote")}
        <input
          value={note}
          maxLength={1000}
          disabled={!canEdit}
          onChange={(event) => setNote(event.target.value)}
          onBlur={() => {
            if (note.trim() !== (run.feedbackNote ?? "")) void save({ helpful, causeIndex, note });
          }}
        />
      </label>
      <p className="field-help" aria-live="polite">
        {state === "saving" && t("researchFeedbackSaving")}
        {state === "saved" && t("researchFeedbackSaved")}
        {state === "error" && t("researchFeedbackError")}
        {state === "idle" && run.feedbackAt && t("researchFeedbackSavedAt", { date: formatDisplayDateTime(run.feedbackAt) })}
      </p>
    </div>
  );
}
