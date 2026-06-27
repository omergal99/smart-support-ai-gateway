interface HeaderProps {
  llmMode?: string;
  langfuseEnabled?: boolean;
}

export function Header({ llmMode, langfuseEnabled }: HeaderProps) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M13 10V3L4 14h7v7l9-11h-7z"
              />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">SmartSupport-AI Gateway</h1>
            <p className="text-xs text-slate-500">LangGraph Agentic Support Pipeline</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {llmMode && (
            <span className="hidden rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 sm:inline-flex">
              LLM: {llmMode}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              langfuseEnabled
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                : 'bg-slate-100 text-slate-500 ring-1 ring-slate-200'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${langfuseEnabled ? 'bg-emerald-500' : 'bg-slate-400'}`}
            />
            Langfuse {langfuseEnabled ? 'Connected' : 'Offline'}
          </span>
        </div>
      </div>
    </header>
  );
}
