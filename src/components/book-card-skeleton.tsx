import { Card, CardContent } from "@/components/ui/card";

/** The shape of a book card while its data is on the way: same grid cell,
 *  same cover ratio, same title lines, so nothing moves when it arrives. */
export function BookCardSkeleton() {
  return (
    <Card className="h-full gap-0 overflow-hidden py-0" aria-hidden>
      <CardContent className="p-0">
        <div className="aspect-[3/4] bg-muted" />
        <div className="space-y-2 p-3">
          <div className="h-3.5 w-[92%] rounded-sm bg-muted" />
          <div className="h-3.5 w-[64%] rounded-sm bg-muted" />
          <div className="flex gap-1 pt-1">
            <div className="h-5 w-14 rounded-4xl bg-muted" />
            <div className="h-5 w-10 rounded-4xl bg-muted" />
          </div>
          <div className="h-3 w-16 rounded-sm bg-muted" />
        </div>
      </CardContent>
    </Card>
  );
}
