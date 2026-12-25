/**
 * Registers Node.js server instrumentation only in the Node runtime so Edge
 * Runtime compilation does not bundle Node-only APIs (`process.once`, `process.exit`).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const { registerNodeInstrumentation } =
    await import("./instrumentation-node");
  await registerNodeInstrumentation();
}
