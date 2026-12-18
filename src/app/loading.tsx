export default function Loading() {
  return (
    <div className="page-top mx-auto w-full max-w-6xl px-4 md:px-6" aria-busy="true" aria-label="Loading">
      <div className="skeleton mt-4 h-64 rounded-[2rem]" />
      <div className="mt-6 grid grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton h-72 rounded-3xl" />
        ))}
      </div>
    </div>
  );
}
