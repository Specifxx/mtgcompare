import type { OpenSearchSite } from "@/lib/opensearch";
import { SITE_URL } from "@/lib/site";

// This site's address-bar search engine (lib/opensearch.ts): the results page its own search box opens.
export const OPENSEARCH: OpenSearchSite = {
  name: "MTG Compare",
  description: "Magic: The Gathering sealed prices compared across independent stores, cheapest in stock first.",
  origin: SITE_URL.replace(/\/+$/, ""),
  path: "/us/sealed?q={searchTerms}",
  form: "/us/sealed",
};
