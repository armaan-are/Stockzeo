import type { ReactNode } from "react";

type ContentWidth = "app" | "marketing" | "form" | "settings";

const widthClasses: Record<ContentWidth, string> = {
  app: "max-w-[1500px]",
  form: "max-w-3xl",
  marketing: "max-w-7xl",
  settings: "max-w-5xl",
};

function cn(...values: Array<string | false | null | undefined>) {
  return values.filter(Boolean).join(" ");
}

export function ContentContainer({
  children,
  className,
  width = "app",
}: {
  children: ReactNode;
  className?: string;
  width?: ContentWidth;
}) {
  return (
    <div
      className={cn(
        "mx-auto w-full px-6 xl:px-8",
        widthClasses[width],
        className
      )}
    >
      {children}
    </div>
  );
}

export function AppContent({
  children,
  className,
  containerClassName,
  width = "app",
}: {
  children: ReactNode;
  className?: string;
  containerClassName?: string;
  width?: ContentWidth;
}) {
  return (
    <div className={cn("min-w-0 lg:overflow-y-auto", className)}>
      <ContentContainer className={cn("py-6", containerClassName)} width={width}>
        {children}
      </ContentContainer>
    </div>
  );
}
