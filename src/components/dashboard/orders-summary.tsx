"use client";

import { useCallback, useState } from "react";
import { Clock, DollarSign, Receipt } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { OrdersTable, formatMoney } from "@/components/dashboard/orders-table";
import type { OrderList } from "@/services/api/orders";

/**
 * A19 — admin "Orders & payments" (one page): an order is what a student asks to buy, its payment is the money
 * that came in — both live in the same list, so the old Payments page was a copy of Orders. The cards show the
 * money received, the orders waiting and the count for the current filters.
 */
export function OrdersSummary() {
  const [list, setList] = useState<OrderList | undefined>();
  const onData = useCallback((d: OrderList | undefined) => d && setList(d), []);
  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard icon={DollarSign} tone="bg-success-soft text-success" label="Received (current filters)">
          {!list ? "…" : list.received.length ? list.received.map((r) => <div key={r.currency}>{formatMoney(r.amount, r.currency)}</div>) : formatMoney(0, "USD")}
        </SummaryCard>
        <SummaryCard icon={Clock} tone="bg-warning-soft text-warning" label="Waiting for approval">
          {list ? list.counts.pending.toLocaleString() : "…"}
        </SummaryCard>
        <SummaryCard icon={Receipt} tone="bg-brand-soft text-brand" label="Orders (current filters)">
          {list ? list.counts.all.toLocaleString() : "…"}
        </SummaryCard>
      </div>
      <OrdersTable defaultStatus="pending" onData={onData} />
    </div>
  );
}

function SummaryCard({ icon: Icon, tone, label, children }: { icon: typeof Clock; tone: string; label: string; children: React.ReactNode }) {
  return (
    <Card className="border-none shadow-sm">
      <CardContent className="flex items-center gap-4 p-5">
        <div className={`rounded-2xl p-3 ${tone}`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          <div className="space-y-0.5 text-2xl font-bold">{children}</div>
        </div>
      </CardContent>
    </Card>
  );
}
