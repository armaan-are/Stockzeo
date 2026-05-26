const source =
  "https://raw.githubusercontent.com/Hipo/university-domains-list/master/world_universities_and_domains.json";

const response = await fetch(source);

if (!response.ok) {
  throw new Error(`Unable to download Hipo university domains: ${response.status}`);
}

const universities = await response.json();
const rows = new Map();

for (const university of universities) {
  for (const rawDomain of university.domains ?? []) {
    const domain = String(rawDomain).trim().toLowerCase();
    const parts = domain.split(".");
    if (parts.at(-1) !== "edu" || parts.length < 2) continue;
    const parentDomain = `${parts.at(-2)}.edu`;
    if (!rows.has(parentDomain)) {
      rows.set(parentDomain, String(university.name).trim());
    }
  }
}

function literal(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

const campuses = Array.from(rows.entries()).sort(([left], [right]) =>
  left.localeCompare(right)
);

console.log("-- Generated from the MIT-licensed Hipo university-domains-list dataset.");
console.log("insert into public.campuses (domain, name) values");
console.log(
  campuses
    .map(([domain, name]) => `  (${literal(domain)}, ${literal(name)})`)
    .join(",\n") +
    "\non conflict (domain) do update set name = excluded.name;"
);
console.log("");
console.log("insert into public.campus_domains (campus_id, domain)");
console.log("select id, domain from public.campuses");
console.log("on conflict (domain) do update set campus_id = excluded.campus_id;");
