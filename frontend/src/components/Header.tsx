interface HeaderProps {
  llmMode?: string;
  langfuseEnabled?: boolean;
  langfuseTracesListUrl?: string;
}

export function Header({ llmMode, langfuseEnabled, langfuseTracesListUrl }: HeaderProps) {
  const engineLabel =
    llmMode === 'openai' ? 'OpenAI GPT' : llmMode === 'policy-engine' ? 'Policy Engine' : llmMode;

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">SmartSupport-AI Gateway</h1>
            <p className="text-xs text-slate-500">LangGraph Agentic Support Pipeline</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {engineLabel && (
            <span className="hidden rounded-full bg-violet-50 px-3 py-1 text-xs font-medium text-violet-700 ring-1 ring-violet-200 sm:inline-flex">
              {engineLabel}
            </span>
          )}
          {langfuseEnabled && langfuseTracesListUrl ? (
            <a
              href={langfuseTracesListUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Langfuse Live ↗
            </a>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-500 ring-1 ring-slate-200">
              <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
              Langfuse Offline
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
