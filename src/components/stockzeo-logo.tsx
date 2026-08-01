import logo from "@/images/logo.png";
import Image from "next/image";

export default function StockzeoLogo({
  className = "",
  priority = false,
  sizes = "240px",
}: {
  className?: string;
  priority?: boolean;
  sizes?: string;
}) {
  return (
    <span
      aria-label="StockZeo"
      className={`relative inline-block aspect-[815/306] overflow-hidden ${className}`.trim()}
      role="img"
    >
      <Image
        alt=""
        aria-hidden="true"
        className="object-contain"
        fill
        priority={priority}
        sizes={sizes}
        src={logo}
      />
      <span
        aria-hidden="true"
        className="absolute left-0 top-0 h-[17%] w-[32%] rounded-[3px] bg-[#22c55e]"
      />
    </span>
  );
}
