"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import type { ScenarioInput } from "@/lib/config";

interface Saved {
  id: string;
  name: string;
  input: ScenarioInput;
}

export function SaveScenarioForm({
  input,
  disabled,
}: {
  input: ScenarioInput;
  disabled: boolean;
}) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmed = name.trim();
    if (!trimmed) {
      setError("Give the scenario a name before saving.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch("/api/scenarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed, input }),
      });
      const data = await response.json().catch(() => null);

      if (!response.ok || typeof data?.id !== "string") {
        setError(
          typeof data?.error === "string"
            ? data.error
            : "Could not save the scenario. Please try again.",
        );
        return;
      }

      setSaved({
        id: data.id,
        name: typeof data.name === "string" ? data.name : trimmed,
        input,
      });
    } catch {
      setError("Could not reach the save API. Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  }

  // Only show the confirmation while the result on screen is still the saved one.
  const showSaved = saved !== null && saved.input === input;

  return (
    <form className="save-box" onSubmit={handleSubmit} aria-labelledby="save-title" noValidate>
      <div className="save-copy">
        <p className="label" id="save-title">Save to compare</p>
        <p className="save-hint">
          Inputs go to Neon; opening the scenario recomputes the result.
        </p>
      </div>
      <div className="save-row">
        <label className="sr-only" htmlFor="scenario-name">Scenario name</label>
        <input
          id="scenario-name"
          name="name"
          type="text"
          maxLength={80}
          placeholder="Name this scenario"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            setError(null);
          }}
          disabled={disabled || saving}
        />
        <button type="submit" className="key-button" disabled={disabled || saving}>
          {saving ? "Saving…" : "Save scenario"}
        </button>
      </div>

      {disabled && (
        <p className="save-note">Press Update estimate before saving these inputs.</p>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {showSaved && saved && (
        <p className="save-success" role="status">
          Saved as <strong>{saved.name}</strong>.{" "}
          <Link href={`/scenario/${saved.id}`}>Open scenario</Link>
        </p>
      )}
    </form>
  );
}
