// A component may import its stylesheet (PremiumLine does); Node cannot read one, so a test that renders pages reads it as nothing.
// Import this before the pages.
import Module from "node:module";

(Module as unknown as { _extensions: Record<string, () => void> })._extensions[".css"] = () => {};
