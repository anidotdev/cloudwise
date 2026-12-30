"use client";

import { useState, type FormEvent } from "react";
import { TEMPLATES, type ScenarioInput, type Template } from "@/lib/config";
import { estimate, type EstimateResult } from "@/lib/estimate";
import { validateInput } from "@/lib/validate";
import { EstimateResults } from "@/components/EstimateResults";

interface FormState {
  templateId: string | null;
  users: string;
  storage: string;
  out: string;
  rps: string[];
  osControl: boolean;
  onCampus: boolean;
  shared: boolean;
}

const initialTemplate = TEMPLATES[0];

const flags = [
  { key: "osControl", label: "OS control", note: "Rules out PaaS and SaaS." },
  { key: "onCampus", label: "Data must stay on campus", note: "Rules out public-only options." },
  {
    key: "shared",
    label: "Shared with other institutions",
    note: "Can make the deployment community.",
  },
] as const;

function toForm(input: ScenarioInput, templateId: string | null): FormState {
  return {
    templateId,
    users: String(input.users),
    storage: String(input.storage),
    out: String(input.out),
    rps: input.rps.map(String),
    osControl: input.osControl,
    onCampus: input.onCampus,
    shared: input.shared,
  };
}

const toNumber = (value: string) => (value.trim() === "" ? Number.NaN : Number(value));

export function EstimateForm() {
  const [form, setForm] = useState<FormState>(() => toForm(initialTemplate.input, initialTemplate.id));
  const [result, setResult] = useState<EstimateResult>(() => estimate(initialTemplate.input));
  const [error, setError] = useState<string | null>(null);
  const [stale, setStale] = useState(false);

  function edit(update: (current: FormState) => FormState) {
    setForm((current) => ({ ...update(current), templateId: null }));
    setError(null);
    setStale(true);
  }

  function setAmount(field: "users" | "storage" | "out", value: string) {
    edit((current) => ({ ...current, [field]: value }));
  }

  function setHour(hour: number, value: string) {
    edit((current) => ({
      ...current,
      rps: current.rps.map((entry, index) => (index === hour ? value : entry)),
    }));
  }

  function setFlag(flag: "osControl" | "onCampus" | "shared", value: boolean) {
    edit((current) => ({ ...current, [flag]: value }));
  }

  function loadTemplate(template: Template) {
    setForm(toForm(template.input, template.id));
    setResult(estimate(template.input));
    setError(null);
    setStale(false);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = validateInput({
      rps: form.rps.map(toNumber),
      users: toNumber(form.users),
      storage: toNumber(form.storage),
      out: toNumber(form.out),
      osControl: form.osControl,
      onCampus: form.onCampus,
      shared: form.shared,
    });

    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }

    setResult(estimate(parsed.input));
    setError(null);
    setStale(false);
  }

  return (
    <div className="estimate-layout">
      <form
        className="panel estimate-form"
        onSubmit={handleSubmit}
        aria-labelledby="form-title"
        noValidate
      >
        <div className="form-head">
          <div>
            <p className="label">Inputs</p>
            <h2 id="form-title" className="panel-title">Your workload</h2>
          </div>
          <div
            className="template-keys"
            role="group"
            aria-label="Load a template"
            aria-describedby="template-hint"
          >
            {TEMPLATES.map((template) => (
              <button
                key={template.id}
                type="button"
                className="key-button"
                aria-pressed={form.templateId === template.id}
                onClick={() => loadTemplate(template)}
              >
                {template.name}
              </button>
            ))}
          </div>
        </div>
        <p className="form-hint" id="template-hint">
          Template keys fill every field. Edit anything, then press Update estimate.
        </p>

        <fieldset className="form-section">
          <legend className="label">Usage</legend>
          <div className="field-grid">
            <div className="field">
              <label htmlFor="users">Users</label>
              <input
                id="users"
                name="users"
                type="number"
                min="0"
                step="any"
                required
                value={form.users}
                onChange={(event) => setAmount("users", event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="storage">Storage (GB)</label>
              <input
                id="storage"
                name="storage"
                type="number"
                min="0"
                step="any"
                required
                value={form.storage}
                onChange={(event) => setAmount("storage", event.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="out">Data out (GB)</label>
              <input
                id="out"
                name="out"
                type="number"
                min="0"
                step="any"
                required
                value={form.out}
                onChange={(event) => setAmount("out", event.target.value)}
              />
            </div>
          </div>
        </fieldset>

        <fieldset className="form-section">
          <legend className="label">Traffic · requests per second, hour by hour</legend>
          <div className="rps-grid">
            {form.rps.map((value, hour) => (
              <div className="rps-field" key={hour}>
                <label htmlFor={`rps-${hour}`}>
                  <span aria-hidden="true">{String(hour).padStart(2, "0")}</span>
                  <span className="sr-only">Hour {hour}</span>
                </label>
                <input
                  id={`rps-${hour}`}
                  name={`rps-${hour}`}
                  type="number"
                  min="0"
                  step="any"
                  required
                  value={value}
                  onChange={(event) => setHour(hour, event.target.value)}
                />
              </div>
            ))}
          </div>
        </fieldset>

        <fieldset className="form-section">
          <legend className="label">Requirements</legend>
          <div className="flag-list">
            {flags.map((flag) => (
              <label key={flag.key} className="flag-row">
                <input
                  type="checkbox"
                  checked={form[flag.key]}
                  onChange={(event) => setFlag(flag.key, event.target.checked)}
                />
                <span>
                  <strong>{flag.label}</strong>
                  <small>{flag.note}</small>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          <button type="submit" className="key-button key-button--primary">
            <span className="lamp-dot" aria-hidden="true" />
            Update estimate
          </button>
          <p className="form-note">
            {stale
              ? "Inputs changed. Press Update estimate to refresh the results."
              : "Results match the inputs."}
          </p>
        </div>
      </form>

      <EstimateResults result={result} stale={stale} />
    </div>
  );
}
