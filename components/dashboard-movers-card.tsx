import Link from "next/link";

export type DashboardMover = {
  changePercent: number;
  name: string;
  price: number;
  symbol: string;
};

function formatCurrency(value: number) {
  return value > 0
    ? new Intl.NumberFormat("en-US", {
        currency: "USD",
        maximumFractionDigits: 2,
        style: "currency",
      }).format(value)
    : "--";
}

function formatPercent(value: number) {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

export default function DashboardMoversCard({
  movers,
}: {
  movers: DashboardMover[];
}) {
  return (
    <section>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">Today movers</h2>
        <Link className="text-xs font-bold text-[#579EBF]" href="/trade">
          Trade
        </Link>
      </div>
      <div className="mt-4 space-y-3">
        {movers.length ? (
          movers.map((stock) => (
            <Link
              className="flex items-center justify-between gap-3 rounded-xl p-3 transition hover:bg-white/[0.08]"
              href={`/trade/${stock.symbol}`}
              key={stock.symbol}
            >
              <span className="min-w-0">
                <span className="block text-sm font-black">{stock.symbol}</span>
                <span className="block truncate text-xs font-semibold text-zinc-500">
                  {stock.name}
                </span>
              </span>
              <span className="text-right">
                <span
                  className={`block text-sm font-black ${
                    stock.changePercent >= 0 ? "text-emerald-300" : "text-red-300"
                  }`}
                >
                  {formatPercent(stock.changePercent)}
                </span>
                <span className="block text-xs font-semibold text-zinc-500">
                  {formatCurrency(stock.price)}
                </span>
              </span>
            </Link>
          ))
        ) : (
          <p className="text-sm font-semibold text-zinc-500">
            Movers are unavailable.
          </p>
        )}
      </div>
    </section>
  );
}
