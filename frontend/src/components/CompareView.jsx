import { useQueries } from "@tanstack/react-query";
import { Dialog } from "@/components/ui/Dialog";
import { CompareContent } from "@/components/compare/CompareContent";
import { keys } from "@/lib/queries";
import { candidatesApi } from "@/lib/api";

export function CompareView({ candidateIds, requirements = [], onClose }) {
  const queries = useQueries({
    queries: (candidateIds ?? []).map((id) => ({
      queryKey: keys.candidate(id),
      queryFn: () => candidatesApi.get(id),
      enabled: !!id,
    })),
  });

  if (!candidateIds?.length) return null;

  const isLoading = queries.some((q) => q.isLoading);
  const candidates = queries.map((q) => q.data).filter(Boolean);
  const colCount = candidates.length;
  const layoutStyle = { "--mh-compare-cols": colCount || candidateIds.length };

  return (
    <Dialog
      open={candidateIds.length > 0}
      onClose={onClose}
      title={`Compare ${candidateIds.length} candidates`}
      size="full"
      className="mh-compare-dialog"
      bodyClassName="mh-compare-body"
      style={layoutStyle}
    >
      {isLoading && (
        <div className="mh-compare-loading">
          <span className="mh-spinner" />
          <span className="text-sm text-[var(--muted-foreground)]">Loading evaluations&hellip;</span>
        </div>
      )}

      {!isLoading && colCount > 0 && (
        <CompareContent candidates={candidates} requirements={requirements} />
      )}
    </Dialog>
  );
}
