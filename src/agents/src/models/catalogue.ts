import type { ModelTask } from "./types.js";

/**
 * Which model helps with which task, and why. Every assignment can be changed per workspace; none is ever
 * required, because each task has a deterministic fallback and the verdict never depends on a model.
 *
 * Choices (2026-12-20), for a laptop with 16 GB of memory and limited disk:
 * - One small open model for the agents, run locally by Ollama with its output forced to a JSON schema. Small
 *   models are unreliable at free-form JSON, and a schema-constrained output removes most of that risk.
 * - A different model family from the demo chatbot's, so the reviewer and the reviewed system do not share the same
 *   blind spots (the chatbot's model is chosen in the demo-bot phase).
 * - Temperature 0 and a fixed seed, so a recorded reply can be replayed and runs can be compared (P11).
 */
export interface ModelAssignment {
  task: ModelTask;
  /** The Ollama model tag. */
  model: string;
  temperature: number;
  seed: number;
  /** What happens when the model is unavailable, times out or returns output that fails validation. */
  fallback: string;
  why: string;
}

export const MODEL_ASSIGNMENTS: Record<ModelTask, ModelAssignment> = {
  claim_rewrite: {
    task: "claim_rewrite",
    model: "qwen3:4b",
    temperature: 0,
    seed: 7,
    fallback:
      "The sentence stays unchecked. A sentence with figures that nothing checked holds the reply for staff.",
    why: "Restating one sentence in plain words is a small, schema-shaped language task; a 4B model fits in memory beside the chatbot's model.",
  },
  correction: {
    task: "correction",
    model: "qwen3:4b",
    temperature: 0,
    seed: 7,
    fallback: "The correction note is built from the findings by a template, with no model.",
    why: "The note's facts come from findings; the model only makes the instruction read naturally for the chatbot.",
  },
};

export const DEFAULT_OLLAMA_URL = "http://127.0.0.1:11434";
