import { apiOk } from "@/lib/api/responses";
import { getSupportDocument, supportGroups } from "@/lib/support/content";

export const dynamic = "force-dynamic";

export async function GET() {
  const topLevel = ["", "getting-started"]
    .map((path) => getSupportDocument(path))
    .filter((document): document is NonNullable<typeof document> => Boolean(document));

  return apiOk({
    groups: supportGroups.map((group) => ({
      items: group.items.map((document) => ({
        description: document.description,
        path: `/support${document.path ? `/${document.path}` : ""}`,
        title: document.title,
      })),
      label: group.label,
    })),
    topLevel: topLevel.map((document) => ({
      description: document.description,
      path: `/support${document.path ? `/${document.path}` : ""}`,
      title: document.path ? document.title : "StockZeo Support Home",
    })),
  });
}
