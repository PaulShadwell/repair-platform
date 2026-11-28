import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../api";
import { shrinkPhoto } from "../services/photo";
import type { RepairIntakeAnswer, RepairResearchLText, TypePlateReading } from "../types";

const TYPE_PLATE_QUESTION: RepairResearchLText = { de: "Angaben auf dem Typenschild", en: "Type plate details" };

export type IntakeDraft = {
  productType: string;
  brand: string;
  model: string;
  itemName: string;
  problemDescription: string;
};

type TypePlateState = {
  file: File | null;
  status: "idle" | "reading" | "done" | "nothing" | "failed";
  reading: TypePlateReading | null;
};

const EMPTY_TYPE_PLATE: TypePlateState = { file: null, status: "idle", reading: null };

function draftSignature(draft: IntakeDraft): string {
  return [draft.productType, draft.brand, draft.model, draft.itemName, draft.problemDescription]
    .map((value) => value.trim())
    .join("\u0000");
}

/**
 * AI helpers for the intake form: reading the type plate from a photo and suggesting
 * follow-up questions for the customer. Everything is optional; when the café has not
 * enabled research, `enabled` is false and the form looks as before.
 */
export function useIntakeAssist(draft: IntakeDraft, onTypePlateRead: (reading: TypePlateReading) => void) {
  const [enabled, setEnabled] = useState(false);
  const [typePlate, setTypePlate] = useState<TypePlateState>(EMPTY_TYPE_PLATE);
  const [questions, setQuestions] = useState<RepairResearchLText[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const [isLoadingQuestions, setIsLoadingQuestions] = useState(false);
  const askedForRef = useRef<string>("");
  const requestRef = useRef(0);
  const typePlateRequestRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    api
      .get<{ enabled: boolean }>("/repairs/intake-assist")
      .then((response) => {
        if (!cancelled) setEnabled(response.data.enabled === true);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const reset = useCallback(() => {
    requestRef.current += 1;
    typePlateRequestRef.current += 1;
    askedForRef.current = "";
    setTypePlate(EMPTY_TYPE_PLATE);
    setQuestions([]);
    setAnswers([]);
    setIsLoadingQuestions(false);
  }, []);

  const readTypePlate = useCallback(
    async (original: File | null | undefined) => {
      if (!original) return;
      const requestId = (typePlateRequestRef.current += 1);
      setTypePlate({ file: null, status: "reading", reading: null });
      const file = await shrinkPhoto(original, 1600, "typenschild.jpg");
      try {
        const formData = new FormData();
        formData.append("photo", file, file.name || "typenschild.jpg");
        const response = await api.post<{ typePlate: TypePlateReading }>("/repairs/intake-assist/type-plate", formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
        if (typePlateRequestRef.current !== requestId) return;
        const reading = response.data.typePlate;
        setTypePlate({ file, status: reading.readable ? "done" : "nothing", reading });
        if (reading.readable) onTypePlateRead(reading);
      } catch {
        if (typePlateRequestRef.current !== requestId) return;
        // The photo is still kept with the repair even if it could not be read.
        setTypePlate({ file, status: "failed", reading: null });
      }
    },
    [onTypePlateRead],
  );

  /** A photo taken with the phone (QR code) has arrived, already read by the server. */
  const acceptPhonePhoto = useCallback(
    (file: File, reading: TypePlateReading | null, readingStatus: "none" | "done" | "failed") => {
      typePlateRequestRef.current += 1;
      if (reading?.readable) {
        setTypePlate({ file, status: "done", reading });
        onTypePlateRead(reading);
      } else {
        setTypePlate({ file, status: readingStatus === "failed" ? "failed" : "nothing", reading: null });
      }
    },
    [onTypePlateRead],
  );

  const removeTypePlate = useCallback(() => {
    typePlateRequestRef.current += 1;
    setTypePlate(EMPTY_TYPE_PLATE);
  }, []);

  /** Call when the item or problem field loses focus. Asks at most once per version of the text. */
  const requestQuestions = useCallback(async () => {
    if (!enabled) return;
    if (!draft.itemName.trim() || draft.problemDescription.trim().length < 8) return;
    const signature = draftSignature(draft);
    if (signature === askedForRef.current) return;
    // Never replace questions the volunteer has already started answering.
    if (answers.some((answer) => answer.trim())) return;
    askedForRef.current = signature;
    const requestId = (requestRef.current += 1);
    setIsLoadingQuestions(true);
    try {
      const response = await api.post<{ questions: RepairResearchLText[] }>("/repairs/intake-assist/questions", {
        productType: draft.productType || undefined,
        brand: draft.brand.trim() || undefined,
        model: draft.model.trim() || undefined,
        itemName: draft.itemName,
        problemDescription: draft.problemDescription,
      });
      if (requestRef.current !== requestId) return;
      const next = Array.isArray(response.data.questions) ? response.data.questions.slice(0, 3) : [];
      setQuestions(next);
      setAnswers(next.map(() => ""));
    } catch {
      // Optional help: stay quiet when it is not available.
    } finally {
      if (requestRef.current === requestId) setIsLoadingQuestions(false);
    }
  }, [enabled, draft, answers]);

  const setAnswer = useCallback((index: number, value: string) => {
    setAnswers((prev) => prev.map((answer, i) => (i === index ? value : answer)));
  }, []);

  /** Answered questions (plus the type-plate ratings) in the shape stored on the repair. */
  const buildIntakeAnswers = useCallback((): RepairIntakeAnswer[] => {
    const result: RepairIntakeAnswer[] = [];
    questions.forEach((question, index) => {
      const answer = (answers[index] ?? "").trim();
      if (answer) result.push({ question, answer: answer.slice(0, 500) });
    });
    const details = typePlate.reading?.details?.trim();
    if (details) result.push({ question: TYPE_PLATE_QUESTION, answer: details.slice(0, 500) });
    return result;
  }, [questions, answers, typePlate.reading]);

  return {
    enabled,
    typePlate,
    readTypePlate,
    acceptPhonePhoto,
    removeTypePlate,
    questions,
    answers,
    setAnswer,
    isLoadingQuestions,
    requestQuestions,
    buildIntakeAnswers,
    reset,
    hasContent: typePlate.file !== null || answers.some((answer) => answer.trim().length > 0),
  };
}

export type IntakeAssist = ReturnType<typeof useIntakeAssist>;
