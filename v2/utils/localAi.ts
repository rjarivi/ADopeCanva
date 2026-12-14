import { env } from '@huggingface/transformers';

const ORT_WASM_CDN =
    'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/';

let configured = false;

/**
 * Point ONNX Runtime Web WASM binaries to jsDelivr CDN so Cloudflare Pages
 * deployments stay under the 25 MiB per-asset limit while models still run
 * 100% locally inside the user's browser tab.
 */
export function configureLocalAiRuntime(): void {
    if (configured) return;
    configured = true;
    try {
        const onnxWasm = (env as any)?.backends?.onnx?.wasm;
        if (onnxWasm) {
            onnxWasm.wasmPaths = ORT_WASM_CDN;
        }
    } catch {
        // ignore if env is read-only
    }
}
