function App() {
  return (
    <main className="safe-area-root flex min-h-dvh flex-col items-center justify-center gap-4 bg-slate-50 p-6 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <h1 className="text-2xl font-bold">Ôn Trắc Nghiệm</h1>
      <button
        type="button"
        className="min-h-11 rounded-lg bg-blue-600 px-4 py-2 font-medium text-white shadow-sm hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-400"
      >
        Bắt đầu
      </button>
    </main>
  );
}

export default App;
