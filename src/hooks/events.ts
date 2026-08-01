/**
 * Typed event surface exposed to external subscribers.
 */
import { TypedEmitter } from "./emitter.js";
import type { FinanceConsultation, AdvisorOutput, AdvisorCategory } from "../types/session.js";

export interface SkillEvents {
  "consultation.started": { query: string; focusAreas?: AdvisorCategory[] };
  "consultation.completed": { consultation: FinanceConsultation };
  "advisor.started": { advisorId: string; category: AdvisorCategory };
  "advisor.completed": { advisorId: string; output: AdvisorOutput };
  "advisor.selected": { selectedAdvisors: AdvisorCategory[]; rationale: string };
  "error.occurred": { error: Error; stage: string };
}

export class SkillEventEmitter extends TypedEmitter<SkillEvents> {}
