import { AlertTriangle, ExternalLink, RefreshCw, Sparkles } from "lucide-react";
import { Spinner } from "../components/Spinner";
import { Skeleton } from "../components/Skeleton";
import { useAppContext } from "../context/AppContext";
import type { RepairResearchLText } from "../types";
import type { RepairResearchState } from "./useRepairResearch";
import { ResearchFeedback, ResearchPastRepairs, ResearchQuestions } from "./RepairResearchExtras";

export function RepairResearchTab({ research }: { research: RepairResearchState }) {
  const { t, i18n, formatDisplayDateTime } = useAppContext();
  const lang: "de" | "en" = i18n.language?.startsWith("en") ? "en" : "de";
  const tx = (text: RepairResearchLText | null | undefined): string => (text ? text[lang] || text.de || text.en : "");

  const { data, isLoading, isStarting, isRunning, startError, start } = research;
  const run = data?.research ?? null;
  const result = run?.status === "COMPLETED" ? run.result : null;

  const runButton = data?.canRun ? (
    <button type="button" className="btn-quiet research-run-btn" disabled={isStarting || isRunning} onClick={() => void start()}>
      <RefreshCw size={14} /> {run ? t("researchRerun") : t("researchStart")}
    </button>
  ) : null;

  return (
    <section aria-label={t("tabResearch")} className="research">
      <div className="research-header">
        <h3>
          <Sparkles size={16} /> {t("researchTitle")}
        </h3>
        {!isRunning && runButton}
      </div>
      <p className="field-help">{t("researchDisclaimer")}</p>

      {startError && <p className="message error">{t("researchStartFailed")}</p>}

      {isLoading ? (
        <div aria-busy="true">
          <Skeleton width="100%" height="1.2em" count={4} />
        </div>
      ) : !run ? (
        <p className="field-help">{data?.canRun ? t("researchNone") : t("researchNoneReadOnly")}</p>
      ) : isRunning ? (
        <div className="research-running" aria-live="polite">
          <Spinner size={18} label={t("researchRunning")} />
          <span>{t("researchRunning")}</span>
        </div>
      ) : run.status === "FAILED" ? (
        <div className="research-box research-box-error" role="alert">
          <strong>{t("researchFailed")}</strong>
          {run.errorMessage && <div className="field-help">{run.errorMessage}</div>}
        </div>
      ) : result ? (
        <>
          {data?.outdated && (
            <div className="research-box research-box-warning">
              <AlertTriangle size={15} /> {t("researchOutdated")}
            </div>
          )}

          {result.safetyWarnings.length > 0 && (
            <div className="research-box research-box-warning research-safety">
              <strong>
                <AlertTriangle size={15} /> {t("researchSafety")}
              </strong>
              <ul>
                {result.safetyWarnings.map((warning, index) => (
                  <li key={index}>{tx(warning)}</li>
                ))}
              </ul>
            </div>
          )}

          {tx(result.summary) && <p className="research-summary">{tx(result.summary)}</p>}

          <dl className="research-facts">
            {(result.device.brand || result.device.model) && (
              <>
                <dt>{t("researchDevice")}</dt>
                <dd>
                  {[result.device.brand, result.device.model].filter(Boolean).join(" ")}{" "}
                  <span className="field-help inline-help">
                    ({t("researchConfidence")}: {t(`researchLevel_${result.device.confidence}`)})
                  </span>
                </dd>
              </>
            )}
            <dt>{t("researchRepairability")}</dt>
            <dd>
              <span className={`research-chip research-chip-${result.repairability.rating}`}>
                {t(`researchRating_${result.repairability.rating}`)}
              </span>{" "}
              {tx(result.repairability.note)}
            </dd>
          </dl>

          {result.likelyCauses.length > 0 && (
            <>
              <h4>{t("researchCauses")}</h4>
              <ol className="research-causes">
                {result.likelyCauses.map((cause, index) => (
                  <li key={index}>
                    <div className="research-cause-title">
                      <strong>{tx(cause.title)}</strong>
                      <span className={`research-chip research-chip-level-${cause.likelihood}`}>
                        {t(`researchLevel_${cause.likelihood}`)}
                      </span>
                    </div>
                    {tx(cause.explanation) && <p>{tx(cause.explanation)}</p>}
                    {cause.checks.length > 0 && (
                      <>
                        <div className="research-sublabel">{t("researchChecks")}</div>
                        <ul>
                          {cause.checks.map((check, checkIndex) => (
                            <li key={checkIndex}>{tx(check)}</li>
                          ))}
                        </ul>
                      </>
                    )}
                  </li>
                ))}
              </ol>
            </>
          )}

          {result.knownIssues.length > 0 && (
            <>
              <h4>{t("researchKnownIssues")}</h4>
              <ul className="research-list">
                {result.knownIssues.map((issue, index) => (
                  <li key={index}>{tx(issue)}</li>
                ))}
              </ul>
            </>
          )}

          {run && <ResearchPastRepairs run={run} />}

          {result.openingTips.length > 0 && (
            <>
              <h4>{t("researchOpening")}</h4>
              <ul className="research-list">
                {result.openingTips.map((tip, index) => (
                  <li key={index}>{tx(tip)}</li>
                ))}
              </ul>
            </>
          )}

          {result.partsAndTools.length > 0 && (
            <>
              <h4>{t("researchParts")}</h4>
              <ul className="research-list">
                {result.partsAndTools.map((part, index) => (
                  <li key={index}>
                    <strong>{tx(part.name)}</strong>
                    {part.partNumber && <code className="research-partno">{part.partNumber}</code>}
                    {tx(part.note) && <> – {tx(part.note)}</>}
                  </li>
                ))}
              </ul>
            </>
          )}

          {result.questionsForCustomer.length > 0 && (
            <>
              <h4>{t("researchQuestions")}</h4>
              <ul className="research-list">
                {result.questionsForCustomer.map((question, index) => (
                  <li key={index}>{tx(question)}</li>
                ))}
              </ul>
            </>
          )}

          <h4>{t("researchSources")}</h4>
          {result.sources.length === 0 ? (
            <p className="field-help">{t("researchNoSources")}</p>
          ) : (
            <ul className="research-list research-sources">
              {result.sources.map((source) => (
                <li key={source.url}>
                  <a href={source.url} target="_blank" rel="noopener noreferrer nofollow">
                    {source.title} <ExternalLink size={12} />
                  </a>
                  {tx(source.note) && <div className="field-help inline-help">{tx(source.note)}</div>}
                </li>
              ))}
            </ul>
          )}

          <p className="field-help research-meta">
            {t("researchMeta", {
              date: formatDisplayDateTime(run.completedAt ?? run.createdAt),
              searches: run.searchCount ?? 0,
            })}
            {run.trigger === "MANUAL" && run.requestedBy
              ? ` · ${t("researchRequestedBy", { name: run.requestedBy.fullName || run.requestedBy.username })}`
              : ` · ${t("researchAutomatic")}`}
            {data && data.runCount > 1 ? ` · ${t("researchRunCount", { count: data.runCount })}` : ""}
          </p>

          {run && <ResearchQuestions research={research} run={run} />}
          {run && <ResearchFeedback key={run.id} research={research} run={run} />}
        </>
      ) : null}
    </section>
  );
}
