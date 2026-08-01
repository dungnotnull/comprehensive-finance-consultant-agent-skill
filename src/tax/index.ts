/**
 * Tax providers barrel and default registry factory.
 */
import { TaxProviderRegistry } from "./types.js";
import { usFederalTaxProvider } from "./providers/us-federal.js";
import { flatTenTaxProvider, createFlatTaxProvider } from "./providers/flat.js";
import { ukIncomeTaxProvider } from "./providers/uk.js";

export * from "./types.js";
export * from "./providers/us-federal.js";
export * from "./providers/flat.js";
export * from "./providers/uk.js";

/**
 * Build the default tax provider registry with US-federal (default), flat-10,
 * and UK-income providers registered. Consumers can register more.
 */
export function buildDefaultTaxRegistry(defaultJurisdiction = "us-federal"): TaxProviderRegistry {
  const registry = new TaxProviderRegistry(defaultJurisdiction);
  registry.register(usFederalTaxProvider);
  registry.register(flatTenTaxProvider);
  registry.register(ukIncomeTaxProvider);
  return registry;
}

export { createFlatTaxProvider };
