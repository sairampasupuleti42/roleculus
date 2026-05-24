interface Props {
  value: string;
  onChange: (v: string) => void;
  model: string;
  onModelChange: (v: string) => void;
  models: string[];
  modelsLoading: boolean;
  loading: boolean;
  onSubmit: () => void;
}

// Right-hand panel: job URLs + model selector + submit button.
export default function UrlInput({
  value,
  onChange,
  model,
  onModelChange,
  models,
  modelsLoading,
  loading,
  onSubmit,
}: Props) {
  return (
    <div className="panel">
      <label className="panel__label" htmlFor="urls">
        Job posting URLs (one per line)
      </label>
      <textarea
        id="urls"
        className="panel__textarea"
        placeholder={
          "https://www.linkedin.com/jobs/view/...\n" +
          "https://www.indeed.com/viewjob?jk=...\n" +
          "https://www.naukri.com/job-listings-..."
        }
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={9}
      />
      <div className="panel__row">
        <label htmlFor="model" className="muted">Model:</label>
        {models.length > 0 ? (
          <select
            id="model"
            className="panel__input"
            value={models.includes(model) ? model : models[0]}
            onChange={(e) => onModelChange(e.target.value)}
          >
            {models.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        ) : (
          <input
            id="model"
            className="panel__input"
            value={model}
            onChange={(e) => onModelChange(e.target.value)}
            placeholder={modelsLoading ? "Loading models…" : "No models found — type one"}
          />
        )}
        <button
          className="btn btn--primary"
          onClick={onSubmit}
          disabled={loading}
        >
          {loading ? "Analyzing…" : "Analyze Jobs"}
        </button>
      </div>
    </div>
  );
}
