export const nowIso = () => new Date().toISOString();

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat("en-ZA", { dateStyle: "medium", timeStyle: "short" }).format(
    new Date(iso),
  );
